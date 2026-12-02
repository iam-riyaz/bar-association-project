import { AppError } from "./response";

interface Bucket {
  count: number;
  resetAt: number;
}

const globalRateStore = globalThis as unknown as {
  bamsRateLimitStore?: Map<string, Bucket>;
};

const store = globalRateStore.bamsRateLimitStore ?? new Map<string, Bucket>();
if (!globalRateStore.bamsRateLimitStore) {
  globalRateStore.bamsRateLimitStore = store;
}

let lastPruneAt = Date.now();
const PRUNE_INTERVAL_MS = 60_000; // 1 minute

function pruneExpiredBuckets(now: number): void {
  if (now - lastPruneAt < PRUNE_INTERVAL_MS && store.size < 2000) {
    return;
  }
  lastPruneAt = now;
  for (const [k, bucket] of store.entries()) {
    if (now > bucket.resetAt) {
      store.delete(k);
    }
  }
}

/**
 * Sliding/fixed window rate limiter protecting public search, verification, and auth endpoints.
 */
export function enforceRateLimit(key: string, maxRequests = 60, windowMs = 60_000): void {
  const now = Date.now();
  pruneExpiredBuckets(now);
  const current = store.get(key);

  if (!current || now > current.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (current.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    throw new AppError(
      "RATE_LIMIT_EXCEEDED",
      `Too many requests. Please retry after ${retryAfterSec} seconds.`,
      429,
      { retryAfterSec }
    );
  }

  current.count += 1;
}
