import { ADMIN_LOGIN_MAX_FAILURES, ADMIN_LOGIN_WINDOW_MS } from "@/lib/constants";

/**
 * Failed-login limiter: at most `maxFailures` failures per `windowMs` for one key (the client IP).
 * Sliding window, kept in the memory of the server process. That is enough for a one-process
 * SQLite portfolio site; with several server processes each would count on its own, and a restart
 * forgets everything (a shared store such as the database or Redis would be needed then).
 *
 * - `check` says whether an attempt may be tried now (and, if not, when it may be);
 * - only a WRONG password is recorded (`recordFailure`), a blocked attempt is not, so an attacker
 *   cannot keep the block going for ever;
 * - a right password clears the record (`reset`).
 */

type LimiterCheck = { allowed: true } | { allowed: false; retryAt: number };

export class LoginLimiter {
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly maxFailures: number = ADMIN_LOGIN_MAX_FAILURES,
    private readonly windowMs: number = ADMIN_LOGIN_WINDOW_MS,
    /** Upper bound of tracked keys, so a flood of different IPs cannot fill the memory. */
    private readonly maxKeys: number = 5000,
  ) {}

  private recent(key: string, now: number): number[] {
    const list = (this.failures.get(key) ?? []).filter((time) => now - time < this.windowMs);
    if (list.length === 0) this.failures.delete(key);
    else this.failures.set(key, list);
    return list;
  }

  check(key: string, now: number): LimiterCheck {
    const list = this.recent(key, now);
    if (list.length < this.maxFailures) return { allowed: true };
    // Blocked until the oldest of the counted failures leaves the window.
    const oldest = list[list.length - this.maxFailures] ?? list[0] ?? now;
    return { allowed: false, retryAt: oldest + this.windowMs };
  }

  recordFailure(key: string, now: number): void {
    const list = this.recent(key, now);
    list.push(now);
    this.failures.set(key, list);
    if (this.failures.size > this.maxKeys) this.prune(now);
  }

  reset(key: string): void {
    this.failures.delete(key);
  }

  /** Drops expired keys; if that is not enough, the oldest keys. */
  private prune(now: number): void {
    for (const key of [...this.failures.keys()]) this.recent(key, now);
    while (this.failures.size > this.maxKeys) {
      const first = this.failures.keys().next();
      if (first.done) break;
      this.failures.delete(first.value);
    }
  }

  get size(): number {
    return this.failures.size;
  }
}

const globalForLimiter = globalThis as unknown as { hsLoginLimiter?: LoginLimiter };

/** One limiter per process (kept on globalThis so hot reloads and separate route bundles share it). */
export function getLoginLimiter(): LoginLimiter {
  globalForLimiter.hsLoginLimiter ??= new LoginLimiter();
  return globalForLimiter.hsLoginLimiter;
}
