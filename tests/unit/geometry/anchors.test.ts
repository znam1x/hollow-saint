import { describe, expect, it } from "vitest";
import { MAX_STONES, RING_SHAPES } from "../../../src/lib/constants";
import { getAnchors } from "../../../src/features/constructor/geometry/anchors";
import { INNER_RADIUS_MM } from "../../../src/features/constructor/geometry/budgets";
import { makeConfig } from "./helpers";

describe("getAnchors", () => {
  for (const shape of RING_SHAPES) {
    it(`${shape}: every slot has a seat on the outer side, with a unit normal`, () => {
      for (const [thickness, width, melt, bend] of [
        [0.5, 0.5, 0, 0],
        [0, 0, 0.5, 0.5],
        [1, 1, 1, 1],
      ] as const) {
        const config = makeConfig({ shape, thickness, width, melt, bend });
        const anchors = getAnchors(config, "high");
        expect(anchors, `${shape} melt=${melt}`).toHaveLength(MAX_STONES);
        for (const anchor of anchors) {
          const { x, y, z } = anchor.position;
          expect(Number.isFinite(x + y + z)).toBe(true);
          expect(Math.hypot(x, y), shape).toBeGreaterThan(INNER_RADIUS_MM + 0.5);
          expect(Math.hypot(anchor.normal.x, anchor.normal.y, anchor.normal.z)).toBeCloseTo(1, 6);
        }
      }
    });

    it(`${shape}: seats of one ring are apart from each other`, () => {
      const anchors = getAnchors(makeConfig({ shape, melt: 0.5 }), "high");
      for (let i = 0; i < anchors.length; i++) {
        for (let j = i + 1; j < anchors.length; j++) {
          const a = anchors[i];
          const b = anchors[j];
          if (!a || !b) continue;
          const distance = Math.hypot(
            a.position.x - b.position.x,
            a.position.y - b.position.y,
            a.position.z - b.position.z,
          );
          expect(distance, `${shape} ${i}-${j}`).toBeGreaterThan(2);
        }
      }
    });
  }

  it("the first seat of a symmetric shape is on the top", () => {
    const [first] = getAnchors(makeConfig({ shape: "band" }));
    expect(Math.abs(first?.position.x ?? 1)).toBeLessThan(0.05);
  });
});
