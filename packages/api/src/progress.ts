/**
 * Contract for account-synced learner progress.
 *
 * Shared by the server (validation before persisting) and the web app
 * (shaping what it uploads). Keep this module free of server-only imports:
 * it must only depend on zod.
 */
import { z } from "zod";

/** Maximum size of the serialized progress document (UTF-8 bytes of its JSON). */
export const PROGRESS_MAX_BYTES = 262_144;
/** Maximum number of keys in any keyed collection (lessons, puzzles, shelf...). */
export const PROGRESS_MAX_RECORD_KEYS = 2_000;
/** Maximum number of entries kept in the activity feed. */
export const PROGRESS_MAX_ACTIVITY = 200;
/** Maximum number of achievements. */
export const PROGRESS_MAX_ACHIEVEMENTS = 500;

const MAX_COUNTER = 1_000_000_000;

export const LEARNER_LEVELS = ["curious", "rules", "stuck", "club"] as const;
export const LEARNER_GOALS = ["understand", "win", "create", "curiosity"] as const;
export const DAILY_MINUTES = [10, 20, 40] as const;
export const BOT_IDS = ["intern", "regular", "shark", "ghost"] as const;
export const ACTIVITY_KINDS = [
  "lesson",
  "puzzle",
  "game",
  "vault",
  "opening",
  "streak",
  "reading",
] as const;

const counter = z.int().min(0).max(MAX_COUNTER);
/** Timestamp as produced by `Date#toISOString()` (offsets tolerated). */
const timestamp = z.iso.datetime({ offset: true });
/** Local calendar day, `YYYY-MM-DD`. */
const dayKey = z.iso.date();
/** UTF-16 surrogates without their other half. */
const UNPAIRED_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/**
 * Postgres `jsonb` can't store U+0000 or unpaired surrogates: without this
 * check such a document would fail on insert (a 500 clients keep retrying)
 * instead of being rejected as invalid (400).
 */
function isStorableText(value: string): boolean {
  return !value.includes("\u0000") && !UNPAIRED_SURROGATE.test(value);
}

/** Free text of at most `max` UTF-16 units that the database can store. */
function text(max: number, min = 0) {
  return z.string().min(min).max(max).refine(isStorableText, {
    message: "Contains characters that can't be stored",
  });
}

const id = text(200, 1);
const label = text(300);

function boundedRecord<V extends z.ZodType>(value: V) {
  return z
    .record(id, value)
    .refine((record) => Object.keys(record).length <= PROGRESS_MAX_RECORD_KEYS, {
      message: `At most ${PROGRESS_MAX_RECORD_KEYS} entries`,
    });
}

const gameRecordSchema = z.object({
  played: counter,
  wins: counter,
  losses: counter,
  draws: counter,
});

const profileSchema = z.object({
  name: text(100),
  level: z.enum(LEARNER_LEVELS),
  goal: z.enum(LEARNER_GOALS),
  startingChapter: text(100),
  minutes: z.literal(DAILY_MINUTES),
  calibratedAt: timestamp.nullable(),
});

const activitySchema = z.object({
  id,
  kind: z.enum(ACTIVITY_KINDS),
  title: label,
  detail: text(1_000),
  at: timestamp,
  xp: counter.optional(),
});

/**
 * Mirrors `ProgressState` in apps/web/src/lib/progress.tsx without the
 * device-local `access` field. Unknown keys are stripped.
 */
export const progressDataSchema = z.object({
  onboarded: z.boolean(),
  profile: profileSchema,
  xp: counter,
  streak: counter,
  bestStreak: counter,
  lastActiveDay: dayKey.nullable(),
  completed: boundedRecord(
    z.object({
      lessonId: id,
      at: timestamp,
      xp: counter,
      mistakes: counter,
    }),
  ),
  stepMemory: boundedRecord(z.int().min(0).max(10_000)),
  puzzles: boundedRecord(z.object({ at: timestamp, attempts: counter })),
  puzzleRating: z.int().min(0).max(10_000),
  puzzleAttempts: counter,
  games: gameRecordSchema,
  botGames: z.partialRecord(z.enum(BOT_IDS), gameRecordSchema),
  vaultOpened: boundedRecord(
    z.object({
      at: timestamp,
      guessed: counter,
      moments: z.array(text(200)).max(100).optional(),
    }),
  ),
  openingLines: boundedRecord(z.object({ at: timestamp })),
  achievements: z.array(id).max(PROGRESS_MAX_ACHIEVEMENTS),
  daily: z.object({ date: dayKey.nullable(), solved: z.boolean() }),
  activity: z.array(activitySchema).max(PROGRESS_MAX_ACTIVITY),
  shelf: boundedRecord(timestamp),
  readingDay: dayKey.nullable(),
  sound: z.boolean(),
});

export type ProgressData = z.infer<typeof progressDataSchema>;

const encoder = new TextEncoder();

/** UTF-8 byte length of the JSON serialization, as compared to PROGRESS_MAX_BYTES. */
export function progressByteLength(data: unknown): number {
  return encoder.encode(JSON.stringify(data)).byteLength;
}

export function isProgressWithinLimit(data: unknown): boolean {
  return progressByteLength(data) <= PROGRESS_MAX_BYTES;
}

/**
 * Ids of the latest saves kept with the document (7 KB). A device whose save
 * lost its answer looks for it here, possibly after a long session on another
 * one: each lesson step, puzzle and game is a save.
 */
export const PROGRESS_RECENT_SAVES = 200;
/** Most `replaces` a save may send. */
export const PROGRESS_MAX_REPLACES = 20;

/** Made up by the device for each save: 128 random bits in hex. Names the copy that save produces. */
export const saveIdSchema = z.string().regex(/^[0-9a-f]{32}$/);

/** The stored document; `data` is null when nothing was saved yet. */
export type ProgressSnapshot = {
  data: ProgressData | null;
  /** Number of saves so far. Informative: copies are told apart by their save id. */
  version: number;
  updatedAt: string | null;
  /** Ids of the latest saves, newest first: `recentSaves[0]` names this copy. */
  recentSaves: string[];
};

/** Result of `progress.get`: without the document when it is still the `knownSave` sent. */
export type GetProgressResult =
  | ({ status: "changed" } & ProgressSnapshot)
  | { status: "unchanged" };

/**
 * Result of `progress.save`.
 * - "saved": the document was stored.
 * - "conflict": the stored copy isn't one of those the save `replaces`; it is
 *   returned so the client can merge and try again on top of it.
 */
export type SaveProgressResult =
  | { status: "saved"; version: number; updatedAt: string }
  | ({ status: "conflict" } & ProgressSnapshot);
