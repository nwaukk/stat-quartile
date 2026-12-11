export const STORAGE_SCHEMA_VERSION = 1;

const memoryFallback = new Map<string, string>();
let storageAvailableCache: boolean | null = null;

export function isLocalStorageAvailable(): boolean {
  if (storageAvailableCache !== null) return storageAvailableCache;
  try {
    const testKey = '__svl_storage_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    storageAvailableCache = true;
    return true;
  } catch {
    storageAvailableCache = false;
    return false;
  }
}

export function resetStorageAvailabilityCache(): void {
  storageAvailableCache = null;
}

interface VersionedEnvelope<T> {
  version: number;
  data: T;
}

export function loadVersioned<T>(
  key: string,
  fallback: T,
  migrate?: (oldData: unknown, oldVersion: number) => T,
): T {
  try {
    const raw = isLocalStorageAvailable()
      ? window.localStorage.getItem(key)
      : memoryFallback.get(key) ?? null;
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<VersionedEnvelope<T>>;
    if (typeof parsed !== 'object' || parsed === null || !('data' in parsed)) {
      return fallback;
    }
    const ver = typeof parsed.version === 'number' ? parsed.version : 0;
    if (ver !== STORAGE_SCHEMA_VERSION && migrate) {
      return migrate(parsed.data, ver);
    }
    return parsed.data as T;
  } catch {
    return fallback;
  }
}

export function saveVersioned<T>(key: string, data: T): boolean {
  const envelope: VersionedEnvelope<T> = {
    version: STORAGE_SCHEMA_VERSION,
    data,
  };
  try {
    const serialised = JSON.stringify(envelope);
    if (isLocalStorageAvailable()) {
      window.localStorage.setItem(key, serialised);
      return true;
    }
    memoryFallback.set(key, serialised);
    return false;
  } catch {
    try {
      memoryFallback.set(key, JSON.stringify(envelope));
    } catch {
      // Ignore memory serialisation errors
    }
    return false;
  }
}

export function testLocalStorageHealth(): { ok: boolean; message: string } {
  try {
    const key = '__svl_health_check__';
    const payload = `ok-${Date.now()}`;
    window.localStorage.setItem(key, payload);
    const read = window.localStorage.getItem(key);
    window.localStorage.removeItem(key);
    if (read === payload) {
      return { ok: true, message: 'localStorage read/write passed.' };
    }
    return { ok: false, message: 'localStorage readback mismatch.' };
  } catch (err) {
    return {
      ok: false,
      message: `localStorage unavailable (${err instanceof Error ? err.message : 'blocked'}). Running in memory.`,
    };
  }
}
