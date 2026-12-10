import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronRight, Clock3 } from "lucide-react";
import { useMemo } from "react";

import { Meter, PageHeader, StatBlock } from "@/components/page-kit";
import { ALL_LESSONS, CHAPTERS, chapterProgress, nextLessonId } from "@/lib/content/lessons";
import { KIND_LABELS, resourceById, stageForLevel } from "@/lib/content/library";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/_app/learn")({
  component: Learn,
});

const SKILL_LABELS: Record<string, string> = {
  vision: "Board vision",
  tactics: "Tactics",
  openings: "Openings",
  strategy: "Strategy",
  endgame: "Endgames",
  calculation: "Calculation",
};

function Learn() {
  const { state } = useProgress();
  const nextId = nextLessonId(state.completed, state.profile.startingChapter);
  const completed = Object.keys(state.completed).length;
  const stage = stageForLevel(state.profile.level);

  const skillCoverage = useMemo(() => {
    const map = new Map<string, { done: number; total: number }>();
    for (const lesson of ALL_LESSONS) {
      const entry = map.get(lesson.skill) ?? { done: 0, total: 0 };
      entry.total += 1;
      if (state.completed[lesson.id]) entry.done += 1;
      map.set(lesson.skill, entry);
    }
    return [...map.entries()];
  }, [state.completed]);

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-7 md:px-7 md:py-9">
      <PageHeader
        title="Learning path"
        lede="Seven chapters from the first moves to advanced ideas. Every lesson is open; the highlighted one is your next step."
        meta="7 chapters · 24 lessons"
        aside={
          <div className="surface flex items-center gap-5 px-5 py-4">
            <StatBlock label="Complete" value={`${completed}/${ALL_LESSONS.length}`} accent />
            <div className="h-8 w-px bg-[var(--line)]" />
            <StatBlock label="XP" value={state.xp.toLocaleString()} />
          </div>
        }
      />

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0 space-y-3.5">
          {CHAPTERS.map((chapter, chapterIndex) => {
            const ratio = chapterProgress(chapter, state.completed);
            const chapterDone = chapter.lessons.every((lesson) => state.completed[lesson.id]);
            const isCurrent = chapter.lessons.some((lesson) => lesson.id === nextId);
            return (
              <section
                key={chapter.id}
                className={`surface ${isCurrent ? "!border-[var(--signal)]/40" : ""}`}
              >
                <div className="px-4 py-4 md:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="min-w-0">
                        <p className="label flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full" style={{ background: chapter.accent }} aria-hidden="true" />
                          Chapter {chapterIndex + 1}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.03em] text-[var(--bone)]">
                            {chapter.title}
                          </h2>
                          {chapterDone && <span className="tag tag-signal">Complete</span>}
                          {isCurrent && !chapterDone && <span className="tag tag-signal">You are here</span>}
                        </div>
                        <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-[var(--muted)]">
                          {chapter.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="label text-[var(--muted-2)]">
                        {Math.round(ratio * 100)}%
                      </span>
                      <Meter value={ratio} className="w-24" />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-1.5 md:grid-cols-2">
                    {chapter.lessons.map((lesson, index) => {
                      const done = Boolean(state.completed[lesson.id]);
                      const isNext = lesson.id === nextId;
                      return (
                        <Link
                          key={lesson.id}
                          to="/lesson/$lessonId"
                          params={{ lessonId: lesson.id }}
                          className={`group flex items-center gap-3 rounded-[var(--radius-tile)] border px-3 py-2.5 transition-colors ${
                            isNext
                              ? "border-[var(--signal)]/40 bg-[var(--signal)]/[0.05]"
                              : "border-transparent hover:border-[var(--line)] hover:bg-white/[0.025]"
                          }`}
                        >
                          <span
                            className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${
                              done
                                ? "border-[var(--signal)] bg-[var(--signal)] text-[var(--signal-ink)]"
                                : isNext
                                  ? "border-[var(--signal)]/60 text-[var(--signal)]"
                                  : "border-[var(--line-strong)] text-[var(--muted-2)]"
                            }`}
                          >
                            {done ? <Check size={12} strokeWidth={3} /> : <span className="font-mono text-[9px]">{chapterIndex + 1}.{index + 1}</span>}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline gap-2">
                              <span className={`truncate text-[13px] font-medium ${done ? "text-[var(--muted)]" : "text-[var(--bone)]"}`}>
                                {lesson.title}
                              </span>
                              {isNext && <span className="shrink-0 label text-[var(--signal)]">Next</span>}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-[var(--muted-2)]">
                              {lesson.subtitle}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1 font-mono text-[9px] text-[var(--muted-2)]">
                            <Clock3 size={10} /> {lesson.minutes}m
                          </span>
                          <ChevronRight size={13} className="shrink-0 text-[var(--muted-2)] transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {/* Side rail */}
        <aside className="space-y-3.5 lg:sticky lg:top-[78px] lg:self-start">
          <section className="surface p-4">
            <p className="text-[14px] font-medium text-[var(--bone)]">Skills</p>
            <div className="mt-4 space-y-3">
              {skillCoverage.map(([skill, entry]) => (
                <div key={skill}>
                  <div className="flex items-center justify-between label">
                    <span className="text-[var(--muted)]">{SKILL_LABELS[skill] ?? skill}</span>
                    <span className="text-[var(--muted-2)]">{entry.done}/{entry.total}</span>
                  </div>
                  <Meter value={entry.done / entry.total} tone={entry.done === entry.total ? "signal" : "sage"} className="mt-1.5 h-1" />
                </div>
              ))}
            </div>
          </section>

          <section className="surface p-4">
            <p className="eyebrow">Your next step</p>
            {(() => {
              const lesson = ALL_LESSONS.find((item) => item.id === nextId);
              if (!lesson) return null;
              return (
                <>
                  <p className="mt-2 text-[15px] font-semibold tracking-[-0.02em] text-[var(--bone)]">{lesson.title}</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">{lesson.subtitle}</p>
                  <Link to="/lesson/$lessonId" params={{ lessonId: lesson.id }} className="btn btn-primary btn-sm mt-3.5 w-full">
                    Start lesson <ArrowRight size={13} />
                  </Link>
                </>
              );
            })()}
          </section>

          <section className="surface p-4">
            <p className="eyebrow">Read alongside · stage {stage.number}</p>
            <ul className="mt-2.5 flex flex-col gap-2.5">
              {stage.resourceIds.slice(0, 3).map((id) => {
                const resource = resourceById(id);
                if (!resource) return null;
                return (
                  <li key={id}>
                    <p className="text-[13.5px] font-medium leading-snug text-[var(--bone)]">{resource.title}</p>
                    <p className="label mt-0.5">
                      {KIND_LABELS[resource.kind]} · {resource.author.split(/[,&]/)[0].trim()}
                    </p>
                  </li>
                );
              })}
            </ul>
            <Link to="/library" className="btn btn-soft btn-sm mt-4 w-full">
              Open the library
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
