import { DETAILS, GEOMETRY_QUALITY, INNER_RADIUS_MM, MIN_WALL_MM } from "../budgets";
import { baseFrame, lerp, steppedCount, TOP_ARC, TWO_PI, type ShapeDefinition, type ShapeInput } from "./common";
import { dentDepthAt, microChips } from "./detail";

/** Samples around the ring. The faceted grid has facetSegments * CROWN_DENSITY rings. */
const CROWN_DENSITY = 5;
export const CROWN_SEGMENTS = GEOMETRY_QUALITY.high.facetSegments * CROWN_DENSITY;
/** Teeth may rise this share of the ring width above the base band. */
const CROWN_MAX_HEIGHT_RATIO = 0.4;
/** Face slope range, in degrees. The teeth use a narrower range inside it. */
export const CROWN_SLOPE_DEG = { min: 25, max: 40 } as const;

/** 7 to 9 teeth; melt sets how many. */
export function crownToothCount(melt: number): number {
  return steppedCount(melt, 7, 9);
}

// Per-tooth tables (index = tooth number): height share, face slope in degrees, and a shift
// of the tooth centre in grid steps. Fixed numbers: the same ring always gives the same teeth.
// At asymmetry 0 every tooth has the same height share and slope, and the teeth are evenly
// spaced (mirror-symmetric). At asymmetry 1 the tables below apply: three tall teeth on one
// side (1, 2, 3), the rest falling from high to low around the ring.
const EVEN_SHARE = 0.75;
const EVEN_SLOPE_DEG = 32;
const HEIGHT_SHARE = [0.65, 1, 0.95, 0.9, 0.55, 0.45, 0.4, 0.35, 0.3] as const;
const SLOPE_DEG = [30, 36, 28, 34, 29, 37, 32, 27, 35] as const;
const CENTRE_SHIFT = [0, 1, -1, 0, 1, -1, 0, 1, 0] as const;
/** The wall under the chips: 1.4 mm plus the deepest micro chip. */
export const CROWN_MIN_THICKNESS_MM = MIN_WALL_MM + DETAILS.chipDepthMm.max;
/** Smallest flat gap between two teeth, in grid steps. */
const MIN_GAP_STEPS = 2;

interface CrownTooth {
  /** Grid index of the tip. */
  centre: number;
  /** Steps from the tip to the foot on each side. */
  halfSteps: number;
  heightMm: number;
  slopeDeg: number;
}

/** Ring width split: the base band, and the room for teeth on top of it (together: the width). */
export function crownBandMm(widthMm: number): { baseMm: number; maxToothMm: number } {
  return { baseMm: widthMm * (1 - CROWN_MAX_HEIGHT_RATIO), maxToothMm: widthMm * CROWN_MAX_HEIGHT_RATIO };
}

/**
 * Teeth of the upper edge. A tooth is a triangle: both faces rise `halfSteps` grid steps to
 * the tip. The step count is chosen so that the face slope is exactly the tooth's slope
 * (measured at the middle of the profile); teeth never touch, a flat gap lies between them.
 */
export function crownTeeth(input: ShapeInput): CrownTooth[] {
  const count = crownToothCount(input.melt);
  const { maxToothMm } = crownBandMm(input.widthMm);
  const stepMm = (TWO_PI / CROWN_SEGMENTS) * (INNER_RADIUS_MM + input.thicknessMm / 2);
  const centres = Array.from(
    { length: count },
    (_, j) => Math.round((j * CROWN_SEGMENTS) / count) + Math.round(input.asymmetry * (CENTRE_SHIFT[j] as number)),
  );
  return centres.map((centre, j) => {
    const before = centres[(j + count - 1) % count] as number;
    const after = centres[(j + 1) % count] as number;
    const nearest = Math.min(
      (centre - before + CROWN_SEGMENTS) % CROWN_SEGMENTS,
      (after - centre + CROWN_SEGMENTS) % CROWN_SEGMENTS,
    );
    const slopeDeg = lerp(EVEN_SLOPE_DEG, SLOPE_DEG[j] as number, input.asymmetry);
    const rise = stepMm * Math.tan((slopeDeg * Math.PI) / 180);
    const fits = Math.floor((nearest - MIN_GAP_STEPS) / 2);
    const allowed = Math.max(1, Math.min(fits, Math.floor(maxToothMm / rise)));
    const share = lerp(EVEN_SHARE, HEIGHT_SHARE[j] as number, input.asymmetry);
    const halfSteps = Math.max(1, Math.round(share * allowed));
    return { centre, halfSteps, heightMm: halfSteps * rise, slopeDeg };
  });
}

let cacheKey = "";
let cacheEdge = new Float64Array(CROWN_SEGMENTS);

/** Height of the teeth above the base band at every grid step. */
function crownEdge(input: ShapeInput): Float64Array {
  const key = `${input.widthMm}:${input.thicknessMm}:${crownToothCount(input.melt)}:${input.asymmetry}`;
  if (key === cacheKey) return cacheEdge;
  const edge = new Float64Array(CROWN_SEGMENTS);
  for (const tooth of crownTeeth(input)) {
    for (let d = -tooth.halfSteps; d <= tooth.halfSteps; d++) {
      const index = (((tooth.centre + d) % CROWN_SEGMENTS) + CROWN_SEGMENTS) % CROWN_SEGMENTS;
      edge[index] = tooth.heightMm * (1 - Math.abs(d) / tooth.halfSteps);
    }
  }
  cacheKey = key;
  cacheEdge = edge;
  return edge;
}

function edgeHeight(theta: number, input: ShapeInput): number {
  const index = (((Math.round((theta * CROWN_SEGMENTS) / TWO_PI) % CROWN_SEGMENTS) + CROWN_SEGMENTS) % CROWN_SEGMENTS);
  return crownEdge(input)[index] as number;
}

const CHIPS = microChips(31, 5, false);

/**
 * Crown: a flat faceted band whose one edge carries 7-9 teeth of different heights and
 * slopes, with flat gaps between them. The teeth rise along the ring axis (the band keeps
 * its outer radius), so nothing sticks out of the outer surface.
 */
export const crown: ShapeDefinition = {
  profile: "faceted",
  facetDensity: CROWN_DENSITY,
  anchorArc: TOP_ARC,
  frame(theta, input) {
    const height = edgeHeight(theta, input);
    const frame = baseFrame(input, 4);
    frame.thickness = Math.max(CROWN_MIN_THICKNESS_MM, input.thicknessMm);
    frame.width = crownBandMm(input.widthMm).baseMm + height;
    frame.shiftV = height / 2;
    return frame;
  },
  // Micro chips (0.1-0.2 mm) on the outside; the faces are otherwise flat.
  displace(theta, v) {
    return -dentDepthAt(CHIPS, theta, v);
  },
  // The stones sit in the middle of the base band, not in the middle of band plus tooth.
  seatShiftV(theta, input) {
    return -edgeHeight(theta, input) / 2;
  },
};
