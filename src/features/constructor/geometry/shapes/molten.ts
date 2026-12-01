import { DETAILS, MIN_WALL_MM } from "../budgets";
import { dentDepthAt, pores } from "./detail";
import {
  angularGauss,
  baseFrame,
  lerp,
  smoothstep,
  steppedCount,
  TOP_ARC,
  TWO_PI,
  wrapPi,
  type ShapeDefinition,
  type ShapeFrame,
  type ShapeInput,
} from "./common";

/**
 * The wall of the molten ribbon never gets thinner than this (mm): the 1.4 mm limit plus the
 * deepest pore (0.3 mm), which can sit on the outside of the thinnest place.
 */
export const MOLTEN_MIN_THICKNESS_MM = MIN_WALL_MM + DETAILS.poreDepthMm.max;
/** Ribbon thickness range of the molten shape, in mm. */
export const MOLTEN_RIBBON_MM = { min: MOLTEN_MIN_THICKNESS_MM, max: 2.3 } as const;
/** Size of a bump on the small side relative to the big side, at asymmetry 1 (big/small is 1.92). */
const MOLTEN_SMALL_SIDE_RATIO = 0.52;

/** What the twist slider does to molten: axial sway (share of the width) and width ripple. */
const MOLTEN_TWIST = { swayRatio: 0.22, widthRipple: 0.12 } as const;

/** Shift of each bump from an even spacing at asymmetry 1 (radians). */
const BUMP_JITTER = [0, 0.18, -0.12, 0.2, -0.16, 0.12, -0.1, 0.14] as const;
const BUMP_SIGMA = 0.2;
const OPENING_SIGMA = 0.16;
const PORE_HALF_WIDTH_MM = 4;

/** 5 to 8 bumps; melt sets how many. */
export function moltenBumpCount(melt: number): number {
  return steppedCount(melt, 5, 8);
}

/** One opening up to melt 0.5, two above it. */
export function moltenOpeningCount(melt: number): number {
  return melt < 0.5 ? 1 : 2;
}

/**
 * How much of the bumps and openings is switched on. At melt 0 the ribbon has a smooth edge:
 * no bumps, no openings; they grow in over the first 40% of the melt slider.
 */
function moltenGain(melt: number): number {
  return smoothstep(melt / 0.4);
}

interface MoltenBump {
  centre: number;
  /** Relative size: 1 on the big side, `MOLTEN_SMALL_SIDE_RATIO` on the small side at asymmetry 1. */
  size: number;
}

/**
 * Bump positions and sizes. Evenly spaced and equal at asymmetry 0 (symmetric about the top);
 * with asymmetry the bumps on one side (angle < 0) shrink to 0.55 of the other side's size
 * and the spacing becomes uneven.
 */
function moltenBumps(melt: number, asymmetry: number): MoltenBump[] {
  const count = moltenBumpCount(melt);
  // An even count is shifted by half a step, so a gap (not a bump) lies at the back.
  const phase = count % 2 === 0 ? 0.5 : 0;
  return Array.from({ length: count }, (_, k) => {
    const centre = (TWO_PI * (k + phase)) / count + asymmetry * (BUMP_JITTER[k] as number);
    const small = wrapPi(centre) < 0;
    return { centre, size: small ? lerp(1, MOLTEN_SMALL_SIDE_RATIO, asymmetry) : 1 };
  });
}

/** Middle of the gaps, nearest the back first. */
export function moltenOpeningAngles(melt: number, asymmetry: number): number[] {
  const bumps = moltenBumps(melt, asymmetry);
  const gap = TWO_PI / bumps.length;
  const shift = 0.25 * gap * asymmetry;
  return (moltenOpeningCount(melt) === 1 ? [Math.PI] : [Math.PI - gap, Math.PI + gap]).map((angle) => angle + shift);
}

/** 0 between the bumps, 1 on the biggest one; a soft union of bells. */
function bumpField(theta: number, melt: number, asymmetry: number): number {
  let rest = 1;
  for (const bump of moltenBumps(melt, asymmetry)) {
    rest *= 1 - 0.9 * bump.size * angularGauss(theta, bump.centre, BUMP_SIGMA * (0.6 + 0.4 * bump.size));
  }
  return 1 - rest;
}

function moltenFrame(theta: number, input: ShapeInput): ShapeFrame {
  const a = input.asymmetry;
  const gain = moltenGain(input.melt);
  const bumps = bumpField(theta, input.melt, a) * gain;
  const ribbon = lerp(MOLTEN_RIBBON_MM.min, MOLTEN_RIBBON_MM.max, input.thickness01);
  const growth = 0.5 + 0.9 * input.melt;
  const baseWidth = Math.min(input.widthMm, 8);

  let opening = 0;
  let shift = 0;
  moltenOpeningAngles(input.melt, a).forEach((angle, n) => {
    const weight = angularGauss(theta, angle, OPENING_SIGMA) * gain;
    opening += weight;
    // At asymmetry 0 both openings push the metal the same way (mirror-symmetric); with asymmetry the second one pushes it the other way.
    shift += (n % 2 === 0 ? 1 : lerp(1, -1, a)) * weight;
  });
  opening = Math.min(1, opening);

  const frame = baseFrame(input, 3.2);
  // A slow lopsided swell: the edge stays smooth even at melt 0.
  const swell = 1 + 0.2 * a * Math.sin(theta + 0.8);
  // The wall clamp: whatever the bumps and the openings do, the thickness never drops below the limit.
  frame.thickness = Math.max(MOLTEN_MIN_THICKNESS_MM, (ribbon + growth * bumps) * swell);
  frame.width = baseWidth * (1 + 0.2 * bumps) * (1 - 0.7 * opening) * (1 + 0.08 * a * Math.sin(2 * theta + 0.4));
  // The ribbon leaves the opening on one side: the metal slides to the other edge.
  frame.shiftV = 0.3 * baseWidth * shift + 0.25 * a * Math.sin(theta - 0.5);
  // Twist: the ribbon sways along the axis (two waves around the ring) and its width ripples.
  // The phase moves with asymmetry, so at asymmetry 0 the twist is still mirror-symmetric.
  const twist = input.twist;
  frame.shiftV += MOLTEN_TWIST.swayRatio * baseWidth * twist * Math.cos(2 * theta + 0.9 * a);
  frame.width *= 1 + MOLTEN_TWIST.widthRipple * twist * Math.cos(3 * theta + 0.7 * a);
  return frame;
}

/**
 * Molten: a ribbon (at least 1.7 mm before pores, so the wall is never under 1.4 mm) with 5-8
 * bumps, one or two openings where it narrows to a thread, and from melt 0.4 on small pores
 * (0.1-0.3 mm). At melt 0 it is a smooth ribbon. Asymmetry makes the bumps on one side up to
 * 1.8 times bigger than on the other.
 */
export const molten: ShapeDefinition = {
  profile: "smooth",
  anchorArc: TOP_ARC,
  frame: moltenFrame,
  displace(theta, v, input) {
    return -dentDepthAt(pores(67, PORE_HALF_WIDTH_MM, input.melt), theta, v);
  },
};

