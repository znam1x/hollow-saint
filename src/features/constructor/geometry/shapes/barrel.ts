import { INNER_RADIUS_MM } from "../budgets";
import { baseFrame, lerp, steppedCount, TOP_ARC, TWO_PI, type ShapeDefinition, type ShapeInput } from "./common";
import { dentDepthAt, microChips } from "./detail";

export const BARREL_WIDTH_MM = { min: 7, max: 10 } as const;
// Chips go up to 0.6 mm and micro chips to 0.2 mm: the wall stays above 1.4 mm only from 2.3 mm up.
const BARREL_THICKNESS_MM = { min: 2.3, max: 3.2 } as const;
export const BARREL_CHIP_DEPTH_MM = { min: 0.3, max: 0.6 } as const;
/** The corners between faces are rounded over this angle (radians): about 0.1 mm of arc. */
const EDGE_ROUNDING_RAD = 0.012;

function barrelThicknessMm(input: ShapeInput): number {
  return lerp(BARREL_THICKNESS_MM.min, BARREL_THICKNESS_MM.max, input.thickness01);
}

/** 12 to 16 faces; melt sets how many. */
export function barrelFacetCount(melt: number): number {
  return steppedCount(melt, 12, 16);
}

// Depth and tilt of the cutting planes, by distance from the top (index m = min(k, N - k)).
// Fixed tables instead of a random generator: the same ring always gives the same faces.
const CHIP_FRACTION = [0.8, 0.1, 0.55, 0.25, 1, 0.4, 0.7, 0.05, 0.9] as const;
const PLANE_TILT = [0, 0.05, -0.04, 0.06, -0.05, 0.04, -0.06, 0.05, -0.03] as const;

interface CuttingPlane {
  /** Direction of the plane normal in the ring plane. */
  angle: number;
  /** Distance of the plane from the ring axis. */
  distance: number;
}

/**
 * Planes that chip the outer circle. Plane k and plane N - k are mirror images, so the ring
 * is symmetric about the vertical plane. Plane 0 faces straight up.
 */
export function barrelPlanes(outerRadiusMm: number, melt: number): CuttingPlane[] {
  const count = barrelFacetCount(melt);
  const planes: CuttingPlane[] = [];
  for (let k = 0; k < count; k++) {
    const m = Math.min(k, count - k);
    const mirrored = k !== 0 && k * 2 !== count;
    const sign = k * 2 < count ? 1 : -1;
    const chip = lerp(BARREL_CHIP_DEPTH_MM.min, BARREL_CHIP_DEPTH_MM.max, CHIP_FRACTION[m] as number);
    planes.push({
      angle: (TWO_PI * k) / count + (mirrored ? sign * (PLANE_TILT[m] as number) : 0),
      distance: outerRadiusMm - chip,
    });
  }
  return planes;
}

/** Outer radius after chipping: the smallest of the circle and every plane that faces this way. */
export function barrelCutRadius(theta: number, planes: readonly CuttingPlane[], outerRadiusMm: number): number {
  let radius = outerRadiusMm;
  for (const plane of planes) {
    const c = Math.cos(theta - plane.angle);
    if (c > 0.2) radius = Math.min(radius, plane.distance / c);
  }
  return radius;
}

// The displacement depends on the ring angle only, and the builder asks for it once per
// profile point, so the last answer is kept.
let cacheKey = "";
let cachePlanes: CuttingPlane[] = [];
let cacheTheta = Number.NaN;
let cacheValue = 0;

function chipAt(theta: number, input: ShapeInput): number {
  const outer = INNER_RADIUS_MM + barrelThicknessMm(input);
  const key = `${outer}:${barrelFacetCount(input.melt)}`;
  if (key !== cacheKey) {
    cacheKey = key;
    cachePlanes = barrelPlanes(outer, input.melt);
    cacheTheta = Number.NaN;
  }
  if (theta !== cacheTheta) {
    cacheTheta = theta;
    // Three samples (1/4, 1/2, 1/4) round the creases between faces; the kernel is even, so the
    // ring stays symmetric, and a flat face keeps its exact depth.
    const at = (t: number) => barrelCutRadius(t, cachePlanes, outer);
    cacheValue = 0.25 * at(theta - EDGE_ROUNDING_RAD) + 0.5 * at(theta) + 0.25 * at(theta + EDGE_ROUNDING_RAD) - outer;
  }
  return cacheValue;
}

const CHIPS = microChips(23, BARREL_WIDTH_MM.max / 2, true);

/**
 * Wide barrel with 12-16 uneven flat chips on the outside. The inside is smooth: chips fade
 * out towards the inner surface. At bend = 0 the ring is mirror-symmetric.
 */
export const barrel: ShapeDefinition = {
  profile: "smooth",
  anchorArc: TOP_ARC,
  frame(_theta, input) {
    const frame = baseFrame(input, 2.6);
    frame.width = lerp(BARREL_WIDTH_MM.min, BARREL_WIDTH_MM.max, input.width01);
    frame.thickness = lerp(BARREL_THICKNESS_MM.min, BARREL_THICKNESS_MM.max, input.thickness01);
    return frame;
  },
  displace(theta, v, input) {
    return chipAt(theta, input) - dentDepthAt(CHIPS, theta, v);
  },
};
