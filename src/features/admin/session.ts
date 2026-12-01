import { ADMIN_SESSION_TTL_MS } from "@/lib/constants";

/**
 * Signed session token for the admin cookie: `<payload>.<signature>`, both base64url.
 * payload   = JSON `{"exp": <epoch ms>}`
 * signature = HMAC-SHA256(secret, payload)
 *
 * Web Crypto only (no node:crypto), so the SAME code runs in the middleware (Edge runtime) and in
 * server components and Server Actions (Node). Nothing is stored on the server: the token is valid
 * while the signature is right and `exp` is in the future. `crypto.subtle.verify` compares the
 * signatures in constant time.
 */

const encoder = new TextEncoder();
const MAX_TOKEN_LENGTH = 512;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

/** A token that is valid until `now + ttl`. */
export async function signSession(secret: string, now: number, ttlMs: number = ADMIN_SESSION_TTL_MS): Promise<string> {
  const payload = toBase64Url(encoder.encode(JSON.stringify({ exp: now + ttlMs })));
  const signature = await crypto.subtle.sign("HMAC", await importKey(secret), encoder.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

/** True only for a token that was signed with `secret` and has not expired. Never throws. */
export async function verifySession(token: string | undefined | null, secret: string, now: number): Promise<boolean> {
  try {
    if (!token || token.length > MAX_TOKEN_LENGTH) return false;
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payload, signature] = parts as [string, string];
    const signatureBytes = fromBase64Url(signature);
    if (!signatureBytes || signatureBytes.length !== 32) return false;
    const valid = await crypto.subtle.verify("HMAC", await importKey(secret), signatureBytes as BufferSource, encoder.encode(payload));
    if (!valid) return false;

    const payloadBytes = fromBase64Url(payload);
    if (!payloadBytes) return false;
    const data: unknown = JSON.parse(new TextDecoder().decode(payloadBytes));
    if (typeof data !== "object" || data === null || !("exp" in data)) return false;
    const exp = (data as { exp: unknown }).exp;
    return typeof exp === "number" && Number.isFinite(exp) && exp > now;
  } catch {
    return false;
  }
}
