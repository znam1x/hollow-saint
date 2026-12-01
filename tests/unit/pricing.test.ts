import { describe, expect, it } from "vitest";
import { calculatePrice, calculatePriceBreakdown, PRICING } from "../../src/features/constructor/pricing";
import { PRICE_MAX_PENCE, PRICE_MIN_PENCE, RING_METALS, RING_SHAPES, isSymmetric } from "../../src/lib/constants";
import { vatPortion } from "../../src/lib/money";
import { makeConfig } from "./geometry/helpers";

const stone = (slot: number, over: Partial<{ stone: "black" | "white" | "red" | "amethyst" | "citrine" | "garnet"; cut: "round" | "cabochon"; size: number }> = {}) => ({
  slot,
  stone: "white" as const,
  cut: "round" as const,
  size: 0.5,
  ...over,
});

describe("calculatePrice", () => {
  it("costs the base £120 for a plain symmetric silver polished ring", () => {
    expect(calculatePrice(makeConfig({}))).toBe(12000);
  });

  it("adds £40 for asymmetric shapes and nothing for symmetric ones", () => {
    for (const shape of RING_SHAPES) {
      expect(calculatePrice(makeConfig({ shape }))).toBe(isSymmetric(shape) ? 12000 : 16000);
    }
  });

  it("adds the metal prices", () => {
    const expected = { silver: 12000, yellow_gold: 30000, rose_gold: 30000, white_gold: 32000, black_rhodium: 24000 };
    for (const metal of RING_METALS) expect(calculatePrice(makeConfig({ metal }))).toBe(expected[metal]);
  });

  it("adds the finish prices: polished 0, matte £20, patina £30", () => {
    expect(calculatePrice(makeConfig({ finish: "polished" }))).toBe(12000);
    expect(calculatePrice(makeConfig({ finish: "matte" }))).toBe(14000);
    expect(calculatePrice(makeConfig({ finish: "patina" }))).toBe(15000);
  });

  it("adds £25 for an engraving, but not for an empty or blank one", () => {
    expect(calculatePrice(makeConfig({ engraving: "ANNA" }))).toBe(14500);
    expect(calculatePrice(makeConfig({ engraving: "" }))).toBe(12000);
    expect(calculatePrice(makeConfig({ engraving: "   " }))).toBe(12000);
    expect(calculatePrice(makeConfig({}))).toBe(12000);
  });

  it("prices every stone type, scaled by (0.6 + 0.8 * size)", () => {
    const unit = { black: 6000, white: 6000, red: 6000, amethyst: 5000, citrine: 5000, garnet: 6000 } as const;
    for (const [type, pence] of Object.entries(unit)) {
      const t = type as keyof typeof unit;
      expect(calculatePrice(makeConfig({ stones: [stone(0, { stone: t, size: 0.5 })] }))).toBe(12000 + pence);
      expect(calculatePrice(makeConfig({ stones: [stone(0, { stone: t, size: 1 })] }))).toBe(12000 + Math.round(pence * 1.4));
      expect(calculatePrice(makeConfig({ stones: [stone(0, { stone: t, size: 0.3 })] }))).toBe(12000 + Math.round(pence * 0.84));
    }
  });

  it("adds £10 for a cabochon before the size factor", () => {
    expect(calculatePrice(makeConfig({ stones: [stone(0, { stone: "red", cut: "cabochon", size: 0.5 })] }))).toBe(
      12000 + Math.round(7000 * 1),
    );
    expect(calculatePrice(makeConfig({ stones: [stone(0, { cut: "cabochon", size: 1 })] }))).toBe(12000 + Math.round(7000 * 1.4));
  });

  it("sums several stones", () => {
    const config = makeConfig({ stones: [stone(0), stone(1, { stone: "amethyst" }), stone(2, { stone: "citrine", cut: "cabochon" })] });
    expect(calculatePrice(config)).toBe(12000 + 6000 + 5000 + 6000);
  });

  it("combines everything", () => {
    const config = makeConfig({
      shape: "molten",
      metal: "white_gold",
      finish: "patina",
      engraving: "HS",
      stones: [stone(0, { stone: "garnet", size: 1 })],
    });
    expect(calculatePrice(config)).toBe(12000 + 4000 + 20000 + 3000 + 2500 + Math.round(6000 * 1.4));
  });

  it("never goes below £120 or above £890", () => {
    expect(calculatePrice(makeConfig({}))).toBeGreaterThanOrEqual(PRICE_MIN_PENCE);
    const full = makeConfig({
      shape: "crown",
      metal: "white_gold",
      finish: "patina",
      engraving: "MAX",
      stones: [0, 1, 2, 3, 4, 5].map((slot) => stone(slot, { stone: "red", cut: "cabochon", size: 1 })),
    });
    const breakdown = calculatePriceBreakdown(full);
    expect(breakdown.rawPence).toBeGreaterThan(PRICE_MAX_PENCE);
    expect(breakdown.totalPence).toBe(PRICE_MAX_PENCE);
    expect(breakdown.clamped).toBe(true);
  });

  it("reports the VAT part of the total", () => {
    for (const config of [makeConfig({}), makeConfig({ metal: "rose_gold", engraving: "A" })]) {
      const breakdown = calculatePriceBreakdown(config);
      expect(breakdown.vatPence).toBe(vatPortion(breakdown.totalPence));
    }
    expect(calculatePriceBreakdown(makeConfig({})).vatPence).toBe(2000);
  });

  it("keeps the constants in one place", () => {
    expect(PRICING.basePence).toBe(12000);
    expect(PRICING.asymmetricShapePence).toBe(4000);
  });

  it("always returns whole pence", () => {
    for (const size of [0.3, 0.37, 0.51, 0.77, 0.99]) {
      expect(Number.isInteger(calculatePrice(makeConfig({ stones: [stone(0, { stone: "amethyst", cut: "cabochon", size })] })))).toBe(true);
    }
  });
});
