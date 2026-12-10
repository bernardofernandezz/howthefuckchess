import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ChessBoard } from "@/components/chess/board";
import { Chess, parsePgn } from "@/lib/chess";
import { vaultById } from "@/lib/content/vault";
import type { VaultGame } from "@/lib/content/types";
import { playSound } from "@/lib/sound";
import { useProgress } from "@/lib/progress";
import { replayPosition } from "@/lib/replay";

export const Route = createFileRoute("/_app/vault/$gameId")({
  component: VaultDetail,
});

function VaultDetail() {
  const { gameId } = Route.useParams();
  const game = vaultById(gameId);
  if (!game) {
    return (
      <div className="mx-auto grid min-h-[60vh] w-full max-w-lg place-items-center px-4">
        <div className="surface-raised p-8 text-center">
          <p className="eyebrow">404 · Empty shelf</p>
          <h1 className="mt-2 text-2xl font-semibold text-[var(--bone)]">That game is not in the Vault.</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">A game only enters the Vault if it still has something to teach.</p>
          <Link to="/vault" className="btn btn-primary mt-5">Back to the Vault</Link>
        </div>
      </div>
    );
  }
  return <VaultPlayer key={game.id} game={game} />;
}

function VaultPlayer({ game }: { game: VaultGame }) {
  const { state, openVaultGame } = useProgress();
  const { moves } = useMemo(() => parsePgn(game.pgn), [game.pgn]);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    const saved = state.vaultOpened[game.id]?.moments ?? [];
    for (const moment of game.moments) {
      if (!saved.includes(moment.title) || !moment.quiz) continue;
      const index = moment.quiz.options.findIndex((option) => option.correct);
      if (index >= 0) initial[moment.title] = index;
    }
    return initial;
  });
  const correctCount = state.vaultOpened[game.id]?.moments?.length ?? state.vaultOpened[game.id]?.guessed ?? 0;
  const recorded = useRef(false);

  const position = useMemo(() => replayPosition(moves, ply), [moves, ply]);
  const quizTotal = game.moments.filter((moment) => moment.quiz).length;

  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    openVaultGame({ gameId: game.id, title: game.title });
  }, [game.id, game.title, openVaultGame]);

  useEffect(() => {
    if (!playing) return;
    if (ply >= moves.length) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setPly((current) => current + 1), 820);
    return () => window.clearTimeout(timer);
  }, [playing, ply, moves.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setPlaying(false);
        setPly((current) => Math.min(moves.length, current + 1));
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPlaying(false);
        setPly((current) => Math.max(0, current - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moves.length]);

  const togglePlay = () => {
    if (ply >= moves.length) setPly(0);
    setPlaying((value) => !value);
    playSound("select", state.sound);
  };

  const answer = (momentTitle: string, correct: boolean, optionIndex: number, san: string, momentPly: number) => {
    if (answers[momentTitle] !== undefined) return;
    setPlaying(false);
    setAnswers((current) => ({ ...current, [momentTitle]: optionIndex }));
    setPly(momentPly);
    if (correct) {
      const board = new Chess(replayPosition(moves, momentPly).fen);
      const played = board.move(san);
      if (played) setPly(momentPly + 1);
      openVaultGame({ gameId: game.id, title: game.title, moment: momentTitle });
      playSound("star", state.sound);
    } else {
      playSound("error", state.sound);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-5 md:px-7 md:py-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/vault" className="btn btn-ghost btn-sm px-0">
          <ArrowLeft size={14} /> The Vault
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="tag" style={{ color: game.accent, borderColor: `${game.accent}44` }}>
            {game.year} · {game.result}
          </span>
          <span className="tag">{game.event}</span>
          <span className="tag tag-signal">
            <Target size={9} /> {correctCount}/{quizTotal} quizzes
          </span>
        </div>
      </div>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
        <div className="max-w-2xl">
          <p className="eyebrow">The Vault · replay room</p>
          <h1 className="display mt-2 text-[clamp(2.2rem,5vw,3.9rem)] text-[var(--bone)]">{game.title}</h1>
          <p className="mt-1.5 text-[13px] text-[var(--muted)]">{game.players}</p>
          <p className="mt-3 max-w-xl text-[13.5px] leading-[1.7] text-[var(--muted)]">{game.blurb}</p>
        </div>
        <div className="flex items-center gap-5">
          <div>
            <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Moves</p>
            <p className="mt-1 text-xl font-semibold text-[var(--bone)]">{Math.ceil(moves.length / 2)}</p>
          </div>
          <div className="h-8 w-px bg-[var(--line)]" />
          <div>
            <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Moments</p>
            <p className="mt-1 text-xl font-semibold text-[var(--bone)]">{game.moments.length}</p>
          </div>
          <div className="h-8 w-px bg-[var(--line)]" />
          <div>
            <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Ply</p>
            <p className="mt-1 text-xl font-semibold tabular text-[var(--signal)]">{ply}</p>
          </div>
        </div>
      </header>

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_390px]">
        <section className="surface-raised overflow-hidden p-3 md:p-4">
          <div className="mx-auto w-full max-w-[580px]">
            <div className="mb-2 flex items-center justify-between">
              <span className="tag">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--bone)]" />
                {position.turn === "w" ? "White to move" : "Black to move"}
              </span>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--muted-2)]">
                {ply === 0 ? "Starting position" : `${Math.ceil(ply / 2)}${ply % 2 === 0 ? "..." : "."} ${moves[ply - 1]?.san}`}
              </span>
            </div>
            <ChessBoard
              fen={position.fen}
              lastMove={position.last}
              interactive={false}
              showCoords
              className="shadow-2xl"
            />
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => { setPlaying(false); setPly(0); }} className="icon-btn" aria-label="Start of game">
                <RotateCcw size={14} />
              </button>
              <button type="button" onClick={() => { setPlaying(false); setPly((current) => Math.max(0, current - 1)); }} className="icon-btn" aria-label="Previous move">
                <ChevronLeft size={15} />
              </button>
              <button type="button" onClick={togglePlay} className="btn btn-primary btn-sm flex-1" aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
                {playing ? "Pause" : "Play the game"}
              </button>
              <button type="button" onClick={() => { setPlaying(false); setPly((current) => Math.min(moves.length, current + 1)); }} className="icon-btn" aria-label="Next move">
                <ChevronRight size={15} />
              </button>
              <button type="button" onClick={() => { setPlaying(false); setPly(moves.length); }} className="icon-btn" aria-label="End of game">
                <ArrowRight size={15} />
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                <span
                  className="block h-full rounded-full bg-[var(--signal)] transition-[width] duration-300"
                  style={{ width: `${(ply / Math.max(1, moves.length)) * 100}%` }}
                />
              </span>
              <span className="font-mono text-[8.5px] text-[var(--muted-2)]">{ply}/{moves.length}</span>
            </div>
          </div>

          {/* Scoresheet */}
          <div className="mt-4 rounded-lg border border-[var(--line)] bg-black/15">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2">
              <p className="eyebrow">Scoresheet</p>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                Click a move to jump
              </span>
            </div>
            <div className="max-h-[220px] overflow-y-auto p-2">
              <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-3 md:grid-cols-4">
                {Array.from({ length: Math.ceil(moves.length / 2) }, (_, pairIndex) => {
                  const whiteIndex = pairIndex * 2;
                  const blackIndex = whiteIndex + 1;
                  return (
                    <div key={pairIndex} className="flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] hover:bg-white/[0.025]">
                      <span className="w-5 shrink-0 text-right text-[8.5px] text-[var(--muted-2)]">{pairIndex + 1}.</span>
                      <button
                        type="button"
                        onClick={() => { setPlaying(false); setPly(whiteIndex + 1); }}
                        className={`min-w-0 flex-1 rounded px-1 py-0.5 text-left ${ply === whiteIndex + 1 ? "bg-[var(--signal)]/15 text-[var(--signal)]" : "text-[var(--bone-dim)]"}`}
                      >
                        {moves[whiteIndex]?.san}
                      </button>
                      {moves[blackIndex] && (
                        <button
                          type="button"
                          onClick={() => { setPlaying(false); setPly(blackIndex + 1); }}
                          className={`min-w-0 flex-1 rounded px-1 py-0.5 text-left ${ply === blackIndex + 1 ? "bg-[var(--signal)]/15 text-[var(--signal)]" : "text-[var(--muted)]"}`}
                        >
                          {moves[blackIndex].san}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Moments */}
        <aside className="space-y-3">
          <div className="surface p-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">The moments</p>
              <Sparkles size={13} className="text-[var(--amber)]" />
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">
              Four games are remembered for a reason. These are the positions that made the reason.
            </p>
          </div>

          {game.moments.map((moment, index) => {
            const selected = answers[moment.title];
            const revealed = selected !== undefined;
            const correct = revealed ? moment.quiz?.options[selected]?.correct : false;
            return (
              <section
                key={moment.title}
                className={`surface overflow-hidden ${ply >= moment.ply && ply <= moment.ply + 1 ? "border-[var(--amber)]/30" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => { setPlaying(false); setPly(moment.ply); }}
                  className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-white/[0.02]"
                >
                  <span
                    className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border font-mono text-[9px] ${
                      revealed && correct
                        ? "border-[var(--signal)]/60 text-[var(--signal)]"
                        : "border-[var(--line-strong)] text-[var(--muted-2)]"
                    }`}
                  >
                    {revealed && correct ? <Check size={11} strokeWidth={3} /> : String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-[var(--bone)]">{moment.title}</span>
                      <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                        ply {moment.ply}
                      </span>
                    </span>
                    <span className="mt-1 block text-[11.5px] leading-relaxed text-[var(--muted)]">{moment.note}</span>
                  </span>
                </button>

                {moment.quiz && (
                  <div className="border-t border-[var(--line)] bg-black/10 px-4 py-3">
                    <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--amber)]">
                      Guess the move
                    </p>
                    <p className="mt-1.5 text-[12.5px] font-medium leading-relaxed text-[var(--bone-dim)]">
                      {moment.quiz.prompt}
                    </p>
                    <div className="mt-2.5 space-y-1.5">
                      {moment.quiz.options.map((option, optionIndex) => {
                        const chosen = selected === optionIndex;
                        const isCorrect = option.correct;
                        const styles = chosen
                          ? isCorrect
                            ? "border-[var(--signal)]/60 bg-[var(--signal)]/[0.07]"
                            : "border-[var(--coral)]/55 bg-[var(--coral)]/[0.06]"
                          : revealed && isCorrect
                            ? "border-[var(--signal)]/25 bg-[var(--signal)]/[0.025]"
                            : "border-[var(--line)] hover:border-[var(--line-strong)]";
                        return (
                          <button
                            key={`${moment.title}-${option.san}`}
                            type="button"
                            disabled={revealed}
                            onClick={() => answer(moment.title, option.correct, optionIndex, option.san, moment.ply)}
                            className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors ${styles}`}
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] text-[var(--bone)]">{option.san}</span>
                              {chosen && (isCorrect ? <Check size={12} className="text-[var(--signal)]" /> : <X size={12} className="text-[var(--coral)]" />)}
                            </span>
                            {revealed && chosen && (
                              <span className={`mt-1 block text-[10.5px] leading-relaxed ${isCorrect ? "text-[var(--signal)]" : "text-[var(--coral)]"}`}>
                                {option.why}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {revealed && !correct && (
                      <p className="mt-2 flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                        The board has the answer. Step through the line.
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          })}

          <div className="surface flex items-center justify-between p-4">
            <div>
              <p className="eyebrow">Vault record</p>
              <p className="mt-1 text-[12.5px] text-[var(--bone-dim)]">
                {correctCount} of {quizTotal} quizzes solved
              </p>
            </div>
            <Trophy size={18} className={correctCount >= quizTotal ? "text-[var(--signal)]" : "text-[var(--muted-2)]"} />
          </div>
        </aside>
      </div>
    </div>
  );
}
