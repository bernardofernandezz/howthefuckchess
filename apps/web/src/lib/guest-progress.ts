/**
 * Guest mode storage: progress that lives only in this browser.
 *
 * Signed-in learners never touch these keys (their progress is on the
 * server). The access choice ("continue as guest") is stored apart from the
 * progress itself, so wiping one never implies the other.
 */
import {
  createDefaultProgress,
  hasProgress,
  parseProgress,
  type ProgressState,
} from "./progress-data";
import { mergeProgress } from "./progress-merge";
import { safeStorage } from "./safe-storage";

export const GUEST_PROGRESS_KEY = "htfc.guest.progress.v2";
export const ACCESS_KEY = "htfc.access.v1";
/** Before accounts synced, progress and the access choice shared this key. */
const LEGACY_PROGRESS_KEY = "htfc.progress.v1";

/** "guest" once someone chose to continue without an account; accounts are proven by the session alone. */
export type AccessChoice = "guest" | null;

export function readAccess(): AccessChoice {
  return safeStorage.get(ACCESS_KEY) === "guest" ? "guest" : null;
}

export function writeAccess(access: AccessChoice): void {
  if (access) safeStorage.set(ACCESS_KEY, access);
  else safeStorage.remove(ACCESS_KEY);
}

export function readGuestProgress(): ProgressState | null {
  const raw = safeStorage.get(GUEST_PROGRESS_KEY);
  if (raw === null) return null;
  try {
    return parseProgress(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeGuestProgress(state: ProgressState): boolean {
  return safeStorage.set(GUEST_PROGRESS_KEY, JSON.stringify(state));
}

export function clearGuestProgress(): void {
  safeStorage.remove(GUEST_PROGRESS_KEY);
}

/** Guest progress worth importing into an account, or null (empty progress is just discarded). */
export function takeGuestProgressForImport(): ProgressState | null {
  const guest = readGuestProgress();
  if (guest && hasProgress(guest)) return guest;
  clearGuestProgress();
  return null;
}

/**
 * One-time move of the pre-accounts key to the guest key. Whoever used it
 * (guest or account) keeps their progress: guests keep playing with it, and
 * a signed-in learner gets it merged into their account on the next load.
 * The legacy key is only deleted once its content is safely stored.
 */
export function migrateLegacyProgress(): void {
  const raw = safeStorage.get(LEGACY_PROGRESS_KEY);
  if (raw === null) return;
  let legacy: unknown = null;
  try {
    legacy = JSON.parse(raw);
  } catch {
    // Unreadable: nothing to save.
  }
  if (
    legacy !== null &&
    typeof legacy === "object" &&
    "access" in legacy &&
    legacy.access === "guest"
  ) {
    if (readAccess() === null) writeAccess("guest");
  }
  const data = parseProgress(legacy);
  if (data && hasProgress(data)) {
    const existing = readGuestProgress();
    if (!writeGuestProgress(existing ? mergeProgress(existing, data) : data)) return;
  }
  safeStorage.remove(LEGACY_PROGRESS_KEY);
}

type Listener = () => void;

/** Guest progress as an external store: every change is written through to localStorage. */
export class GuestProgressStore {
  #state: ProgressState;
  #listeners = new Set<Listener>();
  #unsubscribeStorage: (() => void) | null = null;

  constructor() {
    this.#state = readGuestProgress() ?? createDefaultProgress();
  }

  getSnapshot = (): ProgressState => this.#state;

  subscribe = (listener: Listener): (() => void) => {
    this.#listeners.add(listener);
    // Another tab of the same guest saved: show what it saved.
    this.#unsubscribeStorage ??= safeStorage.subscribe(GUEST_PROGRESS_KEY, () => {
      this.#set(readGuestProgress() ?? createDefaultProgress());
    });
    return () => {
      this.#listeners.delete(listener);
      if (this.#listeners.size === 0) {
        this.#unsubscribeStorage?.();
        this.#unsubscribeStorage = null;
      }
    };
  };

  update(updater: (state: ProgressState) => ProgressState): void {
    const next = updater(this.#state);
    if (next === this.#state) return;
    writeGuestProgress(next);
    this.#set(next);
  }

  /** Wipes guest progress from this browser and starts over from defaults. */
  clear(): void {
    clearGuestProgress();
    this.#set(createDefaultProgress());
  }

  #set(state: ProgressState): void {
    this.#state = state;
    for (const listener of this.#listeners) listener();
  }
}
