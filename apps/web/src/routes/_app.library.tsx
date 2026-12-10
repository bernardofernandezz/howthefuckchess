import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Flag, Search, X } from "lucide-react";
import { useState } from "react";

import { ExcerptCard, KIND_ICONS, ResourceCard } from "@/components/guide";
import { EmptyState, PageHeader } from "@/components/page-kit";
import { chapterById } from "@/lib/content/lessons";
import {
  EXCERPTS,
  KIND_LABELS,
  LEVEL_LABELS,
  RESOURCES,
  STAGES,
  stageForLevel,
  type Level,
  type ResourceKind,
} from "@/lib/content/library";
import { useProgress } from "@/lib/progress";
import { cn } from "@howthefuckchess/ui/lib/utils";

export const Route = createFileRoute("/_app/library")({
  component: Library,
});

type KindFilter = ResourceKind | "all" | "shelf";

const KIND_FILTERS: KindFilter[] = ["all", "book", "web", "video", "tool", "shelf"];
const LEVELS: (Level | "all")[] = ["all", "beginner", "improver", "advanced"];

function kindFilterLabel(kind: KindFilter) {
  if (kind === "all") return "Everything";
  if (kind === "shelf") return "My shelf";
  return `${KIND_LABELS[kind]}s`;
}

function FilterIcon({ kind }: { kind: KindFilter }) {
  if (kind === "all") return null;
  const Icon = kind === "shelf" ? Bookmark : KIND_ICONS[kind];
  return <Icon size={13} />;
}

function Library() {
  const { state } = useProgress();
  const currentStage = stageForLevel(state.profile.level);
  const [stageId, setStageId] = useState<string | null>(null);
  const [kind, setKind] = useState<KindFilter>("all");
  const [level, setLevel] = useState<Level | "all">("all");
  const [query, setQuery] = useState("");

  const stage = STAGES.find((item) => item.id === stageId) ?? null;
  const needle = query.trim().toLowerCase();
  const shelfCount = Object.keys(state.shelf).length;

  const visible = RESOURCES.filter((resource) => {
    if (kind === "shelf" && !state.shelf[resource.id]) return false;
    if (kind !== "all" && kind !== "shelf" && resource.kind !== kind) return false;
    if (stage && !stage.resourceIds.includes(resource.id)) return false;
    if (level !== "all" && resource.level !== level) return false;
    if (!needle) return true;
    return `${resource.title} ${resource.author} ${resource.why} ${resource.topics.join(" ")}`
      .toLowerCase()
      .includes(needle);
  });

  const filtered = Boolean(stage) || kind !== "all" || level !== "all" || Boolean(needle);
  const clearFilters = () => {
    setStageId(null);
    setKind("all");
    setLevel("all");
    setQuery("");
  };

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-7 md:px-7 md:py-9">
      <PageHeader
        title="Library"
        lede="Books, websites, videos and tools for learning chess, sorted by level and tied to a five-stage roadmap. Each entry says why it is worth your time."
        meta={`${RESOURCES.length} resources`}
      />

      {/* Roadmap */}
      <section className="mt-9" aria-labelledby="roadmap-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="roadmap-title" className="text-[20px] font-semibold tracking-[-0.03em] text-[var(--bone)]">
              Roadmap
            </h2>
            <p className="mt-1 text-[14px] text-[var(--muted)]">Five stages. Select one to see what to read and practise.</p>
          </div>
          {stage && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStageId(null)}>
              <X size={14} /> Show all stages
            </button>
          )}
        </div>

        <div className="rail mt-4 grid-cols-[repeat(5,minmax(210px,1fr))] pb-1">
          {STAGES.map((item) => {
            const selected = stageId === item.id;
            const yours = currentStage.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStageId(selected ? null : item.id)}
                aria-pressed={selected}
                className={cn(
                  "flex min-h-[230px] flex-col rounded-[var(--radius-card)] border p-4 text-left transition-colors",
                  selected
                    ? "border-transparent bg-[var(--bone)] text-[var(--ink)]"
                    : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]",
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full text-[13px] font-semibold",
                      selected ? "bg-[var(--ink)] text-[var(--bone)]" : "bg-[var(--surface-3)] text-[var(--bone)]",
                    )}
                  >
                    {item.number}
                  </span>
                  {yours && <span className={cn("tag", selected ? "!bg-[var(--ink)] !text-[var(--signal)]" : "tag-signal")}>You are here</span>}
                </div>
                <p className="mt-4 text-[17px] font-semibold tracking-[-0.03em]">{item.title}</p>
                <p className={cn("mt-1 text-[12.5px] leading-relaxed", selected ? "text-black/65" : "text-[var(--muted)]")}>
                  {item.goal}
                </p>
                <p className={cn("mt-auto flex items-start gap-1.5 pt-4 text-[12px] leading-snug", selected ? "text-black/75" : "text-[var(--bone-dim)]")}>
                  <Flag size={13} className="mt-px shrink-0" /> {item.milestone}
                </p>
              </button>
            );
          })}
        </div>

        {stage && (
          <div className="surface mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <span className="label">Practise it here</span>
            {stage.chapterIds.map((id) => {
              const chapter = chapterById(id);
              if (!chapter) return null;
              return (
                <Link key={id} to="/learn" className="tag hover:!bg-white/10">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: chapter.accent }} />
                  Chapter {chapter.number} · {chapter.title}
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Filters */}
      <section className="mt-10" aria-label="Resources">
        <div className="flex flex-col gap-3">
          <div className="rail flex gap-1" role="group" aria-label="Type">
            {KIND_FILTERS.map((item) => (
              <button key={item} type="button" className="chip" data-active={kind === item} onClick={() => setKind(item)}>
                <FilterIcon kind={item} />
                {kindFilterLabel(item)}
                {item === "shelf" && <span className="chip-count">{shelfCount}</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-[var(--surface)] p-1" role="group" aria-label="Level">
              {LEVELS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="chip !h-8 !px-3 !text-[12px]"
                  data-active={level === item}
                  onClick={() => setLevel(item)}
                >
                  {item === "all" ? "All levels" : LEVEL_LABELS[item]}
                </button>
              ))}
            </div>
            <label className="relative block sm:w-72">
              <span className="sr-only">Search the library</span>
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search books, topics…"
                className="field !h-10 !rounded-full !pl-10 !text-[13.5px]"
              />
            </label>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <p className="label">
            {visible.length} {visible.length === 1 ? "resource" : "resources"}
            {stage ? ` for stage ${stage.number}, ${stage.title}` : ""}
          </p>
          {filtered && (
            <button type="button" className="label hover:text-[var(--bone)]" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {visible.length === 0 ? (
          <div className="mt-4">
            {kind === "shelf" && shelfCount === 0 ? (
              <EmptyState
                title="Your shelf is empty"
                body="Tap the bookmark on any book, site or video to keep it here. Your shelf stays in this browser."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setKind("all")}>
                    Browse everything
                  </button>
                }
              />
            ) : (
              <EmptyState
                title="Nothing matches"
                body="Try a broader level, another type, or a different word, like “endgame” or “tactics”."
                action={
                  <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>
                    Clear filters
                  </button>
                }
              />
            )}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        )}
      </section>

      {/* Excerpts */}
      <section className="mt-14" aria-labelledby="excerpts-title">
        <h2 id="excerpts-title" className="text-[20px] font-semibold tracking-[-0.03em] text-[var(--bone)]">
          Excerpts
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-[var(--muted)]">
          Short quotes from the masters, and the key idea of a classic book in a sentence or two. Key ideas are our paraphrase, not the author's words.
        </p>
        <div className="mt-5 columns-1 gap-3 md:columns-2 xl:columns-3 [&>*]:mb-3 [&>*]:break-inside-avoid">
          {EXCERPTS.map((excerpt) => (
            <ExcerptCard key={excerpt.id} excerpt={excerpt} />
          ))}
        </div>
      </section>
    </div>
  );
}
