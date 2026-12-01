import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_RING_CONFIG, useConstructorStore } from "../../src/features/constructor/store";

const state = () => useConstructorStore.getState();

describe("constructor store", () => {
  beforeEach(() => state().reset());

  it("starts with the default config and no engraving", () => {
    expect(state().config).toEqual(DEFAULT_RING_CONFIG);
    expect(state().config.engraving).toBeUndefined();
    expect(state().config.shape).toBe("band");
    expect(state().config.ukSize).toBe("M");
  });

  it("setParam clamps values into 0..1", () => {
    state().setParam("bend", 1.7);
    expect(state().config.bend).toBe(1);
    state().setParam("melt", -3);
    expect(state().config.melt).toBe(0);
    state().setParam("width", 0.25);
    expect(state().config.width).toBe(0.25);
  });

  it("setBend clamps into 0..1 and ignores NaN", () => {
    state().setBend(0.6);
    expect(state().config.bend).toBe(0.6);
    state().setBend(-2);
    expect(state().config.bend).toBe(0);
    state().setBend(7);
    expect(state().config.bend).toBe(1);
    state().setBend(Number.NaN);
    expect(state().config.bend).toBe(1);
  });

  it("setParam ignores NaN and Infinity-like garbage without breaking the state", () => {
    state().setParam("thickness", Number.NaN);
    expect(state().config.thickness).toBe(0.5);
    state().setParam("thickness", Number.POSITIVE_INFINITY);
    expect(state().config.thickness).toBe(0.5);
  });

  it("setShape and setMetal change the state", () => {
    state().setShape("barrel");
    state().setMetal("rose_gold");
    expect(state().config.shape).toBe("barrel");
    expect(state().config.metal).toBe("rose_gold");
  });

  it("keeps the previous config when a value does not pass the schema", () => {
    // @ts-expect-error: deliberately passing an invalid shape to test validation
    state().setShape("asym");
    expect(state().config.shape).toBe("band");
  });

  it("tracks dragging", () => {
    state().setDragging(true);
    expect(state().dragging).toBe(true);
  });

  it("reset restores the defaults", () => {
    state().setShape("crown");
    state().setMetal("black_rhodium");
    state().addStone("white", "round");
    state().setParam("melt", 0.9);
    state().setDragging(true);
    state().reset();
    expect(state().config).toEqual(DEFAULT_RING_CONFIG);
    expect(state().dragging).toBe(false);
  });

  describe("stones", () => {
    it("addStone fills the first free slot and stops at 6", () => {
      for (let i = 0; i < 8; i++) state().addStone("red", "round");
      expect(state().config.stones.map((item) => item.slot)).toEqual([0, 1, 2, 3, 4, 5]);
    });

    it("removeStone frees the slot, and the next stone takes it", () => {
      state().addStone("red", "round");
      state().addStone("white", "cabochon");
      state().addStone("black", "round");
      state().removeStone(1);
      expect(state().config.stones.map((item) => item.slot)).toEqual([0, 2]);
      state().addStone("citrine", "round");
      expect(state().config.stones.find((item) => item.stone === "citrine")?.slot).toBe(1);
    });

    it("setStoneProps changes one stone and clamps the size", () => {
      for (let i = 0; i < 3; i++) state().addStone("red", "round");
      state().setStoneProps(2, { size: 1.5 });
      expect(state().config.stones.find((item) => item.slot === 2)?.size).toBe(1);
      state().setStoneProps(2, { size: -4 });
      // Stage 4: the minimum stone size is 0.3 (3 mm), not 0.
      expect(state().config.stones.find((item) => item.slot === 2)?.size).toBe(0.3);
      state().setStoneProps(1, { stone: "garnet", cut: "cabochon" });
      expect(state().config.stones.find((item) => item.slot === 1)).toEqual({
        slot: 1,
        stone: "garnet",
        cut: "cabochon",
        size: 0.5,
      });
      expect(state().config.stones.find((item) => item.slot === 0)?.stone).toBe("red");
    });

    it("setStoneProps ignores NaN and an empty slot without breaking the state", () => {
      state().addStone("red", "round");
      state().setStoneProps(0, { size: Number.NaN });
      expect(state().config.stones[0]?.size).toBe(0.5);
      state().setStoneProps(4, { size: 1 });
      expect(state().config.stones).toHaveLength(1);
    });

    it("rejects an invalid stone type and keeps the previous state", () => {
      state().addStone("red", "round");
      // @ts-expect-error: deliberately passing an invalid stone type to test validation
      state().setStoneProps(0, { stone: "ruby" });
      expect(state().config.stones[0]?.stone).toBe("red");
    });

    it("clearStones removes everything", () => {
      state().addStone("red", "round");
      state().addStone("white", "round");
      state().clearStones();
      expect(state().config.stones).toEqual([]);
    });

    it("keeps the stones when the shape changes", () => {
      state().setShape("barrel");
      for (let i = 0; i < 3; i++) state().addStone("red", "round");
      state().setShape("cluster");
      expect(state().config.stones).toHaveLength(3);
    });
  });
});
