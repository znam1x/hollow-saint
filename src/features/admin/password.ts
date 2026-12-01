import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Compares the typed password with ADMIN_PASSWORD. Both are hashed with SHA-256 first, so the two
 * buffers always have the same length (the length of the real password does not leak) and
 * `timingSafeEqual` takes the same time whatever the input. Server only.
 */
export function passwordMatches(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}
