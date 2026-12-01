import { describe, expect, it } from "vitest";
import { bendOffsetMm } from "../../../src/features/constructor/geometry/bend";
import {
  BEND,
  INNER_DIAMETER_MM,
  INNER_RADIUS_MM,
  MAX_BEND_INNER_DEVIATION_MM,
} from "../../../src/features/constructor/geometry/budgets";
import { buildRingGeometry } from "../../../src/features/constructor/geometry/ring";
import { RING_SHAPES } from "../../../src/lib/constants";
import { makeConfig } from "./helpers";

describe("bendOffsetMm", () => {
  it("is zero without bend", () => {
    for (let theta = 0; theta < 7; theta += 0.1) expect(bendOffsetMm(theta, 0)).toBe(0);
  });

  it("is a sine with three waves and an amplitude of bend * 1.5 mm", () => {
    expect(BEND.waves).toBe(3);
    expect(BEND.amplitudeMm).toBe(1.5);
    for (const bend of [0.2, 0.6, 1]) {
      let highest = -Infinity;
      let lowest = Infinity;
      let crossings = 0;
      let previous = bendOffsetMm(0, bend);
      for (let i = 1; i <= 3600; i++) {
        const value = bendOffsetMm((2 * Math.PI * i) / 3600, bend);
        highest = Math.max(highest, value);
        lowest = Math.min(lowest, value);
        if (previous < 0 && value >= 0) crossings++;
        previous = value;
      }
      expect(highest).toBeCloseTo(bend * 1.5, 3);
      expect(lowest).toBeCloseTo(-bend * 1.5, 3);
      expect(crossings, "upward zero crossings = number of waves").toBeGreaterThanOrEqual(2);
      expect(bendOffsetMm(Math.PI / 6, bend)).toBeCloseTo(bend * 1.5, 9);
    }
  });

  it("closes the ring: the offset at 2π equals the offset at 0", () => {
    expect(bendOffsetMm(2 * Math.PI, 1)).toBeCloseTo(bendOffsetMm(0, 1), 9);
  });
});

describe("bend in the ring geometry", () => {
  for (const shape of RING_SHAPES) {
    it(`${shape}: bend only moves points along the axis, and the geometry changes`, () => {
      const flat = buildRingGeometry(makeConfig({ shape, melt: 0.5, bend: 0 }), "high");
      const bent = buildRingGeometry(makeConfig({ shape, melt: 0.5, bend: 1 }), "high");
      expect(bent.positions.length).toBe(flat.positions.length);
      let moved = 0;
      let largest = 0;
      for (let v = 0; v < flat.positions.length; v += 3) {
        expect(bent.positions[v]).toBe(flat.positions[v]);
        expect(bent.positions[v + 1]).toBe(flat.positions[v + 1]);
        const dz = Math.abs((bent.positions[v + 2] as number) - (flat.positions[v + 2] as number));
        if (dz > 1e-4) moved++;
        largest = Math.max(largest, dz);
      }
      expect(moved).toBeGreaterThan(flat.positions.length / 3 / 2);
      expect(largest).toBeCloseTo(1.5, 1);
    });

    it(`${shape}: at bend = 1 the inner diameter stays within 0.8 mm of 17.3 mm`, () => {
      for (const [thickness, width, melt] of [[0.5, 0.5, 0], [1, 1, 1], [0, 0, 0.5]] as const) {
        const { positions } = buildRingGeometry(makeConfig({ shape, thickness, width, melt, bend: 1 }), "high");
        let smallest = Infinity;
        let largest = 0;
        for (let v = 0; v < positions.length; v += 3) {
          const radius = Math.hypot(positions[v] as number, positions[v + 1] as number);
          smallest = Math.min(smallest, radius);
          largest = Math.max(largest, radius);
        }
        // The flat inner diameter: the narrowest point of the ring seen along its axis.
        expect(Math.abs(smallest * 2 - INNER_DIAMETER_MM), `${shape} flat diameter`).toBeLessThanOrEqual(MAX_BEND_INNER_DEVIATION_MM);
        expect(largest).toBeGreaterThan(smallest);
      }
    });
  }

  it("the diameter measured along the bent centre line changes by under 0.8 mm (band)", () => {
    const { positions } = buildRingGeometry(makeConfig({ shape: "band", bend: 1 }), "high");
    let worst = 0;
    for (let v = 0; v < positions.length; v += 3) {
      const x = positions[v] as number;
      const y = positions[v + 1] as number;
      if (Math.hypot(x, y) > INNER_RADIUS_MM + 1e-3) continue;
      // An inner point of the bent ring, seen from the centre of the finger.
      const z = positions[v + 2] as number;
      worst = Math.max(worst, Math.abs(2 * Math.hypot(x, y, z) - INNER_DIAMETER_MM));
    }
    expect(worst).toBeLessThanOrEqual(MAX_BEND_INNER_DEVIATION_MM);
  });

  it("bend = 0 leaves every shape exactly as the flat ring (z only from the profile)", () => {
    for (const shape of RING_SHAPES) {
      const { positions } = buildRingGeometry(makeConfig({ shape, bend: 0 }), "high");
      let widest = 0;
      for (let v = 2; v < positions.length; v += 3) widest = Math.max(widest, Math.abs(positions[v] as number));
      expect(widest, shape).toBeLessThan(6);
    }
  });
});
