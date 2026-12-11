/**
 * localStorage that never throws.
 *
 * Storage can be missing or hostile: blocked by browser policy, disabled in
 * some private modes, full (QuotaExceededError) or cleared by another tab.
 * Every access goes through try/catch; when the browser refuses, values live
 * in memory for the rest of the page's life, so the app keeps working (it
 * just forgets on reload).
 */

const memory = new Map<string, string>();

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export const safeStorage = {
  get(key: string): string | null {
    // A value that could not be persisted is newer than whatever is on disk.
    const pending = memory.get(key);
    if (pending !== undefined) return pending;
    try {
      return storage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },

  /** Returns false when the value only lives in memory (not persisted). */
  set(key: string, value: string): boolean {
    try {
      const target = storage();
      if (target) {
        target.setItem(key, value);
        memory.delete(key);
        return true;
      }
    } catch {
      // Fall through to the in-memory copy.
    }
    memory.set(key, value);
    return false;
  },

  remove(key: string): void {
    memory.delete(key);
    try {
      storage()?.removeItem(key);
    } catch {
      // Nothing persisted to remove, or storage is unavailable.
    }
  },

  /** Calls `listener` when another tab changes `key` (the `storage` event). */
  subscribe(key: string, listener: (value: string | null) => void): () => void {
    if (typeof window === "undefined") return () => {};
    const onStorage = (event: StorageEvent) => {
      // `key === null` means the whole storage was cleared.
      if (event.key !== key && event.key !== null) return;
      memory.delete(key);
      listener(event.key === null ? null : event.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },
};
