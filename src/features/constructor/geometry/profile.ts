import { FACET_PROFILE_POINTS } from "./budgets";

/** Cross-section of the ring in (u, v): u is radial height above the inner surface, v is axial. */
export interface ProfileFrame {
  thickness: number;
  width: number;
  /** Superellipse exponent: 2 is an ellipse, larger values give squarer corners. */
  exponent: number;
  /** Faceted profile: bevel size as a fraction of the thickness (default 0.3). */
  bevel?: number;
}

const TWO_PI = Math.PI * 2;

function signedPow(x: number, exponent: number): number {
  return Math.sign(x) * Math.abs(x) ** exponent;
}

interface ProfileTable {
  /** signedPow(cos φ, power) and signedPow(sin φ, power) for every sample. */
  c: Float64Array;
  s: Float64Array;
}

// Tables depend only on the sample count and the exponent, so they are memoized. The cache is
// bounded; a hit and a miss give identical numbers, so the output stays deterministic.
const TABLE_CACHE_LIMIT = 256;
const tables = new Map<string, ProfileTable>();

function profileTable(count: number, power: number): ProfileTable {
  const key = `${count}:${power}`;
  const cached = tables.get(key);
  if (cached) return cached;
  const c = new Float64Array(count);
  const s = new Float64Array(count);
  for (let j = 0; j < count; j++) {
    const phi = (TWO_PI * j) / count;
    c[j] = signedPow(Math.cos(phi), power);
    s[j] = signedPow(Math.sin(phi), power);
  }
  if (tables.size >= TABLE_CACHE_LIMIT) tables.clear();
  const table = { c, s };
  tables.set(key, table);
  return table;
}

/** Lowers the profile so its lowest point is u = 0 (the inner surface). */
function finishProfile(u: Float64Array): void {
  let lowest = Infinity;
  for (let j = 0; j < u.length; j++) lowest = Math.min(lowest, u[j] as number);
  for (let j = 0; j < u.length; j++) u[j] = (u[j] as number) - lowest;
}

/**
 * Rounded profile. Sample 0 is the outer centre point (v = 0); samples run counter-clockwise
 * in the (u, v) plane, and sample j + count / 2 is the point opposite to sample j.
 */
export function writeSuperellipse(frame: ProfileFrame, u: Float64Array, v: Float64Array): void {
  const count = u.length;
  const power = 2 / frame.exponent;
  const halfThickness = frame.thickness / 2;
  const halfWidth = frame.width / 2;
  const table = profileTable(count, power);
  for (let j = 0; j < count; j++) {
    const c = table.c[j] as number;
    const vv = halfWidth * (table.s[j] as number);
    u[j] = halfThickness * (1 + c);
    v[j] = vv;
  }
  finishProfile(u);
}

/**
 * Flat-sided profile for the facet shape: a chamfered rectangle with 10 points
 * (outer centre, four corners per half, inner centre). Point j + 5 is opposite to point j.
 */
export function writeFacetedProfile(frame: ProfileFrame, u: Float64Array, v: Float64Array): void {
  if (u.length !== FACET_PROFILE_POINTS) {
    throw new RangeError(`Faceted profile needs ${FACET_PROFILE_POINTS} points`);
  }
  const t = frame.thickness;
  const halfWidth = frame.width / 2;
  const bevel = Math.min((frame.bevel ?? 0.3) * t, 0.5 * halfWidth);
  const flat = halfWidth - bevel;
  const points: ReadonlyArray<readonly [number, number]> = [
    [t, 0],
    [t, flat],
    [t - bevel, halfWidth],
    [bevel, halfWidth],
    [0, flat],
    [0, 0],
    [0, -flat],
    [bevel, -halfWidth],
    [t - bevel, -halfWidth],
    [t, -flat],
  ];
  points.forEach(([pu, pv], j) => {
    u[j] = pu;
    v[j] = pv;
  });
  finishProfile(u);
}
