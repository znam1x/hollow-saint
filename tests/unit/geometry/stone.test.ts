import { describe, expect, it } from "vitest";
import { GEOMETRY_QUALITY } from "../../../src/features/constructor/geometry/budgets";
import { buildStoneGeometry } from "../../../src/features/constructor/geometry/stone";
import { signedVolume } from "./helpers";

describe("buildStoneGeometry", () => {
  for (const cut of ["round", "cabochon"] as const) {
    for (const quality of ["high", "low"] as const) {
      for (const diameter of [3, 4.5, 6]) {
        it(`${cut} ${diameter} mm (${quality}): valid, closed, outward-facing, right size`, () => {
          const data = buildStoneGeometry(cut, diameter, quality);
          expect(GEOMETRY_QUALITY[quality].stoneSegments).toBeLessThanOrEqual(40);
          for (const value of data.positions) expect(Number.isFinite(value)).toBe(true);
          for (const value of data.normals) expect(Number.isFinite(value)).toBe(true);
          let maxIndex = 0;
          for (const index of data.indices) maxIndex = Math.max(maxIndex, index);
          expect(maxIndex).toBeLessThan(data.stats.vertexCount);
          expect(signedVolume(data.positions, data.indices)).toBeGreaterThan(0);

          let widest = 0;
          let lowest = 0;
          for (let v = 0; v < data.positions.length; v += 3) {
            widest = Math.max(widest, Math.hypot(data.positions[v] as number, data.positions[v + 2] as number));
            lowest = Math.min(lowest, data.positions[v + 1] as number);
          }
          expect(widest * 2).toBeCloseTo(diameter, 3);
          // A cabochon is a flat-based half sphere; a round stone has a pavilion below y = 0.
          if (cut === "cabochon") expect(lowest).toBeCloseTo(0, 6);
          else expect(lowest).toBeLessThan(-diameter * 0.3);
        });
      }
    }
  }

  it("a cabochon is as tall as its radius", () => {
    const data = buildStoneGeometry("cabochon", 5, "high");
    let top = 0;
    for (let v = 1; v < data.positions.length; v += 3) top = Math.max(top, data.positions[v] as number);
    expect(top).toBeCloseTo(2.5, 5);
  });

  it("is deterministic", () => {
    const a = buildStoneGeometry("round", 4, "high");
    const b = buildStoneGeometry("round", 4, "high");
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
  });
});
