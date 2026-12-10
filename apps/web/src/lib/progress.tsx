import type { DailyMinutes, RoutineKind } from "@/lib/content/library";
import type { BotId } from "@/lib/engine";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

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
  /**
   * How the learner chose to get in on /welcome. "account" is only a hint for
   * when the server can't be reached; the session cookie is the real proof.
   */
  access: "guest" | "account" | null;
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

const STORAGE_KEY = "htfc.progress.v1";

const DEFAULT_STATE: ProgressState = {
  access: null,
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

export function todayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadState(): ProgressState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...parsed.profile },
      games: { ...DEFAULT_STATE.games, ...parsed.games },
      daily: { ...DEFAULT_STATE.daily, ...parsed.daily },
    };
  } catch {
    return DEFAULT_STATE;
  }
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

function addActivity(state: ProgressState, activity: Omit<Activity, "id" | "at">): Activity[] {
  return [
    { ...activity, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: new Date().toISOString() },
    ...state.activity,
  ].slice(0, 24);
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

interface ProgressContextValue {
  state: ProgressState;
  setSound: (enabled: boolean) => void;
  setAccess: (access: ProgressState["access"]) => void;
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
  reset: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProgressState>(loadState);
  const loaded = useRef(false);

  useEffect(() => {
    if (!loaded.current) {
      loaded.current = true;
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const setSound = useCallback((enabled: boolean) => {
    setState((current) => ({ ...current, sound: enabled }));
  }, []);

  const setAccess = useCallback((access: ProgressState["access"]) => {
    setState((current) => ({ ...current, access }));
  }, []);

  const completeOnboarding = useCallback<ProgressContextValue["completeOnboarding"]>((payload) => {
    setState((current) => {
      const first = !current.onboarded;
      const next = withStreak({
        ...current,
        onboarded: true,
        profile: {
          name: payload.name.trim() || "Player",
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
  }, []);

  const completeLesson = useCallback<ProgressContextValue["completeLesson"]>((payload) => {
    setState((current) => {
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
        xp: next.xp,
        activity: addActivity(next, {
          kind: "lesson",
          title: already ? "Lesson repeated" : "Lesson complete",
          detail: payload.lessonId,
          xp: gained,
        }),
      };
    });
  }, []);

  const saveStepMemory = useCallback((lessonId: string, step: number) => {
    setState((current) => ({
      ...current,
      stepMemory: { ...current.stepMemory, [lessonId]: step },
    }));
  }, []);

  const recordPuzzle = useCallback<ProgressContextValue["recordPuzzle"]>((payload) => {
    setState((current) => {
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
  }, []);

  const recordGame = useCallback<ProgressContextValue["recordGame"]>((payload) => {
    setState((current) => {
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
  }, []);

  const openVaultGame = useCallback<ProgressContextValue["openVaultGame"]>((payload) => {
    setState((current) => {
      const existing = current.vaultOpened[payload.gameId];
      const first = !existing;
      const priorMoments = existing?.moments ?? [];
      const moments =
        payload.moment && !priorMoments.includes(payload.moment)
          ? [...priorMoments, payload.moment]
          : priorMoments;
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
  }, []);

  const learnOpeningLine = useCallback<ProgressContextValue["learnOpeningLine"]>((payload) => {
    setState((current) => {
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
  }, []);

  const solveDaily = useCallback<ProgressContextValue["solveDaily"]>((payload) => {
    setState((current) => {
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
  }, []);

  const toggleShelf = useCallback((resourceId: string) => {
    setState((current) => {
      const { [resourceId]: saved, ...rest } = current.shelf;
      return { ...current, shelf: saved ? rest : { ...current.shelf, [resourceId]: new Date().toISOString() } };
    });
  }, []);

  const markReading = useCallback((title: string) => {
    setState((current) => {
      if (current.readingDay === todayKey()) return current;
      const next = withStreak({ ...current, xp: current.xp + 10, readingDay: todayKey() });
      return { ...next, activity: addActivity(next, { kind: "reading", title: "Daily reading", detail: title, xp: 10 }) };
    });
  }, []);

  const reset = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    // Wiping progress is not signing out.
    setState((current) => ({ ...DEFAULT_STATE, access: current.access }));
  }, []);

  const value = useMemo<ProgressContextValue>(
    () => ({
      state,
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
    }),
    [
      state,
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
