/**
 * Account progress sync: the server is the source of truth, this device keeps
 * an optimistic copy.
 *
 * - Changes apply in memory at once and are saved (debounced) with
 *   optimistic concurrency: every save has an id, which names the copy it
 *   produces, and lists the copies it builds on (`replaces`). If another device
 *   or tab saved first, the server answers "conflict" with its copy; local
 *   changes are replayed on top of it (`rebaseProgress`) and the save is
 *   retried. Nothing is dropped silently.
 * - Network and server failures retry with exponential backoff (with jitter);
 *   requests the server rejects (invalid, signed out, Terms not accepted) are
 *   not retried blindly.
 * - Saves are idempotent. When the answer to one is lost, the next save also
 *   lists it as replaceable, and the server remembers the latest ids
 *   (PROGRESS_RECENT_SAVES): either way its changes aren't counted twice.
 * - `refresh()` pulls newer copies saved elsewhere, without downloading the
 *   document when nothing changed; `connectProgressSync` wires it to focus,
 *   visibility, a 60 s poll and a BroadcastChannel so tabs pick up each
 *   other's saves.
 *
 * No React, no storage, no globals in the core class: it is driven through
 * its transport and methods, which keeps it testable.
 */
import {
  PROGRESS_MAX_REPLACES,
  type GetProgressResult,
  type ProgressData,
  type ProgressSnapshot,
  type SaveProgressResult,
} from "@howthefuckchess/api/progress";

import { mergeProgress, rebaseProgress, sameProgress } from "./progress-merge";

export interface ProgressTransport {
  /** With `knownSave`, the server leaves the document out when it is still that copy. */
  get(input: { knownSave?: string }): Promise<GetProgressResult>;
  save(
    input: { data: ProgressData; saveId: string; replaces: string[] },
    options: { keepalive: boolean },
  ): Promise<SaveProgressResult>;
}

/**
 * Why a request failed, as far as syncing is concerned. "terms": the account
 * has to accept the current Terms before it can save.
 */
export type SyncFailure =
  | "network"
  | "server"
  | "rate-limited"
  | "unauthorized"
  | "terms"
  | "rejected";

export function classifySyncError(error: unknown): SyncFailure {
  const status =
    error !== null &&
    typeof error === "object" &&
    "status" in error &&
    typeof error.status === "number"
      ? error.status
      : null;
  if (status === null || status === 0) return "network";
  if (status === 401) return "unauthorized";
  if (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    error.code === "TERMS_NOT_ACCEPTED"
  ) {
    return "terms";
  }
  if (status === 429) return "rate-limited";
  if (status === 408 || status >= 500) return "server";
  if (status >= 400) return "rejected";
  return "network";
}

export type SyncPhase = "loading" | "ready" | "failed";
/**
 * - saved: the server has everything.
 * - pending: changes waiting for the debounce.
 * - saving: a save is in flight.
 * - retrying: the last save failed (see `failure`); it will be retried.
 * - error: the last save can't succeed as is (rejected, signed out or Terms not accepted).
 */
export type SaveStatus = "saved" | "pending" | "saving" | "retrying" | "error";

export interface SyncSnapshot {
  phase: SyncPhase;
  /** Why the initial load failed (phase "failed"). */
  loadFailure: SyncFailure | null;
  data: ProgressData;
  status: SaveStatus;
  failure: SyncFailure | null;
  /** Local changes the server doesn't have yet. */
  unsynced: boolean;
  /** When the local copy last matched the server (epoch ms). */
  lastSyncedAt: number | null;
}

type Updater = (data: ProgressData) => ProgressData;

/** A save that was sent: what it holds, in case its answer never comes. Each one contains the ones before it. */
type SentSave = { id: string; data: ProgressData; revision: number };

export interface ProgressSyncOptions {
  transport: ProgressTransport;
  createInitial: () => ProgressData;
  /** Quiet period before changes are saved. */
  debounceMs?: number;
  /** First retry delay; doubles per failure up to `retryMaxMs`. */
  retryBaseMs?: number;
  retryMaxMs?: number;
  /** Saves bigger than this can't use `keepalive` (browsers cap those bodies at 64 KiB). */
  keepaliveMaxBytes?: number;
  /** Progress to fold into the account once it is loaded (guest progress), or null. */
  takePendingImport?: () => ProgressData | null;
  /** The imported progress is safely on the server. */
  onImported?: () => void;
  /** The server no longer accepts this session. */
  onUnauthorized?: (hadUnsyncedChanges: boolean) => void;
  /** The server wants a newer version of the Terms accepted than this app knows about. */
  onTermsRequired?: () => void;
  /**
   * The account holder's name. Imported progress carries the nickname picked
   * as a guest, which must not rename the account.
   */
  accountName?: string;
  random?: () => number;
}

const DEFAULTS = {
  debounceMs: 800,
  retryBaseMs: 1_000,
  retryMaxMs: 60_000,
  keepaliveMaxBytes: 60_000,
} as const;
/** Back-to-back conflicts before backing off (another device saving in a tight loop). */
const MAX_CONFLICTS_PER_SAVE = 5;
const RATE_LIMIT_MIN_DELAY_MS = 15_000;
/** Focus and visibility events often come in pairs: don't refetch twice. */
const REFRESH_MIN_INTERVAL_MS = 2_000;

const encoder = new TextEncoder();

/** 128 random bits. Not `crypto.randomUUID()`, which plain http (a phone on the dev server) doesn't have. */
function newSaveId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export class ProgressSync {
  readonly #options: ProgressSyncOptions;
  readonly #listeners = new Set<() => void>();
  readonly #savedListeners = new Set<(saveId: string) => void>();

  #active = false;
  #phase: SyncPhase = "loading";
  #loadFailure: SyncFailure | null = null;
  #loadToken = 0;
  #queued: Updater[] = [];

  /** Server copy the local one builds on (null: the server has none). */
  #base: ProgressData | null = null;
  /** Id of the save that produced that copy. */
  #baseSave: string | null = null;
  #local: ProgressData;
  #revision = 0;
  #savedRevision = 0;
  /** Revision of the last `replace()`: until it is saved, conflicts overwrite instead of merging. */
  #overwriteRevision = -1;
  /** Revision that brought in guest progress. */
  #importRevision = -1;
  /** Saves whose answer hasn't come, oldest first: any of them may have got through, or still do. */
  #unanswered: SentSave[] = [];

  #saving: Promise<boolean> | null = null;
  /** Latest revision sent with `keepalive`: no need to send it again on the way out. */
  #keepaliveRevision = -1;
  #status: SaveStatus = "saved";
  #failure: SyncFailure | null = null;
  #attempt = 0;
  #debounceTimer: ReturnType<typeof setTimeout> | null = null;
  #retryTimer: ReturnType<typeof setTimeout> | null = null;

  #refreshing = false;
  #refreshAgain = false;
  #lastRefreshAt = 0;
  #lastSyncedAt: number | null = null;
  #waiters: { revision: number; resolve: () => void; reject: (reason: Error) => void }[] = [];

  #snapshot: SyncSnapshot;

  constructor(options: ProgressSyncOptions) {
    this.#options = options;
    this.#local = options.createInitial();
    this.#snapshot = this.#buildSnapshot();
  }

  /* ---------------- Store protocol (useSyncExternalStore) ---------------- */

  getSnapshot = (): SyncSnapshot => this.#snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Called after every successful save with its id. */
  onSaved(listener: (saveId: string) => void): () => void {
    this.#savedListeners.add(listener);
    return () => this.#savedListeners.delete(listener);
  }

  /** Names the server copy this device has. */
  get baseSave(): string | null {
    return this.#baseSave;
  }

  get #dirty(): boolean {
    return this.#revision !== this.#savedRevision;
  }

  get #overwriting(): boolean {
    return this.#overwriteRevision > this.#savedRevision;
  }

  /**
   * What the local and the server copy both derive from. Devices that start on
   * an account with nothing saved share the empty document, except while guest
   * progress is on its way: another tab may be bringing in the same one, and
   * adding both up would count it twice (null: unknown, keep the best of each).
   */
  get #ancestor(): ProgressData | null {
    if (this.#base || this.#importRevision > this.#savedRevision) return this.#base;
    return this.#options.createInitial();
  }

  /* ---------------- Lifecycle ---------------- */

  /** Loads the account's progress (once) and enables saving. Safe to call again after `stop()`. */
  start(): void {
    if (this.#active) return;
    this.#active = true;
    if (this.#phase !== "ready") void this.#load();
    else if (this.#dirty) this.#scheduleSave();
  }

  /** Stops timers and ignores pending loads. A save already in flight still completes. */
  stop(): void {
    this.#active = false;
    this.#loadToken += 1;
    this.#clearTimers();
    const waiters = this.#waiters;
    this.#waiters = [];
    for (const waiter of waiters) waiter.reject(new Error("Progress sync stopped"));
  }

  /** Tries the initial load again (after a failure). */
  retryLoad(): void {
    if (this.#active && this.#phase === "failed") void this.#load();
  }

  async #load(): Promise<void> {
    const token = ++this.#loadToken;
    this.#phase = "loading";
    this.#loadFailure = null;
    this.#emit();
    let snapshot: GetProgressResult;
    try {
      snapshot = await this.#options.transport.get({});
    } catch (error) {
      if (token !== this.#loadToken) return;
      const failure = classifySyncError(error);
      this.#phase = "failed";
      this.#loadFailure = failure;
      this.#emit();
      if (failure === "unauthorized") this.#options.onUnauthorized?.(false);
      return;
    }
    // "unchanged" can't happen here: no known copy was named.
    if (token !== this.#loadToken || snapshot.status === "unchanged") return;

    this.#setBase(snapshot);
    let local = snapshot.data ?? this.#options.createInitial();
    // Changes made before the copy arrived are applied on top of it.
    for (const updater of this.#queued) local = updater(local);
    const changed = this.#queued.length > 0;
    this.#queued = [];
    this.#local = local;
    this.#savedRevision = this.#revision;
    if (changed) this.#revision += 1;
    this.#phase = "ready";
    this.#lastSyncedAt = Date.now();
    this.#status = this.#dirty ? "pending" : "saved";
    this.#emit();

    this.#importPending();
    if (this.#dirty) void this.flush();
  }

  #importPending(): void {
    const incoming = this.#options.takePendingImport?.();
    if (!incoming) return;
    const fresh = this.#base === null && !this.#dirty;
    // A brand-new account takes the guest progress as is; otherwise both are united.
    const merged = fresh ? incoming : mergeProgress(this.#local, incoming);
    // An account that already introduced itself keeps that name; a new one uses its sign-up name.
    const name = (this.#local.onboarded && this.#local.profile.name) || this.#options.accountName;
    this.#apply(name ? { ...merged, profile: { ...merged.profile, name } } : merged);
    const revision = this.#revision;
    this.#importRevision = revision;
    this.#whenSaved(revision).then(
      () => this.#options.onImported?.(),
      () => {
        // Stopped before it reached the server: the guest copy stays where it was.
      },
    );
  }

  #whenSaved(revision: number): Promise<void> {
    if (this.#savedRevision >= revision) return Promise.resolve();
    return new Promise((resolve, reject) => this.#waiters.push({ revision, resolve, reject }));
  }

  /* ---------------- Local changes ---------------- */

  /** Applies a change in memory now and saves it shortly. */
  update(updater: Updater): void {
    if (this.#phase !== "ready") {
      this.#queued.push(updater);
      return;
    }
    const next = updater(this.#local);
    if (next === this.#local) return;
    this.#apply(next);
    this.#scheduleSave();
  }

  /** Replaces the whole document (reset); it wins over concurrent saves from elsewhere. */
  replace(data: ProgressData): Promise<boolean> {
    if (this.#phase !== "ready") return Promise.resolve(false);
    this.#apply(data);
    this.#overwriteRevision = this.#revision;
    return this.flush();
  }

  #apply(next: ProgressData): void {
    this.#local = next;
    this.#revision += 1;
    if (this.#status === "saved") this.#status = "pending";
    this.#emit();
  }

  /* ---------------- Saving ---------------- */

  #scheduleSave(delay = this.#options.debounceMs ?? DEFAULTS.debounceMs): void {
    if (!this.#active || this.#retryTimer) return;
    if (this.#debounceTimer) clearTimeout(this.#debounceTimer);
    this.#debounceTimer = setTimeout(() => {
      this.#debounceTimer = null;
      void this.flush();
    }, delay);
  }

  /**
   * Saves pending changes now. Resolves true once the server has everything
   * (including changes made while saving), false if a save failed.
   */
  async flush({ keepalive = false }: { keepalive?: boolean } = {}): Promise<boolean> {
    if (this.#debounceTimer) {
      clearTimeout(this.#debounceTimer);
      this.#debounceTimer = null;
    }
    if (this.#phase !== "ready") return !this.#dirty && this.#queued.length === 0;
    // Bounded: each round either saves or fails; this only repeats while changes keep coming in.
    for (let round = 0; round < 10; round += 1) {
      if (this.#saving) {
        await this.#saving;
        continue;
      }
      if (!this.#dirty) return true;
      this.#saving = this.#save(keepalive);
      try {
        if (!(await this.#saving)) return false;
      } finally {
        this.#saving = null;
      }
    }
    return !this.#dirty;
  }

  async #save(keepalive: boolean): Promise<boolean> {
    if (this.#retryTimer) {
      clearTimeout(this.#retryTimer);
      this.#retryTimer = null;
    }
    let conflicts = 0;
    while (this.#dirty) {
      this.#setStatus("saving");
      const { save, answer } = this.#send(keepalive && this.#fitsKeepalive(this.#local));
      let result: SaveProgressResult;
      try {
        result = await answer;
      } catch (error) {
        this.#saveFailed(classifySyncError(error));
        return false;
      }

      if (result.status === "saved") {
        this.#base = save.data;
        this.#baseSave = save.id;
        // Only one sent later, on the way out of the page, can still get through.
        this.#unanswered = this.#unanswered.slice(this.#unanswered.indexOf(save) + 1);
        this.#savedRevision = Math.max(this.#savedRevision, save.revision);
        this.#attempt = 0;
        this.#failure = null;
        this.#lastSyncedAt = Date.now();
        this.#settleWaiters();
        this.#setStatus(this.#dirty ? "saving" : "saved");
        for (const listener of this.#savedListeners) listener(save.id);
        continue;
      }

      // Conflict: someone else saved first, or an earlier save of ours got
      // through and its answer was lost. Replay our changes on the newer copy.
      conflicts += 1;
      this.#settleUnanswered(result);
      if (result.data && !this.#overwriting) {
        this.#local = rebaseProgress(this.#ancestor, this.#local, result.data);
      }
      this.#setBase(result);
      if (!this.#overwriting && sameProgress(this.#local, this.#base)) {
        // Our changes were already there: nothing left to save.
        this.#savedRevision = this.#revision;
        this.#lastSyncedAt = Date.now();
        this.#settleWaiters();
      }
      this.#emit();
      if (conflicts >= MAX_CONFLICTS_PER_SAVE && this.#dirty) {
        this.#saveFailed("server");
        return false;
      }
    }
    this.#setStatus("saved");
    return true;
  }

  #setBase({ data, recentSaves }: Pick<ProgressSnapshot, "data" | "recentSaves">): void {
    this.#base = data;
    this.#baseSave = recentSaves[0] ?? null;
    // The same changes now sit on another copy: what was sent before won't do.
    this.#keepaliveRevision = -1;
  }

  /** Sends the local copy. */
  #send(keepalive: boolean): { save: SentSave; answer: Promise<SaveProgressResult> } {
    const save = { id: newSaveId(), data: this.#local, revision: this.#revision };
    // It contains the server copy it builds on and every unanswered save, so it
    // may take the place of whichever of them the server has. Any left out is
    // recognized when the server answers "conflict".
    const unanswered = this.#unanswered.map(({ id }) => id).slice(1 - PROGRESS_MAX_REPLACES);
    const replaces = this.#baseSave ? [this.#baseSave, ...unanswered] : unanswered;
    this.#unanswered.push(save);
    if (keepalive) this.#keepaliveRevision = save.revision;
    const answer = this.#options.transport
      .save({ data: save.data, saveId: save.id, replaces }, { keepalive })
      .catch((error: unknown) => {
        if (keepalive) this.#keepaliveRevision = -1;
        throw error;
      });
    return { save, answer };
  }

  /**
   * Another server copy arrived. If one of our unanswered saves is part of it,
   * the latest such save is the common ancestor: replaying its changes would
   * count them twice. Those sent before it can't get through anymore; nor can
   * any, if none did.
   */
  #settleUnanswered({ recentSaves }: Pick<ProgressSnapshot, "recentSaves">): void {
    const index = this.#unanswered.findLastIndex((save) => recentSaves.includes(save.id));
    const landed = this.#unanswered[index];
    this.#unanswered = landed ? this.#unanswered.slice(index + 1) : [];
    if (!landed) return;
    this.#base = landed.data;
    this.#savedRevision = Math.max(this.#savedRevision, landed.revision);
    this.#settleWaiters();
  }

  #saveFailed(failure: SyncFailure): void {
    this.#failure = failure;
    if (failure === "unauthorized" || failure === "terms" || failure === "rejected") {
      // Retrying the same request can't help; a new change or retryNow() will try again.
      this.#setStatus("error");
      if (failure === "unauthorized") this.#options.onUnauthorized?.(this.#dirty);
      if (failure === "terms") this.#options.onTermsRequired?.();
      return;
    }
    this.#attempt += 1;
    this.#setStatus("retrying");
    if (!this.#active) return;
    const maxMs = this.#options.retryMaxMs ?? DEFAULTS.retryMaxMs;
    const baseMs = this.#options.retryBaseMs ?? DEFAULTS.retryBaseMs;
    const backoff = Math.min(maxMs, baseMs * 2 ** (this.#attempt - 1));
    const jittered = backoff / 2 + (backoff / 2) * (this.#options.random ?? Math.random)();
    const delay =
      failure === "rate-limited" ? Math.max(jittered, RATE_LIMIT_MIN_DELAY_MS) : jittered;
    if (this.#retryTimer) clearTimeout(this.#retryTimer);
    this.#retryTimer = setTimeout(() => {
      this.#retryTimer = null;
      void this.flush();
    }, delay);
  }

  /** Retries right away (connection back, or the learner asked). */
  retryNow(): void {
    if (!this.#active) return;
    if (this.#phase === "failed") {
      void this.#load();
      return;
    }
    if (!this.#dirty) return;
    if (this.#retryTimer) {
      clearTimeout(this.#retryTimer);
      this.#retryTimer = null;
    }
    this.#attempt = 0;
    void this.flush();
  }

  #settleWaiters(): void {
    const ready = this.#waiters.filter((waiter) => waiter.revision <= this.#savedRevision);
    this.#waiters = this.#waiters.filter((waiter) => waiter.revision > this.#savedRevision);
    for (const waiter of ready) waiter.resolve();
  }

  #fitsKeepalive(data: ProgressData): boolean {
    const limit = this.#options.keepaliveMaxBytes ?? DEFAULTS.keepaliveMaxBytes;
    return encoder.encode(JSON.stringify(data)).byteLength <= limit;
  }

  /* ---------------- Leaving the page ---------------- */

  /**
   * The page is being hidden or unloaded: send what's pending with
   * `keepalive`, so the request survives the page.
   */
  flushOnExit(): void {
    if (this.#phase !== "ready" || !this.#dirty) return;
    if (!this.#saving) {
      void this.flush({ keepalive: true });
      return;
    }
    if (this.#keepaliveRevision === this.#revision || !this.#fitsKeepalive(this.#local)) return;
    // The save in flight doesn't have the latest changes, or may die with the
    // page: send them on their own. Whether or not the other one gets there
    // first, the server takes this one.
    this.#send(true).answer.catch(() => {
      // The page is going away; the next visit reconciles.
    });
  }

  /** True when leaving now would lose changes: unsynced, and they can't be sent on the way out. */
  get atRiskOnExit(): boolean {
    if (this.#phase !== "ready" || !this.#dirty) return false;
    if (this.#status === "retrying" || this.#status === "error") return true;
    return !this.#fitsKeepalive(this.#local);
  }

  /* ---------------- Pulling changes from elsewhere ---------------- */

  /**
   * Fetches the server copy and adopts it if it's another one: replaced when
   * there are no local changes, merged with them otherwise.
   */
  async refresh({ force = false }: { force?: boolean } = {}): Promise<void> {
    if (!this.#active || this.#phase !== "ready") return;
    if (this.#refreshing) {
      if (force) this.#refreshAgain = true;
      return;
    }
    if (!force && Date.now() - this.#lastRefreshAt < REFRESH_MIN_INTERVAL_MS) return;
    if (this.#saving) {
      // A save in flight learns about older copies through its own conflict;
      // one saved elsewhere right after it needs a look once it's done.
      if (force) void this.#saving.finally(() => void this.refresh({ force: true }));
      return;
    }

    this.#refreshing = true;
    this.#lastRefreshAt = Date.now();
    const knownSave = this.#baseSave ?? undefined;
    let snapshot: GetProgressResult | null = null;
    try {
      snapshot = await this.#options.transport.get({ knownSave });
    } catch (error) {
      if (classifySyncError(error) === "unauthorized") this.#options.onUnauthorized?.(this.#dirty);
    } finally {
      this.#refreshing = false;
    }

    // Our copy moved on while waiting: the answer may be older than it.
    const outdated = (this.#baseSave ?? undefined) !== knownSave;
    if (snapshot?.status === "changed" && !outdated) this.#adopt(snapshot);
    if (this.#refreshAgain) {
      this.#refreshAgain = false;
      void this.refresh({ force: true });
    }
  }

  #adopt(snapshot: ProgressSnapshot): void {
    if (!this.#active || this.#saving || !snapshot.data) return;
    this.#settleUnanswered(snapshot);
    if (!this.#dirty) {
      this.#setBase(snapshot);
      this.#local = snapshot.data;
      this.#lastSyncedAt = Date.now();
      // A save that looked failed may turn out to have got through.
      this.#clearTimers();
      this.#attempt = 0;
      this.#status = "saved";
      this.#emit();
      return;
    }
    if (!this.#overwriting) {
      this.#local = rebaseProgress(this.#ancestor, this.#local, snapshot.data);
    }
    this.#setBase(snapshot);
    if (!this.#overwriting && sameProgress(this.#local, this.#base)) {
      this.#savedRevision = this.#revision;
      this.#lastSyncedAt = Date.now();
      this.#settleWaiters();
      this.#setStatus("saved");
    }
    this.#emit();
    if (this.#dirty) this.#scheduleSave();
  }

  /* ---------------- Internals ---------------- */

  #clearTimers(): void {
    if (this.#debounceTimer) clearTimeout(this.#debounceTimer);
    if (this.#retryTimer) clearTimeout(this.#retryTimer);
    this.#debounceTimer = null;
    this.#retryTimer = null;
  }

  #setStatus(status: SaveStatus): void {
    if (this.#status === status) return;
    this.#status = status;
    this.#emit();
  }

  #buildSnapshot(): SyncSnapshot {
    return {
      phase: this.#phase,
      loadFailure: this.#loadFailure,
      data: this.#local,
      status: this.#status,
      failure: this.#status === "retrying" || this.#status === "error" ? this.#failure : null,
      unsynced: this.#dirty || this.#queued.length > 0,
      lastSyncedAt: this.#lastSyncedAt,
    };
  }

  #emit(): void {
    this.#snapshot = this.#buildSnapshot();
    for (const listener of this.#listeners) listener();
  }
}

/* ------------------------------------------------------------------ */
/* Browser wiring                                                      */
/* ------------------------------------------------------------------ */

export const PROGRESS_CHANNEL = "htfc-progress";
const POLL_INTERVAL_MS = 60_000;
const IDLE_AFTER_MS = 10 * 60_000;

type ChannelMessage = { type: "saved"; userId: string; saveId: string };

function isChannelMessage(value: unknown): value is ChannelMessage {
  if (value === null || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;
  return (
    message.type === "saved" &&
    typeof message.userId === "string" &&
    typeof message.saveId === "string"
  );
}

/**
 * Keeps a sync fresh while the page is open: refetch on focus, on becoming
 * visible and every 60 s while visible; tell other tabs about saves; save on
 * the way out; warn before unloading only when changes would be lost.
 */
export function connectProgressSync(sync: ProgressSync, userId: string): () => void {
  const channel =
    typeof BroadcastChannel === "function" ? new BroadcastChannel(PROGRESS_CHANNEL) : null;
  const visible = () => document.visibilityState === "visible";

  const stopSaved = sync.onSaved((saveId) => {
    const message: ChannelMessage = { type: "saved", userId, saveId };
    channel?.postMessage(message);
  });
  if (channel) {
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (
        isChannelMessage(event.data) &&
        event.data.userId === userId &&
        event.data.saveId !== sync.baseSave
      ) {
        void sync.refresh({ force: true });
      }
    };
  }

  const onFocus = () => void sync.refresh();
  const onVisibility = () => {
    if (visible()) {
      sync.retryNow();
      void sync.refresh();
    } else {
      sync.flushOnExit();
    }
  };
  const onOnline = () => sync.retryNow();
  const onPageHide = () => sync.flushOnExit();
  const onPageShow = (event: PageTransitionEvent) => {
    // Restored from the back/forward cache: the world may have moved on.
    if (event.persisted) void sync.refresh({ force: true });
  };
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (sync.atRiskOnExit) {
      event.preventDefault();
      // Legacy browsers only show the prompt with a returnValue.
      event.returnValue = "";
      return;
    }
    sync.flushOnExit();
  };
  // A tab left open and forgotten stops asking (the database can then sleep),
  // and catches up as soon as someone touches it.
  let lastActivity = Date.now();
  const idle = () => Date.now() - lastActivity > IDLE_AFTER_MS;
  const onActivity = () => {
    const wasIdle = idle();
    lastActivity = Date.now();
    if (wasIdle) void sync.refresh();
  };
  const poll = setInterval(() => {
    if (visible() && !idle()) void sync.refresh();
  }, POLL_INTERVAL_MS);

  window.addEventListener("pointerdown", onActivity, { passive: true });
  window.addEventListener("keydown", onActivity);
  window.addEventListener("focus", onFocus);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener("beforeunload", onBeforeUnload);

  return () => {
    clearInterval(poll);
    window.removeEventListener("pointerdown", onActivity);
    window.removeEventListener("keydown", onActivity);
    window.removeEventListener("focus", onFocus);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("pageshow", onPageShow);
    window.removeEventListener("beforeunload", onBeforeUnload);
    stopSaved();
    channel?.close();
  };
}
