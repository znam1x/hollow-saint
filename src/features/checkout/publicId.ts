import { randomBytes } from "node:crypto";

/**
 * Public order id: 12 characters of Crockford base32 (no I, L, O, U), 60 random bits from the
 * operating system's random generator. It is not sequential and cannot be guessed. Server only.
 */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // 32 characters, so `byte & 31` is uniform
const PUBLIC_ID_LENGTH = 12;
const PUBLIC_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{12}$/;

export function generatePublicId(): string {
  const bytes = randomBytes(PUBLIC_ID_LENGTH);
  let id = "";
  for (const byte of bytes) id += ALPHABET[byte & 31];
  return id;
}

export function isPublicId(value: string): boolean {
  return PUBLIC_ID_PATTERN.test(value);
}

/** "ABCD1234WXYZ" -> "HS-ABCD-1234-WXYZ" (for people; the URL uses the plain id). */
export function formatOrderNumber(publicId: string): string {
  return `HS-${publicId.slice(0, 4)}-${publicId.slice(4, 8)}-${publicId.slice(8, 12)}`;
}
