interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 menit
const MAX_KEYS = 5000;

const globalStore = globalThis as unknown as {
  __menosidakLoginRateLimit?: Map<string, RateLimitEntry>;
};

function getStore(): Map<string, RateLimitEntry> {
  if (!globalStore.__menosidakLoginRateLimit) {
    globalStore.__menosidakLoginRateLimit = new Map<string, RateLimitEntry>();
  }
  return globalStore.__menosidakLoginRateLimit;
}

function pruneExpired(store: Map<string, RateLimitEntry>, now: number) {
  if (store.size < 200) return;
  for (const [k, v] of store.entries()) {
    if (v.resetAt <= now) {
      store.delete(k);
    }
  }
  if (store.size > MAX_KEYS) {
    const excess = store.size - MAX_KEYS;
    let removed = 0;
    for (const k of store.keys()) {
      store.delete(k);
      removed++;
      if (removed >= excess) break;
    }
  }
}

export function checkLoginRateLimit(
  key: string,
  maxAttempts: number
): { allowed: boolean; retryAfterMinutes: number } {
  const now = Date.now();
  const store = getStore();
  const entry = store.get(key);

  if (!entry || entry.resetAt <= now) {
    if (entry) store.delete(key);
    return { allowed: true, retryAfterMinutes: 0 };
  }

  if (entry.count >= maxAttempts) {
    const remainingMs = Math.max(1000, entry.resetAt - now);
    return {
      allowed: false,
      retryAfterMinutes: Math.max(1, Math.ceil(remainingMs / 60000)),
    };
  }

  return { allowed: true, retryAfterMinutes: 0 };
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const store = getStore();
  pruneExpired(store, now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    existing.count += 1;
    store.set(key, existing);
  }
}

export function clearLoginFailures(key: string): void {
  getStore().delete(key);
}
