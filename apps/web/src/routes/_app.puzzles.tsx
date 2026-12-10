import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Flame,
  Lightbulb,
  RotateCcw,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { ChessBoard } from "@/components/chess/board";
import { Meter, PageHeader, StatBlock } from "@/components/page-kit";
import { Chess, parseSquare, type Move } from "@/lib/chess";
import type { Puzzle } from "@/lib/content/types";
import { PUZZLES, dailyPuzzle } from "@/lib/content/puzzles";
import { playSound } from "@/lib/sound";
import { todayKey, useProgress } from "@/lib/progress";

export const Route = createFileRoute("/_app/puzzles")({
  component: Puzzles,
});

function Puzzles() {
  const { state } = useProgress();
  const daily = useMemo(() => dailyPuzzle(), []);
  const [selectedId, setSelectedId] = useState(daily.id);
  const [filter, setFilter] = useState("All");
  const selected = PUZZLES.find((puzzle) => puzzle.id === selectedId) ?? PUZZLES[0];
  const solved = Object.keys(state.puzzles).length;
  const themes = ["All", ...Array.from(new Set(PUZZLES.map((puzzle) => puzzle.theme)))];
  const filtered = filter === "All" ? PUZZLES : PUZZLES.filter((puzzle) => puzzle.theme === filter);
  const dailyDone = state.daily.date === todayKey() && state.daily.solved;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-7 md:px-7 md:py-9">
      <PageHeader
        eyebrow={`The Gauntlet · ${PUZZLES.length} positions`}
        title={
          <>
            Find the move
            <br className="hidden sm:block" /> the <span className="serif-italic font-normal text-[var(--coral)]">position</span> wants.
          </>
        }
        lede="No multiple choice. No mercy timer. You play the move, the board answers, and the explanation arrives only after you've earned it."
        aside={
          <div className="surface flex items-center gap-5 px-5 py-4">
            <StatBlock label="Puzzle rating" value={state.puzzleRating} accent />
            <div className="h-8 w-px bg-[var(--line)]" />
            <StatBlock label="Solved" value={`${solved}/${PUZZLES.length}`} detail={`${state.puzzleAttempts} attempts`} />
          </div>
        }
      />

      {/* Daily strip */}
      <div className="surface mt-6 flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
        <span className={`tag shrink-0 ${dailyDone ? "tag-signal" : "tag-coral"}`}>
          <Flame size={10} /> {dailyDone ? "Daily solved" : "Daily position"}
        </span>
        <p className="min-w-0 flex-1 text-[13px] text-[var(--bone-dim)]">
          <span className="font-medium text-[var(--bone)]">{daily.title}</span>
          <span className="text-[var(--muted)]"> · {daily.theme} · {daily.rating}</span>
        </p>
        <button
          type="button"
          className="btn btn-outline btn-sm shrink-0"
          onClick={() => setSelectedId(daily.id)}
        >
          {dailyDone ? "Review it" : "Take the daily"} <ArrowRight size={13} />
        </button>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_355px]">
        {/* Solver */}
        <PuzzleSolver key={selected.id} puzzle={selected} onNext={() => {
          const index = PUZZLES.findIndex((puzzle) => puzzle.id === selected.id);
          setSelectedId(PUZZLES[(index + 1) % PUZZLES.length].id);
        }} />

        {/* List */}
        <aside className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {themes.map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => setFilter(theme)}
                className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] transition-colors ${
                  filter === theme
                    ? "border-[var(--coral)]/50 bg-[var(--coral)]/[0.09] text-[var(--coral)]"
                    : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--bone)]"
                }`}
              >
                {theme}
              </button>
            ))}
          </div>

          <div className="surface max-h-[560px] overflow-y-auto p-2">
            {filtered.map((puzzle) => {
              const done = Boolean(state.puzzles[puzzle.id]);
              const active = puzzle.id === selected.id;
              return (
                <button
                  key={puzzle.id}
                  type="button"
                  onClick={() => setSelectedId(puzzle.id)}
                  className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors ${
                    active ? "bg-[var(--coral)]/[0.08]" : "hover:bg-white/[0.03]"
                  }`}
                >
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${done ? "border-[var(--signal)]/60 text-[var(--signal)]" : "border-[var(--line)] text-[var(--muted-2)]"}`}>
                    {done ? <Check size={12} strokeWidth={3} /> : <Target size={12} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[12.5px] font-medium ${active ? "text-[var(--coral)]" : "text-[var(--bone)]"}`}>
                      {puzzle.title}
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[8.5px] uppercase tracking-[0.06em] text-[var(--muted-2)]">
                      {puzzle.theme} · {puzzle.rating}
                    </span>
                  </span>
                  <ChevronRight size={12} className="shrink-0 text-[var(--muted-2)]" />
                </button>
              );
            })}
          </div>

          <div className="surface p-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Accuracy</p>
              <Trophy size={14} className="text-[var(--amber)]" />
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--muted)]">
              Your rating moves with every attempt, not just the wins. Miss an easy one and it notices.
            </p>
            <Meter
              value={Math.max(0, Math.min(1, (state.puzzleRating - 400) / 1200))}
              tone="amber"
              className="mt-3"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
              <span>400</span>
              <span>{state.puzzleRating}</span>
              <span>1600</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PuzzleSolver({ puzzle, onNext }: { puzzle: Puzzle; onNext: () => void }) {
  const { state, recordPuzzle, solveDaily } = useProgress();
  const [fen, setFen] = useState(puzzle.fen);
  const [lineIndex, setLineIndex] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: number; to: number } | null>(null);
  const [moveLog, setMoveLog] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const recorded = useRef(false);
  const previouslySolved = Boolean(state.puzzles[puzzle.id]);

  const finish = (finalFen: string) => {
    setFen(finalFen);
    setSolved(true);
    if (!recorded.current) {
      recorded.current = true;
      const daily = dailyPuzzle();
      const isDaily = daily.id === puzzle.id;
      recordPuzzle({
        puzzleId: puzzle.id,
        rating: puzzle.rating,
        solved: true,
        title: puzzle.title,
        theme: puzzle.theme,
      });
      if (isDaily && (!state.daily.date || state.daily.date !== todayKey())) {
        solveDaily({ puzzleId: puzzle.id, title: puzzle.title });
      }
      playSound("star", state.sound);
    }
  };

  const handleMove = (move: Move) => {
    if (solved || busy) return;
    const expectedUci = puzzle.solution[lineIndex];
    if (!expectedUci) return;
    const expectedFrom = parseSquare(expectedUci.slice(0, 2));
    const expectedTo = parseSquare(expectedUci.slice(2, 4));
    const expectedPromotion = expectedUci[4] as "q" | "r" | "b" | "n" | undefined;
    const matches =
      move.from === expectedFrom &&
      move.to === expectedTo &&
      (!expectedPromotion || (move.promotion ?? "q") === expectedPromotion);

    const board = new Chess(fen);
    const applied = board.move({ from: move.from, to: move.to, promotion: move.promotion });
    if (!applied) return;
    const san = applied.san ?? "";

    if (!matches) {
      setAttempts((value) => value + 1);
      recordPuzzle({
        puzzleId: puzzle.id,
        rating: puzzle.rating,
        solved: false,
        title: puzzle.title,
        theme: puzzle.theme,
      });
      setWrong(
        attempts === 0
          ? "Not the move. Look at every check, capture, and threat before you touch a piece."
          : "Still not it. Slow down. What is the most forcing move on the board?",
      );
      setShake(true);
      playSound("error", state.sound);
      window.setTimeout(() => setShake(false), 420);
      return;
    }

    setWrong(null);
    setMoveLog((log) => [...log, san]);
    const nextIndex = lineIndex + 1;

    if (nextIndex >= puzzle.solution.length) {
      finish(board.fen());
      setLastMove({ from: applied.from, to: applied.to });
      return;
    }

    const replyUci = puzzle.solution[nextIndex];
    setFen(board.fen());
    setLastMove({ from: applied.from, to: applied.to });
    setBusy(true);
    playSound(applied.flags.capture ? "capture" : "move", state.sound);
    window.setTimeout(() => {
      const replyBoard = new Chess(board.fen());
      const replyFrom = parseSquare(replyUci.slice(0, 2));
      const replyTo = parseSquare(replyUci.slice(2, 4));
      const replyPromotion = replyUci[4] as "q" | "r" | "b" | "n" | undefined;
      const reply = replyBoard.move({ from: replyFrom, to: replyTo, promotion: replyPromotion });
      if (reply) {
        setFen(replyBoard.fen());
        setLastMove({ from: reply.from, to: reply.to });
        setMoveLog((log) => [...log, reply.san ?? ""]);
        playSound(reply.flags.capture ? "capture" : "move", state.sound);
      }
      const afterReply = nextIndex + 1;
      if (afterReply >= puzzle.solution.length) {
        finish(replyBoard.fen());
      } else {
        setLineIndex(afterReply);
        setBusy(false);
      }
    }, 650);
  };

  const reset = () => {
    recorded.current = false;
    setFen(puzzle.fen);
    setLineIndex(0);
    setLastMove(null);
    setMoveLog([]);
    setSolved(false);
    setWrong(null);
    setHint(false);
    setAttempts(0);
    setBusy(false);
  };

  const expected = puzzle.solution[lineIndex];
  const hintArrow = expected
    ? {
        from: expected.slice(0, 2),
        to: expected.slice(2, 4),
        tone: "amber" as const,
      }
    : null;

  return (
    <section className="surface-raised overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] px-4 py-4 md:px-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="tag tag-coral"><Target size={10} /> {puzzle.theme}</span>
            <span className="tag">{puzzle.rating}</span>
            {previouslySolved && <span className="tag tag-signal"><Check size={9} /> Solved</span>}
          </div>
          <h2 className="mt-2.5 text-[22px] font-semibold tracking-[-0.04em] text-[var(--bone)]">{puzzle.title}</h2>
          <p className="mt-1 max-w-lg text-[13px] leading-relaxed text-[var(--muted)]">{puzzle.brief}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Attempts</p>
          <p className="mt-1 text-xl font-semibold tabular text-[var(--bone)]">{attempts}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-[minmax(0,1fr)_240px]">
        <div className={`p-3 md:p-4 ${shake ? "shake" : ""}`}>
          <div className="mx-auto w-full max-w-[460px]">
            <ChessBoard
              fen={fen}
              interactive={!solved && !busy}
              onMove={handleMove}
              lastMove={lastMove}
              arrows={hint && hintArrow ? [hintArrow] : []}
              orientation={puzzle.orientation ?? "w"}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--muted-2)]">
            <span>{solved ? "Position solved" : "You are White · find the best move"}</span>
            <span>{moveLog.length ? moveLog.join(" ") : "No moves yet"}</span>
          </div>
        </div>

        <div className="border-t border-[var(--line)] p-4 md:border-l md:border-t-0">
          {!solved && (
            <>
              <p className="eyebrow">The brief</p>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--muted)]">
                Every puzzle here has a single point. It may take more than one move; the board will answer.
              </p>

              {wrong && (
                <p className="mt-3 rounded-lg border border-[var(--coral)]/30 bg-[var(--coral)]/[0.06] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--coral)]">
                  {wrong}
                </p>
              )}

              {hint && (
                <p className="mt-3 rounded-lg border border-[var(--amber)]/25 bg-[var(--amber)]/[0.05] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--bone-dim)]">
                  {puzzle.hint}
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setHint(true)}>
                  <Lightbulb size={13} /> {hint ? "Hint shown" : "I need a nudge"}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onNext}>
                  Skip for now <ChevronRight size={13} />
                </button>
              </div>
            </>
          )}

          {solved && (
            <div className="enter-up">
              <span className="tag tag-signal"><Zap size={10} /> Solved</span>
              <p className="mt-3 text-[15px] font-semibold text-[var(--bone)]">That's the point of the position.</p>
              <p className="mt-2 text-[12px] leading-[1.7] text-[var(--muted)]">{puzzle.why}</p>
              <div className="mt-4 rounded-lg border border-[var(--signal)]/20 bg-[var(--signal)]/[0.04] px-3 py-2">
                <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.08em]">
                  <span className="text-[var(--muted-2)]">Rating</span>
                  <span className="text-[var(--signal)]">{state.puzzleRating}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.08em]">
                  <span className="text-[var(--muted-2)]">XP</span>
                  <span className="text-[var(--bone-dim)]">+25</span>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <button type="button" className="btn btn-primary btn-sm" onClick={onNext}>
                  Next position <ArrowRight size={13} />
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
                  <RotateCcw size={12} /> Solve it again
                </button>
              </div>
            </div>
          )}

          {solved && (
            <div className="mt-5 border-t border-[var(--line)] pt-3">
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-[var(--muted-2)]">The line</p>
              <p className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px] text-[var(--bone-dim)]">
                {moveLog.map((move, index) => (
                  <span key={`${move}-${index}`} className="rounded bg-white/[0.05] px-1.5 py-0.5">{move}</span>
                ))}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
