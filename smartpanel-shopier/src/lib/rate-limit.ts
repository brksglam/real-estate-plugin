const WINDOW_MS = 60 * 1000;

type Entry = {
  timestamps: number[];
};

const store = new Map<string, Entry>();

export function rateLimit(key: string, limit: number) {
  const now = Date.now();
  const entry = store.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (entry.timestamps.length >= limit) {
    store.set(key, entry);
    return { success: false, retryAfter: WINDOW_MS - (now - entry.timestamps[0]) };
  }

  entry.timestamps.push(now);
  store.set(key, entry);
  return { success: true };
}

export function resetRateLimit(key: string) {
  store.delete(key);
}

