import { MIN_WALL_MM, DETAILS } from "../budgets";
import { dentDepthAt, pores } from "./detail";
import {
  angularGauss,
  baseFrame,
  lerp,
  meltWaveC,
  steppedCount,
  TOP_ARC,
  TWO_PI,
  withAsymmetricModulation,
  type ShapeDefinition,
} from "./common";

// --- Offset: the profile slides along the axis; width and thickness swell unevenly. ---------

/** Largest shift of the profile along the axis (mm) at asymmetry 1: 1.0 at the narrowest ring, 2.5 at the widest. */
export const OFFSET_SHIFT_MM = { min: 1.0, max: 2.5 };

/** The swelling peak moves from the top (asymmetry 0) to this angle (asymmetry 1). */
const OFFSET_PEAK = 1.0;

export function offsetShiftMm(width01: number, asymmetry: number): number {
  return asymmetry * lerp(OFFSET_SHIFT_MM.min, OFFSET_SHIFT_MM.max, width01);
}

/**
 * At asymmetry 0 the shape is a swollen band, symmetric about the top. Asymmetry moves the swelling
 * away from the top, slides the profile along the axis (a sine of the ring angle) and makes
 * width and thickness uneven all around.
 */
export const offset: ShapeDefinition = {
  profile: "smooth",
  anchorArc: TOP_ARC,
  frame(theta, input) {
    const a = input.asymmetry;
    const centre = OFFSET_PEAK * a;
    const peak = angularGauss(theta, centre, 0.8);
    const frame = baseFrame(input, 3.2);
    frame.width = lerp(Math.max(2, 0.6 * input.widthMm), input.widthMm, peak) * (1 + 0.3 * a * Math.sin(theta + 0.6));
    frame.thickness = input.thicknessMm * lerp(0.7, 1, peak) * (1 + 0.25 * a * Math.cos(2 * theta - 0.4));
    frame.shiftV = offsetShiftMm(input.width01, a) * Math.sin(theta - centre);
    return withAsymmetricModulation(frame, theta, input, 0.18);
  },
};

// --- Cluster: 4-6 flat organic lumps of different sizes, fused with necks and bites. ----------

/** Smallest wall of the cluster (necks included): 1.4 mm plus the deepest pore. */
export const CLUSTER_MIN_THICKNESS_MM = MIN_WALL_MM + DETAILS.poreDepthMm.max;

/** Shift of each lump from an even spacing at asymmetry 1 (radians; smaller than half a gap). */
const LUMP_JITTER = [0, 0.34, -0.22, 0.38, -0.3, 0.2] as const;

/** Size of each lump at asymmetry 1 (0..1): big on one side, small on the other (2.2x or more). */
const LUMP_SIZE = [1, 0.9, 0.75, 0.42, 0.45, 0.55] as const;

const LUMP_SIGMA = 0.36;

interface ClusterLump {
  centre: number;
  size: number;
  sigma: number;
}

/** 4 to 6 lumps; melt sets how many. */
export function clusterLumpCount(melt: number): number {
  return steppedCount(melt, 4, 6);
}

/**
 * The lumps. At asymmetry 0 they are equal and evenly spaced around the top (symmetric); at 1
 * they sit unevenly (the necks between them have different lengths) and the biggest lump is
 * at least twice the diameter of the smallest.
 */
export function clusterLumps(melt: number, asymmetry: number): ClusterLump[] {
  const count = clusterLumpCount(melt);
  return Array.from({ length: count }, (_, k) => {
    const size = lerp(1, LUMP_SIZE[k] as number, asymmetry);
    return {
      centre: (TWO_PI * k) / count + asymmetry * (LUMP_JITTER[k] as number),
      size,
      sigma: LUMP_SIGMA * size,
    };
  });
}

/**
 * 0 between the lumps, 1 on a big lump; a soft union of bells, so lumps fuse without a seam.
 * Also the weight of the bites cut into the necks.
 */
function lumpField(theta: number, melt: number, asymmetry: number): { lump: number; bite: number; side: number; scale: number } {
  const lumps = clusterLumps(melt, asymmetry);
  let rest = 1;
  let weighted = 0;
  let weights = 0;
  for (const lump of lumps) {
    const bell = angularGauss(theta, lump.centre, lump.sigma);
    rest *= 1 - lerp(0.55, 1, lump.size) * bell;
    weighted += lump.size * bell;
    weights += bell;
  }
  // Size of the nearest lumps (1 at asymmetry 0): small lumps are also narrower and thinner.
  const nearSize = weights > 0 ? weighted / weights : 1;
  // Bites sit in the middle of each neck and alternate between the two edges.
  let bite = 0;
  let side = 0;
  lumps.forEach((lump, n) => {
    const next = lumps[(n + 1) % lumps.length] as ClusterLump;
    const gap = (((next.centre - lump.centre) % TWO_PI) + TWO_PI) % TWO_PI;
    const weight = angularGauss(theta, lump.centre + gap / 2, 0.2);
    bite += weight;
    side += (n % 2 === 0 ? 1 : -1) * weight;
  });
  return { lump: 1 - rest, bite: Math.min(1, bite) * asymmetry, side: side * asymmetry, scale: nearSize };
}

const CLUSTER_PORE_HALF_WIDTH_MM = 4.5;

/**
 * Cluster: flat lumps (square profile) joined by round necks; some necks have a bite cut
 * from one edge. Melt adds lumps and deepens the necks and bites; from melt 0.4 on the
 * surface gets small pores (0.1-0.3 mm). Asymmetry makes the lumps unequal and unevenly spaced.
 */
export const cluster: ShapeDefinition = {
  profile: "smooth",
  anchorArc: { center: 0, spacing: TOP_ARC.spacing },
  frame(theta, input) {
    const { lump, bite, side, scale } = lumpField(theta, input.melt, input.asymmetry);
    const contrast = 0.3 + 0.7 * input.melt;
    const neck = 1 - lump;
    const frame = baseFrame(input, lerp(2.2, 3.6, lump));
    // Necks never get thinner than the wall limit (the clamp runs over the whole circle).
    frame.thickness = Math.max(CLUSTER_MIN_THICKNESS_MM, input.thicknessMm * (1 - 0.55 * contrast * neck) * (0.7 + 0.3 * scale));
    frame.width = input.widthMm * (1 - 0.6 * contrast * neck) * (1 - 0.3 * contrast * bite) * (0.25 + 0.75 * scale);
    frame.shiftV = 0.15 * contrast * input.widthMm * side + 0.4 * contrast * input.asymmetry * meltWaveC(theta);
    return frame;
  },
  displace(theta, v, input) {
    return -dentDepthAt(pores(41, CLUSTER_PORE_HALF_WIDTH_MM, input.melt), theta, v);
  },
};
