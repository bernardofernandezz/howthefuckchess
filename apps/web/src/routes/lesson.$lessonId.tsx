import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  CircleHelp,
  Crown,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ChessBoard } from "@/components/chess/board";
import { Chess, normalizeSan, type Move } from "@/lib/chess";
import { ALL_LESSONS, lessonById } from "@/lib/content/lessons";
import type { Chapter, Lesson, LessonStep } from "@/lib/content/types";
import { playSound } from "@/lib/sound";
import { useProgress, type ProgressMode, type ProgressSyncState } from "@/lib/progress";

export const Route = createFileRoute("/lesson/$lessonId")({
  component: LessonRoute,
});

function LessonRoute() {
  const { lessonId } = Route.useParams();
  const found = lessonById(lessonId);
  if (!found) {
    return (
      <div className="app-ground grid min-h-svh place-items-center px-6">
        <div className="surface-raised max-w-md p-8 text-center">
          <p className="eyebrow">404 · No such room</p>
          <h1 className="mt-2 text-2xl font-semibold text-[var(--bone)]">That lesson is not on the map.</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">It may have been renamed, or the URL got ideas.</p>
          <Link to="/learn" className="btn btn-primary mt-5">Back to the Long Game</Link>
        </div>
      </div>
    );
  }
  return <LessonPlayer key={found.lesson.id} lesson={found.lesson} chapter={found.chapter} />;
}

/** Where the finished lesson is stored. An account only counts as saved once the server has it. */
function savedLabel(mode: ProgressMode, sync: ProgressSyncState | null): string {
  if (mode !== "account") return "Saved in this browser";
  if (sync?.failure) return "Not saved to your account yet";
  if (sync?.unsynced) return "Saving to your account…";
  return "Saved to your account";
}

function LessonPlayer({ lesson, chapter }: { lesson: Lesson; chapter: Chapter }) {
  const { state, mode, sync, completeLesson, saveStepMemory, setSound } = useProgress();
  const navigate = useNavigate();
  const initialStep = state.completed[lesson.id]
    ? 0
    : Math.min(state.stepMemory[lesson.id] ?? 0, lesson.steps.length - 1);
  const [stepIndex, setStepIndex] = useState(initialStep);
  const [fen, setFen] = useState(lesson.steps[initialStep]?.fen ?? lesson.steps[0].fen);
  // A new step is a new position, not a move: remount the board so nothing slides.
  const [boardKey, setBoardKey] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: number; to: number } | null>(null);
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [resolved, setResolved] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const timer = useRef<number | null>(null);
  const recorded = useRef(false);

  const step: LessonStep = lesson.steps[stepIndex];
  const total = lesson.steps.length;
  const orientation = step.orientation ?? "w";
  // Arrows and highlights describe the starting position, so they expire once a sequence moves on.
  const showBoardHint = hint && sequenceIndex === 0;

  useEffect(() => {
    if (timer.current) window.clearTimeout(timer.current);
    setFen(lesson.steps[stepIndex].fen);
    setBoardKey((key) => key + 1);
    setLastMove(null);
    setSequenceIndex(0);
    setSelectedChoice(null);
    setResolved(false);
    setWrong(null);
    setHint(false);
    setBusy(false);
    saveStepMemory(lesson.id, stepIndex);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [stepIndex, lesson.id, lesson.steps, saveStepMemory]);

  const failure = (message: string) => {
    setMistakes((value) => value + 1);
    setWrong(message);
    setShake(true);
    playSound("error", state.sound);
    window.setTimeout(() => setShake(false), 420);
  };

  const isExpected = (san: string, index: number) => {
    const expected = step.expected?.[index];
    return expected ? normalizeSan(expected) === normalizeSan(san) : false;
  };

  const handleMove = (move: Move) => {
    if (resolved || busy || step.kind !== "move") return;
    const board = new Chess(fen);
    const applied = board.move({ from: move.from, to: move.to, promotion: move.promotion });
    if (!applied) return;
    const san = applied.san ?? "";

    if (step.sequence) {
      if (!isExpected(san, sequenceIndex)) {
        failure(step.wrong ?? "That's legal, but it's not the move this position is asking for.");
        return;
      }
      setWrong(null);
      const nextBoard = new Chess(fen);
      const nextMove = nextBoard.move({ from: move.from, to: move.to, promotion: move.promotion });
      if (!nextMove) return;
      setFen(nextBoard.fen());
      setLastMove({ from: nextMove.from, to: nextMove.to });
      playSound(nextMove.flags.capture ? "capture" : "move", state.sound);

      if (sequenceIndex < (step.expected?.length ?? 1) - 1) {
        const reply = step.replies?.[sequenceIndex];
        const nextIndex = sequenceIndex + 1;
        setBusy(true);
        timer.current = window.setTimeout(() => {
          if (reply) {
            const replyBoard = new Chess(nextBoard.fen());
            const replyMove = replyBoard.move(reply);
            if (replyMove) {
              setFen(replyBoard.fen());
              setLastMove({ from: replyMove.from, to: replyMove.to });
              playSound(replyMove.flags.capture ? "capture" : "move", state.sound);
            }
          }
          setSequenceIndex(nextIndex);
          setBusy(false);
        }, 620);
      } else {
        setResolved(true);
        playSound("success", state.sound);
      }
      return;
    }

    const acceptable = step.expected ?? [];
    if (!acceptable.some((expected) => normalizeSan(expected) === normalizeSan(san))) {
      failure(step.wrong ?? "That's legal, but not the idea. Try again.");
      return;
    }

    setWrong(null);
    setFen(board.fen());
    setLastMove({ from: applied.from, to: applied.to });
    setResolved(true);
    playSound(applied.flags.capture ? "capture" : "success", state.sound);
  };

  const handleChoice = (choiceId: string) => {
    if (resolved) return;
    const choice = step.choices?.find((item) => item.id === choiceId);
    if (!choice) return;
    setSelectedChoice(choiceId);
    if (choice.verdict === "best") {
      setResolved(true);
      setWrong(null);
      playSound("success", state.sound);
    } else {
      failure(choice.why);
    }
  };

  const advance = () => {
    if (stepIndex < total - 1) {
      setStepIndex((value) => value + 1);
      return;
    }
    if (!recorded.current) {
      recorded.current = true;
      completeLesson({ lessonId: lesson.id, xp: lesson.xp, mistakes });
    }
    playSound("star", state.sound);
    setFinished(true);
  };

  const replay = () => {
    recorded.current = false;
    setFinished(false);
    setStepIndex(0);
    setMistakes(0);
    // A single-step lesson stays on step 0, so the step effect won't reset these.
    setFen(lesson.steps[0].fen);
    setLastMove(null);
    setSequenceIndex(0);
    setSelectedChoice(null);
    setResolved(false);
    setWrong(null);
    setHint(false);
  };

  const earned = state.completed[lesson.id]?.xp ?? lesson.xp;
  const nextLesson = ALL_LESSONS[ALL_LESSONS.findIndex((item) => item.id === lesson.id) + 1];

  if (finished) {
    return (
      <div className="app-ground relative min-h-svh">
        <div className="relative z-10 mx-auto flex min-h-svh max-w-5xl flex-col px-4 py-5 md:px-8">
          <div className="flex items-center justify-between">
            <Link to="/learn" className="icon-btn" aria-label="Back to the map">
              <ArrowLeft size={17} />
            </Link>
            <span className="label text-[var(--muted-2)]">
              Lesson complete · {chapter.title}
            </span>
            <button type="button" className="icon-btn" onClick={() => setSound(!state.sound)} aria-label="Toggle sound">
              {state.sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center py-10">
            <div className="enter-up relative w-full max-w-3xl overflow-hidden rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-6 md:p-10">
              <div className="relative grid items-center gap-8 md:grid-cols-[1fr_240px]">
                <div>
                  <span className="tag tag-signal"><Crown size={10} /> Room cleared</span>
                  <h1 className="display mt-4 text-[clamp(2rem,4vw,3rem)] text-[var(--bone)]">
                    You saw it.
                    <br />
                    <span className="font-normal text-[var(--muted)]">Now keep it.</span>
                  </h1>
                  <p className="mt-4 max-w-md text-[14px] leading-relaxed text-[var(--muted)]">
                    {mistakes === 0
                      ? "No wrong turns. That is not luck — that is attention. The next lesson will make it harder on purpose."
                      : `${mistakes} wrong turn${mistakes === 1 ? "" : "s"}. Good. You found the edges of the idea. That is what lessons are for.`}
                  </p>
                  <div className="mt-6 flex flex-wrap gap-6 border-t border-[var(--line)] pt-5">
                    <div>
                      <p className="label text-[var(--muted-2)]">XP earned</p>
                      <p className="mt-1 text-2xl font-semibold text-[var(--signal)]">+{earned}</p>
                    </div>
                    <div>
                      <p className="label text-[var(--muted-2)]">Mistakes</p>
                      <p className="mt-1 text-2xl font-semibold text-[var(--bone)]">{mistakes}</p>
                    </div>
                    <div>
                      <p className="label text-[var(--muted-2)]">Total XP</p>
                      <p className="mt-1 text-2xl font-semibold text-[var(--bone)]">{state.xp.toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-2">
                    {nextLesson ? (
                      <Link to="/lesson/$lessonId" params={{ lessonId: nextLesson.id }} className="btn btn-primary">
                        Next lesson: {nextLesson.title} <ArrowRight size={15} />
                      </Link>
                    ) : (
                      <Link to="/learn" className="btn btn-primary">Back to the map <ArrowRight size={15} /></Link>
                    )}
                    <button type="button" className="btn btn-outline" onClick={replay}>
                      <RotateCcw size={14} /> Run it back
                    </button>
                  </div>
                </div>
                <div className="hidden md:block">
                  <ChessBoard fen={fen} orientation={orientation} interactive={false} showCoords={false} />
                  <p className="mt-2 text-center label text-[var(--muted-2)]">
                    The final position
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-5 max-w-md text-center label leading-relaxed tracking-[0.1em] text-[var(--muted-2)]">
              {savedLabel(mode, sync)} · {Object.keys(state.completed).length} of {ALL_LESSONS.length} lessons complete
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-ground min-h-svh lg:h-svh lg:overflow-hidden">
      <div className="relative z-10 flex min-h-svh flex-col lg:h-svh">
        <header className="flex h-[54px] shrink-0 items-center gap-3 border-b border-[var(--line)] px-3 md:px-5">
          <button
            type="button"
            onClick={() => navigate({ to: "/learn" })}
            className="icon-btn"
            aria-label="Leave lesson"
          >
            <X size={16} />
          </button>
          <div className="min-w-0">
            <p className="truncate label text-[var(--muted-2)]">
              {chapter.number} · {chapter.title}
            </p>
            <p className="truncate text-[13px] font-medium text-[var(--bone)]">{lesson.title}</p>
          </div>
          <div className="mx-auto hidden w-[min(34vw,360px)] items-center gap-2 md:flex">
            {lesson.steps.map((_, index) => (
              <span
                key={index}
                className="step-dot"
                data-state={index < stepIndex ? "done" : index === stepIndex ? "current" : "idle"}
              />
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden label text-[var(--muted-2)] sm:block">
              {stepIndex + 1} / {total}
            </span>
            <button type="button" className="icon-btn" onClick={() => setSound(!state.sound)} aria-label="Toggle sound">
              {state.sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
          </div>
        </header>

        <div className="lesson-shell flex-1">
          <div className={`lesson-board-pane ${shake ? "shake" : ""}`}>
            <div className="w-full max-w-[500px] lg:max-w-[min(620px,calc(100svh-125px))]">
              <div className="mb-2 flex items-center justify-between">
                <span className="tag">
                  {step.kind === "choice" ? "Read the position" : orientation === "w" ? "You are White" : "You are Black"}
                </span>
                <span className="label text-[var(--muted-2)]">
                  {step.kicker}
                </span>
              </div>
              <ChessBoard
                key={boardKey}
                fen={fen}
                orientation={orientation}
                interactive={!resolved && step.kind === "move"}
                onMove={handleMove}
                lastMove={lastMove}
                arrows={showBoardHint ? step.arrows : []}
                highlightSquares={showBoardHint ? step.highlights : []}
                className="shadow-2xl"
              />
              <div className="mt-2 flex items-center justify-between label text-[var(--muted-2)]">
                <span>{step.kind === "move" ? "Drag a piece, or tap it and then a square" : "The board is thinking with you"}</span>
                <span>Mistakes {mistakes}</span>
              </div>
            </div>
          </div>

          <div className="lesson-copy-pane">
            <div className="flex-1 overflow-y-auto px-5 py-5 md:px-7 md:py-6">
              <p className="eyebrow">{step.kicker}</p>
              <h1 className="display mt-2 text-[clamp(1.6rem,3vw,2.25rem)] text-[var(--bone)]">{step.prompt}</h1>
              {step.body && (
                <p className="mt-3 max-w-xl text-[14px] leading-[1.7] text-[var(--muted)]">{step.body}</p>
              )}

              {step.kind === "choice" && (
                <div className="mt-5 space-y-2">
                  {step.choices?.map((choice) => {
                    const chosen = selectedChoice === choice.id;
                    const reveal = selectedChoice !== null;
                    const best = choice.verdict === "best";
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={resolved}
                        onClick={() => handleChoice(choice.id)}
                        className={`w-full rounded-[var(--radius-tile)] border px-4 py-3 text-left transition-colors ${
                          chosen && best
                            ? "border-[var(--signal)]/70 bg-[var(--signal)]/[0.07]"
                            : chosen
                              ? "border-[var(--coral)]/60 bg-[var(--coral)]/[0.06]"
                              : reveal && best
                                ? "border-[var(--signal)]/30 bg-[var(--signal)]/[0.025]"
                                : "border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-white/[0.025]"
                        }`}
                      >
                        <span className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[9px] ${
                              chosen && best
                                ? "border-[var(--signal)] bg-[var(--signal)] text-[var(--signal-ink)]"
                                : chosen
                                  ? "border-[var(--coral)] text-[var(--coral)]"
                                  : "border-[var(--line-strong)] text-[var(--muted-2)]"
                            }`}
                          >
                            {chosen ? (best ? <Check size={11} strokeWidth={3} /> : <X size={11} strokeWidth={3} />) : <span className="font-mono">{String.fromCharCode(65 + (step.choices?.indexOf(choice) ?? 0))}</span>}
                          </span>
                          <span>
                            <span className="block text-[13.5px] font-medium leading-snug text-[var(--bone)]">{choice.label}</span>
                            {reveal && chosen && (
                              <span className={`mt-1.5 block text-[12px] leading-relaxed ${best ? "text-[var(--signal)]" : "text-[var(--coral)]"}`}>
                                {choice.why}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {wrong && (
                <div className="enter-up mt-4 rounded-[var(--radius-tile)] border border-[var(--coral)]/30 bg-[var(--coral)]/[0.07] px-4 py-3">
                  <p className="flex items-center gap-2 label text-[var(--coral)]">
                    <CircleHelp size={11} /> Not this one
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--bone-dim)]">{wrong}</p>
                </div>
              )}

              {hint && !resolved && (
                <div className="mt-4 rounded-[var(--radius-tile)] border border-[var(--amber)]/25 bg-[var(--amber)]/[0.055] px-4 py-3">
                  <p className="flex items-center gap-2 label text-[var(--amber)]">
                    <Lightbulb size={11} /> A shove in the right direction
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--bone-dim)]">{step.hint}</p>
                </div>
              )}

              {resolved && (
                <div className="enter-up mt-4 rounded-[var(--radius-tile)] border border-[var(--signal)]/30 bg-[var(--signal)]/[0.06] px-4 py-4">
                  <p className="flex items-center gap-2 label text-[var(--signal)]">
                    <Check size={11} strokeWidth={3} /> {step.kind === "choice" ? "Exactly" : "That's the move"}
                  </p>
                  <p className="mt-2 text-[13px] leading-[1.7] text-[var(--bone-dim)]">{step.why}</p>
                  {step.success && <p className="mt-2 text-[15px] font-medium text-[var(--bone)]">{step.success}</p>}
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-5 py-3.5 md:px-7">
              <div className="flex items-center gap-2">
                {!resolved && step.hint && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHint(true)}>
                    <Lightbulb size={14} /> {hint ? "Hint shown" : "I'm stuck"}
                  </button>
                )}
                {stepIndex > 0 && !resolved && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setStepIndex((value) => value - 1)}
                  >
                    <ChevronLeft size={14} /> Back
                  </button>
                )}
                <div className="ml-auto">
                  {resolved ? (
                    <button type="button" className="btn btn-primary" onClick={advance}>
                      {stepIndex === total - 1 ? "Finish lesson" : "Continue"} <ArrowRight size={15} />
                    </button>
                  ) : (
                    <span className="label text-[var(--muted-2)]">
                      {step.kind === "choice" ? "Pick the honest answer" : "Make the move on the board"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
