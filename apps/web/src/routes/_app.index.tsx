import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Flame,
  Play,
  Sparkles,
  Swords,
  Target,
  Trophy,
} from "lucide-react";
import { useMemo } from "react";

import { ChessBoard } from "@/components/chess/board";
import { Meter, SectionHeading, StatBlock } from "@/components/page-kit";
import { Chess, parsePgn } from "@/lib/chess";
import { CHAPTERS, chapterById, nextLessonId } from "@/lib/content/lessons";
import { dailyPuzzle } from "@/lib/content/puzzles";
import { VAULT_GAMES } from "@/lib/content/vault";
import { BOTS } from "@/lib/engine";
import { rankForXp, todayKey, useProgress } from "@/lib/progress";

export const Route = createFileRoute("/_app/")({
  component: Today,
});

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Morning";
  if (hour < 18) return "Afternoon";
  return "Evening";
}

function formatDate() {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
}

function fenAtPly(pgn: string, ply: number) {
  const { moves } = parsePgn(pgn);
  const board = new Chess();
  for (const move of moves.slice(0, ply)) board.quickMove(move);
  return board.fen();
}

function Today() {
  const { state } = useProgress();
  const rank = rankForXp(state.xp);
  const nextId = nextLessonId(state.completed, state.profile.startingChapter);
  const next = useMemo(() => {
    for (const chapter of CHAPTERS) {
      const lesson = chapter.lessons.find((item) => item.id === nextId);
      if (lesson) return { lesson, chapter };
    }
    return null;
  }, [nextId]);

  const daily = dailyPuzzle();
  const dailyDone = state.daily.date === todayKey() && state.daily.solved;
  const vault = VAULT_GAMES[0];
  const vaultMoment = vault.moments[1];
  const vaultFen = useMemo(() => fenAtPly(vault.pgn, vaultMoment.ply), [vault, vaultMoment.ply]);
  const done = Object.keys(state.completed).length;
  const begun = state.activity.length > 0;

  if (!state.onboarded) return <Navigate to="/start" />;

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-7 md:px-7 md:py-9">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <CalendarDays size={11} /> {formatDate()}
          </p>
          <h1 className="mt-2 text-[clamp(1.8rem,3.4vw,2.7rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-[var(--bone)]">
            {greeting()}, {state.profile.name.split(" ")[0]}.{" "}
            <span className="serif-italic font-normal text-[var(--muted)]">
              {done === 0 ? "Let’s break the board in." : "The board missed you."}
            </span>
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <StatBlock label="Rank" value={rank.current.name} detail={`${state.xp.toLocaleString()} XP`} />
          <div className="h-8 w-px bg-[var(--line)]" />
          <StatBlock
            label="Streak"
            value={
              <span className="flex items-center gap-1.5">
                {state.streak}
                <Flame size={16} className="text-[var(--coral)]" />
              </span>
            }
            detail={state.streak ? "Keep it alive" : "Start today"}
            accent
          />
        </div>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-[1.55fr_0.85fr]">
        {/* Next lesson */}
        <section className="surface-raised corner-ticks enter-up relative overflow-hidden p-5 md:p-6">
          <div className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full bg-[var(--signal)]/[0.06] blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="tag tag-signal">
                <Sparkles size={10} /> Your next move
              </span>
              <p className="mt-4 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[var(--muted-2)]">
                Chapter {next?.chapter.number} · {next?.chapter.title}
              </p>
              <h2 className="display mt-2 max-w-lg text-[clamp(1.9rem,4vw,3.2rem)] text-[var(--bone)]">
                {next?.lesson.title}
              </h2>
              <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[var(--muted)]">
                {next?.lesson.subtitle}
              </p>
            </div>
            <span className="tag">{next?.lesson.minutes} min · {next?.lesson.xp} XP</span>
          </div>

          <div className="relative mt-5 flex flex-col gap-5 sm:flex-row sm:items-end">
            <div className="w-[min(100%,260px)] shrink-0">
              <ChessBoard
                fen={next?.lesson.steps[0]?.fen ?? "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"}
                arrows={next?.lesson.steps[0]?.arrows}
                interactive={false}
                showCoords={false}
                mini
                className="rounded-[4px] shadow-xl"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--muted-2)]">
                First position · {next?.lesson.steps.length} steps
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--bone-dim)]">
                {next?.lesson.steps[0]?.prompt}
              </p>
              <Link
                to="/lesson/$lessonId"
                params={{ lessonId: next?.lesson.id ?? nextId }}
                className="btn btn-primary mt-4 w-full sm:w-auto"
              >
                <Play size={15} fill="currentColor" /> {begun ? "Continue lesson" : "Begin the first lesson"}
              </Link>
              <p className="mt-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                No timer. No lives. Just the position.
              </p>
            </div>
          </div>
        </section>

        {/* Rank + daily */}
        <div className="flex flex-col gap-4">
          <section className="surface enter-up-2 relative overflow-hidden p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="eyebrow">Standing</p>
                <p className="mt-2 text-lg font-semibold tracking-[-0.03em] text-[var(--bone)]">
                  {rank.current.name}
                </p>
              </div>
              <Trophy size={20} className="text-[var(--signal)]" strokeWidth={1.6} />
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--muted)]">{rank.current.note}</p>
            <Meter value={rank.progress} className="mt-4" label="Rank progress" />
            <div className="mt-2 flex justify-between font-mono text-[9px] uppercase tracking-[0.06em] text-[var(--muted-2)]">
              <span>{state.xp.toLocaleString()} XP</span>
              <span>{rank.next ? `${rank.toNext} to ${rank.next.name}` : "Ladder complete"}</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[var(--line)] pt-3.5">
              <StatBlock label="Lessons" value={done} />
              <StatBlock label="Puzzles" value={state.puzzleAttempts} />
              <StatBlock label="Games" value={state.games.played} />
            </div>
          </section>

          <section className="surface enter-up-3 relative overflow-hidden p-5">
            <div className="flex items-center justify-between">
              <span className="tag tag-coral">
                <Target size={10} /> Daily position
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--muted-2)]">
                {daily.theme} · {daily.rating}
              </span>
            </div>
            <p className="mt-3 text-[16px] font-semibold tracking-[-0.02em] text-[var(--bone)]">{daily.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">{daily.brief}</p>
            <Link to="/puzzles" className="mt-3 flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--coral)]">
              {dailyDone ? "Solved today" : "Take the position"} <ArrowRight size={12} />
            </Link>
          </section>
        </div>
      </div>

      {/* Chapters */}
      <div className="mt-9">
        <SectionHeading
          eyebrow="The path"
          title="Seven rooms. One long conversation."
          action={
            <Link to="/learn" className="flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)] hover:text-[var(--bone)]">
              Full map <ArrowUpRight size={12} />
            </Link>
          }
        />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {CHAPTERS.slice(0, 4).map((chapter) => {
            const complete = chapter.lessons.filter((lesson) => state.completed[lesson.id]).length;
            const ratio = complete / chapter.lessons.length;
            return (
              <Link
                key={chapter.id}
                to="/learn"
                className="surface group relative overflow-hidden p-4 transition-colors hover:border-[var(--line-strong)]"
              >
                <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: chapter.accent }} />
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--muted-2)]">
                    Chapter {chapter.number}
                  </span>
                  <ChevronRight size={14} className="text-[var(--muted-2)] transition-transform group-hover:translate-x-0.5" />
                </div>
                <p className="mt-2 text-[16px] font-semibold tracking-[-0.03em] text-[var(--bone)]">{chapter.title}</p>
                <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--muted)]">{chapter.tagline}</p>
                <div className="mt-4 flex items-center gap-2">
                  <Meter value={ratio} className="flex-1" />
                  <span className="font-mono text-[9px] text-[var(--muted-2)]">{complete}/{chapter.lessons.length}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-9 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        {/* Gauntlet */}
        <section>
          <SectionHeading
            eyebrow="The gauntlet"
            title="Positions with teeth."
            action={
              <Link to="/puzzles" className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)] hover:text-[var(--bone)]">
                <Target size={12} /> All puzzles
              </Link>
            }
          />
          <div className="mt-4 grid gap-2.5">
            {[
              { title: "The royal fork", theme: "Fork", rating: 900, note: "One knight. Two targets. Pick the order." },
              { title: "The ladder", theme: "Rook mate", rating: 800, note: "Two rooks, one very small staircase." },
              { title: "The pinned knight", theme: "Pin", rating: 850, note: "It cannot move. Make it pay for that." },
            ].map((puzzle) => (
              <Link
                key={puzzle.title}
                to="/puzzles"
                className="surface group flex items-center gap-4 p-4 transition-colors hover:border-[var(--line-strong)]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-white/[0.025]">
                  <Target size={16} className="text-[var(--coral)]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-[14px] font-medium text-[var(--bone)]">{puzzle.title}</span>
                    <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">{puzzle.theme}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-[var(--muted)]">{puzzle.note}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] tabular text-[var(--muted-2)]">{puzzle.rating}</span>
                <ArrowRight size={14} className="shrink-0 text-[var(--muted-2)] transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>

        {/* Vault */}
        <section>
          <SectionHeading
            eyebrow="The vault"
            title="A game worth touching."
            action={
              <Link to="/vault" className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)] hover:text-[var(--bone)]">
                <BookOpen size={12} /> Archive
              </Link>
            }
          />
          <Link to="/vault/$gameId" params={{ gameId: vault.id }} className="surface group mt-4 block overflow-hidden">
            <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr]">
              <div className="p-2.5">
                <ChessBoard fen={vaultFen} interactive={false} showCoords={false} mini className="rounded-[3px]" />
              </div>
              <div className="flex min-w-0 flex-col justify-center py-4 pr-4">
                <span className="tag" style={{ color: vault.accent, borderColor: `${vault.accent}44` }}>
                  {vault.year} · {vault.result}
                </span>
                <p className="mt-2 text-[17px] font-semibold leading-tight tracking-[-0.03em] text-[var(--bone)]">
                  {vault.title}
                </p>
                <p className="mt-1 truncate text-[11px] text-[var(--muted)]">{vault.players}</p>
                <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-[var(--muted)]">
                  {vault.moments[1]?.note}
                </p>
                <span className="mt-2 flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--muted-2)] group-hover:text-[var(--bone)]">
                  Open the game <ArrowRight size={11} />
                </span>
              </div>
            </div>
          </Link>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {BOTS.slice(1, 3).map((bot) => (
              <Link key={bot.id} to="/play" className="surface group p-3.5 transition-colors hover:border-[var(--line-strong)]">
                <div className="flex items-center justify-between">
                  <span className="h-2 w-2 rounded-full" style={{ background: bot.color }} />
                  <span className="font-mono text-[9px] text-[var(--muted-2)]">{bot.rating}</span>
                </div>
                <p className="mt-2 text-[13px] font-medium text-[var(--bone)]">{bot.name}</p>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--muted)]">{bot.tagline}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Footer quote */}
      <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:items-center">
        <p className="serif-italic text-lg text-[var(--muted)]">
          “When you see a good move, look for a better one.”
        </p>
        <div className="flex items-center gap-5 font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">
          <span className="flex items-center gap-1.5"><Swords size={11} /> Emanuel Lasker</span>
          <span>No. {done + 1} on your board</span>
        </div>
      </div>
    </div>
  );
}
