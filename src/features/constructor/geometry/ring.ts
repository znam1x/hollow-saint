import { isSymmetric } from "@/lib/constants";
import type { RingConfig } from "@/lib/schemas/ring-config";
import { seatAtRing, arcAnchors } from "./anchorSites";
import { bendOffsetMm } from "./bend";
import {
  FACET_PROFILE_POINTS,
  GEOMETRY_QUALITY,
  innerRadiusMm,
  MIN_PROFILE_WIDTH_MM,
  THICKNESS_MM,
  WIDTH_MM,
} from "./budgets";
import { flatShaded, smoothNormals } from "./mesh";
import { writeFacetedProfile, writeSuperellipse } from "./profile";
import { clamp, lerp, TWO_PI, wrapPi, type ShapeInput } from "./shapes/common";
import { SHAPE_DEFINITIONS } from "./shapes";
import type { GeometryQuality, RingAnchor, RingGeometryData } from "./types";

/** Triangles between neighbouring rings of the grid (ring index i, profile index j). */
function sideTriangles(rings: number, points: number): Uint32Array {
  const ids = new Uint32Array(rings * points * 6);
  let k = 0;
  for (let i = 0; i < rings; i++) {
    const next = (i + 1) % rings;
    for (let j = 0; j < points; j++) {
      const j2 = (j + 1) % points;
      const a = i * points + j;
      const b = i * points + j2;
      const c = next * points + j2;
      const d = next * points + j;
      ids[k++] = a;
      ids[k++] = b;
      ids[k++] = d;
      ids[k++] = b;
      ids[k++] = c;
      ids[k++] = d;
    }
  }
  return ids;
}

/** The main seat: the top of a symmetric ring, the ring angle with the highest outer side of an asymmetric one. */
function findMainSeat(
  config: RingConfig,
  grid: Float32Array,
  points: number,
  angles: Float64Array,
  outerHeight: Float64Array,
  topIndex: Int32Array,
  seatDv: Float64Array,
): RingAnchor {
  let ring = 0;
  if (!isSymmetric(config.shape)) {
    let tallest = -Infinity;
    for (const h of outerHeight) tallest = Math.max(tallest, h);
    // Among equally tall rings take the one closest to the top.
    let nearest = Infinity;
    for (let i = 0; i < outerHeight.length; i++) {
      if ((outerHeight[i] as number) < tallest - 1e-6) continue;
      const distance = Math.abs(wrapPi(angles[i] as number));
      if (distance < nearest - 1e-9) {
        nearest = distance;
        ring = i;
      }
    }
  }
  return seatAtRing(grid, points, angles, topIndex, seatDv, ring);
}

/** Pure function: same config and quality always give the same arrays. */
export function buildRingGeometry(config: RingConfig, quality: GeometryQuality): RingGeometryData {
  const shape = SHAPE_DEFINITIONS[config.shape];
  const settings = GEOMETRY_QUALITY[quality];
  const faceted = shape.profile === "faceted";
  const points = faceted ? FACET_PROFILE_POINTS : settings.profilePoints;
  const rings = faceted ? settings.facetSegments * (shape.facetDensity ?? 1) : settings.pathSegments;
  const input: ShapeInput = {
    thicknessMm: lerp(THICKNESS_MM.min, THICKNESS_MM.max, config.thickness),
    widthMm: lerp(WIDTH_MM.min, WIDTH_MM.max, config.width),
    thickness01: config.thickness,
    width01: config.width,
    melt: config.melt,
    twist: config.twist,
    asymmetry: config.asymmetry,
  };

  // The size UK sets the inner radius; the rest of the shape is built on top of it.
  const innerRadius = innerRadiusMm(config.ukSize);
  const grid = new Float32Array(rings * points * 3);
  const angles = new Float64Array(rings);
  const outerHeight = new Float64Array(rings);
  const topIndex = new Int32Array(rings);
  const seatDv = new Float64Array(rings);
  const u = new Float64Array(points);
  const v = new Float64Array(points);

  for (let i = 0; i < rings; i++) {
    const theta = (TWO_PI * i) / rings;
    angles[i] = theta;
    const frame = shape.frame(theta, input);
    frame.thickness = clamp(frame.thickness, THICKNESS_MM.min, THICKNESS_MM.max);
    frame.width = clamp(frame.width, MIN_PROFILE_WIDTH_MM, WIDTH_MM.max);
    if (faceted) writeFacetedProfile(frame, u, v);
    else writeSuperellipse(frame, u, v);

    if (shape.displace) {
      // Dents and chips fade out towards the inner side, so the inner diameter stays exact.
      let top = 0;
      for (let j = 0; j < points; j++) top = Math.max(top, u[j] as number);
      for (let j = 0; j < points; j++) {
        const weight = top > 0 ? (u[j] as number) / top : 0;
        u[j] = (u[j] as number) + weight * weight * shape.displace(theta, v[j] as number, input);
      }
    }

    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const bendZ = bendOffsetMm(theta, config.bend);
    for (let j = 0; j < points; j++) {
      const radius = innerRadius + (u[j] as number);
      const o = (i * points + j) * 3;
      grid[o] = radius * sin;
      grid[o + 1] = radius * cos;
      grid[o + 2] = (v[j] as number) + frame.shiftV + bendZ;
    }
    // Profile point 0 is the middle of the outer side: stones sit there, even when a dent
    // (hammer) makes a point next to it a little higher.
    outerHeight[i] = u[0] as number;
    topIndex[i] = 0;
    seatDv[i] = shape.seatShiftV?.(theta, input) ?? 0;
  }

  const sideIds = sideTriangles(rings, points);
  const anchor = findMainSeat(config, grid, points, angles, outerHeight, topIndex, seatDv);

  let positions: Float32Array;
  let normals: Float32Array;
  let indices: Uint32Array;
  if (faceted) {
    ({ positions, normals, indices } = flatShaded(grid, sideIds));
  } else {
    positions = grid;
    normals = smoothNormals(grid, sideIds);
    indices = sideIds;
  }

  const anchors = arcAnchors(grid, points, angles, topIndex, seatDv, shape.anchorArc);

  return {
    positions,
    normals,
    indices,
    anchor,
    anchors,
    surface: { grid, points, rings, angles, topIndex, bend: config.bend },
    stats: { vertexCount: positions.length / 3, triangleCount: indices.length / 3 },
  };
}
