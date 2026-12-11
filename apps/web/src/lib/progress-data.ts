/**
 * The learner's progress document: its shape, defaults and validation.
 *
 * The same document lives on the server for accounts and in localStorage for
 * guests. Anything read from storage or the network is validated with the
 * server's own schema before the app touches it.
 */
import { progressDataSchema, type ProgressData } from "@howthefuckchess/api/progress";

import type { DailyMinutes } from "@/lib/content/library";
import type { BotId } from "@/lib/engine";

import { ACTIVITY_LIMIT, sameProgress } from "./progress-merge";

export type LearnerLevel = "curious" | "rules" | "stuck" | "club";
export type LearnerGoal = "understand" | "win" | "create" | "curiosity";

export interface Profile {
  name: string;
  level: LearnerLevel;
  goal: LearnerGoal;
  startingChapter: string;
  minutes: DailyMinutes;
  calibratedAt: string | null;
}

export interface CompletedLesson {
  lessonId: string;
  at: string;
  xp: number;
  mistakes: number;
}

export interface Activity {
  id: string;
  kind: "lesson" | "puzzle" | "game" | "vault" | "opening" | "streak" | "reading";
  title: string;
  detail: string;
  at: string;
  xp?: number;
}

export interface GameRecord {
  played: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface ProgressState {
  onboarded: boolean;
  profile: Profile;
  xp: number;
  streak: number;
  bestStreak: number;
  lastActiveDay: string | null;
  completed: Record<string, CompletedLesson>;
  stepMemory: Record<string, number>;
  puzzles: Record<string, { at: string; attempts: number }>;
  puzzleRating: number;
  puzzleAttempts: number;
  games: GameRecord;
  botGames: Partial<Record<BotId, GameRecord>>;
  vaultOpened: Record<string, { at: string; guessed: number; moments?: string[] }>;
  openingLines: Record<string, { at: string }>;
  achievements: string[];
  daily: { date: string | null; solved: boolean };
  activity: Activity[];
  /** Library resources the learner saved, by id → ISO date saved. */
  shelf: Record<string, string>;
  /** Day the learner last read the daily excerpt. */
  readingDay: string | null;
  sound: boolean;
}

/** Longest display name the progress schema accepts. */
export const PROFILE_NAME_MAX = 100;

/**
 * Makes a typed name safe to store: no control characters or broken
 * surrogates (the server rejects those), single spaces, and at most
 * PROFILE_NAME_MAX UTF-16 units without cutting an emoji in half.
 */
export function cleanProfileName(value: string): string {
  let name = "";
  for (const character of value
    .replace(/[\p{Cc}\p{Cs}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()) {
    if (name.length + character.length > PROFILE_NAME_MAX) break;
    name += character;
  }
  return name.trim();
}

/*
 * The app's types and the server contract must describe the same document.
 * These two identity functions stop compiling the moment they drift apart.
 */
export function toProgressData(state: ProgressState): ProgressData {
  return state;
}

export function toProgressState(data: ProgressData): ProgressState {
  return data;
}

export function createDefaultProgress(): ProgressState {
  return {
    onboarded: false,
    profile: {
      name: "",
      level: "curious",
      goal: "understand",
      startingChapter: "zero",
      minutes: 20,
      calibratedAt: null,
    },
    xp: 0,
    streak: 0,
    bestStreak: 0,
    lastActiveDay: null,
    completed: {},
    stepMemory: {},
    puzzles: {},
    puzzleRating: 800,
    puzzleAttempts: 0,
    games: { played: 0, wins: 0, losses: 0, draws: 0 },
    botGames: {},
    vaultOpened: {},
    openingLines: {},
    achievements: [],
    daily: { date: null, solved: false },
    activity: [],
    shelf: {},
    readingDay: null,
    sound: true,
  };
}

/** Shared, never-mutated default document (for screens with no progress to show). */
export const DEFAULT_PROGRESS: ProgressState = Object.freeze(createDefaultProgress());

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validates an untrusted progress document.
 *
 * A valid document passes as is (unknown keys stripped). An older or partly
 * damaged one is salvaged field by field: valid fields are kept, nested
 * objects are completed with defaults, invalid activity entries are dropped
 * and anything else invalid falls back to its default. Returns null when
 * there is nothing usable.
 */
export function parseProgress(value: unknown): ProgressState | null {
  if (!isPlainObject(value)) return null;
  const whole = progressDataSchema.safeParse(value);
  if (whole.success) return toProgressState(whole.data);

  const defaults = createDefaultProgress() as unknown as Record<string, unknown>;
  const salvaged: Record<string, unknown> = { ...defaults };
  const shape = progressDataSchema.shape;
  for (const key of Object.keys(shape) as (keyof typeof shape)[]) {
    const raw = value[key];
    if (raw === undefined) continue;
    const field = shape[key].safeParse(raw);
    if (field.success) {
      salvaged[key] = field.data;
      continue;
    }
    const fallback = defaults[key];
    if (isPlainObject(raw) && isPlainObject(fallback)) {
      const completed = shape[key].safeParse({ ...fallback, ...raw });
      if (completed.success) salvaged[key] = completed.data;
    }
  }
  if (Array.isArray(value.activity)) {
    const entry = shape.activity.element;
    salvaged.activity = value.activity
      .flatMap((item) => {
        const parsed = entry.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      })
      .slice(0, ACTIVITY_LIMIT);
  }

  const result = progressDataSchema.safeParse(salvaged);
  return result.success ? toProgressState(result.data) : null;
}

/** Whether the document holds anything worth keeping (the sound setting alone is not progress). */
export function hasProgress(state: ProgressState): boolean {
  const defaults = createDefaultProgress();
  return !sameProgress({ ...state, sound: defaults.sound }, defaults);
}
