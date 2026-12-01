import { describe, expect, it } from "vitest";
import { ASYMMETRIC_SHAPES, RING_SHAPES, SYMMETRIC_SHAPES } from "../../../src/lib/constants";
import {
  GEOMETRY_BUDGET,
  INNER_RADIUS_MM,
  THICKNESS_MM,
} from "../../../src/features/constructor/geometry/budgets";
import { buildRingGeometry } from "../../../src/features/constructor/geometry/ring";
import type { GeometryQuality } from "../../../src/features/constructor/geometry/types";
import { makeConfig, signedVolume } from "./helpers";

const QUALITIES: GeometryQuality[] = ["high", "low"];
const EXTREMES = [0, 1] as const;

function allFinite(array: Float32Array): boolean {
  for (const value of array) if (!Number.isFinite(value)) return false;
  return true;
}

describe("buildRingGeometry: validity and budgets", () => {
  for (const shape of RING_SHAPES) {
    for (const quality of QUALITIES) {
      it(`${shape} (${quality}): extreme and middle parameters give a valid mesh`, () => {
        const budget = GEOMETRY_BUDGET[quality];
        const samples: Array<[number, number, number, number]> = [[0.5, 0.5, 0.5, 0.5]];
        for (const thickness of EXTREMES)
          for (const width of EXTREMES)
            for (const melt of EXTREMES)
              for (const bend of EXTREMES) samples.push([thickness, width, melt, bend]);

        for (const [thickness, width, melt, bend] of samples) {
          const data = buildRingGeometry(makeConfig({ shape, thickness, width, melt, bend }), quality);
          const label = `${shape} ${quality} t=${thickness} w=${width} m=${melt} b=${bend}`;
          expect(allFinite(data.positions), label).toBe(true);
          expect(allFinite(data.normals), label).toBe(true);
          expect(data.normals.length, label).toBe(data.positions.length);
          expect(data.stats.vertexCount, label).toBe(data.positions.length / 3);
          expect(data.stats.triangleCount, label).toBe(data.indices.length / 3);
          expect(data.stats.vertexCount, label).toBeLessThanOrEqual(budget.maxVertices);
          expect(data.stats.triangleCount, label).toBeLessThanOrEqual(budget.maxTriangles);
          let maxIndex = 0;
          for (const index of data.indices) maxIndex = Math.max(maxIndex, index);
          expect(maxIndex, label).toBeLessThan(data.stats.vertexCount);
        }
      });
    }
  }

  it("normals are unit length", () => {
    for (const shape of RING_SHAPES) {
      const { normals } = buildRingGeometry(makeConfig({ shape, bend: 0.5, melt: 0.5 }), "high");
      for (let v = 0; v < normals.length; v += 3) {
        const length = Math.hypot(normals[v] as number, normals[v + 1] as number, normals[v + 2] as number);
        expect(Math.abs(length - 1)).toBeLessThan(1e-3);
      }
    }
  });

  it("faces point outwards (positive signed volume) for every shape", () => {
    for (const shape of RING_SHAPES) {
      for (const [bend, melt] of [[0, 0], [1, 1]] as const) {
        const { positions, indices } = buildRingGeometry(makeConfig({ shape, bend, melt }), "high");
        expect(signedVolume(positions, indices), `${shape} bend=${bend} melt=${melt}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("buildRingGeometry: dimensions", () => {
  it("keeps the inner diameter constant (17.3 mm ± 0.1) for every shape", () => {
    for (const shape of RING_SHAPES) {
      for (const [thickness, width, melt] of [
        [0.5, 0.5, 0],
        [1, 1, 1],
        [0, 0, 0.5],
      ] as const) {
        const { positions } = buildRingGeometry(makeConfig({ shape, thickness, width, melt, bend: 0 }), "high");
        let innermost = Infinity;
        for (let v = 0; v < positions.length; v += 3) {
          innermost = Math.min(innermost, Math.hypot(positions[v] as number, positions[v + 1] as number));
        }
        expect(Math.abs(innermost * 2 - INNER_RADIUS_MM * 2), `${shape}`).toBeLessThan(0.1);
      }
    }
  });

  it("changes the geometry when a parameter changes", () => {
    const a = buildRingGeometry(makeConfig({ shape: "cluster", melt: 0 }), "high");
    const b = buildRingGeometry(makeConfig({ shape: "cluster", melt: 1 }), "high");
    let different = false;
    for (let i = 0; i < a.positions.length && !different; i++) {
      different = Math.abs((a.positions[i] as number) - (b.positions[i] as number)) > 1e-3;
    }
    expect(different).toBe(true);
  });
});

describe("buildRingGeometry: determinism and anchor", () => {
  it("gives identical arrays for identical input", () => {
    for (const shape of RING_SHAPES) {
      const config = makeConfig({ shape, bend: 0.37, melt: 0.61, thickness: 0.2, width: 0.9 });
      const a = buildRingGeometry(config, "high");
      const b = buildRingGeometry(config, "high");
      expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
      expect(Array.from(a.normals)).toEqual(Array.from(b.normals));
      expect(Array.from(a.indices)).toEqual(Array.from(b.indices));
      expect(a.anchor).toEqual(b.anchor);
    }
  });

  it("puts the anchor on the top point for symmetric shapes", () => {
    for (const shape of SYMMETRIC_SHAPES) {
      const { anchor } = buildRingGeometry(makeConfig({ shape }), "high");
      expect(Math.abs(anchor.position.x)).toBeLessThan(1e-4);
      expect(Math.abs(anchor.position.z)).toBeLessThan(1e-4);
      expect(anchor.position.y).toBeGreaterThan(INNER_RADIUS_MM + 1);
      expect(anchor.normal).toEqual({ x: 0, y: 1, z: 0 });
    }
  });

  it("band anchor sits exactly at inner radius plus thickness", () => {
    const { anchor } = buildRingGeometry(makeConfig({ shape: "band", thickness: 1 }), "high");
    expect(anchor.position.y).toBeCloseTo(INNER_RADIUS_MM + THICKNESS_MM.max, 3);
  });

  it("puts the anchor of asymmetric shapes on the outer surface with a unit normal", () => {
    for (const shape of ASYMMETRIC_SHAPES) {
      const { anchor } = buildRingGeometry(makeConfig({ shape, bend: 0.5, melt: 0.5 }), "high");
      const radius = Math.hypot(anchor.position.x, anchor.position.y);
      expect(radius, shape).toBeGreaterThan(INNER_RADIUS_MM + 1);
      expect(Math.hypot(anchor.normal.x, anchor.normal.y, anchor.normal.z), shape).toBeCloseTo(1, 6);
    }
  });
});
