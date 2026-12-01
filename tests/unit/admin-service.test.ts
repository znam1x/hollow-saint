import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { changeOrderStatus, getAdminOrder, listOrders } from "../../src/features/admin/service";
import { DEFAULT_ORDERS_QUERY } from "../../src/features/admin/ordersQuery";
import { logger } from "../../src/lib/logger";

/** The admin service against a real temporary SQLite database made from the project's migrations. */

let dir = "";
let db: PrismaClient;

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "hs-admin-"));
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

const ID_A = "7E57C4NCE001";
const ID_B = "7E57C4NCE002";

async function makeOrder(publicId: string, over: { status?: string; email?: string; createdAt?: Date } = {}) {
  return db.order.create({
    data: {
      publicId,
      idempotencyKey: `key-${publicId}`,
      email: over.email ?? "buyer@example.com",
      name: "Buyer",
      status: over.status ?? "paid_simulated",
      subtotalPence: 10000,
      shippingPence: 0,
      shippingMethod: "standard",
      totalPence: 10000,
      addressLine1: "1 High Street",
      city: "London",
      postcode: "N1 1AA",
      country: "United Kingdom",
      createdAt: over.createdAt,
      items: { create: [{ nameEn: "Ring", nameRu: "Кольцо", size: "M", quantity: 1, unitPricePence: 10000, configSnapshot: "{}" }] },
    },
  });
}

beforeEach(async () => {
  await db.statusEvent.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
});

describe("changeOrderStatus", () => {
  it("applies an allowed transition and writes a StatusEvent", async () => {
    const order = await makeOrder(ID_A);
    const result = await changeOrderStatus(db, ID_A, "processing");
    expect(result).toEqual({ ok: true, from: "paid_simulated", to: "processing" });
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("processing");
    const events = await db.statusEvent.findMany({ where: { orderId: order.id } });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ from: "paid_simulated", to: "processing" });
  });

  it("rejects a forbidden transition: nothing changes, no event", async () => {
    const order = await makeOrder(ID_A, { status: "processing" });
    expect(await changeOrderStatus(db, ID_A, "pending")).toEqual({ ok: false, code: "invalid_transition" });
    expect(await changeOrderStatus(db, ID_A, "delivered")).toEqual({ ok: false, code: "invalid_transition" });
    expect(await changeOrderStatus(db, ID_A, "nonsense")).toEqual({ ok: false, code: "invalid_transition" });
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("processing");
    expect(await db.statusEvent.count()).toBe(0);
  });

  it("does not move a final status", async () => {
    await makeOrder(ID_A, { status: "delivered" });
    expect(await changeOrderStatus(db, ID_A, "cancelled")).toEqual({ ok: false, code: "invalid_transition" });
  });

  it("gives not_found for unknown and malformed ids", async () => {
    expect(await changeOrderStatus(db, ID_B, "paid")).toEqual({ ok: false, code: "not_found" });
    expect(await changeOrderStatus(db, "../etc", "paid")).toEqual({ ok: false, code: "not_found" });
  });

  it("two simultaneous changes: exactly one wins", async () => {
    await makeOrder(ID_A, { status: "paid" });
    const results = await Promise.all([changeOrderStatus(db, ID_A, "processing"), changeOrderStatus(db, ID_A, "processing")]);
    // The loser either sees the new status (invalid_transition) or loses the conditional update (conflict).
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await db.statusEvent.count()).toBe(1);
  });

  it("logs the change without email, address or password", async () => {
    await makeOrder(ID_A);
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    await changeOrderStatus(db, ID_A, "processing");
    const text = JSON.stringify(info.mock.calls);
    expect(text).toContain("admin status change");
    expect(text).not.toContain("buyer@example.com");
    expect(text).not.toContain("High Street");
    info.mockRestore();
  });
});

describe("listOrders", () => {
  it("lists newest first and pages by 20", async () => {
    for (let i = 0; i < 25; i++) {
      await makeOrder(`7E57C4NCE${String(100 + i)}`, { createdAt: new Date(2026, 0, 1 + i) });
    }
    const first = await listOrders(db, DEFAULT_ORDERS_QUERY);
    expect(first.total).toBe(25);
    expect(first.pages).toBe(2);
    expect(first.rows).toHaveLength(20);
    expect(first.rows[0]?.publicId).toBe("7E57C4NCE124");
    const second = await listOrders(db, { ...DEFAULT_ORDERS_QUERY, page: 2 });
    expect(second.rows).toHaveLength(5);
    // A page past the end is clamped to the last page.
    expect((await listOrders(db, { ...DEFAULT_ORDERS_QUERY, page: 99 })).page).toBe(2);
  });

  it("filters by status and searches by publicId or email prefix only", async () => {
    await makeOrder(ID_A, { status: "shipped", email: "anna@example.com" });
    await makeOrder(ID_B, { status: "paid", email: "boris@example.com" });
    expect((await listOrders(db, { ...DEFAULT_ORDERS_QUERY, status: "shipped" })).rows.map((r) => r.publicId)).toEqual([ID_A]);
    expect((await listOrders(db, { ...DEFAULT_ORDERS_QUERY, q: "7e57c4nce002" })).rows.map((r) => r.publicId)).toEqual([ID_B]);
    expect((await listOrders(db, { ...DEFAULT_ORDERS_QUERY, q: "ann" })).rows.map((r) => r.publicId)).toEqual([ID_A]);
    // Not a "contains" search: the middle of an email finds nothing.
    expect((await listOrders(db, { ...DEFAULT_ORDERS_QUERY, q: "example" })).total).toBe(0);
  });
});

describe("getAdminOrder", () => {
  it("returns the contacts, address, items and history; null for bad ids", async () => {
    await makeOrder(ID_A);
    await changeOrderStatus(db, ID_A, "processing");
    const order = await getAdminOrder(db, ID_A);
    expect(order?.email).toBe("buyer@example.com");
    expect(order?.address.city).toBe("London");
    expect(order?.items).toHaveLength(1);
    expect(order?.events.map((e) => e.to)).toEqual(["processing"]);
    expect(await getAdminOrder(db, ID_B)).toBeNull();
    expect(await getAdminOrder(db, "nope")).toBeNull();
  });
});
