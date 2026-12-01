import { describe, expect, it } from "vitest";
import { COLLAR } from "../../../src/features/constructor/geometry/budgets";
import { STONE_SIZE_MM } from "../../../src/lib/constants";
import type { RingStone } from "../../../src/lib/schemas/ring-config";
import { getAnchors } from "../../../src/features/constructor/geometry/anchors";
import { layoutStones } from "../../../src/features/constructor/geometry/stoneLayout";
import { makeConfig } from "./helpers";

const full = (size: number): RingStone[] =>
  Array.from({ length: 6 }, (_, slot) => ({ slot, stone: "red", cut: "round", size }));

function distance(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

describe("layoutStones", () => {
  const anchors = getAnchors(makeConfig({ shape: "band" }));

  it("turns size 0..1 into 3..6 mm", () => {
    const [small] = layoutStones([{ slot: 0, stone: "red", cut: "round", size: 0 }], anchors);
    const [large] = layoutStones([{ slot: 0, stone: "red", cut: "round", size: 1 }], anchors);
    expect(small?.diameterMm).toBe(STONE_SIZE_MM.min);
    expect(large?.diameterMm).toBe(STONE_SIZE_MM.max);
  });

  it("clamps a size outside 0..1", () => {
    const [placed] = layoutStones([{ slot: 0, stone: "red", cut: "round", size: 5 }], anchors);
    expect(placed?.diameterMm).toBe(STONE_SIZE_MM.max);
  });

  it("shrinks big neighbours so that no two collars touch, on every shape", () => {
    for (const shape of ["band", "hammer", "barrel", "cluster", "crown", "molten", "offset"] as const) {
      const seats = getAnchors(makeConfig({ shape, melt: 1, width: 1 }));
      const placed = layoutStones(full(1), seats);
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          if (!a || !b) continue;
          const footprints =
            COLLAR.footprintRatio * (a.diameterMm + b.diameterMm) + 2 * COLLAR.footprintBaseMm;
          const apart = distance(a.anchor.position, b.anchor.position);
          // At the smallest allowed size two collars may still touch; a bigger stone must have shrunk.
          const atMinimum = a.diameterMm <= STONE_SIZE_MM.min + 0.1 && b.diameterMm <= STONE_SIZE_MM.min + 0.1;
          if (!atMinimum) expect(footprints, `${shape} ${a.slot}-${b.slot}`).toBeLessThanOrEqual(apart + 0.7);
          expect(a.diameterMm).toBeGreaterThanOrEqual(STONE_SIZE_MM.min);
        }
      }
    }
  });

  it("is deterministic", () => {
    expect(layoutStones(full(1), anchors)).toEqual(layoutStones(full(1), anchors));
  });

  it("keeps small stones at their requested size", () => {
    const placed = layoutStones(full(0), anchors);
    for (const item of placed) expect(item.diameterMm).toBe(STONE_SIZE_MM.min);
  });
});
