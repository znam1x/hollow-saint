import { baseFrame, lerp, TOP_ARC, type ShapeDefinition, type ShapeInput } from "./common";
import { dentDepthAt, microChips } from "./detail";

/** Hammer: width 5-8 mm, thickness 2.2-2.8 mm (the sliders move inside these ranges). */
export const HAMMER_WIDTH_MM = { min: 5, max: 8 } as const;
// The lower limit is 2.2 (it was 2.0): dents (0.5) and micro chips (0.2) must leave 1.4 mm of wall.
export const HAMMER_THICKNESS_MM = { min: 2.2, max: 2.8 } as const;
/** Bevel on both edges, measured across the width (and as deep: a 45 degree cut). */
const HAMMER_CHAMFER_MM = { min: 0.6, max: 1.0 } as const;
/** Deepest dent in mm: 0.2 at melt 0, 0.5 at melt 1. */
export function hammerDentDepthMm(melt: number): number {
  return 0.2 + 0.3 * melt;
}

function hammerWidthMm(width01: number): number {
  return lerp(HAMMER_WIDTH_MM.min, HAMMER_WIDTH_MM.max, width01);
}

/** The wider the ribbon, the bigger the bevel. */
function hammerChamferMm(width01: number): number {
  return lerp(HAMMER_CHAMFER_MM.min, HAMMER_CHAMFER_MM.max, width01);
}

/** How far the outer surface drops at axial position v: 0 on the flat top, `chamfer` at the very edge. */
function hammerChamferDrop(v: number, widthMm: number, chamferMm: number): number {
  const into = Math.abs(v) - (widthMm / 2 - chamferMm);
  return Math.min(chamferMm, Math.max(0, into));
}

/**
 * Soft dent field: a few low cosines of the ring angle (even functions, so the ring stays
 * mirror-symmetric), each lightly modulated along the width. The result is in [-1, 1] and
 * reaches 1 at the top centre.
 */
function dentNoise(theta: number, v: number): number {
  return (
    0.35 * Math.cos(2 * theta) +
    0.3 * Math.cos(3 * theta) * Math.cos(0.5 * v) +
    0.2 * Math.cos(5 * theta) * Math.cos(0.8 * v) +
    0.15 * Math.cos(8 * theta) * Math.cos(1.1 * v)
  );
}

/** Dents only (no bevel, no chips): 0 at the shallowest place, `-hammerDentDepthMm(melt)` at the deepest. */
export function hammerDentMm(theta: number, v: number, melt: number): number {
  return -hammerDentDepthMm(melt) * (0.5 + 0.5 * dentNoise(theta, v));
}

/** Micro chips: mirrored about the top, so the ring stays symmetric. */
const CHIPS = microChips(11, HAMMER_WIDTH_MM.max / 2, true);

/**
 * Wide ribbon with a bevel on both edges and soft hammered dents (0.2-0.5 mm) with a few
 * micro chips (0.1-0.2 mm) on top. Nothing is sharp: the profile corners are rounded.
 */
export const hammer: ShapeDefinition = {
  profile: "smooth",
  anchorArc: TOP_ARC,
  frame(_theta, input: ShapeInput) {
    const frame = baseFrame(input, 5);
    frame.width = hammerWidthMm(input.width01);
    frame.thickness = lerp(HAMMER_THICKNESS_MM.min, HAMMER_THICKNESS_MM.max, input.thickness01);
    return frame;
  },
  displace(theta, v, input) {
    const chamfer = hammerChamferDrop(v, hammerWidthMm(input.width01), hammerChamferMm(input.width01));
    return hammerDentMm(theta, v, input.melt) - chamfer - dentDepthAt(CHIPS, theta, v);
  },
};
