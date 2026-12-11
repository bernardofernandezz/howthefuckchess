/**
 * Small fixed-window, in-memory rate limiter. Per process: fine for a single
 * API container; use a shared store if the API is ever scaled horizontally.
 */
export class FixedWindowRateLimiter {
  readonly #buckets = new Map<string, { count: number; resetAt: number }>();
  readonly #sweeper: NodeJS.Timeout;

  constructor(
    readonly max: number,
    readonly windowMs: number,
    readonly maxKeys = 100_000,
  ) {
    this.#sweeper = setInterval(() => this.#sweep(), windowMs);
    this.#sweeper.unref();
  }

  /** Counts one hit for `key`; returns the seconds to wait when over the limit. */
  hit(key: string, now = Date.now()): { allowed: true } | { allowed: false; retryAfter: number } {
    let bucket = this.#buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      if (!bucket && this.#buckets.size >= this.maxKeys) this.#sweep(now);
      bucket = { count: 0, resetAt: now + this.windowMs };
      this.#buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count <= this.max) return { allowed: true };
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }

  #sweep(now = Date.now()): void {
    for (const [key, bucket] of this.#buckets) {
      if (bucket.resetAt <= now) this.#buckets.delete(key);
    }
    // Still full (sustained flood of distinct keys): drop the oldest entries.
    if (this.#buckets.size >= this.maxKeys) {
      const excess = this.#buckets.size - Math.floor(this.maxKeys * 0.9);
      let removed = 0;
      for (const key of this.#buckets.keys()) {
        if (removed++ >= excess) break;
        this.#buckets.delete(key);
      }
    }
  }

  dispose(): void {
    clearInterval(this.#sweeper);
    this.#buckets.clear();
  }
}
