import type { DailyMinutes, RoutineKind } from "@/lib/content/library";
import type { BotId } from "@/lib/engine";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { LEGAL_VERSION } from "@/lib/legal";
import { queryClient } from "@/utils/orpc";

import {
  ACCESS_KEY,
  clearGuestProgress,
  GuestProgressStore,
  migrateLegacyProgress,
  readAccess,
  takeGuestProgressForImport,
  writeAccess,
  type AccessChoice,
} from "./guest-progress";
import {
  cleanProfileName,
  createDefaultProgress,
  DEFAULT_PROGRESS,
  type Activity,
  type LearnerGoal,
  type LearnerLevel,
  type ProgressState,
} from "./progress-data";
import { ACTIVITY_LIMIT } from "./progress-merge";
import { connectProgressSync, ProgressSync, type SyncSnapshot } from "./progress-sync";
import { createProgressTransport } from "./progress-transport";
import { safeStorage } from "./safe-storage";

export type { AccessChoice } from "./guest-progress";
export type {
  Activity,
  CompletedLesson,
  GameRecord,
  LearnerGoal,
  LearnerLevel,
  Profile,
  ProgressState,
} from "./progress-data";

export function todayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function withStreak(state: ProgressState): ProgressState {
  const today = todayKey();
  if (state.lastActiveDay === today) return state;
  const yesterday = todayKey(new Date(Date.now() - 86_400_000));
  const streak = state.lastActiveDay === yesterday ? state.streak + 1 : 1;
  return {
    ...state,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    lastActiveDay: today,
  };
}

function activityId(): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${Date.now()}-${random}`;
}

function addActivity(state: ProgressState, activity: Omit<Activity, "id" | "at">): Activity[] {
  return [{ ...activity, id: activityId(), at: new Date().toISOString() }, ...state.activity].slice(0, ACTIVITY_LIMIT);
}

export const RANKS = [
  { at: 0, name: "Feral Beginner", note: "Dangerous in ways nobody planned." },
  { at: 150, name: "Rules Understander", note: "You know what the horse does. Mostly." },
  { at: 400, name: "Pattern Enjoyer", note: "You're starting to see the shapes before they land." },
  { at: 800, name: "Tactics Gremlin", note: "You feast on loose pieces. It's working." },
  { at: 1400, name: "Positional Menace", note: "You arrange the furniture before the fight." },
  { at: 2200, name: "Endgame Monk", note: "Fewer pieces. More truth." },
  { at: 3200, name: "Chess Sommelier", note: "You taste the difference between a good and a great move." },
  { at: 5000, name: "Board Whisperer", note: "The pieces ask you what to do now." },
];

export function rankForXp(xp: number) {
  let index = 0;
  for (let i = 0; i < RANKS.length; i += 1) {
    if (xp >= RANKS[i].at) index = i;
  }
  const current = RANKS[index];
  const next = RANKS[index + 1] ?? null;
  const span = next ? next.at - current.at : 1;
  const into = next ? xp - current.at : 1;
  return {
    index,
    current,
    next,
    progress: next ? Math.min(1, into / span) : 1,
    toNext: next ? Math.max(0, next.at - xp) : 0,
  };
}

/**
 * Where progress lives right now:
 * - account: on the server, for the signed-in learner (nothing in localStorage);
 * - guest: in this browser only;
 * - pending: the session is still being checked;
 * - none: signed out and no guest choice (public pages, /welcome).
 */
export type ProgressMode = "account" | "guest" | "pending" | "none";

/** Sync state for the UI (account mode only). */
export interface ProgressSyncState {
  phase: SyncSnapshot["phase"];
  loadFailure: SyncSnapshot["loadFailure"];
  status: SyncSnapshot["status"];
  failure: SyncSnapshot["failure"];
  unsynced: boolean;
  lastSyncedAt: number | null;
  /** Retries the initial load, or a failed save, right away. */
  retry: () => void;
}

interface ProgressContextValue {
  state: ProgressState;
  mode: ProgressMode;
  /** The learner's choice on /welcome; accounts are proven by the session, not stored here. */
  access: AccessChoice;
  /** Null outside account mode. */
  sync: ProgressSyncState | null;
  setSound: (enabled: boolean) => void;
  setAccess: (access: AccessChoice) => void;
  completeOnboarding: (payload: {
    name: string;
    level: LearnerLevel;
    goal: LearnerGoal;
    startingChapter: string;
    minutes: DailyMinutes;
  }) => void;
  completeLesson: (payload: { lessonId: string; xp: number; mistakes: number }) => void;
  saveStepMemory: (lessonId: string, step: number) => void;
  recordPuzzle: (payload: { puzzleId: string; rating: number; solved: boolean; title: string; theme: string }) => void;
  recordGame: (payload: { bot: BotId; result: "win" | "loss" | "draw"; title: string }) => void;
  openVaultGame: (payload: { gameId: string; title: string; moment?: string }) => void;
  learnOpeningLine: (payload: { openingId: string; lineId: string; title: string }) => void;
  solveDaily: (payload: { puzzleId: string; title: string }) => void;
  toggleShelf: (resourceId: string) => void;
  markReading: (title: string) => void;
  /** Wipes progress: this browser's for guests, the account's (on the server) for accounts. */
  reset: () => void;
  /** Saves pending account changes now; resolves false if they could not be saved. */
  flush: () => Promise<boolean>;
  /** Saves pending changes, signs out and forgets everything about the account on this device. */
  signOut: () => Promise<boolean>;
  /** Forgets the account on this device after it is already signed out (deleted, all sessions revoked). */
  endSession: () => void;
  /** Removes guest progress and the guest choice from this browser. */
  clearGuestData: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

const noopSubscribe = () => () => {};
const getNull = () => null;
const SIGN_OUT_FLUSH_TIMEOUT_MS = 8_000;
const TERMS_TOAST_ID = "terms-required";

function refetchSession() {
  authClient.$store.notify("$sessionSignal");
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

function createAccountSync(userId: string, accountName: string): ProgressSync {
  return new ProgressSync({
    transport: createProgressTransport(userId),
    createInitial: createDefaultProgress,
    accountName: cleanProfileName(accountName),
    takePendingImport: takeGuestProgressForImport,
    onImported: () => {
      clearGuestProgress();
      toast.success("Guest progress saved to your account", {
        description: "What you did as a guest is now part of your account, on every device.",
      });
    },
    onUnauthorized: (hadUnsyncedChanges) => {
      if (hadUnsyncedChanges) {
        toast.warning("You've been signed out", {
          description: "Sign in again to keep syncing. Your last few changes couldn't be saved.",
        });
      }
      refetchSession();
    },
    // Only happens when the Terms changed while this page was open: the new
    // documents, and the prompt to accept them, come with the new app version.
    onTermsRequired: () => {
      toast.warning("We've updated our Terms", {
        id: TERMS_TOAST_ID,
        description: "Reload to review them. New progress isn't saved until you accept.",
        duration: Number.POSITIVE_INFINITY,
        action: { label: "Reload", onClick: () => window.location.reload() },
      });
    },
  });
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const session = authClient.useSession();
  const [access, setAccessState] = useState<AccessChoice>(() => {
    migrateLegacyProgress();
    return readAccess();
  });
  // Set on sign-out until the session check catches up, so the account's
  // progress disappears at once instead of a moment later.
  const [endedSessionId, setEndedSessionId] = useState<string | null>(null);

  const sessionId = session.data?.session.id ?? null;
  const user = session.data && sessionId !== endedSessionId ? session.data.user : null;
  const userId = user?.id ?? null;
  // The server only saves for accounts that accepted the current Terms, so
  // syncing (and importing guest progress) waits for that too.
  const termsAccepted = user?.termsVersion === LEGAL_VERSION;
  const mode: ProgressMode = userId
    ? "account"
    : access === "guest"
      ? "guest"
      : session.isPending && !endedSessionId
        ? "pending"
        : "none";

  // One sync per account: the name only matters when it loads, so a later change doesn't recreate it.
  const accountName = user?.name ?? "";
  const sync = useMemo(() => (userId ? createAccountSync(userId, accountName) : null), [userId]);
  const guestStore = useMemo(() => (mode === "guest" ? new GuestProgressStore() : null), [mode]);

  useEffect(() => {
    if (!sync || !userId || !termsAccepted) return;
    sync.start();
    const disconnect = connectProgressSync(sync, userId);
    return () => {
      disconnect();
      sync.stop();
    };
  }, [sync, userId, termsAccepted]);

  const syncSnapshot = useSyncExternalStore(sync ? sync.subscribe : noopSubscribe, sync ? sync.getSnapshot : getNull);
  const guestState = useSyncExternalStore(
    guestStore ? guestStore.subscribe : noopSubscribe,
    guestStore ? guestStore.getSnapshot : getNull,
  );

  // A new session (or none) means any earlier sign-out has been processed.
  useEffect(() => {
    if (endedSessionId && sessionId !== endedSessionId) setEndedSessionId(null);
  }, [endedSessionId, sessionId]);

  const setAccess = useCallback((next: AccessChoice) => {
    writeAccess(next);
    setAccessState(next);
  }, []);

  // Keep tabs agreeing on the guest choice.
  useEffect(() => safeStorage.subscribe(ACCESS_KEY, () => setAccessState(readAccess())), []);

  // Signing in supersedes guest mode: signing out later leads to /welcome, not back to guest.
  useEffect(() => {
    if (userId && access === "guest") setAccess(null);
  }, [userId, access, setAccess]);

  const state: ProgressState =
    mode === "account"
      ? syncSnapshot?.phase === "ready"
        ? syncSnapshot.data
        : DEFAULT_PROGRESS
      : mode === "guest"
        ? (guestState ?? DEFAULT_PROGRESS)
        : DEFAULT_PROGRESS;

  const syncState = useMemo<ProgressSyncState | null>(() => {
    if (!sync || !syncSnapshot) return null;
    return {
      phase: syncSnapshot.phase,
      loadFailure: syncSnapshot.loadFailure,
      status: syncSnapshot.status,
      failure: syncSnapshot.failure,
      unsynced: syncSnapshot.unsynced,
      lastSyncedAt: syncSnapshot.lastSyncedAt,
      retry: () => sync.retryNow(),
    };
  }, [sync, syncSnapshot]);

  /** Every change goes through here, to whichever store holds progress right now. */
  const apply = useCallback(
    (updater: (current: ProgressState) => ProgressState) => {
      if (sync) sync.update(updater);
      else if (guestStore) guestStore.update(updater);
      // Signed out with no guest choice: there is no progress to change.
    },
    [sync, guestStore],
  );

  const flush = useCallback(async () => (sync ? sync.flush() : true), [sync]);

  const endSession = useCallback(() => {
    sync?.stop();
    if (sessionId) setEndedSessionId(sessionId);
    toast.dismiss(TERMS_TOAST_ID);
    queryClient.clear();
    setAccess(null);
    refetchSession();
  }, [sync, sessionId, setAccess]);

  const signOut = useCallback(async () => {
    if (sync) {
      const saved = await withTimeout(sync.flush(), SIGN_OUT_FLUSH_TIMEOUT_MS, false);
      // A save the server rejects will never succeed; don't trap the learner in their account.
      if (!saved && sync.getSnapshot().status !== "error") {
        toast.error("Your latest progress isn't saved yet", {
          description: "Check your connection and try again. Signing out now would lose it.",
        });
        return false;
      }
    }
    const failed = { error: { message: "Can't reach the server. Try again when you're online." } };
    const { error } = await authClient.signOut().catch(() => failed);
    if (error) {
      toast.error("Couldn't sign out", { description: error.message ?? undefined });
      return false;
    }
    endSession();
    return true;
  }, [sync, endSession]);

  const clearGuestData = useCallback(() => {
    if (guestStore) guestStore.clear();
    else clearGuestProgress();
    setAccess(null);
  }, [guestStore, setAccess]);

  const setSound = useCallback(
    (enabled: boolean) => {
      apply((current) => (current.sound === enabled ? current : { ...current, sound: enabled }));
    },
    [apply],
  );

  const completeOnboarding = useCallback<ProgressContextValue["completeOnboarding"]>(
    (payload) => {
      apply((current) => {
        const first = !current.onboarded;
        const next = withStreak({
          ...current,
          onboarded: true,
          profile: {
            name: cleanProfileName(payload.name) || "Player",
            level: payload.level,
            goal: payload.goal,
            startingChapter: payload.startingChapter,
            minutes: payload.minutes,
            calibratedAt: new Date().toISOString(),
          },
        });
        if (!first) return next;
        return {
          ...next,
          activity: addActivity(next, {
            kind: "lesson",
            title: "Calibration complete",
            detail: `Starting point: ${payload.startingChapter}`,
            xp: 20,
          }),
          xp: next.xp + 20,
        };
      });
    },
    [apply],
  );

  const completeLesson = useCallback<ProgressContextValue["completeLesson"]>(
    (payload) => {
      apply((current) => {
        const already = current.completed[payload.lessonId];
        const gained = already ? Math.max(10, Math.round(payload.xp * 0.25)) : payload.xp;
        const next = withStreak({
          ...current,
          xp: current.xp + gained,
          completed: {
            ...current.completed,
            [payload.lessonId]: {
              lessonId: payload.lessonId,
              at: new Date().toISOString(),
              xp: gained,
              mistakes: payload.mistakes,
            },
          },
        });
        return {
          ...next,
          activity: addActivity(next, {
            kind: "lesson",
            title: already ? "Lesson repeated" : "Lesson complete",
            detail: payload.lessonId,
            xp: gained,
          }),
        };
      });
    },
    [apply],
  );

  const saveStepMemory = useCallback(
    (lessonId: string, step: number) => {
      apply((current) =>
        current.stepMemory[lessonId] === step
          ? current
          : { ...current, stepMemory: { ...current.stepMemory, [lessonId]: step } },
      );
    },
    [apply],
  );

  const recordPuzzle = useCallback<ProgressContextValue["recordPuzzle"]>(
    (payload) => {
      apply((current) => {
        const existing = current.puzzles[payload.puzzleId];
        const solvedBefore = Boolean(existing);
        const attempts = (existing?.attempts ?? 0) + 1;
        const expected = 1 / (1 + 10 ** ((payload.rating - current.puzzleRating) / 400));
        const firstSolve = payload.solved && !solvedBefore;
        const delta = payload.solved
          ? firstSolve
            ? Math.round(24 * (1 - expected)) + 6
            : 0
          : -Math.round(20 * expected) - 4;
        const gained = payload.solved ? (firstSolve ? 25 : 5) : 0;
        const next = withStreak({
          ...current,
          puzzles: payload.solved
            ? {
                ...current.puzzles,
                [payload.puzzleId]: { at: new Date().toISOString(), attempts },
              }
            : current.puzzles,
          puzzleRating: Math.max(400, current.puzzleRating + delta),
          puzzleAttempts: current.puzzleAttempts + 1,
          xp: current.xp + gained,
        });
        return {
          ...next,
          activity: firstSolve
            ? addActivity(next, {
                kind: "puzzle",
                title: "Puzzle solved",
                detail: `${payload.theme} · ${payload.title}`,
                xp: 25,
              })
            : next.activity,
        };
      });
    },
    [apply],
  );

  const recordGame = useCallback<ProgressContextValue["recordGame"]>(
    (payload) => {
      apply((current) => {
        const botRecord = current.botGames[payload.bot] ?? { played: 0, wins: 0, losses: 0, draws: 0 };
        const next = withStreak({
          ...current,
          xp: current.xp + (payload.result === "win" ? 80 : payload.result === "draw" ? 30 : 10),
          games: {
            played: current.games.played + 1,
            wins: current.games.wins + (payload.result === "win" ? 1 : 0),
            losses: current.games.losses + (payload.result === "loss" ? 1 : 0),
            draws: current.games.draws + (payload.result === "draw" ? 1 : 0),
          },
          botGames: {
            ...current.botGames,
            [payload.bot]: {
              played: botRecord.played + 1,
              wins: botRecord.wins + (payload.result === "win" ? 1 : 0),
              losses: botRecord.losses + (payload.result === "loss" ? 1 : 0),
              draws: botRecord.draws + (payload.result === "draw" ? 1 : 0),
            },
          },
        });
        return {
          ...next,
          activity: addActivity(next, {
            kind: "game",
            title: payload.result === "win" ? "Game won" : payload.result === "draw" ? "Game drawn" : "Game played",
            detail: payload.title,
            xp: payload.result === "win" ? 80 : payload.result === "draw" ? 30 : 10,
          }),
        };
      });
    },
    [apply],
  );

  const openVaultGame = useCallback<ProgressContextValue["openVaultGame"]>(
    (payload) => {
      apply((current) => {
        const existing = current.vaultOpened[payload.gameId];
        const first = !existing;
        const priorMoments = existing?.moments ?? [];
        const moments =
          payload.moment && !priorMoments.includes(payload.moment) ? [...priorMoments, payload.moment] : priorMoments;
        const learned = moments.length > priorMoments.length;
        const next = withStreak({
          ...current,
          xp: current.xp + (first ? 40 : 0) + (learned ? 15 : 0),
          vaultOpened: {
            ...current.vaultOpened,
            [payload.gameId]: {
              at: new Date().toISOString(),
              guessed: moments.length,
              moments,
            },
          },
        });
        if (first) {
          return {
            ...next,
            activity: addActivity(next, {
              kind: "vault",
              title: "Opened a classic",
              detail: payload.title,
              xp: 40,
            }),
          };
        }
        if (learned) {
          return {
            ...next,
            activity: addActivity(next, {
              kind: "vault",
              title: "Vault quiz solved",
              detail: `${payload.title} · ${payload.moment}`,
              xp: 15,
            }),
          };
        }
        return next;
      });
    },
    [apply],
  );

  const learnOpeningLine = useCallback<ProgressContextValue["learnOpeningLine"]>(
    (payload) => {
      apply((current) => {
        const key = `${payload.openingId}:${payload.lineId}`;
        const first = !current.openingLines[key];
        const next = withStreak({
          ...current,
          xp: current.xp + (first ? 35 : 0),
          openingLines: { ...current.openingLines, [key]: { at: new Date().toISOString() } },
        });
        return {
          ...next,
          activity: first
            ? addActivity(next, {
                kind: "opening",
                title: "Line learned",
                detail: payload.title,
                xp: 35,
              })
            : next.activity,
        };
      });
    },
    [apply],
  );

  const solveDaily = useCallback<ProgressContextValue["solveDaily"]>(
    (payload) => {
      apply((current) => {
        const today = todayKey();
        if (current.daily.date === today) return current;
        const next = withStreak({
          ...current,
          xp: current.xp + 60,
          daily: { date: today, solved: true },
        });
        return {
          ...next,
          activity: addActivity(next, {
            kind: "streak",
            title: "Daily position solved",
            detail: payload.title,
            xp: 60,
          }),
        };
      });
    },
    [apply],
  );

  const toggleShelf = useCallback(
    (resourceId: string) => {
      apply((current) => {
        const { [resourceId]: saved, ...rest } = current.shelf;
        return { ...current, shelf: saved ? rest : { ...current.shelf, [resourceId]: new Date().toISOString() } };
      });
    },
    [apply],
  );

  const markReading = useCallback(
    (title: string) => {
      apply((current) => {
        if (current.readingDay === todayKey()) return current;
        const next = withStreak({ ...current, xp: current.xp + 10, readingDay: todayKey() });
        return {
          ...next,
          activity: addActivity(next, { kind: "reading", title: "Daily reading", detail: title, xp: 10 }),
        };
      });
    },
    [apply],
  );

  const reset = useCallback(() => {
    // Wiping progress is not signing out: the account or guest choice stays.
    if (sync) void sync.replace(createDefaultProgress());
    else if (guestStore) guestStore.clear();
  }, [sync, guestStore]);

  const value = useMemo<ProgressContextValue>(
    () => ({
      state,
      mode,
      access,
      sync: syncState,
      setSound,
      setAccess,
      completeOnboarding,
      completeLesson,
      saveStepMemory,
      recordPuzzle,
      recordGame,
      openVaultGame,
      learnOpeningLine,
      solveDaily,
      toggleShelf,
      markReading,
      reset,
      flush,
      signOut,
      endSession,
      clearGuestData,
    }),
    [
      state,
      mode,
      access,
      syncState,
      setSound,
      setAccess,
      completeOnboarding,
      completeLesson,
      saveStepMemory,
      recordPuzzle,
      recordGame,
      openVaultGame,
      learnOpeningLine,
      solveDaily,
      toggleShelf,
      markReading,
      reset,
      flush,
      signOut,
      endSession,
      clearGuestData,
    ],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error("useProgress must be used inside <ProgressProvider>");
  return context;
}

const ACTIVITY_FOR_ROUTINE: Record<RoutineKind, Activity["kind"]> = {
  lesson: "lesson",
  puzzle: "puzzle",
  game: "game",
  reading: "reading",
  classic: "vault",
};

/** Whether the learner already did this part of their daily routine today. */
export function didToday(state: ProgressState, kind: RoutineKind): boolean {
  const today = todayKey();
  if (kind === "reading" && state.readingDay === today) return true;
  return state.activity.some(
    (item) => item.kind === ACTIVITY_FOR_ROUTINE[kind] && todayKey(new Date(item.at)) === today,
  );
}
