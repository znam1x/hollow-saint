import { THICKNESS_MM, WIDTH_MM } from "../../../src/features/constructor/geometry/budgets";
import type { ShapeInput } from "../../../src/features/constructor/geometry/shapes/common";
import type { RingConfig } from "../../../src/lib/schemas/ring-config";

export const BASE_CONFIG: RingConfig = {
  shape: "band",
  thickness: 0.5,
  width: 0.5,
  twist: 0,
  melt: 0,
  bend: 0,
  asymmetry: 0.6,
  metal: "silver",
  stones: [],
  finish: "polished",
  ukSize: "M",
};

export function makeConfig(overrides: Partial<RingConfig>): RingConfig {
  return { ...BASE_CONFIG, ...overrides };
}

/** Signed volume of a closed triangle mesh: positive when the faces point outwards. */
export function signedVolume(positions: Float32Array, indices: Uint32Array): number {
  let volume = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const a = (indices[t] as number) * 3;
    const b = (indices[t + 1] as number) * 3;
    const c = (indices[t + 2] as number) * 3;
    const ax = positions[a] as number;
    const ay = positions[a + 1] as number;
    const az = positions[a + 2] as number;
    const bx = positions[b] as number;
    const by = positions[b + 1] as number;
    const bz = positions[b + 2] as number;
    const cx = positions[c] as number;
    const cy = positions[c + 1] as number;
    const cz = positions[c + 2] as number;
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

/** Fraction of vertices that have no partner within `tolerance` after mirroring x -> -x. */
export function mirrorMismatch(positions: Float32Array, tolerance: number): number {
  const cell = 0.1;
  const key = (x: number, y: number, z: number) =>
    ((Math.floor(x / cell) + 4000) * 8009 + (Math.floor(y / cell) + 4000)) * 8009 + (Math.floor(z / cell) + 4000);
  const grid = new Map<number, number[]>();
  const count = positions.length / 3;
  for (let i = 0; i < count; i++) {
    const k = key(positions[i * 3] as number, positions[i * 3 + 1] as number, positions[i * 3 + 2] as number);
    const bucket = grid.get(k);
    if (bucket) bucket.push(i);
    else grid.set(k, [i]);
  }
  let unmatched = 0;
  for (let i = 0; i < count; i++) {
    const mx = -(positions[i * 3] as number);
    const my = positions[i * 3 + 1] as number;
    const mz = positions[i * 3 + 2] as number;
    let found = false;
    for (let dx = -1; dx <= 1 && !found; dx++) {
      for (let dy = -1; dy <= 1 && !found; dy++) {
        for (let dz = -1; dz <= 1 && !found; dz++) {
          const bucket = grid.get(key(mx + dx * cell, my + dy * cell, mz + dz * cell));
          if (!bucket) continue;
          for (const j of bucket) {
            const distance = Math.hypot(
              (positions[j * 3] as number) - mx,
              (positions[j * 3 + 1] as number) - my,
              (positions[j * 3 + 2] as number) - mz,
            );
            if (distance <= tolerance) {
              found = true;
              break;
            }
          }
        }
      }
    }
    if (!found) unmatched++;
  }
  return unmatched / count;
}

/** The input a shape gets from a config, as ring.ts builds it. */
export function shapeInput(thickness01: number, width01: number, melt: number, asymmetry = 0.6): ShapeInput {
  return {
    thicknessMm: THICKNESS_MM.min + (THICKNESS_MM.max - THICKNESS_MM.min) * thickness01,
    widthMm: WIDTH_MM.min + (WIDTH_MM.max - WIDTH_MM.min) * width01,
    thickness01,
    width01,
    melt,
    twist: 0,
    asymmetry,
  };
}

/** Number of strict local maxima of a periodic series (a flat top counts once). */
export function countPeaks(values: readonly number[]): number {
  const n = values.length;
  let peaks = 0;
  for (let i = 0; i < n; i++) {
    const before = values[(i + n - 1) % n] as number;
    const here = values[i] as number;
    const after = values[(i + 1) % n] as number;
    if (here > before + 1e-9 && here >= after) peaks++;
  }
  return peaks;
}
