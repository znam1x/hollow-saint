import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { calculatePrice } from "../../src/features/constructor/pricing";
import { placeOrderRequestSchema, quoteRequestSchema, type PlaceOrderRequest } from "../../src/features/checkout/schema";
import { createOrder, getOrderView, quoteOrder } from "../../src/features/checkout/service";
import { generatePublicId } from "../../src/features/checkout/publicId";
import { logger } from "../../src/lib/logger";
import type { RingConfig } from "../../src/lib/schemas/ring-config";

/**
 * These tests run the real service against a real SQLite file in a temporary folder,
 * created with the project's own migrations (so the schema is the real one).
 */

const ring = (over: Partial<RingConfig> = {}): RingConfig => ({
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

let dir = "";
let db: PrismaClient;

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "hs-orders-"));
  const url = `file:${path.join(dir, "test.db").replace(/\\/g, "/")}`;
  execSync("npx prisma migrate deploy", {
    cwd: path.resolve(__dirname, "../.."),
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
  db = new PrismaClient({ datasourceUrl: url });
}, 120_000);

afterAll(async () => {
  await db.$disconnect();
  rmSync(dir, { recursive: true, force: true });
});

const PRODUCT_PRICE = 20000;
const PRODUCT_PRICE_HIGH = 30000;

beforeEach(async () => {
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.product.deleteMany();
  await db.product.create({
    data: { slug: "meridian-band", nameEn: "Meridian Band", nameRu: "Меридиан", descriptionEn: "d", descriptionRu: "д", basePricePence: PRODUCT_PRICE, config: JSON.stringify(ring()) },
  });
  await db.product.create({
    data: { slug: "grand-crown", nameEn: "Grand Crown", nameRu: "Гранд", descriptionEn: "d", descriptionRu: "д", basePricePence: PRODUCT_PRICE_HIGH, config: JSON.stringify(ring({ shape: "crown" })) },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const KEY = "7b3f6f0e-2d1c-4c7a-9a55-0d5b0f5f7a11";

function request(over: Record<string, unknown> = {}): PlaceOrderRequest {
  return placeOrderRequestSchema.parse({
    idempotencyKey: KEY,
    locale: "en",
    lines: [{ kind: "ready", productSlug: "meridian-band", size: "P", quantity: 1 }],
    contact: { name: "Anna Smith", email: "anna@example.com" },
    address: { line1: "10 Downing Street", line2: "Flat 2", city: "London", postcode: "SW1A 2AA" },
    shippingMethod: "standard",
    consent: true,
    expectedTotalPence: PRODUCT_PRICE + 600,
    ...over,
  });
}

describe("quote", () => {
  it("prices a ready ring from the database and adds shipping", async () => {
    const result = await quoteOrder(db, quoteRequestSchema.parse({ lines: [{ kind: "ready", productSlug: "meridian-band", size: "M", quantity: 2 }], shippingMethod: "express" }));
    expect(result).toEqual({
      ok: true,
      quote: { subtotalPence: PRODUCT_PRICE * 2, shippingPence: 1400, freeShipping: false, totalPence: PRODUCT_PRICE * 2 + 1400, vatPence: Math.round(((PRODUCT_PRICE * 2 + 1400) * 20) / 120) },
    });
  });

  it("prices a custom ring with calculatePrice", async () => {
    const config = ring({ finish: "matte", engraving: "ANNA", ukSize: "O" });
    const result = await quoteOrder(db, quoteRequestSchema.parse({ lines: [{ kind: "custom", configSnapshot: config, quantity: 1 }], shippingMethod: "standard" }));
    expect(result.ok && result.quote.subtotalPence).toBe(calculatePrice(config));
  });

  it("says which ready ring is gone", async () => {
    const result = await quoteOrder(db, quoteRequestSchema.parse({ lines: [{ kind: "ready", productSlug: "gone-ring", size: "M", quantity: 1 }], shippingMethod: "standard" }));
    expect(result).toEqual({ ok: false, code: "unavailable", slugs: ["gone-ring"] });
  });
});

describe("createOrder", () => {
  it("creates the order and its items in one go, with the demo status", async () => {
    const config = ring({ finish: "matte", ukSize: "K" });
    const custom = calculatePrice(config);
    const expected = PRODUCT_PRICE + custom * 2 + 0; // above £250: standard shipping is free
    const result = await createOrder(
      db,
      request({
        lines: [
          { kind: "ready", productSlug: "meridian-band", size: "P", quantity: 1 },
          { kind: "custom", configSnapshot: config, quantity: 2 },
        ],
        expectedTotalPence: expected,
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.duplicate).toBe(false);

    const order = await db.order.findUnique({ where: { publicId: result.publicId }, include: { items: true } });
    expect(order).not.toBeNull();
    expect(order?.status).toBe("paid_simulated");
    expect(order?.totalPence).toBe(expected);
    expect(order?.subtotalPence).toBe(expected);
    expect(order?.shippingPence).toBe(0);
    expect(order?.shippingMethod).toBe("standard");
    expect(order).toMatchObject({ email: "anna@example.com", name: "Anna Smith", addressLine1: "10 Downing Street", addressLine2: "Flat 2", city: "London", postcode: "SW1A 2AA", country: "United Kingdom" });
    expect(order?.items).toHaveLength(2);
    const readyItem = order?.items.find((item) => item.productId !== null);
    const customItem = order?.items.find((item) => item.productId === null);
    expect(readyItem).toMatchObject({ size: "P", quantity: 1, unitPricePence: PRODUCT_PRICE, nameEn: "Meridian Band", nameRu: "Меридиан" });
    expect(customItem).toMatchObject({ size: "K", quantity: 2, unitPricePence: custom, nameEn: null });
    expect(JSON.parse(customItem?.configSnapshot ?? "{}")).toEqual(config);
  });

  it("charges shipping below £250 and not above it", async () => {
    const small = await createOrder(db, request({ idempotencyKey: "11111111-1111-4111-8111-111111111111" }));
    const big = await createOrder(
      db,
      request({
        idempotencyKey: "22222222-2222-4222-8222-222222222222",
        lines: [{ kind: "ready", productSlug: "grand-crown", size: "M", quantity: 1 }],
        expectedTotalPence: PRODUCT_PRICE_HIGH,
      }),
    );
    expect(small.ok && big.ok).toBe(true);
    const orders = await db.order.findMany({ orderBy: { totalPence: "asc" } });
    expect(orders.map((order) => order.shippingPence)).toEqual([600, 0]);
  });

  it("ignores a price swapped in the request: the total is the server's", async () => {
    // The browser claims the ring costs 1 penny, both in the line and in the expected total.
    const raw = {
      idempotencyKey: KEY,
      locale: "en",
      lines: [{ kind: "ready", productSlug: "meridian-band", size: "M", quantity: 1, pricePenceSeen: 1, unitPricePence: 1 }],
      contact: { name: "Anna Smith", email: "anna@example.com" },
      address: { line1: "10 Downing Street", line2: "", city: "London", postcode: "SW1A 2AA" },
      shippingMethod: "standard",
      consent: true,
      expectedTotalPence: 1,
    };
    const result = await createOrder(db, placeOrderRequestSchema.parse(raw));
    expect(result).toEqual({
      ok: false,
      code: "prices_changed",
      quote: expect.objectContaining({ subtotalPence: PRODUCT_PRICE, totalPence: PRODUCT_PRICE + 600 }),
    });
    expect(await db.order.count()).toBe(0);

    // With the right expected total the order is written with the real price, whatever the line said.
    const ok = await createOrder(db, placeOrderRequestSchema.parse({ ...raw, expectedTotalPence: PRODUCT_PRICE + 600 }));
    expect(ok.ok).toBe(true);
    const order = await db.order.findFirst({ include: { items: true } });
    expect(order?.totalPence).toBe(PRODUCT_PRICE + 600);
    expect(order?.items[0]?.unitPricePence).toBe(PRODUCT_PRICE);
  });

  it("does not create an order when a price changed after the buyer saw it", async () => {
    // The price rises by £30: £230 + £6 shipping.
    await db.product.update({ where: { slug: "meridian-band" }, data: { basePricePence: PRODUCT_PRICE + 3000 } });
    const result = await createOrder(db, request());
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({ code: "prices_changed", quote: { subtotalPence: PRODUCT_PRICE + 3000, totalPence: PRODUCT_PRICE + 3000 + 600 } });
    expect(await db.order.count()).toBe(0);
    // The buyer accepts the new total: now it works.
    const accepted = await createOrder(db, request({ expectedTotalPence: PRODUCT_PRICE + 3000 + 600 }));
    expect(accepted.ok).toBe(true);
    // A rise past £250 also removes the shipping fee, and the check follows the server's rule.
    await db.product.update({ where: { slug: "meridian-band" }, data: { basePricePence: 25000 } });
    const free = await createOrder(db, request({ idempotencyKey: "44444444-4444-4444-8444-444444444444", expectedTotalPence: 25000 }));
    expect(free.ok).toBe(true);
  });

  it("refuses an order with a ring that is no longer in the database, and writes nothing", async () => {
    const result = await createOrder(db, request({ lines: [{ kind: "ready", productSlug: "gone-ring", size: "M", quantity: 1 }] }));
    expect(result).toEqual({ ok: false, code: "unavailable", slugs: ["gone-ring"] });
    expect(await db.order.count()).toBe(0);
    expect(await db.orderItem.count()).toBe(0);
  });

  it("does not create a second order for the same key (double click)", async () => {
    const first = await createOrder(db, request());
    const second = await createOrder(db, request());
    expect(first.ok && second.ok).toBe(true);
    if (first.ok && second.ok) {
      expect(second.publicId).toBe(first.publicId);
      expect(first.duplicate).toBe(false);
      expect(second.duplicate).toBe(true);
    }
    expect(await db.order.count()).toBe(1);
    expect(await db.orderItem.count()).toBe(1);
  });

  it("does not create two orders when two requests with the same key arrive together", async () => {
    const results = await Promise.all([createOrder(db, request()), createOrder(db, request()), createOrder(db, request())]);
    expect(results.every((result) => result.ok)).toBe(true);
    const ids = new Set(results.flatMap((result) => (result.ok ? [result.publicId] : [])));
    expect(ids.size).toBe(1);
    expect(await db.order.count()).toBe(1);
  });

  it("makes a second order for a new key (a new attempt)", async () => {
    await createOrder(db, request());
    const again = await createOrder(db, request({ idempotencyKey: "33333333-3333-4333-8333-333333333333" }));
    expect(again.ok && !again.duplicate).toBe(true);
    expect(await db.order.count()).toBe(2);
  });

  it("logs only the public id and the amount: no email, name or address", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    const result = await createOrder(db, request());
    expect(result.ok).toBe(true);
    expect(info).toHaveBeenCalledTimes(1);
    const [message, context] = info.mock.calls[0] ?? [];
    expect(message).toBe("order created");
    expect(context).toEqual({ publicId: result.ok ? result.publicId : "", totalPence: PRODUCT_PRICE + 600 });
    const logged = JSON.stringify(info.mock.calls);
    for (const secret of ["anna@example.com", "Anna", "Downing", "SW1A", "Flat 2", "London"]) {
      expect(logged).not.toContain(secret);
    }
  });

  it("does not log a duplicate as a new order", async () => {
    await createOrder(db, request());
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    await createOrder(db, request());
    expect(info).not.toHaveBeenCalled();
  });
});

describe("getOrderView (the order page)", () => {
  it("returns the order without the email or the address", async () => {
    const created = await createOrder(db, request());
    if (!created.ok) throw new Error("order was not created");
    const view = await getOrderView(db, created.publicId);
    expect(view).not.toBeNull();
    expect(view?.status).toBe("paid_simulated");
    expect(view?.totalPence).toBe(PRODUCT_PRICE + 600);
    expect(view?.shippingMethod).toBe("standard");
    expect(view?.items).toHaveLength(1);
    expect(view?.items[0]).toMatchObject({ nameEn: "Meridian Band", size: "P", quantity: 1, unitPricePence: PRODUCT_PRICE, custom: false });
    const text = JSON.stringify(view);
    for (const secret of ["anna@example.com", "Anna Smith", "Downing", "SW1A"]) expect(text).not.toContain(secret);
  });

  it("marks a constructor ring as custom and reads its parameters", async () => {
    const config = ring({ shape: "crown", engraving: "ANNA" });
    const created = await createOrder(
      db,
      request({ lines: [{ kind: "custom", configSnapshot: config, quantity: 1 }], expectedTotalPence: calculatePrice(config) + (calculatePrice(config) >= 25000 ? 0 : 600) }),
    );
    if (!created.ok) throw new Error("order was not created");
    const view = await getOrderView(db, created.publicId);
    expect(view?.items[0]?.custom).toBe(true);
    expect(view?.items[0]?.config).toEqual(config);
  });

  it("gives the SAME answer for an id that does not exist, one that is malformed, and one that is someone else's guess", async () => {
    const created = await createOrder(db, request());
    if (!created.ok) throw new Error("order was not created");
    const unknownButValid = generatePublicId();
    const results = await Promise.all([
      getOrderView(db, unknownButValid),
      getOrderView(db, "not-an-id"),
      getOrderView(db, ""),
      getOrderView(db, created.publicId.toLowerCase()), // right id, wrong shape: the pattern is strict
      getOrderView(db, `${created.publicId}0`),
      getOrderView(db, "' OR 1=1 --"),
    ]);
    for (const result of results) expect(result).toBeNull();
    // and the real one still works
    expect(await getOrderView(db, created.publicId)).not.toBeNull();
  });

  it("shows a neutral view for an order with an unknown status (no crash)", async () => {
    const created = await createOrder(db, request());
    if (!created.ok) throw new Error("order was not created");
    await db.order.update({ where: { publicId: created.publicId }, data: { status: "lost_in_space" } });
    const view = await getOrderView(db, created.publicId);
    expect(view?.status).toBe("lost_in_space");
  });
});
