"use client";

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const invalidatedKeys = new Set<string>();

const SESSION_PREFIX = "sl_swr:";
const SESSION_MIRROR_PREFIXES = ["home:", "journal:", "calendar:", "analytics:"];

function shouldMirrorSession(key: string): boolean {
  return SESSION_MIRROR_PREFIXES.some((p) => key.startsWith(p));
}

export function getCached<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem) {
    return mem.data as T;
  }
  if (typeof window !== "undefined" && shouldMirrorSession(key)) {
    try {
      const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${key}`);
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEntry<T>;
        if (parsed && "data" in parsed) {
          memoryCache.set(key, parsed);
          return parsed.data;
        }
      }
    } catch {
      // ignore sessionStorage quota / parse errors
    }
  }
  return null;
}

export function setCached<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { data, ts: Date.now() };
  memoryCache.set(key, entry);
  invalidatedKeys.delete(key);
  if (typeof window !== "undefined" && shouldMirrorSession(key)) {
    try {
      window.sessionStorage.setItem(
        `${SESSION_PREFIX}${key}`,
        JSON.stringify(entry)
      );
    } catch {
      // ignore quota errors
    }
  }
}

export function invalidatePrefixes(prefixes: string[]): void {
  for (const key of memoryCache.keys()) {
    if (prefixes.some((p) => key.startsWith(p))) {
      invalidatedKeys.add(key);
    }
  }
  if (typeof window !== "undefined") {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith(SESSION_PREFIX)) {
          const bare = k.slice(SESSION_PREFIX.length);
          if (prefixes.some((p) => bare.startsWith(p))) {
            toRemove.push(k);
          }
        }
      }
      for (const k of toRemove) {
        window.sessionStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
  }
}

export async function fetchSWR<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: {
    staleMs?: number;
    onData: (data: T) => void;
    force?: boolean;
  }
): Promise<T | null> {
  const { staleMs = 15_000, onData, force = false } = options;

  const existing = getCached<T>(key);
  const memEntry = memoryCache.get(key);
  const isStale =
    force ||
    invalidatedKeys.has(key) ||
    !memEntry ||
    Date.now() - memEntry.ts > staleMs;

  if (existing !== null) {
    onData(existing);
    if (!isStale) {
      return existing;
    }
  }

  let promise = inFlightRequests.get(key) as Promise<T> | undefined;
  if (!promise) {
    promise = fetcher().finally(() => {
      inFlightRequests.delete(key);
    });
    inFlightRequests.set(key, promise);
  }

  try {
    const fresh = await promise;
    const prevJson = existing !== null ? JSON.stringify(existing) : null;
    const nextJson = JSON.stringify(fresh);
    setCached(key, fresh);
    if (prevJson !== nextJson) {
      onData(fresh);
    }
    return fresh;
  } catch {
    return existing;
  }
}

export function prefetchJSON(key: string, url: string): void {
  if (typeof window === "undefined") return;
  const memEntry = memoryCache.get(key);
  if (
    memEntry &&
    !invalidatedKeys.has(key) &&
    Date.now() - memEntry.ts < 20_000
  ) {
    return;
  }
  if (inFlightRequests.has(key)) return;

  const p = fetch(url)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data) setCached(key, data);
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inFlightRequests.delete(key);
    });
  inFlightRequests.set(key, p);
}
