// Engraving relief on the INNER side of the ring: raised pixels of a 5x7 bitmap font, centred
// at the bottom of the ring (angle pi), following the bend and the axial shift of the ring.
// Pure math: no three.js, no React. Deterministic.

import { ENGRAVING } from "./budgets";
import { engravingPixels, GLYPH_ROWS } from "./engravingFont";
import { flatShaded } from "./mesh";
import type { MeshData, RingSurface } from "./types";

interface EngravingResult {
  /** The relief mesh, or null when there is no text or the inner face is too narrow. */
  mesh: MeshData | null;
  /** Pixel size in mm (0 when nothing was built). */
  pixelMm: number;
  /** Why nothing was built. */
  reason?: "empty" | "too_narrow";
}

interface InnerBand {
  /** Smallest radius of the ring at the inner side. */
  radius: number;
  /** Centre and width of the inner face along the axis. */
  centre: number;
  width: number;
}

/** The part of one cross-section that lies within `tolerance` of the smallest radius. */
function innerBand(surface: RingSurface, ring: number, tolerance: number): InnerBand {
  const { grid, points } = surface;
  const radius = (j: number) => Math.hypot(grid[(ring * points + j) * 3] as number, grid[(ring * points + j) * 3 + 1] as number);
  const z = (j: number) => grid[(ring * points + j) * 3 + 2] as number;
  let min = Infinity;
  for (let j = 0; j < points; j++) min = Math.min(min, radius(j));
  const limit = min + tolerance;
  let lo = Infinity;
  let hi = -Infinity;
  for (let j = 0; j < points; j++) {
    const k = (j + 1) % points;
    const ra = radius(j);
    const rb = radius(k);
    const inA = ra <= limit;
    const inB = rb <= limit;
    if (inA) {
      lo = Math.min(lo, z(j));
      hi = Math.max(hi, z(j));
    }
    if (inA !== inB) {
      // The segment leaves the band: take the point where it crosses the limit.
      const t = (limit - ra) / (rb - ra);
      const zc = z(j) + (z(k) - z(j)) * t;
      lo = Math.min(lo, zc);
      hi = Math.max(hi, zc);
    }
  }
  if (!Number.isFinite(lo)) return { radius: min, centre: 0, width: 0 };
  return { radius: min, centre: (lo + hi) / 2, width: hi - lo };
}

/** Appends a box (five faces, no back) as flat quads to the arrays. */
function pushBox(
  out: number[],
  theta0: number,
  theta1: number,
  z0: number,
  z1: number,
  rBase: number,
  rTop: number,
): void {
  const p = (theta: number, r: number, z: number): [number, number, number] => [r * Math.sin(theta), r * Math.cos(theta), z];
  const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  // Top (towards the axis), then the four walls. Winding is fixed up by the caller's normals.
  quad(p(theta0, rTop, z0), p(theta1, rTop, z0), p(theta1, rTop, z1), p(theta0, rTop, z1));
  quad(p(theta0, rBase, z0), p(theta1, rBase, z0), p(theta1, rTop, z0), p(theta0, rTop, z0));
  quad(p(theta1, rBase, z1), p(theta0, rBase, z1), p(theta0, rTop, z1), p(theta1, rTop, z1));
  quad(p(theta0, rBase, z1), p(theta0, rBase, z0), p(theta0, rTop, z0), p(theta0, rTop, z1));
  quad(p(theta1, rBase, z0), p(theta1, rBase, z1), p(theta1, rTop, z1), p(theta1, rTop, z0));
}

/**
 * Builds the relief. The pixel size is the smaller of the preferred size, the size that fits
 * the narrowest inner face under the text (text height = 7 pixels, at most 80% of the face) and
 * the size that keeps the text within a share of the circumference.
 */
export function buildEngravingMesh(surface: RingSurface, text: string): EngravingResult {
  const { pixels, columns } = engravingPixels(text);
  if (columns === 0 || pixels.length === 0) return { mesh: null, pixelMm: 0, reason: "empty" };

  const { rings } = surface;
  const bottom = Math.round(rings / 2) % rings;
  const reference = innerBand(surface, bottom, ENGRAVING.faceToleranceMm);
  const radius = reference.radius;

  // Preferred size, limited by the arc (a share of the inner circumference).
  let pixelMm: number = ENGRAVING.pixelMm;
  pixelMm = Math.min(pixelMm, (ENGRAVING.maxArcShare * 2 * Math.PI * radius) / columns);

  // Find the narrowest face along the text and shrink the pixel to fit it.
  const halfAngle = ((columns * pixelMm) / 2 / radius) * 1.05;
  const bands = new Map<number, InnerBand>();
  const bandAt = (ring: number): InnerBand => {
    const known = bands.get(ring);
    if (known) return known;
    const created = innerBand(surface, ring, ENGRAVING.faceToleranceMm);
    bands.set(ring, created);
    return created;
  };
  const ringAt = (theta: number): number => ((Math.round((theta / (2 * Math.PI)) * rings) % rings) + rings) % rings;
  let narrowest = Infinity;
  const steps = Math.max(8, Math.ceil(columns));
  for (let s = 0; s <= steps; s++) {
    const theta = Math.PI - halfAngle + (2 * halfAngle * s) / steps;
    narrowest = Math.min(narrowest, bandAt(ringAt(theta)).width);
  }
  pixelMm = Math.min(pixelMm, (ENGRAVING.faceShare * narrowest) / GLYPH_ROWS);
  if (pixelMm < ENGRAVING.minPixelMm) return { mesh: null, pixelMm: 0, reason: "too_narrow" };

  const rBase = radius + ENGRAVING.sinkMm;
  const rTop = radius - ENGRAVING.reliefMm;
  const out: number[] = [];
  const half = (columns * pixelMm) / 2;
  for (const [column, row] of pixels) {
    // Left to right along the text as seen from inside the ring; angle grows against the arc length.
    const s0 = -half + column * pixelMm;
    const s1 = s0 + pixelMm * ENGRAVING.fill;
    const theta0 = Math.PI - s0 / radius;
    const theta1 = Math.PI - s1 / radius;
    const centre = bandAt(ringAt((theta0 + theta1) / 2)).centre;
    const top = centre + (GLYPH_ROWS / 2 - row) * pixelMm;
    pushBox(out, theta0, theta1, top - pixelMm * ENGRAVING.fill, top, rBase, rTop);
  }
  const grid = new Float32Array(out);
  const indices = new Uint32Array(grid.length / 3);
  for (let i = 0; i < indices.length; i++) indices[i] = i;
  // flatShaded expects a grid and triangle ids: the triangle soup is already unrolled.
  const mesh = flatShaded(grid, indices);
  return { mesh, pixelMm };
}
