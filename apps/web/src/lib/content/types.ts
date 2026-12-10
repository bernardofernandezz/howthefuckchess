import type { Color } from "@/lib/chess";
import type { BoardArrow } from "@/components/chess/board";

export type Skill = "vision" | "tactics" | "openings" | "strategy" | "endgame" | "calculation";

export const SKILLS: Skill[] = ["vision", "tactics", "openings", "strategy", "endgame", "calculation"];

export interface ChoiceOption {
  id: string;
  label: string;
  detail?: string;
  verdict: "best" | "ok" | "bad";
  why: string;
}

export interface LessonStep {
  id: string;
  kind: "move" | "choice" | "concept";
  fen: string;
  orientation?: Color;
  kicker: string;
  prompt: string;
  body?: string;
  hint?: string;
  expected?: string[];
  replies?: string[];
  /** When true, `expected` is an ordered line of user moves and `replies` are the forced opponent moves between them. */
  sequence?: boolean;
  choices?: ChoiceOption[];
  why?: string;
  wrong?: string;
  arrows?: BoardArrow[];
  highlights?: string[];
  success?: string;
}

export interface Lesson {
  id: string;
  chapterId: string;
  title: string;
  subtitle: string;
  description: string;
  minutes: number;
  xp: number;
  skill: Skill;
  steps: LessonStep[];
}

export interface Chapter {
  id: string;
  number: string;
  title: string;
  tagline: string;
  description: string;
  accent: string;
  lessons: Lesson[];
}

export interface Puzzle {
  id: string;
  title: string;
  theme: string;
  rating: number;
  fen: string;
  solution: string[];
  why: string;
  hint: string;
  brief: string;
  orientation?: Color;
}

export interface OpeningMove {
  san: string;
  note: string;
}

export interface OpeningLine {
  id: string;
  name: string;
  description: string;
  moves: OpeningMove[];
}

export interface Opening {
  id: string;
  name: string;
  eco: string;
  color: "white" | "black";
  tagline: string;
  description: string;
  idea: string;
  mainline: OpeningMove[];
  alternatives: string[];
  traps: { title: string; line: string; note: string }[];
  lines: OpeningLine[];
}

export interface VaultMoment {
  ply: number;
  title: string;
  note: string;
  quiz?: {
    prompt: string;
    options: { san: string; correct: boolean; why: string }[];
  };
}

export interface VaultGame {
  id: string;
  title: string;
  players: string;
  year: string;
  event: string;
  result: string;
  blurb: string;
  pgn: string;
  moments: VaultMoment[];
  accent: string;
  difficulty: "starter" | "classic" | "deep";
}
