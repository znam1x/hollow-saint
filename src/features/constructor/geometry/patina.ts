// Patina: dark hollows, light ridges. A colour factor per vertex from the geometry alone (how
// high the surface lies above the inner face and how much its normal points away from the axis).
// No textures. Pure math: no three.js, no React.

import { PATINA } from "./budgets";

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * Brightness factor (PATINA.dark..1) for every vertex of a ring mesh, as grey RGB triples.
 * - Height: the radius of the vertex between the smallest radius of the ring (inner face) and
 *   the largest radius at the same angle (outer ridge). Dents (hammer, pores) lie lower, so they
 *   come out darker than their neighbours.
 * - Normal: surfaces that face away from the axis are light, edges and inner faces are dark.
 */
export function patinaColors(positions: Float32Array, normals: Float32Array): Float32Array {
  const count = positions.length / 3;
  const bins = PATINA.angleBins;
  const binMax = new Float64Array(bins);
  const binMin = new Float64Array(bins).fill(Infinity);
  const radius = new Float64Array(count);
  const binOf = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3] as number;
    const y = positions[i * 3 + 1] as number;
    const r = Math.hypot(x, y);
    radius[i] = r;
    const angle = Math.atan2(x, y); // 0 at the top
    const bin = Math.min(bins - 1, Math.max(0, Math.floor(((angle + Math.PI) / (2 * Math.PI)) * bins)));
    binOf[i] = bin;
    if (r > (binMax[bin] as number)) binMax[bin] = r;
    if (r < (binMin[bin] as number)) binMin[bin] = r;
  }
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const bin = binOf[i] as number;
    const low = binMin[bin] as number;
    const span = (binMax[bin] as number) - low;
    const height = span > 1e-6 ? ((radius[i] as number) - low) / span : 1;
    const x = positions[i * 3] as number;
    const y = positions[i * 3 + 1] as number;
    const r = (radius[i] as number) || 1;
    const facing = ((normals[i * 3] as number) * x + (normals[i * 3 + 1] as number) * y) / r;
    const ridge = smoothstep((facing - PATINA.facingLow) / (1 - PATINA.facingLow));
    const high = smoothstep((height - PATINA.heightLow) / (1 - PATINA.heightLow));
    const light = PATINA.heightWeight * high + (1 - PATINA.heightWeight) * ridge;
    const factor = PATINA.dark + (1 - PATINA.dark) * light;
    colors[i * 3] = factor;
    colors[i * 3 + 1] = factor;
    colors[i * 3 + 2] = factor;
  }
  return colors;
}
