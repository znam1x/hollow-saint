import { describe, expect, it } from "vitest";
import { ADMIN_LOGIN_MAX_FAILURES, ADMIN_LOGIN_WINDOW_MS, ADMIN_SESSION_TTL_MS, ORDER_STATUSES, ORDER_TRANSITIONS } from "../../src/lib/constants";
import { passwordMatches } from "../../src/features/admin/password";
import { LoginLimiter } from "../../src/features/admin/rateLimit";
import { signSession, verifySession } from "../../src/features/admin/session";
import { allowedTransitions, canTransition } from "../../src/features/admin/transitions";
import { DEFAULT_ORDERS_QUERY, ordersQueryString, pageCount, parseOrdersQuery } from "../../src/features/admin/ordersQuery";
import { isSameOrigin } from "../../src/features/admin/origin";

const SECRET = "s".repeat(40);
const NOW = 1_800_000_000_000;

describe("session cookie", () => {
  it("accepts a freshly signed token", async () => {
    expect(await verifySession(await signSession(SECRET, NOW), SECRET, NOW + 1000)).toBe(true);
  });

  it("rejects a token signed with another secret", async () => {
    expect(await verifySession(await signSession("x".repeat(40), NOW), SECRET, NOW)).toBe(false);
  });

  it("rejects a forged payload that keeps the old signature", async () => {
    const [, signature] = (await signSession(SECRET, NOW)).split(".");
    const forgedPayload = btoa(JSON.stringify({ exp: NOW + 10 * ADMIN_SESSION_TTL_MS })).replace(/=+$/, "");
    expect(await verifySession(`${forgedPayload}.${signature}`, SECRET, NOW)).toBe(false);
  });

  it("rejects an expired token (and exactly at the expiry time)", async () => {
    const token = await signSession(SECRET, NOW);
    expect(await verifySession(token, SECRET, NOW + ADMIN_SESSION_TTL_MS - 1)).toBe(true);
    expect(await verifySession(token, SECRET, NOW + ADMIN_SESSION_TTL_MS)).toBe(false);
    expect(await verifySession(token, SECRET, NOW + ADMIN_SESSION_TTL_MS + 1)).toBe(false);
  });

  it("rejects missing, empty, malformed and oversized tokens without throwing", async () => {
    for (const bad of [undefined, null, "", ".", "a.b", "a.b.c", "%%%.%%%", "x".repeat(2000)]) {
      expect(await verifySession(bad, SECRET, NOW)).toBe(false);
    }
  });
});

describe("password comparison", () => {
  it("accepts the right password", () => expect(passwordMatches("correct horse", "correct horse")).toBe(true));
  it("rejects a wrong password", () => expect(passwordMatches("correct horsf", "correct horse")).toBe(false));
  it("rejects passwords of a different length without throwing", () => {
    expect(passwordMatches("short", "a much longer admin password")).toBe(false);
    expect(passwordMatches("", "a much longer admin password")).toBe(false);
  });
});

describe("order status transitions", () => {
  it("allows every transition listed in the table", () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_TRANSITIONS[from]) expect(canTransition(from, to)).toBe(true);
    }
  });

  it("forbids everything else, including staying in place and going back", () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        const listed = (ORDER_TRANSITIONS[from] as readonly string[]).includes(to);
        expect(canTransition(from, to)).toBe(listed);
      }
    }
    expect(canTransition("shipped", "processing")).toBe(false);
    expect(canTransition("paid_simulated", "shipped")).toBe(false);
    expect(canTransition("pending", "delivered")).toBe(false);
  });

  it("treats delivered and cancelled as final", () => {
    expect(allowedTransitions("delivered")).toEqual([]);
    expect(allowedTransitions("cancelled")).toEqual([]);
  });

  it("refuses unknown statuses", () => {
    expect(canTransition("whatever", "paid")).toBe(false);
    expect(canTransition("pending", "whatever")).toBe(false);
    expect(allowedTransitions("whatever")).toEqual([]);
  });
});

describe("login rate limit", () => {
  it("blocks after 5 failures, does not count blocked tries, and frees after 15 minutes", () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < ADMIN_LOGIN_MAX_FAILURES; i++) {
      expect(limiter.check("ip", NOW + i).allowed).toBe(true);
      limiter.recordFailure("ip", NOW + i);
    }
    const blocked = limiter.check("ip", NOW + 1000);
    expect(blocked.allowed).toBe(false);
    // The block ends 15 minutes after the first failure; more blocked tries do not move it.
    limiter.check("ip", NOW + 2000);
    expect(limiter.check("ip", NOW + ADMIN_LOGIN_WINDOW_MS - 1).allowed).toBe(false);
    expect(limiter.check("ip", NOW + ADMIN_LOGIN_WINDOW_MS).allowed).toBe(true);
  });

  it("counts every client separately", () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 5; i++) limiter.recordFailure("a", NOW);
    expect(limiter.check("a", NOW).allowed).toBe(false);
    expect(limiter.check("b", NOW).allowed).toBe(true);
  });

  it("a right password (reset) clears the failures", () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 4; i++) limiter.recordFailure("a", NOW);
    limiter.reset("a");
    for (let i = 0; i < 4; i++) limiter.recordFailure("a", NOW);
    expect(limiter.check("a", NOW).allowed).toBe(true);
  });

  it("keeps a bounded number of keys", () => {
    const limiter = new LoginLimiter(5, ADMIN_LOGIN_WINDOW_MS, 10);
    for (let i = 0; i < 100; i++) limiter.recordFailure(`ip-${i}`, NOW);
    expect(limiter.size).toBeLessThanOrEqual(10);
  });
});

describe("orders filter and paging", () => {
  it("uses defaults when nothing is given", () => {
    expect(parseOrdersQuery({})).toEqual(DEFAULT_ORDERS_QUERY);
  });

  it("reads valid values", () => {
    expect(parseOrdersQuery({ status: "shipped", q: " abc@x.uk ", page: "3" })).toEqual({ status: "shipped", q: "abc@x.uk", page: 3 });
  });

  it("falls back for invalid values and never throws", () => {
    expect(parseOrdersQuery({ status: "hacked", q: "a%b*", page: "-4" })).toEqual(DEFAULT_ORDERS_QUERY);
    expect(parseOrdersQuery({ page: "abc" }).page).toBe(1);
    expect(parseOrdersQuery({ page: "1.5" }).page).toBe(1);
    expect(parseOrdersQuery({ q: "a".repeat(65) }).q).toBe("");
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseOrdersQuery({ status: ["paid", "shipped"] }).status).toBe("paid");
  });

  it("serializes without defaults and round-trips", () => {
    expect(ordersQueryString(DEFAULT_ORDERS_QUERY)).toBe("");
    expect(ordersQueryString({ status: "paid", q: "a@b.uk", page: 2 })).toBe("?status=paid&q=a%40b.uk&page=2");
    const query = { status: "paid" as const, q: "abc", page: 4 };
    const params = Object.fromEntries(new URLSearchParams(ordersQueryString(query).slice(1)));
    expect(parseOrdersQuery(params)).toEqual(query);
  });

  it("counts pages (at least one)", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(20)).toBe(1);
    expect(pageCount(21)).toBe(2);
  });
});

describe("origin check", () => {
  it("accepts the same host and rejects other or missing origins", () => {
    expect(isSameOrigin("https://shop.test", "shop.test")).toBe(true);
    expect(isSameOrigin("https://evil.test", "shop.test")).toBe(false);
    expect(isSameOrigin(null, "shop.test")).toBe(false);
    expect(isSameOrigin("not a url", "shop.test")).toBe(false);
  });
});
