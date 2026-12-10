import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  Crown,
  Globe,
  type LucideIcon,
  PlayCircle,
  Swords,
  Target,
  Wrench,
} from "lucide-react";

import {
  KIND_LABELS,
  LEVEL_LABELS,
  type Excerpt,
  type Resource,
  type ResourceKind,
  type RoutineBlock,
  type RoutineKind,
} from "@/lib/content/library";
import { didToday, useProgress } from "@/lib/progress";
import { cn } from "@howthefuckchess/ui/lib/utils";

export const KIND_ICONS: Record<ResourceKind, LucideIcon> = {
  book: BookOpen,
  web: Globe,
  video: PlayCircle,
  tool: Wrench,
};

// Muted cloth colours for book covers. Data colour, not accent.
const COVERS = ["#2f4a3c", "#4a3b2f", "#2f3b4a", "#463049", "#4a2f35", "#3d4a2f", "#2f4747"];

function coverFor(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COVERS[hash % COVERS.length];
}

function BookCover({ resource, className }: { resource: Resource; className?: string }) {
  return (
    <div
      className={cn("relative flex flex-col justify-between overflow-hidden rounded-[10px] p-2.5", className)}
      style={{ background: coverFor(resource.id) }}
      aria-hidden="true"
    >
      <span className="absolute inset-y-0 left-1.5 w-px bg-white/15" />
      <p className="line-clamp-4 hyphens-auto pl-1.5 text-[10.5px] font-semibold leading-[1.15] tracking-[-0.02em] text-white/90 [overflow-wrap:anywhere]">
        {resource.title}
      </p>
      <p className="truncate pl-1.5 text-[8.5px] font-medium text-white/55">{resource.author.split(/[,&]/)[0]}</p>
    </div>
  );
}

export function ResourceCard({ resource, className }: { resource: Resource; className?: string }) {
  const { state, toggleShelf } = useProgress();
  const saved = Boolean(state.shelf[resource.id]);
  const Icon = KIND_ICONS[resource.kind];

  return (
    <article className={cn("surface flex flex-col gap-4 p-4", className)}>
      <div className="flex gap-3.5">
        {resource.kind === "book" ? (
          <BookCover resource={resource} className="h-[108px] w-[80px] shrink-0" />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--bone-dim)]">
            <Icon size={19} strokeWidth={1.8} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="label flex items-center gap-1.5">
            {KIND_LABELS[resource.kind]} · {LEVEL_LABELS[resource.level]}
            {resource.year ? ` · ${resource.year}` : ""}
          </p>
          <h3 className="mt-1 text-[15.5px] font-semibold leading-snug tracking-[-0.02em] text-[var(--bone)]">
            {resource.title}
          </h3>
          <p className="mt-0.5 truncate text-[12.5px] text-[var(--muted)]">{resource.author}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {resource.essential && (
<span className="tag tag-signal">Essential</span>
            )}
            {resource.free && <span className="tag">Free</span>}
          </div>
        </div>
      </div>

      <p className="text-[13px] leading-relaxed text-[var(--bone-dim)]">{resource.why}</p>

      <div className="mt-auto flex items-center gap-2">
        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-soft btn-sm flex-1"
        >
          {resource.kind === "book" ? "Find it" : "Open"} <ArrowUpRight size={14} />
        </a>
        <button
          type="button"
          onClick={() => toggleShelf(resource.id)}
          className={cn("icon-btn h-9 w-9", saved && "!bg-[var(--signal)] !text-[var(--signal-ink)]")}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${resource.title} from your shelf` : `Save ${resource.title} to your shelf`}
          title={saved ? "On your shelf" : "Save to shelf"}
        >
          {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
        </button>
      </div>
    </article>
  );
}

export function ExcerptCard({
  excerpt,
  className,
  onRead,
  read,
}: {
  excerpt: Excerpt;
  className?: string;
  onRead?: () => void;
  read?: boolean;
}) {
  return (
    <figure className={cn("surface flex flex-col p-5 md:p-6", className)}>
      <p className="eyebrow">{excerpt.kind === "quote" ? "Quote" : "Key idea"}</p>
      <blockquote className="mt-3 text-[clamp(1.15rem,2vw,1.4rem)] font-medium leading-[1.35] tracking-[-0.025em] text-[var(--bone)]">
        {excerpt.kind === "quote" ? `“${excerpt.text}”` : excerpt.text}
      </blockquote>
      <figcaption className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <span>
          <span className="block text-[13px] font-semibold text-[var(--bone-dim)]">{excerpt.author}</span>
          {excerpt.source && <span className="label mt-0.5 block">{excerpt.source}</span>}
        </span>
        {onRead && (
          <button type="button" className="btn btn-soft btn-sm" onClick={onRead} disabled={read}>
            {read ? (
              <>
                <Check size={14} /> Read today
              </>
            ) : (
              "Mark as read"
            )}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

const ROUTINE_META = {
  lesson: { label: "Lesson", detail: "The next step on your path", icon: BookOpen, to: "/learn" },
  puzzle: { label: "Puzzles", detail: "Sharpen your pattern recognition", icon: Target, to: "/puzzles" },
  game: { label: "Play a game", detail: "Use it against a bot", icon: Swords, to: "/play" },
  reading: { label: "Reading", detail: "Today's excerpt or your shelf", icon: Bookmark, to: "/library" },
  classic: { label: "Classic game", detail: "Replay a masterpiece", icon: Crown, to: "/vault" },
} as const satisfies Record<RoutineKind, { label: string; detail: string; icon: LucideIcon; to: string }>;

/**
 * The daily routine. A `live` list links each block to where it happens and
 * ticks off what was done today; otherwise it is a static preview.
 */
export function RoutineList({ blocks, live = false }: { blocks: RoutineBlock[]; live?: boolean }) {
  const { state } = useProgress();
  return (
    <ol className="flex flex-col gap-2">
      {blocks.map((block) => {
        const meta = ROUTINE_META[block.kind];
        const Icon = meta.icon;
        const done = live && didToday(state, block.kind);
        const content = (
          <>
              <span
                className={cn(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-full",
                  done ? "bg-[var(--signal)] text-[var(--signal-ink)]" : "bg-[var(--surface-3)] text-[var(--bone-dim)]",
                )}
              >
                {done ? <Check size={16} strokeWidth={2.5} /> : <Icon size={16} strokeWidth={1.8} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[14px] font-semibold", done ? "text-[var(--muted)] line-through" : "text-[var(--bone)]")}>
                  {meta.label}
                </span>
                <span className="block truncate text-[12px] text-[var(--muted)]">{meta.detail}</span>
              </span>
              <span className="tag shrink-0 tabular">{block.minutes} min</span>
          </>
        );
        return (
          <li key={block.kind}>
            {live ? (
              <Link to={meta.to} className="tile flex items-center gap-3 p-3">
                {content}
              </Link>
            ) : (
              <div className="tile flex items-center gap-3 p-3">{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
