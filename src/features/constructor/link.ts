// Shareable link: the ring config as base64url(JSON) in the `c` query parameter.
// The parameter is untrusted input: its length is checked first, and the decoded value goes
// through the Zod schema. The link carries the ring config only, nothing about the person.

import { ringConfigSchema, type RingConfig } from "@/lib/schemas/ring-config";

export const LINK_PARAM = "c";
/** Longest accepted value of the `c` parameter, in characters. */
export const LINK_MAX_LENGTH = 2000;

type DecodeFailure = "missing" | "too_long" | "corrupt" | "invalid";
type DecodeResult = { ok: true; config: RingConfig } | { ok: false; reason: DecodeFailure };

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) throw new Error("not base64url");
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/** Encodes a config for the `c` parameter. */
export function encodeConfig(config: RingConfig): string {
  return toBase64Url(JSON.stringify(config));
}

/** Reads the `c` parameter. Never throws: a bad value gives a reason. */
export function decodeConfig(value: string | null | undefined): DecodeResult {
  if (value === null || value === undefined || value === "") return { ok: false, reason: "missing" };
  if (value.length > LINK_MAX_LENGTH) return { ok: false, reason: "too_long" };
  let json: unknown;
  try {
    json = JSON.parse(fromBase64Url(value));
  } catch {
    return { ok: false, reason: "corrupt" };
  }
  if (typeof json !== "object" || json === null || Array.isArray(json)) return { ok: false, reason: "invalid" };
  const parsed = ringConfigSchema.safeParse(json);
  return parsed.success ? { ok: true, config: parsed.data } : { ok: false, reason: "invalid" };
}

/** The full link to a config: the current page address with `?c=...` (other parameters are dropped). */
export function buildShareUrl(pageUrl: string, config: RingConfig): string {
  const url = new URL(pageUrl);
  url.search = "";
  url.hash = "";
  url.searchParams.set(LINK_PARAM, encodeConfig(config));
  return url.toString();
}
