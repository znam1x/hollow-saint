import { describe, expect, it } from "vitest";
import { toRequestLines } from "../../src/features/checkout/requestLines";
import { makeCustomLine, makeReadyLine } from "../../src/features/cart/logic";
import {
  checkoutFormSchema,
  emailSchema,
  fieldErrorsOf,
  normalizePostcode,
  placeOrderRequestSchema,
  postcodeSchema,
  quoteRequestSchema,
  UK_POSTCODE_PATTERN,
} from "../../src/features/checkout/schema";
import { generatePublicId, formatOrderNumber, isPublicId } from "../../src/features/checkout/publicId";
import { orderTotals, shippingPence } from "../../src/features/checkout/shipping";
import { ORDER_STEPS, statusLabelKey, stepProgress } from "../../src/features/orders/status";
import {
  FREE_STANDARD_SHIPPING_FROM_PENCE,
  ORDER_MAX_LINES,
  ORDER_MAX_QUANTITY,
  ORDER_STATUSES,
  SHIPPING_METHODS,
} from "../../src/lib/constants";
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

const validForm = {
  contact: { name: "Anna Smith", email: "Anna@Example.com" },
  address: { line1: "10 Downing Street", line2: "", city: "London", postcode: "sw1a2aa" },
  shippingMethod: "standard",
  consent: true,
};

describe("shipping", () => {
  it("has the prices and terms from the brief in constants", () => {
    expect(SHIPPING_METHODS.standard).toEqual({ pence: 600, minDays: 3, maxDays: 5 });
    expect(SHIPPING_METHODS.express).toEqual({ pence: 1400, minDays: 1, maxDays: 2 });
    expect(FREE_STANDARD_SHIPPING_FROM_PENCE).toBe(25000);
  });

  it("charges standard below the threshold and not at or above it", () => {
    expect(shippingPence("standard", 24999)).toBe(600);
    expect(shippingPence("standard", 25000)).toBe(0);
    expect(shippingPence("standard", 89000)).toBe(0);
  });

  it("never makes express free", () => {
    expect(shippingPence("express", 12000)).toBe(1400);
    expect(shippingPence("express", 25000)).toBe(1400);
    expect(shippingPence("express", 500000)).toBe(1400);
  });

  it("adds shipping to the total and takes VAT from the whole total", () => {
    const totals = orderTotals(12000, "standard");
    expect(totals).toEqual({
      subtotalPence: 12000,
      shippingPence: 600,
      freeShipping: false,
      totalPence: 12600,
      vatPence: vatPortion(12600),
    });
    expect(totals.vatPence).toBe(2100);
  });

  it("marks free standard shipping and keeps VAT consistent", () => {
    const totals = orderTotals(30000, "standard");
    expect(totals.freeShipping).toBe(true);
    expect(totals.shippingPence).toBe(0);
    expect(totals.totalPence).toBe(30000);
    expect(totals.vatPence).toBe(5000);
    expect(orderTotals(30000, "express").freeShipping).toBe(false);
  });
});

describe("UK postcode", () => {
  it.each(["SW1A 1AA", "sw1a1aa", "M1 1AE", "B33 8TH", "CR2 6XH", "DN55 1PT", "EC1A 1BB", "W1A 0AX", "GIR 0AA"])(
    "accepts %s",
    (value) => {
      expect(UK_POSTCODE_PATTERN.test(value.replace(/\s+/g, ""))).toBe(true);
      expect(postcodeSchema.safeParse(value).success).toBe(true);
    },
  );

  it.each(["", "12345", "AA", "SW1A 1A", "QQ1 1AA", "SW1A 1AAA", "hello world", "SW1A-1AA", "1AA SW1A"])(
    "rejects %j",
    (value) => {
      expect(postcodeSchema.safeParse(value).success).toBe(false);
    },
  );

  it("normalises to upper case with one space before the last three characters", () => {
    expect(normalizePostcode("sw1a1aa")).toBe("SW1A 1AA");
    expect(normalizePostcode("  m1   1ae ")).toBe("M1 1AE");
    expect(postcodeSchema.parse("b338th")).toBe("B33 8TH");
  });

  it("reports a code for the dictionary", () => {
    const result = postcodeSchema.safeParse("nope");
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0]?.message).toBe("postcode_invalid");
  });
});

describe("email", () => {
  it("accepts a normal address and lower-cases it", () => {
    expect(emailSchema.parse(" Anna@Example.COM ")).toBe("anna@example.com");
  });

  it.each(["", "anna", "anna@", "@example.com", "anna@example", "anna example@x.com", "a@@b.com"])("rejects %j", (value) => {
    expect(emailSchema.safeParse(value).success).toBe(false);
  });

  it("rejects an address that is too long", () => {
    expect(emailSchema.safeParse(`${"a".repeat(250)}@example.com`).success).toBe(false);
  });
});

describe("checkout form schema", () => {
  it("accepts a valid form and normalises it", () => {
    const parsed = checkoutFormSchema.parse(validForm);
    expect(parsed.contact.email).toBe("anna@example.com");
    expect(parsed.address.postcode).toBe("SW1A 2AA");
  });

  it("accepts a Cyrillic name and an empty line 2", () => {
    expect(checkoutFormSchema.safeParse({ ...validForm, contact: { name: "Анна Петрова", email: "a@b.co" } }).success).toBe(true);
  });

  it("reports required fields with codes, one per field", () => {
    const result = checkoutFormSchema.safeParse({
      contact: { name: "", email: "" },
      address: { line1: "", line2: "", city: "", postcode: "" },
      shippingMethod: "standard",
      consent: false,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrorsOf(result.error)).toEqual({
        "contact.name": "required",
        "contact.email": "required",
        "address.line1": "required",
        "address.city": "required",
        "address.postcode": "required",
        consent: "consent_required",
      });
    }
  });

  it("rejects an unknown delivery method, a missing consent, and too long or odd text", () => {
    expect(checkoutFormSchema.safeParse({ ...validForm, shippingMethod: "drone" }).success).toBe(false);
    expect(checkoutFormSchema.safeParse({ ...validForm, consent: false }).success).toBe(false);
    expect(checkoutFormSchema.safeParse({ ...validForm, contact: { name: "A".repeat(81), email: "a@b.co" } }).success).toBe(false);
    expect(checkoutFormSchema.safeParse({ ...validForm, contact: { name: "<script>", email: "a@b.co" } }).success).toBe(false);
    expect(checkoutFormSchema.safeParse({ ...validForm, address: { ...validForm.address, line1: "x".repeat(101) } }).success).toBe(false);
    expect(checkoutFormSchema.safeParse({ ...validForm, address: { ...validForm.address, city: "Lon1don" } }).success).toBe(false);
  });
});

describe("order request schema", () => {
  const key = "7b3f6f0e-2d1c-4c7a-9a55-0d5b0f5f7a11";
  const base = {
    idempotencyKey: key,
    locale: "en",
    lines: [{ kind: "ready", productSlug: "meridian-band", size: "M", quantity: 1 }],
    contact: validForm.contact,
    address: validForm.address,
    shippingMethod: "standard",
    consent: true,
    expectedTotalPence: 12600,
  };

  it("accepts a valid request", () => {
    expect(placeOrderRequestSchema.safeParse(base).success).toBe(true);
  });

  it("drops every price the browser sends along", () => {
    const parsed = placeOrderRequestSchema.parse({
      ...base,
      lines: [
        { kind: "ready", productSlug: "meridian-band", size: "M", quantity: 1, pricePenceSeen: 1, unitPricePence: 1 },
        { kind: "custom", configSnapshot: config(), quantity: 1, unitPricePence: 1, size: "Z" },
      ],
    });
    for (const line of parsed.lines) {
      expect(line).not.toHaveProperty("pricePenceSeen");
      expect(line).not.toHaveProperty("unitPricePence");
    }
    // the custom line takes its size from the config, not from the request
    const custom = parsed.lines[1];
    expect(custom?.kind === "custom" && custom.configSnapshot.ukSize).toBe("M");
  });

  it("enforces the same limits as the cart: 20 lines, 5 pieces per line", () => {
    const oneLine = (index: number) => ({ kind: "ready", productSlug: `ring-${index}`, size: "M", quantity: 1 });
    expect(quoteRequestSchema.safeParse({ lines: Array.from({ length: ORDER_MAX_LINES }, (_, i) => oneLine(i)), shippingMethod: "standard" }).success).toBe(true);
    expect(quoteRequestSchema.safeParse({ lines: Array.from({ length: ORDER_MAX_LINES + 1 }, (_, i) => oneLine(i)), shippingMethod: "standard" }).success).toBe(false);
    const qty = (quantity: number) => ({ lines: [{ kind: "ready", productSlug: "a", size: "M", quantity }], shippingMethod: "standard" });
    expect(quoteRequestSchema.safeParse(qty(ORDER_MAX_QUANTITY)).success).toBe(true);
    expect(quoteRequestSchema.safeParse(qty(ORDER_MAX_QUANTITY + 1)).success).toBe(false);
    expect(quoteRequestSchema.safeParse(qty(0)).success).toBe(false);
    expect(quoteRequestSchema.safeParse(qty(1.5)).success).toBe(false);
  });

  it("refuses an empty cart and duplicate lines (they would get around the 5-piece limit)", () => {
    expect(quoteRequestSchema.safeParse({ lines: [], shippingMethod: "standard" }).success).toBe(false);
    const line = { kind: "ready", productSlug: "a", size: "M", quantity: 3 };
    expect(quoteRequestSchema.safeParse({ lines: [line, line], shippingMethod: "standard" }).success).toBe(false);
  });

  it("refuses a bad key, an unknown locale, a custom ring that fails the ring schema, and a bad total", () => {
    expect(placeOrderRequestSchema.safeParse({ ...base, idempotencyKey: "abc" }).success).toBe(false);
    expect(placeOrderRequestSchema.safeParse({ ...base, locale: "de" }).success).toBe(false);
    expect(placeOrderRequestSchema.safeParse({ ...base, expectedTotalPence: -1 }).success).toBe(false);
    expect(placeOrderRequestSchema.safeParse({ ...base, expectedTotalPence: 1.5 }).success).toBe(false);
    expect(
      placeOrderRequestSchema.safeParse({ ...base, lines: [{ kind: "custom", configSnapshot: { shape: "banana" }, quantity: 1 }] }).success,
    ).toBe(false);
  });
});

describe("cart -> request lines", () => {
  it("keeps what was chosen and leaves the cart prices behind", () => {
    const lines = toRequestLines([makeReadyLine("meridian-band", "P", 2, 12900), makeCustomLine(config({ ukSize: "K" }), 3)]);
    expect(lines).toEqual([
      { kind: "ready", productSlug: "meridian-band", size: "P", quantity: 2 },
      { kind: "custom", configSnapshot: config({ ukSize: "K" }), quantity: 3 },
    ]);
  });
});

describe("public id", () => {
  it("is 12 characters of the Crockford alphabet", () => {
    for (let i = 0; i < 50; i++) expect(isPublicId(generatePublicId())).toBe(true);
  });

  it("does not repeat and is not sequential (1000 ids, all different)", () => {
    const ids = new Set(Array.from({ length: 1000 }, () => generatePublicId()));
    expect(ids.size).toBe(1000);
  });

  it("rejects ids of the wrong shape", () => {
    for (const bad of ["", "abc", "ABCDEFGHJKMN1", "ABCDEFGHJKM", "abcdefghjkmn", "ILOUILOUILOU", "../../etc/pw", "ABCD EFGH JKMN"]) {
      expect(isPublicId(bad)).toBe(false);
    }
  });

  it("formats an order number for people", () => {
    expect(formatOrderNumber("ABCD1234WXYZ")).toBe("HS-ABCD-1234-WXYZ");
  });
});

describe("order status steps", () => {
  it("has four steps", () => {
    expect(ORDER_STEPS).toEqual(["placed", "processing", "shipped", "delivered"]);
  });

  it("maps every known status to a step or to cancelled", () => {
    expect(stepProgress("pending")).toEqual({ kind: "progress", current: 0 });
    expect(stepProgress("paid")).toEqual({ kind: "progress", current: 0 });
    expect(stepProgress("paid_simulated")).toEqual({ kind: "progress", current: 0 });
    expect(stepProgress("processing")).toEqual({ kind: "progress", current: 1 });
    expect(stepProgress("shipped")).toEqual({ kind: "progress", current: 2 });
    expect(stepProgress("delivered")).toEqual({ kind: "progress", current: 3 });
    expect(stepProgress("cancelled")).toEqual({ kind: "cancelled" });
    for (const status of ORDER_STATUSES) expect(stepProgress(status).kind).not.toBe("unknown");
  });

  it("treats a status the code does not know as unknown, with a neutral label", () => {
    expect(stepProgress("lost_in_space")).toEqual({ kind: "unknown" });
    expect(statusLabelKey("lost_in_space")).toBe("unknown");
    expect(statusLabelKey("shipped")).toBe("shipped");
  });

  it("includes the demo status in ORDER_STATUSES", () => {
    expect(ORDER_STATUSES).toContain("paid_simulated");
  });
});
