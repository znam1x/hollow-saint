import { describe, expect, it } from "vitest";
import { makeCustomLine, makeReadyLine } from "../../src/features/cart/logic";
import { CART_LIMITS } from "../../src/features/cart/schema";
import { parseStoredCart } from "../../src/features/cart/storage";
import { calculatePrice } from "../../src/features/constructor/pricing";
import type { RingConfig } from "../../src/lib/schemas/ring-config";

const ring: RingConfig = {
  shape: "molten",
  thickness: 0.5,
  width: 0.5,
  twist: 0.2,
  melt: 0.4,
  bend: 0,
  asymmetry: 0.6,
  metal: "rose_gold",
  stones: [{ slot: 0, stone: "garnet", cut: "cabochon", size: 0.6 }],
  finish: "patina",
  engraving: "ANNA",
  ukSize: "O",
};

const wrap = (lines: unknown): string => JSON.stringify({ state: { lines }, version: 0 });

describe("cart storage: reading localStorage", () => {
  it("reads nothing as an empty cart", () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart("")).toEqual([]);
  });

  it("round-trips valid lines", () => {
    const lines = [makeReadyLine("meridian-band", "M", 2, 12000), makeCustomLine(ring, 3)];
    expect(parseStoredCart(wrap(lines))).toEqual(lines);
  });

  it("survives broken JSON, wrong shapes and wrong types without throwing", () => {
    for (const raw of ["{", "not json", "null", "42", "[]", '"x"', '{"state":null}', '{"state":{"lines":"x"}}', '{"state":{"lines":{}}}']) {
      expect(parseStoredCart(raw), raw).toEqual([]);
    }
  });

  it("drops only the bad lines and keeps the good ones", () => {
    const good = makeReadyLine("a", "M", 1, 100);
    const raw = wrap([good, { kind: "ready", productSlug: "x", size: "A", quantity: 1, pricePenceSeen: 1 }, "junk", null, { kind: "custom" }, { ...good, quantity: 99 }]);
    expect(parseStoredCart(raw)).toEqual([good]);
  });

  it("drops a custom line with an invalid config", () => {
    const bad = { ...makeCustomLine(ring), configSnapshot: { ...ring, shape: "teapot" } };
    expect(parseStoredCart(wrap([bad]))).toEqual([]);
  });

  it("migrates an old shape inside a stored custom ring (signet becomes band)", () => {
    const stored = { ...makeCustomLine(ring), configSnapshot: { ...ring, shape: "signet" } };
    const lines = parseStoredCart(wrap([stored]));
    expect(lines).toHaveLength(1);
    const line = lines[0];
    expect(line?.kind === "custom" && line.configSnapshot.shape).toBe("band");
  });

  it("recomputes the price and the size of a custom line from its config (a hand-edited price does not survive)", () => {
    const tampered = { ...makeCustomLine(ring), unitPricePence: 1, size: "H" };
    const [line] = parseStoredCart(wrap([tampered]));
    expect(line?.kind).toBe("custom");
    if (line?.kind === "custom") {
      expect(line.unitPricePence).toBe(calculatePrice(ring));
      expect(line.size).toBe("O");
    }
  });

  it("removes duplicates and keeps at most 20 lines", () => {
    const one = makeReadyLine("a", "M", 1, 100);
    expect(parseStoredCart(wrap([one, one]))).toHaveLength(1);
    const many = Array.from({ length: 30 }, (_, i) => makeReadyLine(`ring-${i}`, "M", 1, 100));
    expect(parseStoredCart(wrap(many))).toHaveLength(CART_LIMITS.maxLines);
  });

  it("refuses an absurdly large value", () => {
    expect(parseStoredCart("x".repeat(600_000))).toEqual([]);
  });
});
