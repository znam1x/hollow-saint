import { describe, expect, it } from "vitest";
import {
  addLine,
  cartTotals,
  changedPrices,
  clampQuantity,
  countPieces,
  lineKey,
  makeCustomLine,
  makeReadyLine,
  removeLine,
  setLineQuantity,
  unitPrice,
} from "../../src/features/cart/logic";
import { CART_LIMITS, cartLineSchema, type CartLine } from "../../src/features/cart/schema";
import { calculatePrice } from "../../src/features/constructor/pricing";
import { vatPortion } from "../../src/lib/money";
import type { RingConfig } from "../../src/lib/schemas/ring-config";

const config = (over: Partial<RingConfig> = {}): RingConfig => ({
  shape: "band",
  thickness: 0.5,
  width: 0.5,
  twist: 0,
  melt: 0,
  bend: 0,
  asymmetry: 0.6,
  metal: "silver",
  stones: [],
  finish: "polished",
  ukSize: "M",
  ...over,
});

const ready = (slug = "meridian-band", size: RingConfig["ukSize"] = "M", quantity = 1, price = 12000) =>
  makeReadyLine(slug, size, quantity, price);

describe("cart: adding", () => {
  it("adds a new line", () => {
    const result = addLine([], ready());
    expect(result.status).toBe("added");
    expect(result.lines).toHaveLength(1);
  });

  it("merges the same ready ring with the same size and adds the quantity", () => {
    const first = addLine([], ready("a", "M", 1)).lines;
    const result = addLine(first, ready("a", "M", 2));
    expect(result.status).toBe("merged");
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.quantity).toBe(3);
  });

  it("keeps a different size or a different ring as a separate line", () => {
    let lines = addLine([], ready("a", "M")).lines;
    lines = addLine(lines, ready("a", "N")).lines;
    lines = addLine(lines, ready("b", "M")).lines;
    expect(lines).toHaveLength(3);
  });

  it("merges two identical custom rings, but not two different ones", () => {
    let lines = addLine([], makeCustomLine(config())).lines;
    lines = addLine(lines, makeCustomLine(config())).lines;
    expect(lines).toHaveLength(1);
    expect(lines[0]?.quantity).toBe(2);
    lines = addLine(lines, makeCustomLine(config({ finish: "matte" }))).lines;
    expect(lines).toHaveLength(2);
  });

  it("does not merge a custom ring with a ready one", () => {
    const lines = addLine(addLine([], ready()).lines, makeCustomLine(config())).lines;
    expect(lines).toHaveLength(2);
  });
});

describe("cart: limits", () => {
  it("allows at most 5 pieces per line and says so", () => {
    let lines: CartLine[] = addLine([], ready("a", "M", 4)).lines;
    const four = addLine(lines, ready("a", "M", 1));
    expect(four.status).toBe("merged");
    expect(four.lines[0]?.quantity).toBe(5);
    const six = addLine(four.lines, ready("a", "M", 1));
    expect(six.status).toBe("max_quantity");
    expect(six.lines[0]?.quantity).toBe(CART_LIMITS.maxQuantity);
    lines = six.lines;
    expect(countPieces(lines)).toBe(5);
  });

  it("caps a merge that would go over 5 at 5", () => {
    const result = addLine(addLine([], ready("a", "M", 3)).lines, ready("a", "M", 4));
    expect(result.status).toBe("max_quantity");
    expect(result.lines[0]?.quantity).toBe(5);
  });

  it("allows at most 20 lines", () => {
    let lines: CartLine[] = [];
    for (let i = 0; i < CART_LIMITS.maxLines; i++) {
      const result = addLine(lines, ready(`ring-${i}`));
      expect(result.status).toBe("added");
      lines = result.lines;
    }
    expect(lines).toHaveLength(20);
    const over = addLine(lines, ready("ring-extra"));
    expect(over.status).toBe("max_lines");
    expect(over.lines).toHaveLength(20);
    // An existing ring can still get more pieces when the cart is full.
    expect(addLine(lines, ready("ring-0")).status).toBe("merged");
  });

  it("clamps quantity to 1..5 and treats NaN as 1", () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(-3)).toBe(1);
    expect(clampQuantity(9)).toBe(5);
    expect(clampQuantity(2.9)).toBe(2);
    expect(clampQuantity(Number.NaN)).toBe(1);
  });

  it("does not change the input array", () => {
    const input: CartLine[] = [ready()];
    const frozen = JSON.stringify(input);
    addLine(input, ready());
    setLineQuantity(input, lineKey(ready()), 4);
    removeLine(input, lineKey(ready()));
    expect(JSON.stringify(input)).toBe(frozen);
  });
});

describe("cart: change and remove", () => {
  it("changes the quantity of one line within 1..5", () => {
    const lines = addLine(addLine([], ready("a")).lines, ready("b")).lines;
    const changed = setLineQuantity(lines, lineKey(ready("a")), 4);
    expect(changed.map((line) => line.quantity)).toEqual([4, 1]);
    expect(setLineQuantity(changed, lineKey(ready("a")), 99)[0]?.quantity).toBe(5);
    expect(setLineQuantity(changed, lineKey(ready("a")), 0)[0]?.quantity).toBe(1);
  });

  it("removes one line", () => {
    const lines = addLine(addLine([], ready("a")).lines, ready("b")).lines;
    expect(removeLine(lines, lineKey(ready("a"))).map(lineKey)).toEqual([lineKey(ready("b"))]);
  });
});

describe("cart: custom line", () => {
  it("takes the size and the price from the config", () => {
    const ring = config({ ukSize: "P", finish: "matte", engraving: "ANNA" });
    const line = makeCustomLine(ring);
    expect(line.size).toBe("P");
    expect(line.unitPricePence).toBe(calculatePrice(ring));
    expect(line.configSnapshot).toEqual(ring);
    expect(line.quantity).toBe(1);
  });

  it("passes the line schema", () => {
    expect(cartLineSchema.safeParse(makeCustomLine(config())).success).toBe(true);
    expect(cartLineSchema.safeParse(ready()).success).toBe(true);
  });

  it("rejects a bad line", () => {
    expect(cartLineSchema.safeParse({ ...ready(), quantity: 6 }).success).toBe(false);
    expect(cartLineSchema.safeParse({ ...ready(), quantity: 1.5 }).success).toBe(false);
    expect(cartLineSchema.safeParse({ ...ready(), size: "A" }).success).toBe(false);
    expect(cartLineSchema.safeParse({ ...ready(), productSlug: "Bad Slug!" }).success).toBe(false);
    expect(cartLineSchema.safeParse({ ...ready(), pricePenceSeen: -1 }).success).toBe(false);
    expect(cartLineSchema.safeParse({ kind: "other" }).success).toBe(false);
  });
});

describe("cart: totals and VAT", () => {
  it("sums price x quantity; prices already include VAT", () => {
    const lines: CartLine[] = [ready("a", "M", 2, 12000), ready("b", "M", 1, 28900)];
    const totals = cartTotals(lines);
    expect(totals.pieces).toBe(3);
    expect(totals.sumPence).toBe(2 * 12000 + 28900);
    expect(totals.totalPence).toBe(totals.sumPence);
    expect(totals.vatPence).toBe(vatPortion(totals.sumPence));
  });

  it("uses fresh database prices over the seen ones", () => {
    const lines: CartLine[] = [ready("a", "M", 2, 12000)];
    expect(cartTotals(lines, { a: 15000 }).sumPence).toBe(30000);
    expect(unitPrice(lines[0] as CartLine, { a: 15000 })).toBe(15000);
    expect(unitPrice(lines[0] as CartLine, {})).toBe(12000);
  });

  it("adds custom rings at their own price and skips unavailable ready rings", () => {
    const custom = makeCustomLine(config(), 2);
    const lines: CartLine[] = [custom, ready("gone", "M", 1, 50000)];
    expect(cartTotals(lines, {}, ["gone"]).sumPence).toBe(2 * custom.unitPricePence);
  });

  it("an empty cart is zero", () => {
    expect(cartTotals([])).toEqual({ pieces: 0, sumPence: 0, vatPence: 0, totalPence: 0 });
  });

  it("finds the ready rings whose price changed", () => {
    const lines: CartLine[] = [ready("a", "M", 1, 12000), ready("b", "M", 1, 20000), makeCustomLine(config())];
    expect(changedPrices(lines, { a: 12000, b: 21000 })).toEqual(["b"]);
    expect(changedPrices(lines, {})).toEqual([]);
  });
});
