// Cast collar under a stone. Pure math: no three.js, no React.
//
// The collar is a skin laid over the ribbon: a polar patch around the seat whose vertices are
// points of the real ribbon surface (sampled from the ring grid, so it follows the profile,
// the bend and the dents), pushed out along the surface normal by a weight that depends on
// the distance from the seat. The weight is 1 on a flat plateau under the stone and falls to
// 0 at the rim with zero slope (smootherstep), so the skin meets the ribbon tangentially: no
// visible seam and no sharp edge. The rim lies a hair under the ribbon, so it never z-fights.
// The stone stands on the plateau and overlaps the sloping edge of the collar a little.

import { COLLAR, COLLAR_SEGMENTS } from "./budgets";
import { bendOffsetMm } from "./bend";
import { smoothNormals } from "./mesh";
import type { GeometryQuality, MeshData, RingAnchor, RingSurface, Vec3 } from "./types";

const TWO_PI = Math.PI * 2;

/** Radius of the collar footprint for a stone of this diameter (mm). */
export function collarFootprintMm(diameterMm: number): number {
  return COLLAR.footprintRatio * diameterMm + COLLAR.footprintBaseMm;
}

/** Height of the collar plateau above the ribbon (mm). */
export function collarHeightMm(diameterMm: number): number {
  return COLLAR.heightRatio * diameterMm + COLLAR.heightBaseMm;
}

interface CollarGeometryData extends MeshData {
  stats: { vertexCount: number; triangleCount: number };
  /** The ribbon surface point under the middle of the collar. */
  center: Vec3;
  heightMm: number;
}

/** The upper part of one profile: axial positions (ascending) and distances from the ring axis. */
interface Polyline {
  z: number[];
  r: number[];
}

function ringPolyline(surface: RingSurface, ring: number, cache: Map<number, Polyline>): Polyline {
  const cached = cache.get(ring);
  if (cached) return cached;
  const { grid, points } = surface;
  const read = (j: number) => {
    const o = (ring * points + j) * 3;
    return { r: Math.hypot(grid[o] as number, grid[o + 1] as number), z: grid[o + 2] as number };
  };
  const top = surface.topIndex[ring] as number;
  const topPoint = read(top);
  let lowest = Infinity;
  for (let j = 0; j < points; j++) lowest = Math.min(lowest, read(j).r);
  // Only the upper half of the profile's height counts as "top of the ribbon".
  const limit = topPoint.r - 0.5 * (topPoint.r - lowest);

  const right: Array<{ r: number; z: number }> = [];
  let previous = topPoint.z;
  for (let step = 1, j = top; step < points / 2; step++) {
    j = (j + 1) % points;
    const p = read(j);
    if (p.z <= previous || p.r < limit) break;
    right.push(p);
    previous = p.z;
  }
  const left: Array<{ r: number; z: number }> = [];
  previous = topPoint.z;
  for (let step = 1, j = top; step < points / 2; step++) {
    j = (j + points - 1) % points;
    const p = read(j);
    if (p.z >= previous || p.r < limit) break;
    left.push(p);
    previous = p.z;
  }
  const ordered = [...left.reverse(), topPoint, ...right];
  const polyline = { z: ordered.map((p) => p.z), r: ordered.map((p) => p.r) };
  cache.set(ring, polyline);
  return polyline;
}

function sampleRadius(line: Polyline, z: number): { r: number; z: number } {
  const last = line.z.length - 1;
  if (z <= (line.z[0] as number)) return { r: line.r[0] as number, z: line.z[0] as number };
  if (z >= (line.z[last] as number)) return { r: line.r[last] as number, z: line.z[last] as number };
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((line.z[mid] as number) <= z) lo = mid;
    else hi = mid;
  }
  const span = (line.z[hi] as number) - (line.z[lo] as number);
  const t = span > 0 ? (z - (line.z[lo] as number)) / span : 0;
  return {
    r: (line.r[lo] as number) + t * ((line.r[hi] as number) - (line.r[lo] as number)),
    z,
  };
}

/** A point of the outer surface at ring angle `theta` and ring-local axial position `vLocal`. */
function surfacePoint(
  surface: RingSurface,
  cache: Map<number, Polyline>,
  theta: number,
  vLocal: number,
): [number, number, number] {
  const { rings, angles } = surface;
  const position = ((((theta % TWO_PI) + TWO_PI) % TWO_PI) * rings) / TWO_PI;
  const a = Math.floor(position) % rings;
  const b = (a + 1) % rings;
  const f = position - Math.floor(position);
  const at = (ring: number) => {
    const angle = angles[ring] as number;
    const hit = sampleRadius(ringPolyline(surface, ring, cache), vLocal + bendOffsetMm(angle, surface.bend));
    return [hit.r * Math.sin(angle), hit.r * Math.cos(angle), hit.z] as const;
  };
  const pa = at(a);
  const pb = at(b);
  return [pa[0] + f * (pb[0] - pa[0]), pa[1] + f * (pb[1] - pa[1]), pa[2] + f * (pb[2] - pa[2])];
}

function smootherstep(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (6 * t - 15) + 10);
}

/** Collar height at distance share `t` (0 at the seat, 1 at the rim): plateau, then a smooth fall. */
function lift(t: number, heightMm: number): number {
  const fall = 1 - smootherstep((t - COLLAR.plateau) / (1 - COLLAR.plateau));
  return heightMm * fall - COLLAR.rimSinkMm;
}

/**
 * Collar for a stone of the given diameter on `anchor`. The footprint is an ellipse: the full
 * radius along the ring, and no wider across than the free top of the ribbon.
 */
export function buildCollarGeometry(
  surface: RingSurface,
  anchor: RingAnchor,
  diameterMm: number,
  quality: GeometryQuality,
): CollarGeometryData {
  const { around, rings } = COLLAR_SEGMENTS[quality];
  const cache = new Map<number, Polyline>();
  const theta0 = Math.atan2(anchor.position.x, anchor.position.y);
  const radius0 = Math.hypot(anchor.position.x, anchor.position.y);
  const vLocal0 = anchor.position.z - bendOffsetMm(theta0, surface.bend);
  const heightMm = collarHeightMm(diameterMm);
  const footprint = collarFootprintMm(diameterMm);

  // Width across the ribbon: stay inside the free top of the profile at the seat.
  const seatRing = Math.round(((((theta0 % TWO_PI) + TWO_PI) % TWO_PI) * surface.rings) / TWO_PI) % surface.rings;
  const line = ringPolyline(surface, seatRing, cache);
  const bend = bendOffsetMm(surface.angles[seatRing] as number, surface.bend);
  const room = Math.min(vLocal0 - ((line.z[0] as number) - bend), (line.z[line.z.length - 1] as number) - bend - vLocal0);
  const across = Math.max(COLLAR.minHalfWidthMm, Math.min(footprint, COLLAR.edgeMargin * Math.max(0, room)));

  const count = 1 + around * rings;
  const base = new Float32Array(count * 3);
  const put = (index: number, p: readonly [number, number, number]) => {
    base[index * 3] = p[0];
    base[index * 3 + 1] = p[1];
    base[index * 3 + 2] = p[2];
  };
  const centre = surfacePoint(surface, cache, theta0, vLocal0);
  put(0, centre);
  for (let m = 1; m <= rings; m++) {
    const t = m / rings;
    for (let k = 0; k < around; k++) {
      const phi = (TWO_PI * k) / around;
      const s = footprint * t * Math.cos(phi);
      const w = across * t * Math.sin(phi);
      put(1 + (m - 1) * around + k, surfacePoint(surface, cache, theta0 + s / radius0, vLocal0 + w));
    }
  }

  const indices = new Uint32Array((around + (rings - 1) * around * 2) * 3);
  let n = 0;
  for (let k = 0; k < around; k++) {
    indices[n++] = 0;
    indices[n++] = 1 + k;
    indices[n++] = 1 + ((k + 1) % around);
  }
  for (let m = 1; m < rings; m++) {
    for (let k = 0; k < around; k++) {
      const k2 = (k + 1) % around;
      const a = 1 + (m - 1) * around + k;
      const b = 1 + (m - 1) * around + k2;
      const c = 1 + m * around + k2;
      const d = 1 + m * around + k;
      indices[n++] = a;
      indices[n++] = d;
      indices[n++] = b;
      indices[n++] = b;
      indices[n++] = d;
      indices[n++] = c;
    }
  }

  // Normals of the flat skin tell which way is "out"; make the triangles face the anchor normal.
  let normals = smoothNormals(base, indices);
  const facing =
    (normals[0] as number) * anchor.normal.x + (normals[1] as number) * anchor.normal.y + (normals[2] as number) * anchor.normal.z;
  if (facing < 0) {
    for (let t = 0; t < indices.length; t += 3) {
      const second = indices[t + 1] as number;
      indices[t + 1] = indices[t + 2] as number;
      indices[t + 2] = second;
    }
    normals = smoothNormals(base, indices);
  }

  const positions = new Float32Array(base.length);
  for (let i = 0; i < count; i++) {
    const t = i === 0 ? 0 : Math.floor((i - 1) / around + 1) / rings;
    const push = lift(t, heightMm);
    for (let c = 0; c < 3; c++) {
      positions[i * 3 + c] = (base[i * 3 + c] as number) + (normals[i * 3 + c] as number) * push;
    }
  }
  return {
    positions,
    normals: smoothNormals(positions, indices),
    indices,
    stats: { vertexCount: count, triangleCount: indices.length / 3 },
    center: { x: centre[0], y: centre[1], z: centre[2] },
    heightMm,
  };
}

