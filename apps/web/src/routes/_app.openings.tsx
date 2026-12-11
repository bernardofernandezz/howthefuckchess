import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Skull,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ChessBoard } from "@/components/chess/board";
import { PageHeader, StatBlock } from "@/components/page-kit";
import { Chess } from "@/lib/chess";
import { OPENINGS, openingById } from "@/lib/content/openings";

import { playSound } from "@/lib/sound";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/_app/openings")({
  component: Openings,
});

function Openings() {
  const { state, learnOpeningLine } = useProgress();
  const [openingId, setOpeningId] = useState("italian");
  const [lineId, setLineId] = useState("main");
  const [ply, setPly] = useState(0);
  // How far the line was followed move by move. Skipping ahead does not count.
  const [studied, setStudied] = useState(0);
  const [playing, setPlaying] = useState(false);

  const opening = openingById(openingId) ?? OPENINGS[0];

  const lineOptions = useMemo(
    () => [
      { id: "main", name: "Main line", description: opening.tagline, moves: opening.mainline },
      ...opening.lines,
    ],
    [opening],
  );
  const activeLine = lineOptions.find((line) => line.id === lineId) ?? lineOptions[0];
  const moves = activeLine.moves;

  const playback = useMemo(() => {
    const board = new Chess();
    let last: { from: number; to: number } | null = null;
    for (let index = 0; index < ply && index < moves.length; index += 1) {
      const move = board.move(moves[index].san);
      if (move) last = { from: move.from, to: move.to };
    }
    return { fen: board.fen(), last };
  }, [moves, ply]);

  const chooseOpening = (id: string) => {
    setOpeningId(id);
    setLineId("main");
    setPly(0);
    setStudied(0);
    setPlaying(false);
    playSound("select", state.sound);
  };

  const chooseLine = (id: string) => {
    setLineId(id);
    setPly(0);
    setStudied(0);
    setPlaying(false);
    playSound("select", state.sound);
  };

  const jump = (target: number) => {
    setPlaying(false);
    setPly(target);
    if (target === studied + 1) setStudied(target);
    playSound("move", state.sound);
  };

  const step = (direction: 1 | -1) => jump(Math.max(0, Math.min(moves.length, ply + direction)));

  const playRest = () => {
    setPly(studied);
    setPlaying(true);
    playSound("select", state.sound);
  };

  const togglePlay = () => {
    if (ply >= moves.length) setPly(0);
    setPlaying((value) => !value);
    playSound("select", state.sound);
  };

  useEffect(() => {
    if (!playing) return;
    if (ply >= moves.length) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = ply + 1;
      setPly(next);
      setStudied((current) => (next === current + 1 ? next : current));
    }, 760);
    return () => window.clearTimeout(timer);
  }, [playing, ply, moves.length]);

  useEffect(() => {
    if (studied < moves.length || moves.length === 0) return;
    learnOpeningLine({
      openingId: opening.id,
      lineId: activeLine.id,
      title: `${opening.name} · ${activeLine.name}`,
    });
  }, [studied, moves.length, opening.id, opening.name, activeLine.id, activeLine.name, learnOpeningLine]);

  const studiedCount = lineOptions.filter((line) =>
    Boolean(state.openingLines[`${opening.id}:${line.id}`]),
  ).length;
  const currentNote = ply > 0 ? moves[ply - 1]?.note : null;
  const learnedThis = Boolean(state.openingLines[`${opening.id}:${activeLine.id}`]);
  const complete = learnedThis || studied >= moves.length;

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-7 md:px-7 md:py-9">
      <PageHeader
        title="Openings"
        lede="Learn the main line of each opening and the reason behind every move, then step through it on the board."
        meta={`${OPENINGS.length} openings`}
        aside={
          <div className="surface flex items-center gap-5 px-5 py-4">
            <StatBlock
              label="Lines studied"
              value={`${Object.keys(state.openingLines).length}/${OPENINGS.reduce((sum, item) => sum + item.lines.length + 1, 0)}`}
              accent
            />
            <div className="h-8 w-px bg-[var(--line)]" />
            <StatBlock label="XP per line" value="35" detail="First pass only" />
          </div>
        }
      />

      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
        {/* Opening rail */}
        <aside className="min-w-0 lg:sticky lg:top-[78px]">
          <div className="flex max-w-full gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {OPENINGS.map((item) => {
              const active = item.id === opening.id;
              const total = item.lines.length + 1;
              const done = [item.id + ":main", ...item.lines.map((line) => `${item.id}:${line.id}`)].filter(
                (key) => state.openingLines[key],
              ).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => chooseOpening(item.id)}
                  className={`group w-[210px] shrink-0 rounded-[var(--radius-tile)] border px-3.5 py-3 text-left transition-colors lg:w-full ${
                    active
                      ? "border-[var(--signal)]/40 bg-[var(--signal)]/[0.055]"
                      : "border-[var(--line)] bg-white/[0.018] hover:border-[var(--line-strong)] hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${item.color === "white" ? "bg-[var(--bone)]" : "bg-[var(--ink-3)] ring-1 ring-[var(--line-strong)]"}`}
                    />
                    <span className="label text-[var(--muted-2)]">
                      {item.eco}
                    </span>
                  </div>
                  <p className={`mt-2 text-[14px] font-semibold leading-tight tracking-[-0.02em] ${active ? "text-[var(--signal)]" : "text-[var(--bone)]"}`}>
                    {item.name}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--muted-2)]">{item.tagline}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <span
                        className="block h-full rounded-full bg-[var(--signal)]/70"
                        style={{ width: `${(done / total) * 100}%` }}
                      />
                    </span>
                    <span className="font-mono text-[8px] text-[var(--muted-2)]">{done}/{total}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Detail */}
        <section className="min-w-0">
          <div className="surface-raised relative overflow-hidden p-4 md:p-6">
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tag tag-amber">
                    <Compass size={10} /> {opening.color === "white" ? "White" : "Black"} repertoire
                  </span>
                  <span className="tag">{opening.eco}</span>
                  {studiedCount > 0 && (
                    <span className="tag tag-signal">
                      <Check size={9} /> {studiedCount}/{lineOptions.length} studied
                    </span>
                  )}
                </div>
                <h2 className="display mt-3 text-[clamp(1.6rem,3vw,2.1rem)] text-[var(--bone)]">{opening.name}</h2>
                <p className="mt-1 text-[15px] text-[var(--bone-dim)]">{opening.tagline}</p>
                <p className="mt-3 max-w-xl text-[13.5px] leading-[1.7] text-[var(--muted)]">{opening.description}</p>
              </div>
            </div>

            {/* Line tabs */}
            <div className="relative mt-5 flex flex-wrap gap-1.5 border-t border-[var(--line)] pt-4">
              {lineOptions.map((line) => {
                const active = line.id === activeLine.id;
                const done = Boolean(state.openingLines[`${opening.id}:${line.id}`]);
                return (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() => chooseLine(line.id)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 label transition-colors ${
                      active
                        ? "border-[var(--signal)]/50 bg-[var(--signal)]/[0.09] text-[var(--signal)]"
                        : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--bone)]"
                    }`}
                  >
                    {done && <Check size={10} strokeWidth={3} />}
                    {line.name}
                  </button>
                );
              })}
            </div>

            <div className="relative mt-4 grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              {/* Board */}
              <div>
                <div className="mx-auto w-full max-w-[430px]">
                  <ChessBoard
                    fen={playback.fen}
                    lastMove={playback.last}
                    orientation={opening.color === "black" ? "b" : "w"}
                    interactive={false}
                    showCoords={false}
                    className="shadow-2xl"
                  />
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="label text-[var(--muted-2)]">
                      {ply === 0 ? "Starting position" : `After ${Math.ceil(ply / 2)}.${ply % 2 === 0 ? ".." : ""} ${moves[ply - 1]?.san}`}
                    </span>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => jump(0)} className="icon-btn h-7 w-7" aria-label="Reset line">
                        <RotateCcw size={12} />
                      </button>
                      <button type="button" onClick={() => step(-1)} className="icon-btn h-7 w-7" aria-label="Previous move" disabled={ply === 0}>
                        <ChevronLeft size={14} />
                      </button>
                      <button type="button" onClick={togglePlay} className="icon-btn h-7 w-7" aria-label={playing ? "Pause line" : "Play line"}>
                        {playing ? <Pause size={12} /> : <Play size={12} />}
                      </button>
                      <button type="button" onClick={() => step(1)} className="icon-btn h-7 w-7" aria-label="Next move" disabled={ply >= moves.length}>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <span
                      className="block h-full rounded-full bg-[var(--signal)] transition-[width] duration-300"
                      style={{ width: `${(ply / Math.max(1, moves.length)) * 100}%` }}
                    />
                  </span>
                  <span className="font-mono text-[8.5px] text-[var(--muted-2)]">{ply}/{moves.length}</span>
                </div>
              </div>

              {/* Line + note */}
              <div className="min-w-0">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">{activeLine.name}</p>
                  {learnedThis && (
                    <span className="tag tag-signal">
                      <Check size={9} strokeWidth={3} /> Learned
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--muted)]">{activeLine.description}</p>

                <div className="mt-3 max-h-[240px] overflow-y-auto rounded-[var(--radius-tile)] border border-[var(--line)] bg-black/15 p-2">
                  {Array.from({ length: Math.ceil(moves.length / 2) }, (_, pairIndex) => {
                    const whiteIndex = pairIndex * 2;
                    const blackIndex = whiteIndex + 1;
                    return (
                      <div key={pairIndex} className="flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] hover:bg-white/[0.025]">
                        <span className="w-6 shrink-0 text-right text-[9px] text-[var(--muted-2)]">{pairIndex + 1}.</span>
                        <button
                          type="button"
                          onClick={() => jump(whiteIndex + 1)}
                          className={`min-w-[58px] rounded px-1.5 py-0.5 text-left transition-colors ${
                            ply === whiteIndex + 1
                              ? "bg-[var(--signal)]/20 text-[var(--signal)]"
                              : "text-[var(--bone-dim)] hover:bg-white/[0.05]"
                          }`}
                        >
                          {moves[whiteIndex]?.san}
                        </button>
                        {moves[blackIndex] && (
                          <button
                            type="button"
                            onClick={() => jump(blackIndex + 1)}
                            className={`min-w-[58px] rounded px-1.5 py-0.5 text-left transition-colors ${
                              ply === blackIndex + 1
                                ? "bg-[var(--signal)]/20 text-[var(--signal)]"
                                : "text-[var(--muted)] hover:bg-white/[0.05]"
                            }`}
                          >
                            {moves[blackIndex].san}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 rounded-[var(--radius-tile)] border border-[var(--line)] bg-white/[0.02] px-3.5 py-3">
                  <p className="flex items-center gap-1.5 label text-[var(--muted-2)]">
                    <Lightbulb size={10} className="text-[var(--muted)]" /> Why this move
                  </p>
                  <p className="mt-1.5 min-h-[54px] text-[12.5px] leading-relaxed text-[var(--bone-dim)]">
                    {currentNote ?? opening.idea}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="label text-[var(--muted-2)]">
                    {complete ? "Line complete" : "Step through every move to bank the line"}
                  </span>
                  {complete ? (
                    <button
                      type="button"
                      onClick={() => jump(moves.length)}
                      disabled={ply >= moves.length}
                      className="btn btn-outline btn-sm"
                    >
                      Skip to the end <ArrowRight size={12} />
                    </button>
                  ) : (
                    <button type="button" onClick={playRest} disabled={playing} className="btn btn-outline btn-sm">
                      Play the rest <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Lower panels */}
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <section className="surface p-4">
              <div className="flex items-center gap-2">
                <BookOpen size={13} className="text-[var(--muted)]" />
                <p className="eyebrow">The idea</p>
              </div>
              <p className="mt-2.5 text-[16px] font-medium leading-snug text-[var(--bone)]">{opening.idea}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {opening.alternatives.map((alternative) => (
                  <span key={alternative} className="tag">
                    {alternative}
                  </span>
                ))}
              </div>
            </section>

            <section className="surface p-4">
              <div className="flex items-center gap-2">
                <Skull size={13} className="text-[var(--muted)]" />
                <p className="eyebrow">Traps & warnings</p>
              </div>
              <div className="mt-2.5 space-y-3">
                {opening.traps.map((trap) => (
                  <div key={trap.title}>
                    <p className="text-[13px] font-semibold text-[var(--bone)]">{trap.title}</p>
                    <p className="mt-0.5 rounded bg-black/20 px-2 py-1 font-mono text-[9.5px] leading-relaxed text-[var(--muted)]">
                      {trap.line}
                    </p>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--muted-2)]">{trap.note}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </section>
      </div>
    </div>
  );
}
