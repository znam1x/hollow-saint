// Surface details: micro chips, pores and ribbon relief. Pure math, deterministic.
//
// A detail is a smooth dent (1 - x^2)^2 of a given radius and depth. Its radius of curvature at
// the bottom is radius^2 / (4 * depth); every detail below keeps that at 0.1 mm or more, so
// nothing needs more than polishing. The details are scattered by a hash, not at random: the
// same ring always gets the same ones. Where dents overlap, the deeper one wins (they never add
// up), so the depth limits hold everywhere.

import { DETAILS, INNER_RADIUS_MM } from "../budgets";
import { clamp, lerp, smoothstep, wrapPi } from "./common";

/** Integer hash to [0, 1). */
function hash01(index: number, salt: number): number {
  let h = (Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

interface Dent {
  theta: number;
  /** Axial position (mm). */
  v: number;
  /** Radius of the footprint (mm). */
  radiusMm: number;
  /** Depth (mm). */
  depthMm: number;
}

/** Reference radius for turning an angle into millimetres along the ring. */
const REFERENCE_RADIUS_MM = INNER_RADIUS_MM + 1.5;

interface ScatterOptions {
  count: number;
  salt: number;
  radiusMm: readonly [number, number];
  /** Depths are drawn between these two (mm). */
  depthMm: readonly [number, number];
  /** Dents lie in |v| <= halfWidthMm. */
  halfWidthMm: number;
  /** Add the mirror image (theta -> -theta) of every dent: the field is even in theta. */
  mirrored: boolean;
}

/** Dents scattered unevenly: the angle is skewed so they bunch up in some places. */
function scatterDents(options: ScatterOptions): Dent[] {
  const dents: Dent[] = [];
  for (let k = 0; k < options.count; k++) {
    const skew = hash01(k, options.salt) ** 1.4;
    const radiusMm = lerp(options.radiusMm[0], options.radiusMm[1], hash01(k, options.salt + 1));
    // A dent never gets deeper than its footprint allows: curvature radius >= 0.1 mm.
    const depthCap = (radiusMm * radiusMm) / (4 * DETAILS.minCurvatureRadiusMm);
    const depthMm = Math.min(lerp(options.depthMm[0], options.depthMm[1], hash01(k, options.salt + 2)), depthCap);
    const dent: Dent = {
      theta: skew * Math.PI * (options.mirrored ? 1 : 2),
      v: lerp(-options.halfWidthMm, options.halfWidthMm, hash01(k, options.salt + 3)),
      radiusMm,
      depthMm,
    };
    dents.push(dent);
    if (options.mirrored) dents.push({ ...dent, theta: -dent.theta });
  }
  return dents;
}

/** Depth (mm, 0 or more) of the deepest dent at (theta, v). */
export function dentDepthAt(dents: readonly Dent[], theta: number, v: number): number {
  let depth = 0;
  for (const dent of dents) {
    const along = wrapPi(theta - dent.theta) * REFERENCE_RADIUS_MM;
    if (Math.abs(along) >= dent.radiusMm) continue;
    const across = v - dent.v;
    const x2 = (along * along + across * across) / (dent.radiusMm * dent.radiusMm);
    if (x2 >= 1) continue;
    const shape = (1 - x2) * (1 - x2);
    depth = Math.max(depth, dent.depthMm * shape);
  }
  return depth;
}

// --- Micro chips (hammer, barrel, crown) ---------------------------------------------------

const CHIP_COUNT = 14;
const CHIP_RADIUS_MM = [0.9, 1.6] as const;

export function microChips(salt: number, halfWidthMm: number, mirrored: boolean): Dent[] {
  return scatterDents({
    count: CHIP_COUNT,
    salt,
    radiusMm: CHIP_RADIUS_MM,
    depthMm: [DETAILS.chipDepthMm.min, DETAILS.chipDepthMm.max],
    halfWidthMm,
    mirrored,
  });
}

// --- Pores (molten, cluster) ---------------------------------------------------------------

const PORE_COUNT = 36;
const PORE_RADIUS_MM = [0.5, 0.95] as const;

/** Deepest pore at this melt: nothing below melt 0.4, then 0.1 mm growing to 0.3 mm at melt 1. */
function poreMaxDepthMm(melt: number): number {
  if (melt < DETAILS.poreMinMelt) return 0;
  const t = clamp((melt - DETAILS.poreMinMelt) / (1 - DETAILS.poreMinMelt), 0, 1);
  return lerp(DETAILS.poreDepthMm.min, DETAILS.poreDepthMm.max, smoothstep(t));
}

const poreCache = new Map<string, Dent[]>();

export function pores(salt: number, halfWidthMm: number, melt: number): Dent[] {
  const max = poreMaxDepthMm(melt);
  if (max === 0) return [];
  const key = `${salt}:${halfWidthMm.toFixed(2)}:${max.toFixed(3)}`;
  const cached = poreCache.get(key);
  if (cached) return cached;
  const dents = scatterDents({
    count: PORE_COUNT,
    salt,
    radiusMm: PORE_RADIUS_MM,
    depthMm: [DETAILS.poreDepthMm.min, Math.max(DETAILS.poreDepthMm.min, max)],
    halfWidthMm,
    mirrored: false,
  });
  if (poreCache.size > 64) poreCache.clear();
  poreCache.set(key, dents);
  return dents;
}
