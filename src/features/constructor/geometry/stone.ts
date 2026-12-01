import type { RingStone } from "@/lib/schemas/ring-config";
import { GEOMETRY_QUALITY, STONE_DIMENSIONS } from "./budgets";
import { collarHeightMm } from "./collar";
import { flatShaded } from "./mesh";
import type { GeometryQuality, StoneGeometryData } from "./types";

const TWO_PI = Math.PI * 2;

/**
 * Where a stone's base sits along the anchor normal, in mm: on top of the collar plateau,
 * plus a small offset (the round pavilion sinks into the collar, the cabochon base is hidden in it).
 */
export function stoneLiftMm(cut: RingStone["cut"], diameterMm: number): number {
  const ratio = cut === "round" ? STONE_DIMENSIONS.roundLiftRatio : STONE_DIMENSIONS.cabochonLiftRatio;
  return collarHeightMm(diameterMm) + ratio * diameterMm;
}

/**
 * A stone of the given cut and diameter. It stands on +Y with its base plane at y = 0.
 * Round: simplified brilliant (table, crown, girdle, pavilion), flat shaded, the pavilion
 * reaches below y = 0. Cabochon: a smooth half sphere with a flat base.
 */
export function buildStoneGeometry(
  cut: RingStone["cut"],
  diameterMm: number,
  quality: GeometryQuality,
): StoneGeometryData {
  return cut === "cabochon" ? buildCabochon(diameterMm, quality) : buildBrilliant(diameterMm, quality);
}

function buildCabochon(diameterMm: number, quality: GeometryQuality): StoneGeometryData {
  const slices = GEOMETRY_QUALITY[quality].stoneSegments;
  const stacks = slices / 4;
  const radius = diameterMm / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  // Dome: apex, then `stacks` rings down to the equator (y = 0).
  positions.push(0, radius, 0);
  normals.push(0, 1, 0);
  for (let i = 1; i <= stacks; i++) {
    const phi = ((Math.PI / 2) * i) / stacks;
    for (let k = 0; k < slices; k++) {
      const angle = (TWO_PI * k) / slices;
      const nx = Math.sin(phi) * Math.sin(angle);
      const ny = Math.cos(phi);
      const nz = Math.sin(phi) * Math.cos(angle);
      positions.push(radius * nx, radius * ny, radius * nz);
      normals.push(nx, ny, nz);
    }
  }
  const ring = (i: number, k: number) => 1 + (i - 1) * slices + (k % slices);
  for (let k = 0; k < slices; k++) indices.push(0, ring(1, k), ring(1, k + 1));
  for (let i = 1; i < stacks; i++) {
    for (let k = 0; k < slices; k++) {
      indices.push(ring(i, k), ring(i + 1, k), ring(i + 1, k + 1));
      indices.push(ring(i, k), ring(i + 1, k + 1), ring(i, k + 1));
    }
  }

  // Flat base with its own vertices, so the edge stays sharp.
  const baseCentre = positions.length / 3;
  positions.push(0, 0, 0);
  normals.push(0, -1, 0);
  const baseRing = baseCentre + 1;
  for (let k = 0; k < slices; k++) {
    const angle = (TWO_PI * k) / slices;
    positions.push(radius * Math.sin(angle), 0, radius * Math.cos(angle));
    normals.push(0, -1, 0);
  }
  for (let k = 0; k < slices; k++) indices.push(baseCentre, baseRing + ((k + 1) % slices), baseRing + k);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint32Array(indices),
    stats: { vertexCount: positions.length / 3, triangleCount: indices.length / 3 },
  };
}

function buildBrilliant(diameterMm: number, quality: GeometryQuality): StoneGeometryData {
  const n = GEOMETRY_QUALITY[quality].stoneSegments;
  const d = STONE_DIMENSIONS;
  const radius = diameterMm / 2;
  const tableRadius = radius * d.tableRatio;
  const girdleHeight = diameterMm * d.girdleRatio;
  const crownHeight = diameterMm * d.crownRatio;
  const culetY = -diameterMm * d.pavilionRatio;
  const topY = girdleHeight + crownHeight;
  const centreY = (topY + culetY) / 2;

  // Vertex layout: [0..n) table, [n..2n) girdle top, [2n..3n) girdle bottom, 3n culet.
  const vertices: number[] = [];
  const ring = (r: number, y: number, phase: number) => {
    for (let k = 0; k < n; k++) {
      const angle = ((k + phase) * TWO_PI) / n;
      vertices.push(r * Math.sin(angle), y, r * Math.cos(angle));
    }
  };
  ring(tableRadius, topY, 0.5);
  ring(radius, girdleHeight, 0);
  ring(radius, 0, 0);
  vertices.push(0, culetY, 0);
  const table = (k: number) => k % n;
  const girdleTop = (k: number) => n + (k % n);
  const girdleBottom = (k: number) => 2 * n + (k % n);
  const culet = 3 * n;

  const triangles: number[] = [];
  for (let k = 0; k < n; k++) {
    // Table is a fan around a centre vertex added below; crown is alternating triangles.
    triangles.push(table(k), girdleTop(k), girdleTop(k + 1));
    triangles.push(table(k), girdleTop(k + 1), table(k + 1));
    triangles.push(girdleTop(k), girdleBottom(k), girdleBottom(k + 1));
    triangles.push(girdleTop(k), girdleBottom(k + 1), girdleTop(k + 1));
    triangles.push(girdleBottom(k), culet, girdleBottom(k + 1));
  }
  const tableCentre = 3 * n + 1;
  vertices.push(0, topY, 0);
  for (let k = 0; k < n; k++) triangles.push(tableCentre, table(k + 1), table(k));

  // Make every face point away from the middle of the stone.
  for (let t = 0; t < triangles.length; t += 3) {
    const a = (triangles[t] as number) * 3;
    const b = (triangles[t + 1] as number) * 3;
    const c = (triangles[t + 2] as number) * 3;
    const ux = (vertices[b] as number) - (vertices[a] as number);
    const uy = (vertices[b + 1] as number) - (vertices[a + 1] as number);
    const uz = (vertices[b + 2] as number) - (vertices[a + 2] as number);
    const wx = (vertices[c] as number) - (vertices[a] as number);
    const wy = (vertices[c + 1] as number) - (vertices[a + 1] as number);
    const wz = (vertices[c + 2] as number) - (vertices[a + 2] as number);
    const nx = uy * wz - uz * wy;
    const ny = uz * wx - ux * wz;
    const nz = ux * wy - uy * wx;
    const mx = ((vertices[a] as number) + (vertices[b] as number) + (vertices[c] as number)) / 3;
    const my = ((vertices[a + 1] as number) + (vertices[b + 1] as number) + (vertices[c + 1] as number)) / 3 - centreY;
    const mz = ((vertices[a + 2] as number) + (vertices[b + 2] as number) + (vertices[c + 2] as number)) / 3;
    if (nx * mx + ny * my + nz * mz < 0) {
      const swap = triangles[t + 1] as number;
      triangles[t + 1] = triangles[t + 2] as number;
      triangles[t + 2] = swap;
    }
  }

  const mesh = flatShaded(vertices, triangles);
  return {
    ...mesh,
    stats: { vertexCount: mesh.positions.length / 3, triangleCount: mesh.indices.length / 3 },
  };
}
