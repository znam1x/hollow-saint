import { describe, expect, it } from "vitest";
import { buildShareUrl, decodeConfig, encodeConfig, LINK_MAX_LENGTH } from "../../src/features/constructor/link";
import { DEFAULT_RING_CONFIG } from "../../src/features/constructor/store";
import type { RingConfig } from "../../src/lib/schemas/ring-config";
import { makeConfig } from "./geometry/helpers";

const rich: RingConfig = makeConfig({
  shape: "molten",
  melt: 0.7,
  twist: 0.4,
  metal: "rose_gold",
  finish: "patina",
  engraving: "Анна-Мария 07",
  ukSize: "O",
  stones: [0, 1, 2, 3, 4, 5].map((slot) => ({ slot, stone: "garnet" as const, cut: "cabochon" as const, size: 0.95 })),
});

describe("?c= link", () => {
  it("round-trips a config, including Cyrillic engraving", () => {
    const result = decodeConfig(encodeConfig(rich));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.config).toEqual(rich);
  });

  it("uses only URL-safe characters and stays far below the limit for the biggest config", () => {
    const encoded = encodeConfig(rich);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded.length).toBeLessThan(LINK_MAX_LENGTH / 2);
  });

  it("reports a missing parameter", () => {
    for (const value of [null, undefined, ""]) expect(decodeConfig(value)).toEqual({ ok: false, reason: "missing" });
  });

  it("rejects a string longer than 2000 characters before decoding it", () => {
    expect(decodeConfig("a".repeat(LINK_MAX_LENGTH + 1))).toEqual({ ok: false, reason: "too_long" });
    expect(decodeConfig("a".repeat(LINK_MAX_LENGTH))).not.toEqual({ ok: false, reason: "too_long" });
  });

  it("rejects corrupt values without throwing", () => {
    for (const value of ["%%%not-base64%%%", "!!", "abc def", "e30", "bm90LWpzb24", "////", "\u0000", "💥"]) {
      const result = decodeConfig(value);
      expect(result.ok, value).toBe(false);
    }
  });

  it("rejects JSON that is not a valid ring config", () => {
    const enc = (value: unknown) => encodeConfig(value as RingConfig);
    for (const value of [[], 42, "text", null, {}, { ...DEFAULT_RING_CONFIG, shape: "teapot" }, { ...DEFAULT_RING_CONFIG, ukSize: "C" }, { ...DEFAULT_RING_CONFIG, engraving: "a😀" }, { ...DEFAULT_RING_CONFIG, engraving: "x".repeat(16) }]) {
      expect(decodeConfig(enc(value)).ok, JSON.stringify(value)).toBe(false);
    }
  });

  it("migrates old shapes inside a link", () => {
    const result = decodeConfig(encodeConfig({ ...DEFAULT_RING_CONFIG, shape: "signet" } as unknown as RingConfig));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.config.shape).toBe("band");
  });

  it("builds the share URL with only the c parameter", () => {
    const url = new URL(buildShareUrl("https://example.com/en/constructor?utm=1&c=old#x", DEFAULT_RING_CONFIG));
    expect(url.pathname).toBe("/en/constructor");
    expect([...url.searchParams.keys()]).toEqual(["c"]);
    expect(url.hash).toBe("");
    const decoded = decodeConfig(url.searchParams.get("c"));
    expect(decoded.ok).toBe(true);
  });

  it("contains no personal data: only ring config keys", () => {
    const decoded = JSON.parse(Buffer.from(encodeConfig(rich), "base64url").toString("utf8")) as Record<string, unknown>;
    expect(Object.keys(decoded).sort()).toEqual(
      ["asymmetry", "bend", "engraving", "finish", "melt", "metal", "shape", "stones", "thickness", "twist", "ukSize", "width"].sort(),
    );
  });
});
