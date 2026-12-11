import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronRight, Play } from "lucide-react";
import { useMemo } from "react";

import { ConfirmEmailNotice } from "@/components/account/confirm-email";
import { ChessBoard } from "@/components/chess/board";
import { ExcerptCard, ResourceCard, RoutineList } from "@/components/guide";
import { Meter, SectionHeading } from "@/components/page-kit";
import { Chess, parsePgn } from "@/lib/chess";
import { ALL_LESSONS, CHAPTERS, chapterProgress, nextLessonId } from "@/lib/content/lessons";
import { excerptOfTheDay, planFor } from "@/lib/content/library";
import { dailyPuzzle } from "@/lib/content/puzzles";
import { VAULT_GAMES } from "@/lib/content/vault";
import { BOTS } from "@/lib/engine";
import { didToday, rankForXp, todayKey, useProgress } from "@/lib/progress";

export const Route = createFileRoute("/_app/")({
  component: Home,
});

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function fenAtPly(pgn: string, ply: number) {
  const board = new Chess();
  for (const move of parsePgn(pgn).moves.slice(0, ply)) board.quickMove(move);
  return board.fen();
}

function Home() {
  const { state, markReading } = useProgress();
  const { profile } = state;

  const nextId = nextLessonId(state.completed, profile.startingChapter);
  const next = useMemo(() => {
    for (const chapter of CHAPTERS) {
      const lesson = chapter.lessons.find((item) => item.id === nextId);
      if (lesson) return { lesson, chapter };
    }
    return null;
  }, [nextId]);

  const plan = planFor(profile.level, profile.goal, profile.minutes);
  const routine = plan.routine;
  const doneBlocks = routine.filter((block) => didToday(state, block.kind)).length;

  const rank = rankForXp(state.xp);
  const lessonsDone = Object.keys(state.completed).length;
  const daily = dailyPuzzle();
  const dailyDone = state.daily.date === todayKey() && state.daily.solved;
  const excerpt = excerptOfTheDay();
  const readToday = state.readingDay === todayKey();
  const picks = plan.picks.filter((resource) => !state.shelf[resource.id]).slice(0, 3);

  const classic = VAULT_GAMES[0];
  const classicMoment = classic.moments[1];
  const classicFen = useMemo(() => fenAtPly(classic.pgn, classicMoment.ply), [classic, classicMoment.ply]);

  if (!state.onboarded) return <Navigate to="/start" replace />;

  const firstName = profile.name.split(" ")[0];
  const started = Boolean(state.stepMemory[nextId]);

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-6 md:px-7 md:py-8">
      <header>
        <h1 className="text-[clamp(1.75rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-0.035em] text-[var(--bone)]">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-2 text-[15px] text-[var(--muted)]">
          Stage {plan.stage.number} of 5 · {plan.stage.title}
          {doneBlocks === routine.length && " · today's plan is done"}
        </p>
      </header>

      <ConfirmEmailNotice className="mt-5" />

      <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Next lesson */}
        <section className="hero-card p-6 md:p-7 lg:col-span-8" aria-labelledby="next-lesson">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-stretch">
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="hero-muted text-[13px] font-medium">
                Next lesson · Chapter {Number(next?.chapter.number)}, {next?.chapter.title} · {next?.lesson.minutes} min
              </p>
              <h2 id="next-lesson" className="mt-2 text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-[1.1] tracking-[-0.035em]">
                {next?.lesson.title}
              </h2>
              <p className="hero-muted mt-3 max-w-md text-[15px] leading-relaxed">{next?.lesson.subtitle}</p>

              <div className="mt-6 flex flex-wrap items-center gap-2 sm:mt-auto sm:pt-6">
                <Link to="/lesson/$lessonId" params={{ lessonId: nextId }} className="btn btn-ink btn-lg">
                  <Play size={15} fill="currentColor" /> {started ? "Continue lesson" : "Start lesson"}
                </Link>
                <Link to="/learn" className="btn btn-lg !bg-black/[0.07] hover:!bg-black/[0.12]">
                  See the path
                </Link>
              </div>
            </div>

            <div className="w-full max-w-[250px] shrink-0 self-center sm:self-auto">
              <div className="rounded-[18px] bg-[var(--signal-ink)] p-2">
                <ChessBoard
                  fen={next?.lesson.steps[0]?.fen ?? START_FEN}
                  arrows={next?.lesson.steps[0]?.arrows}
                  interactive={false}
                  showCoords={false}
                  mini
                />
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-[12px] font-semibold">
                  <span>Your path</span>
                  <span className="tabular">
                    {lessonsDone}/{ALL_LESSONS.length}
                  </span>
                </div>
                <Meter tone="ink" value={lessonsDone / ALL_LESSONS.length} className="mt-1.5" label="Lessons completed" />
              </div>
            </div>
          </div>
        </section>

        {/* Today's plan */}
        <section className="surface flex flex-col p-5 lg:col-span-4 lg:row-span-2" aria-labelledby="plan-title">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="plan-title" className="text-[18px] font-semibold tracking-[-0.03em] text-[var(--bone)]">
                Today's plan
              </h2>
              <p className="label mt-0.5">
                {profile.minutes} minutes · {doneBlocks} of {routine.length} done
              </p>
            </div>
            <Link to="/start" className="btn btn-ghost btn-sm !h-8 !px-3 text-[12px]">
              Adjust
            </Link>
          </div>
          <div className="mt-4">
            <RoutineList blocks={routine} live />
          </div>
          <div className="mt-auto pt-5">
            <div className="tile p-4">
              <p className="label">Stage {plan.stage.number} milestone</p>
              <p className="mt-1 text-[13.5px] leading-snug text-[var(--bone-dim)]">{plan.stage.milestone}</p>
              <Link to="/library" className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--signal)]">
                Open the roadmap <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </section>

        {/* Stats */}
        <dl className="surface grid grid-cols-3 divide-x divide-[var(--line)] py-4 lg:col-span-8">
          <Stat label="Puzzle rating" value={state.puzzleRating} detail={`${state.puzzleAttempts} attempts`} />
          <Stat label="Rank" value={rank.current.name} detail={`${state.xp.toLocaleString()} XP`} />
          <Stat
            label="Games"
            value={state.games.played}
            detail={`${state.games.wins} won · ${state.games.draws} drawn · ${state.games.losses} lost`}
          />
        </dl>
      </div>

      {/* Daily position + excerpt */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        <Link
          to="/puzzles"
          className="surface group flex gap-4 p-4 transition-colors hover:border-[var(--line-strong)] lg:col-span-5"
        >
          <div className="w-[132px] shrink-0">
            <ChessBoard fen={daily.fen} orientation={daily.orientation} interactive={false} showCoords={false} mini />
          </div>
          <div className="flex min-w-0 flex-col py-1">
            <p className="label">Daily puzzle</p>
            <p className="mt-1 text-[17px] font-semibold tracking-[-0.03em] text-[var(--bone)]">{daily.title}</p>
            <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[var(--muted)]">{daily.brief}</p>
            <p className="label mt-auto pt-2">
              {daily.theme} · rated {daily.rating}
            </p>
          </div>
          <span className="ml-auto self-center">
            {dailyDone ? (
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--signal)] text-[var(--signal-ink)]" aria-label="Solved today">
                <Check size={16} strokeWidth={2.5} />
              </span>
            ) : (
              <ChevronRight size={18} className="text-[var(--muted-2)] transition-transform group-hover:translate-x-0.5" />
            )}
          </span>
        </Link>

        <ExcerptCard
          excerpt={excerpt}
          className="lg:col-span-7"
          read={readToday}
          onRead={() => markReading(excerpt.author)}
        />
      </div>

      {/* Path */}
      <section className="mt-10" aria-labelledby="path-title">
        <SectionHeading
          title={<span id="path-title">Learning path</span>}
          action={<SeeAll to="/learn" />}
        />
        <div className="rail mt-4 auto-cols-[minmax(220px,1fr)] lg:auto-cols-[minmax(0,1fr)]">
          {CHAPTERS.map((chapter) => {
            const ratio = chapterProgress(chapter, state.completed);
            const current = chapter.lessons.some((lesson) => lesson.id === nextId);
            return (
              <Link
                key={chapter.id}
                to="/learn"
                className={`surface flex min-h-[168px] flex-col p-4 transition-colors hover:border-[var(--line-strong)] ${
                  current ? "!border-[var(--signal)]/50" : ""
                }`}
              >
                <p className="label flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: chapter.accent }} aria-hidden="true" />
                  Chapter {Number(chapter.number)}
                  {current && <span className="ml-auto font-semibold text-[var(--signal)]">Next</span>}
                </p>
                <p className="mt-2.5 text-[15px] font-semibold tracking-[-0.02em] text-[var(--bone)]">{chapter.title}</p>
                <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--muted)]">{chapter.tagline}</p>
                <div className="mt-auto flex items-center gap-2 pt-4">
                  <Meter value={ratio} className="flex-1" label={`${chapter.title} progress`} />
                  <span className="label tabular">{Math.round(ratio * 100)}%</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Reading list */}
      {picks.length > 0 && (
        <section className="mt-10" aria-labelledby="reading-title">
          <SectionHeading
            title={<span id="reading-title">Reading for stage {plan.stage.number}</span>}
            action={<SeeAll to="/library" label="Library" />}
          />
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {picks.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        </section>
      )}

      {/* Classic + bots */}
      <section className="mt-10" aria-labelledby="practice-title">
        <SectionHeading title={<span id="practice-title">Practice</span>} />
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <Link
            to="/vault/$gameId"
            params={{ gameId: classic.id }}
            className="surface group grid grid-cols-[120px_1fr] gap-4 p-3 transition-colors hover:border-[var(--line-strong)] sm:grid-cols-[160px_1fr] lg:col-span-7"
          >
            <ChessBoard fen={classicFen} interactive={false} showCoords={false} mini />
            <div className="flex min-w-0 flex-col justify-center py-1 pr-2">
              <span className="label">
                Classic game · {classic.year} · {classic.result}
              </span>
              <p className="mt-1.5 text-[18px] font-semibold leading-tight tracking-[-0.03em] text-[var(--bone)]">{classic.title}</p>
              <p className="mt-0.5 truncate text-[12.5px] text-[var(--muted)]">{classic.players}</p>
              <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[var(--bone-dim)]">{classicMoment.note}</p>
            </div>
          </Link>
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            {BOTS.slice(0, 2).map((bot) => (
              <Link key={bot.id} to="/play" className="surface group flex flex-col p-4 transition-colors hover:border-[var(--line-strong)]">
                <p className="label">Bot · rated {bot.rating}</p>
                <p className="mt-1.5 text-[15px] font-semibold text-[var(--bone)]">{bot.name}</p>
                <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[var(--muted)]">{bot.tagline}</p>
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[12.5px] font-semibold text-[var(--bone-dim)] group-hover:text-[var(--bone)]">
                  Play <ArrowRight size={13} />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function SeeAll({ to, label = "See all" }: { to: "/learn" | "/library"; label?: string }) {
  return (
    <Link to={to} className="btn btn-ghost btn-sm shrink-0 !px-3">
      {label} <ChevronRight size={14} />
    </Link>
  );
}

function Stat({ label, value, detail }: { label: string; value: React.ReactNode; detail: string }) {
  return (
    <div className="min-w-0 px-4 md:px-5">
      <dt className="text-[13px] text-[var(--muted)]">{label}</dt>
      <dd className="mt-2 text-balance text-[clamp(1.05rem,2.2vw,1.6rem)] font-semibold leading-tight tracking-[-0.03em] text-[var(--bone)] tabular">
        {value}
      </dd>
      <dd className="label mt-1 truncate">{detail}</dd>
    </div>
  );
}
