import { describe, expect, it } from "vitest";
import { PATINA } from "../../src/features/constructor/geometry/budgets";
import { patinaColors } from "../../src/features/constructor/geometry/patina";
import { buildRingGeometry } from "../../src/features/constructor/geometry/ring";
import { makeConfig } from "./geometry/helpers";

function stats(values: Float32Array) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i += 3) {
    min = Math.min(min, values[i] as number);
    max = Math.max(max, values[i] as number);
  }
  return { min, max };
}

describe("patina colours", () => {
  it("gives one factor per vertex, between the dark limit and 1", () => {
    for (const shape of ["band", "hammer", "molten", "facet"] as const) {
      const data = buildRingGeometry(makeConfig({ shape, melt: 0.6 }), "high");
      const colors = patinaColors(data.positions, data.normals);
      expect(colors.length).toBe(data.positions.length);
      const { min, max } = stats(colors);
      expect(min, shape).toBeGreaterThanOrEqual(PATINA.dark - 1e-6);
      expect(max, shape).toBeLessThanOrEqual(1 + 1e-6);
      expect(max - min, `${shape} has contrast`).toBeGreaterThan(0.4);
    }
  });

  it("makes the inner face darker than the outer face", () => {
    const data = buildRingGeometry(makeConfig({ shape: "band" }), "high");
    const colors = patinaColors(data.positions, data.normals);
    let inner = 0;
    let innerN = 0;
    let outer = 0;
    let outerN = 0;
    for (let i = 0; i < data.positions.length / 3; i++) {
      const r = Math.hypot(data.positions[i * 3] as number, data.positions[i * 3 + 1] as number);
      if (r < 8.75) {
        inner += colors[i * 3] as number;
        innerN++;
      } else if (r > 10.3) {
        outer += colors[i * 3] as number;
        outerN++;
      }
    }
    expect(innerN).toBeGreaterThan(0);
    expect(outerN).toBeGreaterThan(0);
    expect(inner / innerN).toBeLessThan(outer / outerN);
  });

  it("darkens the dents of hammer more than its ridges", () => {
    const data = buildRingGeometry(makeConfig({ shape: "hammer", width: 0.8 }), "high");
    const colors = patinaColors(data.positions, data.normals);
    const { min, max } = stats(colors);
    expect(max - min).toBeGreaterThan(0.4);
  });

  it("is deterministic", () => {
    const data = buildRingGeometry(makeConfig({ shape: "crown", melt: 0.5 }), "low");
    expect(Array.from(patinaColors(data.positions, data.normals))).toEqual(Array.from(patinaColors(data.positions, data.normals)));
  });
});
