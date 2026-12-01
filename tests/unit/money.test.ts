import { describe, expect, it } from "vitest";
import { formatPrice, vatPortion } from "../../src/lib/money";

describe("formatPrice", () => {
  it("formats pence as GBP for en", () => {
    expect(formatPrice(12900, "en")).toBe("£129.00");
  });

  it("uses the same £ format for ru", () => {
    expect(formatPrice(89000, "ru")).toBe("£890.00");
  });

  it("handles zero and sub-pound amounts", () => {
    expect(formatPrice(0, "en")).toBe("£0.00");
    expect(formatPrice(5, "en")).toBe("£0.05");
    expect(formatPrice(99, "en")).toBe("£0.99");
  });

  it("groups thousands", () => {
    expect(formatPrice(123456789, "en")).toBe("£1,234,567.89");
  });

  it("falls back to the default format for an unknown locale", () => {
    expect(formatPrice(12900, "de")).toBe("£129.00");
  });

  it("rejects negative, fractional and non-finite amounts", () => {
    expect(() => formatPrice(-1, "en")).toThrow(RangeError);
    expect(() => formatPrice(10.5, "en")).toThrow(RangeError);
    expect(() => formatPrice(Number.NaN, "en")).toThrow(RangeError);
  });
});

describe("vatPortion", () => {
  it("extracts 20% VAT from a VAT-inclusive price", () => {
    expect(vatPortion(12000)).toBe(2000);
  });

  it("returns 0 for 0", () => {
    expect(vatPortion(0)).toBe(0);
  });

  it("rounds to whole pence", () => {
    expect(vatPortion(100)).toBe(17); // 16.67
    expect(vatPortion(89000)).toBe(14833); // 14833.33
    expect(vatPortion(1)).toBe(0); // 0.17
    expect(vatPortion(3)).toBe(1); // 0.5 rounds up
  });

  it("rejects invalid input", () => {
    expect(() => vatPortion(-100)).toThrow(RangeError);
    expect(() => vatPortion(1.5)).toThrow(RangeError);
  });
});
