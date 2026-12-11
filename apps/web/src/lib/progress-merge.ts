/**
 * Deterministic merging of learner progress documents.
 *
 * Pure functions only (no I/O, no clock, no randomness), so the same inputs
 * always give the same output on every device. Two operations:
 *
 * - `mergeProgress(a, b)`: two-way union, used when the documents share no
 *   known ancestor (guest progress joining an account). Commutative and
 *   idempotent: nothing either side earned is dropped, nothing is counted twice.
 * - `rebaseProgress(base, local, remote)`: three-way merge, used when a save
 *   conflicts or another device saved first. `local` and `remote` both derive
 *   from `base` (the server copy this device last agreed with), so local
 *   changes are replayed on top of the remote copy: counters add up, deletions
 *   (unsaving a book, resetting progress) are respected.
 *
 * Only type imports here: `node src/lib/progress-merge.check.mjs` runs it as is.
 */
import type { ProgressData } from "@howthefuckchess/api/progress";

/** Activity entries kept: the schema maximum (PROGRESS_MAX_ACTIVITY). */
export const ACTIVITY_LIMIT = 200;
/** Moments kept per classic game (schema maximum). */
const MOMENTS_LIMIT = 100;
/** Puzzle rating bounds: the app never goes below 400, the schema caps at 10 000. */
const RATING_MIN = 400;
const RATING_MAX = 10_000;

type GameRecord = ProgressData["games"];
type Activity = ProgressData["activity"][number];
type VaultEntry = ProgressData["vaultOpened"][string];
type StreakPair = Pick<ProgressData, "streak" | "lastActiveDay">;
type BotId = keyof ProgressData["botGames"];

/* ------------------------------------------------------------------ */
/* Comparison helpers                                                  */
/* ------------------------------------------------------------------ */

/** JSON with sorted keys, so equal documents compare equal whatever their key order (jsonb reorders keys). */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => {
    if (inner === null || typeof inner !== "object" || Array.isArray(inner)) return inner;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(inner).sort())
      sorted[key] = (inner as Record<string, unknown>)[key];
    return sorted;
  });
}

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined || a === null || b === null) return false;
  if (typeof a !== "object" || typeof b !== "object") return false;
  return canonicalJson(a) === canonicalJson(b);
}

function time(iso: string | null | undefined): number {
  if (!iso) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

/** The value with the later timestamp; ties broken by content so the choice is symmetric. */
function pickNewer<T>(a: T, b: T, at: (value: T) => string | null | undefined): T {
  const ta = time(at(a));
  const tb = time(at(b));
  if (ta !== tb) return ta > tb ? a : b;
  return canonicalJson(a) >= canonicalJson(b) ? a : b;
}

/** Later of two `YYYY-MM-DD` days (null is "never"). */
function laterDay(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return a >= b ? a : b;
}

function keysOf(...records: (Record<string, unknown> | undefined | null)[]): string[] {
  const keys = new Set<string>();
  for (const record of records) if (record) for (const key of Object.keys(record)) keys.add(key);
  return [...keys].sort();
}

/**
 * Three-way choice for one value. Whatever changed on one side only wins;
 * when both sides changed it differently, `both` reconciles them. `undefined`
 * stands for "absent" (a deleted record entry).
 */
function pick3<T>(
  base: T | undefined,
  local: T | undefined,
  remote: T | undefined,
  both: (l: T, r: T) => T,
): T | undefined {
  if (same(local, remote)) return local;
  if (same(local, base)) return remote;
  if (same(remote, base)) return local;
  if (local === undefined) return remote;
  if (remote === undefined) return local;
  return both(local, remote);
}

/**
 * Three-way counter: the local delta is applied on top of the remote value.
 * Equal values on both sides are two separate gains (one puzzle on each
 * device), not one change seen twice, so they add up.
 */
function delta3(
  base: number,
  local: number,
  remote: number,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
): number {
  if (local === base) return remote;
  if (remote === base) return local;
  return Math.min(max, Math.max(min, Math.round(remote + (local - base))));
}

/* ------------------------------------------------------------------ */
/* Field-level two-way rules                                           */
/* ------------------------------------------------------------------ */

const ZERO_RECORD: GameRecord = { played: 0, wins: 0, losses: 0, draws: 0 };

function maxRecord(a: GameRecord, b: GameRecord): GameRecord {
  return {
    played: Math.max(a.played, b.played),
    wins: Math.max(a.wins, b.wins),
    losses: Math.max(a.losses, b.losses),
    draws: Math.max(a.draws, b.draws),
  };
}

function mergeBotGames(
  a: ProgressData["botGames"],
  b: ProgressData["botGames"],
): ProgressData["botGames"] {
  const merged: ProgressData["botGames"] = {};
  for (const bot of keysOf(a, b) as BotId[]) {
    const left = a[bot];
    const right = b[bot];
    merged[bot] = left && right ? maxRecord(left, right) : (left ?? right);
  }
  return merged;
}

function mergeStreak(a: StreakPair, b: StreakPair): StreakPair {
  if (a.lastActiveDay !== b.lastActiveDay) {
    return laterDay(a.lastActiveDay, b.lastActiveDay) === a.lastActiveDay
      ? { streak: a.streak, lastActiveDay: a.lastActiveDay }
      : { streak: b.streak, lastActiveDay: b.lastActiveDay };
  }
  return { streak: Math.max(a.streak, b.streak), lastActiveDay: a.lastActiveDay };
}

function mergeProfile(
  a: ProgressData["profile"],
  b: ProgressData["profile"],
): ProgressData["profile"] {
  return pickNewer(a, b, (profile) => profile.calibratedAt);
}

function mergeDaily(a: ProgressData["daily"], b: ProgressData["daily"]): ProgressData["daily"] {
  if (a.date !== b.date) return laterDay(a.date, b.date) === a.date ? a : b;
  return { date: a.date, solved: a.solved || b.solved };
}

function mergeVaultEntry(a: VaultEntry, b: VaultEntry): VaultEntry {
  const newer = pickNewer(a, b, (entry) => entry.at);
  const older = newer === a ? b : a;
  if (!newer.moments && !older.moments) {
    return { at: newer.at, guessed: Math.max(a.guessed, b.guessed) };
  }
  const moments = [...(newer.moments ?? [])];
  for (const moment of older.moments ?? []) if (!moments.includes(moment)) moments.push(moment);
  const capped = moments.slice(0, MOMENTS_LIMIT);
  return { at: newer.at, guessed: Math.max(a.guessed, b.guessed, capped.length), moments: capped };
}

function mergePuzzleEntry(a: ProgressData["puzzles"][string], b: ProgressData["puzzles"][string]) {
  return {
    at: pickNewer(a, b, (entry) => entry.at).at,
    attempts: Math.max(a.attempts, b.attempts),
  };
}

function mergeRecords<V>(
  a: Record<string, V>,
  b: Record<string, V>,
  both: (l: V, r: V) => V,
): Record<string, V> {
  const merged: Record<string, V> = {};
  for (const key of keysOf(a, b)) {
    const left = a[key];
    const right = b[key];
    merged[key] =
      left !== undefined && right !== undefined ? both(left, right) : ((left ?? right) as V);
  }
  return merged;
}

/** Newest first; ties by id so the order never depends on which side came first. */
function sortActivity(entries: Activity[]): Activity[] {
  return entries
    .sort((x, y) => {
      const byTime = time(y.at) - time(x.at);
      if (byTime !== 0) return byTime;
      return x.id < y.id ? 1 : x.id > y.id ? -1 : 0;
    })
    .slice(0, ACTIVITY_LIMIT);
}

function mergeActivity(a: Activity[], b: Activity[]): Activity[] {
  const byId = new Map<string, Activity>();
  for (const entry of [...a, ...b]) {
    const existing = byId.get(entry.id);
    byId.set(entry.id, existing ? pickNewer(existing, entry, (item) => item.at) : entry);
  }
  return sortActivity([...byId.values()]);
}

function ratingFor(a: ProgressData, b: ProgressData): number {
  if (a.puzzleAttempts !== b.puzzleAttempts) {
    return a.puzzleAttempts > b.puzzleAttempts ? a.puzzleRating : b.puzzleRating;
  }
  return Math.max(a.puzzleRating, b.puzzleRating);
}

/* ------------------------------------------------------------------ */
/* Two-way merge                                                       */
/* ------------------------------------------------------------------ */

/**
 * Union of two progress documents with no common ancestor.
 *
 * Records (lessons, puzzles, classics, opening lines, saved books) are united,
 * keeping the entry with the newer `at`; counters, XP and best streak take the
 * maximum; the current streak follows the most recent active day; the profile
 * comes from the later calibration; activity is united by id, newest first.
 */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const streak = mergeStreak(a, b);
  return {
    onboarded: a.onboarded || b.onboarded,
    profile: mergeProfile(a.profile, b.profile),
    xp: Math.max(a.xp, b.xp),
    streak: streak.streak,
    bestStreak: Math.max(a.bestStreak, b.bestStreak, streak.streak),
    lastActiveDay: streak.lastActiveDay,
    completed: mergeRecords(a.completed, b.completed, (l, r) =>
      pickNewer(l, r, (entry) => entry.at),
    ),
    stepMemory: mergeRecords(a.stepMemory, b.stepMemory, Math.max),
    puzzles: mergeRecords(a.puzzles, b.puzzles, mergePuzzleEntry),
    puzzleRating: ratingFor(a, b),
    puzzleAttempts: Math.max(a.puzzleAttempts, b.puzzleAttempts),
    games: maxRecord(a.games, b.games),
    botGames: mergeBotGames(a.botGames, b.botGames),
    vaultOpened: mergeRecords(a.vaultOpened, b.vaultOpened, mergeVaultEntry),
    openingLines: mergeRecords(a.openingLines, b.openingLines, (l, r) =>
      pickNewer(l, r, (entry) => entry.at),
    ),
    achievements: [...new Set([...a.achievements, ...b.achievements])].sort(),
    daily: mergeDaily(a.daily, b.daily),
    activity: mergeActivity(a.activity, b.activity),
    shelf: mergeRecords(a.shelf, b.shelf, (l, r) => (time(l) >= time(r) ? l : r)),
    readingDay: laterDay(a.readingDay, b.readingDay),
    // Muted wins: never start making noise because another device had sound on.
    sound: a.sound && b.sound,
  };
}

/* ------------------------------------------------------------------ */
/* Three-way rebase                                                    */
/* ------------------------------------------------------------------ */

function rebaseRecords<V>(
  base: Record<string, V>,
  local: Record<string, V>,
  remote: Record<string, V>,
  both: (l: V, r: V) => V,
): Record<string, V> {
  const merged: Record<string, V> = {};
  for (const key of keysOf(base, local, remote)) {
    const value = pick3(base[key], local[key], remote[key], both);
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

function rebaseGameRecord(base: GameRecord, local: GameRecord, remote: GameRecord): GameRecord {
  return {
    played: delta3(base.played, local.played, remote.played),
    wins: delta3(base.wins, local.wins, remote.wins),
    losses: delta3(base.losses, local.losses, remote.losses),
    draws: delta3(base.draws, local.draws, remote.draws),
  };
}

function rebaseBotGames(
  base: ProgressData["botGames"],
  local: ProgressData["botGames"],
  remote: ProgressData["botGames"],
): ProgressData["botGames"] {
  const merged: ProgressData["botGames"] = {};
  for (const bot of keysOf(base, local, remote) as BotId[]) {
    const value = rebaseGameRecord(
      base[bot] ?? ZERO_RECORD,
      local[bot] ?? ZERO_RECORD,
      remote[bot] ?? ZERO_RECORD,
    );
    // A record only exists once a game was played against that bot.
    if (value.played + value.wins + value.losses + value.draws > 0) merged[bot] = value;
  }
  return merged;
}

function rebaseActivity(base: Activity[], local: Activity[], remote: Activity[]): Activity[] {
  const index = (entries: Activity[]) => new Map(entries.map((entry) => [entry.id, entry]));
  const b = index(base);
  const l = index(local);
  const r = index(remote);
  const merged: Activity[] = [];
  for (const id of new Set([...b.keys(), ...l.keys(), ...r.keys()])) {
    const value = pick3(b.get(id), l.get(id), r.get(id), (x, y) =>
      pickNewer(x, y, (item) => item.at),
    );
    if (value !== undefined) merged.push(value);
  }
  return sortActivity(merged);
}

function rebaseAchievements(base: string[], local: string[], remote: string[]): string[] {
  const removedLocally = base.filter((id) => !local.includes(id));
  const addedLocally = local.filter((id) => !base.includes(id));
  return [...new Set([...remote, ...addedLocally])]
    .filter((id) => !removedLocally.includes(id))
    .sort();
}

/**
 * Replays the changes `local` made since `base` on top of `remote`.
 *
 * `base` is the server copy both sides started from; null means there is no
 * known common ancestor, and the documents are merged two-way instead.
 */
export function rebaseProgress(
  base: ProgressData | null,
  local: ProgressData,
  remote: ProgressData,
): ProgressData {
  if (base === null) return mergeProgress(local, remote);
  if (same(local, base)) return remote;
  if (same(remote, base) || same(local, remote)) return local;

  const streak =
    pick3<StreakPair>(
      { streak: base.streak, lastActiveDay: base.lastActiveDay },
      { streak: local.streak, lastActiveDay: local.lastActiveDay },
      { streak: remote.streak, lastActiveDay: remote.lastActiveDay },
      mergeStreak,
    ) ?? remote;
  const pick = <K extends keyof ProgressData>(
    key: K,
    both: (l: ProgressData[K], r: ProgressData[K]) => ProgressData[K],
  ) => pick3(base[key], local[key], remote[key], both) ?? remote[key];

  return {
    onboarded: pick("onboarded", (l, r) => l || r),
    profile: pick("profile", mergeProfile),
    xp: delta3(base.xp, local.xp, remote.xp),
    streak: streak.streak,
    bestStreak: Math.max(pick("bestStreak", Math.max), streak.streak),
    lastActiveDay: streak.lastActiveDay,
    completed: rebaseRecords(base.completed, local.completed, remote.completed, (l, r) =>
      pickNewer(l, r, (entry) => entry.at),
    ),
    stepMemory: rebaseRecords(base.stepMemory, local.stepMemory, remote.stepMemory, Math.max),
    puzzles: rebaseRecords(base.puzzles, local.puzzles, remote.puzzles, mergePuzzleEntry),
    puzzleRating: delta3(
      base.puzzleRating,
      local.puzzleRating,
      remote.puzzleRating,
      RATING_MIN,
      RATING_MAX,
    ),
    puzzleAttempts: delta3(base.puzzleAttempts, local.puzzleAttempts, remote.puzzleAttempts),
    games: rebaseGameRecord(base.games, local.games, remote.games),
    botGames: rebaseBotGames(base.botGames, local.botGames, remote.botGames),
    vaultOpened: rebaseRecords(
      base.vaultOpened,
      local.vaultOpened,
      remote.vaultOpened,
      mergeVaultEntry,
    ),
    openingLines: rebaseRecords(
      base.openingLines,
      local.openingLines,
      remote.openingLines,
      (l, r) => pickNewer(l, r, (entry) => entry.at),
    ),
    achievements: rebaseAchievements(base.achievements, local.achievements, remote.achievements),
    daily: pick("daily", mergeDaily),
    activity: rebaseActivity(base.activity, local.activity, remote.activity),
    shelf: rebaseRecords(base.shelf, local.shelf, remote.shelf, (l, r) =>
      time(l) >= time(r) ? l : r,
    ),
    readingDay: pick("readingDay", laterDay),
    sound: pick("sound", (l, r) => l && r),
  };
}

/** Whether two documents hold the same progress (key order ignored). */
export function sameProgress(a: ProgressData | null, b: ProgressData | null): boolean {
  return same(a, b);
}
