import { describe, expect, it } from "vitest";
import { GEOMETRY_BUDGET, MIN_WALL_MM } from "@/features/constructor/geometry/budgets";
import { buildRingGeometry } from "@/features/constructor/geometry/ring";
import { LEGACY_SHAPE_MAP, RING_SHAPES } from "@/lib/constants";
import { ringConfigSchema } from "@/lib/schemas/ring-config";
import { makeConfig } from "./helpers";

const ASYMMETRIC = ["offset", "cluster", "crown", "molten"] as const;
const DETAILED = ["hammer", "barrel", "crown", "molten", "cluster"] as const;

/** One cross-section of the ring: all vertices that lie in one plane through the axis. */
interface Section {
  /** Angle from the top (0 .. 2 pi). */
  theta: number;
  minR: number;
  maxR: number;
  minZ: number;
  maxZ: number;
}

/**
 * Groups vertices into sections by angle. Rings are at least ~0.5 degrees apart, while the
 * vertices of one ring differ by float rounding only, so a gap of 0.2 degrees separates them.
 */
function sections(positions: Float32Array): Section[] {
  const count = positions.length / 3;
  const angle = new Float64Array(count);
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3] as number;
    const y = positions[i * 3 + 1] as number;
    angle[i] = (Math.atan2(x, y) + 2 * Math.PI) % (2 * Math.PI);
  }
  order.sort((p, q) => (angle[p] as number) - (angle[q] as number));
  const gap = (0.2 * Math.PI) / 180;
  const result: Section[] = [];
  let current: Section | null = null;
  let previous = -Infinity;
  for (const i of order) {
    const a = angle[i] as number;
    const x = positions[i * 3] as number;
    const y = positions[i * 3 + 1] as number;
    const z = positions[i * 3 + 2] as number;
    const r = Math.hypot(x, y);
    if (current === null || a - previous > gap) {
      current = { theta: a, minR: r, maxR: r, minZ: z, maxZ: z };
      result.push(current);
    } else {
      current.minR = Math.min(current.minR, r);
      current.maxR = Math.max(current.maxR, r);
      current.minZ = Math.min(current.minZ, z);
      current.maxZ = Math.max(current.maxZ, z);
    }
    previous = a;
  }
  return result;
}

/** Smallest radial wall (outer minus inner) over all sections. */
function minWall(positions: Float32Array): number {
  let wall = Infinity;
  for (const section of sections(positions)) wall = Math.min(wall, section.maxR - section.minR);
  return wall;
}

function maxIndex(indices: Uint32Array): number {
  let max = 0;
  for (const index of indices) if (index > max) max = index;
  return max;
}

/** Share of vertices that have no mirror partner (x -> -x) within `tolerance` mm. */
function mirrorUnmatched(positions: Float32Array, tolerance: number): number {
  const cell = tolerance;
  const key = (x: number, y: number, z: number) =>
    `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const grid = new Map<string, number[]>();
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
    for (let dx = -1; dx <= 1 && !found; dx++)
      for (let dy = -1; dy <= 1 && !found; dy++)
        for (let dz = -1; dz <= 1 && !found; dz++) {
          const bucket = grid.get(key(mx + dx * cell, my + dy * cell, mz + dz * cell));
          if (!bucket) continue;
          for (const j of bucket) {
            const d = Math.hypot(
              (positions[j * 3] as number) - mx,
              (positions[j * 3 + 1] as number) - my,
              (positions[j * 3 + 2] as number) - mz,
            );
            if (d <= tolerance) {
              found = true;
              break;
            }
          }
        }
    if (!found) unmatched++;
  }
  return unmatched / count;
}

interface SideStats {
  thickness: number;
  width: number;
  thicknessAmplitude: number;
  widthAmplitude: number;
  peaks: number;
}

/** Side A is the angles (0, pi), side B is (pi, 2 pi). Peaks: local maxima of the wall. */
function sideStats(list: readonly Section[]): SideStats {
  const wall = list.map((s) => s.maxR - s.minR);
  const width = list.map((s) => s.maxZ - s.minZ);
  const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
  const amplitude = (values: number[]) => (values.length ? Math.max(...values) - Math.min(...values) : 0);
  const floor = wall.length ? Math.min(...wall) : 0;
  let peaks = 0;
  for (let i = 1; i < wall.length - 1; i++) {
    if ((wall[i] as number) > (wall[i - 1] as number) && (wall[i] as number) >= (wall[i + 1] as number) && (wall[i] as number) > floor + 0.3)
      peaks++;
  }
  return {
    thickness: mean(wall),
    width: mean(width),
    thicknessAmplitude: amplitude(wall),
    widthAmplitude: amplitude(width),
    peaks,
  };
}

/** The largest relative difference between the two sides over all the measures above. */
function sideDifference(positions: Float32Array): { value: number; a: SideStats; b: SideStats } {
  const all = sections(positions);
  const a = sideStats(all.filter((s) => s.theta < Math.PI));
  const b = sideStats(all.filter((s) => s.theta >= Math.PI));
  const rel = (p: number, q: number) => (Math.max(p, q) === 0 ? 0 : Math.abs(p - q) / Math.max(p, q));
  const value = Math.max(
    rel(a.thickness, b.thickness),
    rel(a.width, b.width),
    rel(a.thicknessAmplitude, b.thicknessAmplitude),
    rel(a.widthAmplitude, b.widthAmplitude),
    rel(a.peaks, b.peaks),
  );
  return { value, a, b };
}

describe("all ten shapes: valid mesh, budgets, determinism", () => {
  for (const shape of RING_SHAPES) {
    it(`${shape}: no NaN, valid indices, within budget, deterministic (asymmetry 0 and 1)`, () => {
      for (const asymmetry of [0, 1]) {
        for (const quality of ["low", "high"] as const) {
          const config = makeConfig({ shape, melt: 0.7, bend: 0.4, asymmetry, twist: 0.5 });
          const a = buildRingGeometry(config, quality);
          const b = buildRingGeometry(config, quality);
          expect(a.positions.every(Number.isFinite)).toBe(true);
          expect(a.normals.every(Number.isFinite)).toBe(true);
          const vertexCount = a.positions.length / 3;
          expect(maxIndex(a.indices)).toBeLessThan(vertexCount);
          const budget = GEOMETRY_BUDGET[quality];
          expect(vertexCount).toBeLessThanOrEqual(budget.maxVertices);
          expect(a.indices.length / 3).toBeLessThanOrEqual(budget.maxTriangles);
          expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
          expect(Array.from(a.indices)).toEqual(Array.from(b.indices));
        }
      }
    });
  }
});

describe("legacy shapes migrate to one of the ten", () => {
  const expected: Record<string, string> = {
    lace: "cluster",
    twin: "band",
    stack: "band",
    braid: "band",
    melt: "cluster",
    pool: "cluster",
    twist: "offset",
    gap: "offset",
    bubble: "cluster",
    branch: "cluster",
  };
  for (const [legacy, shape] of Object.entries(expected)) {
    it(`${legacy} -> ${shape}`, () => {
      expect(LEGACY_SHAPE_MAP[legacy as keyof typeof LEGACY_SHAPE_MAP]).toBe(shape);
      const result = ringConfigSchema.safeParse({ ...makeConfig({}), shape: legacy });
      expect(result.success && result.data.shape).toBe(shape);
    });
  }
});

describe("molten: wall of at least 1.4 mm everywhere", () => {
  it("holds on a melt x bend x thickness grid with step 0.1", () => {
    let worst = Infinity;
    for (let m = 0; m <= 10; m++)
      for (let bnd = 0; bnd <= 10; bnd++)
        for (let th = 0; th <= 10; th++) {
          const config = makeConfig({ shape: "molten", melt: m / 10, bend: bnd / 10, thickness: th / 10, width: 0.5, asymmetry: 0.6 });
          worst = Math.min(worst, minWall(buildRingGeometry(config, "low").positions));
        }
    expect(worst).toBeGreaterThanOrEqual(MIN_WALL_MM - 1e-3);
  }, 600_000);
});

describe("wall with details is at least 1.4 mm", () => {
  for (const shape of DETAILED) {
    it(shape, () => {
      for (const melt of [0, 0.5, 1])
        for (const thickness of [0, 0.5, 1])
          for (const width of [0, 1])
            for (const asymmetry of [0, 1]) {
              const config = makeConfig({ shape, melt, thickness, width, bend: 0.5, asymmetry, twist: 1 });
              const wall = minWall(buildRingGeometry(config, "low").positions);
              expect(wall, JSON.stringify({ shape, melt, thickness, width, asymmetry })).toBeGreaterThanOrEqual(MIN_WALL_MM - 1e-3);
            }
    });
  }
});

describe("asymmetry", () => {
  for (const shape of ASYMMETRIC) {
    it(`${shape}: mirror deviation is within 0.5 mm at asymmetry 0 (bend 0)`, () => {
      const { positions } = buildRingGeometry(makeConfig({ shape, asymmetry: 0, bend: 0, melt: 0.5, twist: 0.5 }), "low");
      expect(mirrorUnmatched(positions, 0.5)).toBeLessThanOrEqual(0.001);
    });

    it(`${shape}: the two sides differ by at least 30% at asymmetry 1`, () => {
      const { positions } = buildRingGeometry(makeConfig({ shape, asymmetry: 1, bend: 0, melt: 0.5, twist: 0.5 }), "high");
      const { value, a, b } = sideDifference(positions);
      expect(value, JSON.stringify({ a, b })).toBeGreaterThanOrEqual(0.3);
    });
  }
});

describe("bend", () => {
  for (const shape of RING_SHAPES) {
    it(`${shape}: bend 1 keeps the inner diameter within 0.8 mm`, () => {
      const flat = buildRingGeometry(makeConfig({ shape, bend: 0, asymmetry: 0.6 }), "low").positions;
      const bent = buildRingGeometry(makeConfig({ shape, bend: 1, asymmetry: 0.6 }), "low").positions;
      const inner = (p: Float32Array) => Math.min(...sections(p).map((s) => s.minR));
      expect(Math.abs(2 * inner(bent) - 2 * inner(flat))).toBeLessThanOrEqual(0.8);
    });
  }
});