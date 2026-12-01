import { describe, expect, it } from "vitest";
import { buildRingGeometry } from "../../src/features/constructor/geometry/ring";
import {
  UK_REFERENCE_DIAMETER_MM,
  UK_RING_CIRCUMFERENCE_MM,
  UK_RING_INNER_DIAMETER_MM,
  UK_RING_SIZES,
} from "../../src/lib/constants";
import { makeConfig } from "./geometry/helpers";

describe("UK ring size table", () => {
  it("covers every letter H..Z, in order, once", () => {
    expect([...UK_RING_SIZES].join("")).toBe("HIJKLMNOPQRSTUVWXYZ");
    expect(Object.keys(UK_RING_INNER_DIAMETER_MM)).toHaveLength(19);
  });

  it("size M is 17.3 mm, as in stage 3", () => {
    expect(UK_RING_INNER_DIAMETER_MM.M).toBe(17.3);
    expect(UK_REFERENCE_DIAMETER_MM).toBe(17.3);
  });

  it("grows with every letter by 0.2-0.5 mm (one size = about 1.25 mm of circumference)", () => {
    for (let i = 1; i < UK_RING_SIZES.length; i++) {
      const before = UK_RING_INNER_DIAMETER_MM[UK_RING_SIZES[i - 1] as keyof typeof UK_RING_INNER_DIAMETER_MM];
      const here = UK_RING_INNER_DIAMETER_MM[UK_RING_SIZES[i] as keyof typeof UK_RING_INNER_DIAMETER_MM];
      expect(here - before, UK_RING_SIZES[i]).toBeGreaterThan(0.2);
      expect(here - before, UK_RING_SIZES[i]).toBeLessThan(0.5);
    }
  });

  it("follows the official circumference: diameter = circumference / pi + a constant", () => {
    const shift = UK_RING_INNER_DIAMETER_MM.M - UK_RING_CIRCUMFERENCE_MM.M / Math.PI;
    for (const size of UK_RING_SIZES) {
      expect(UK_RING_INNER_DIAMETER_MM[size]).toBeCloseTo(UK_RING_CIRCUMFERENCE_MM[size] / Math.PI + shift, 1);
    }
    expect(shift).toBeGreaterThan(0.5);
    expect(shift).toBeLessThan(0.7);
  });

  it("is the inner diameter of the 3D model for every size and for several shapes", () => {
    for (const shape of ["band", "facet", "barrel", "molten"] as const)
      for (const ukSize of UK_RING_SIZES) {
        const { positions } = buildRingGeometry(makeConfig({ shape, ukSize, bend: 0, melt: 0 }), "low");
        let minRadius = Infinity;
        for (let i = 0; i < positions.length; i += 3) {
          minRadius = Math.min(minRadius, Math.hypot(positions[i] as number, positions[i + 1] as number));
        }
        expect(Math.abs(2 * minRadius - UK_RING_INNER_DIAMETER_MM[ukSize]), `${shape} ${ukSize}`).toBeLessThanOrEqual(0.1);
      }
  });
});
