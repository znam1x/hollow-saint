import { describe, expect, it } from "vitest";
import { ASYMMETRIC_SHAPES, SYMMETRIC_SHAPES } from "../../../src/lib/constants";
import { buildRingGeometry } from "../../../src/features/constructor/geometry/ring";
import { makeConfig, mirrorMismatch } from "./helpers";

const ASYMMETRY_THRESHOLD = 0.05;
/** These shapes build melt from even functions of the ring angle, so they stay symmetric at any melt. */
const EVEN_IN_MELT: readonly string[] = ["hammer", "barrel"];

describe("mirror symmetry about the vertical plane (x -> -x)", () => {
  for (const shape of SYMMETRIC_SHAPES) {
    it(`${shape} is symmetric at bend = 0 and melt = 0${EVEN_IN_MELT.includes(shape) ? " (and at other melt values)" : ""}`, () => {
      for (const melt of EVEN_IN_MELT.includes(shape) ? [0, 0.6, 1] : [0]) {
        for (const [thickness, width] of [[0.5, 0.5], [1, 1], [0, 0.2]] as const) {
          const { positions } = buildRingGeometry(makeConfig({ shape, thickness, width, melt, bend: 0 }), "high");
          expect(mirrorMismatch(positions, 1e-3), `${shape} t=${thickness} w=${width} m=${melt}`).toBe(0);
        }
      }
    });
  }

  for (const shape of ASYMMETRIC_SHAPES) {
    it(`${shape} is measurably asymmetric (melt = 0.5)`, () => {
      const { positions } = buildRingGeometry(makeConfig({ shape, melt: 0.5 }), "high");
      expect(mirrorMismatch(positions, 1e-3)).toBeGreaterThan(ASYMMETRY_THRESHOLD);
    });
  }
});
