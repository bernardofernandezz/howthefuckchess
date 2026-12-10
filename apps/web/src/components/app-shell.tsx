import {
  Archive,
  BookOpen,
  ChevronRight,
  Compass,
  Flame,
  Gamepad2,
  Menu,
  Search,
  Sparkles,
  Swords,
  Target,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { PieceGlyph } from "@/components/chess/piece-glyph";
import { ALL_LESSONS } from "@/lib/content/lessons";
import { rankForXp, useProgress } from "@/lib/progress";
import { cn } from "@howthefuckchess/ui/lib/utils";

const NAV = [
  { to: "/", label: "Today", short: "Today", icon: Sparkles, exact: true },
  { to: "/learn", label: "The Long Game", short: "Learn", icon: Compass },
  { to: "/puzzles", label: "Gauntlet", short: "Puzzles", icon: Target },
  { to: "/play", label: "Sparring", short: "Play", icon: Swords },
  { to: "/openings", label: "Openings", short: "Openings", icon: BookOpen },
  { to: "/vault", label: "The Vault", short: "Vault", icon: Archive },
  { to: "/progress", label: "You", short: "You", icon: UserRound },
] as const;

const TITLES: Record<string, string> = {
  "/": "Today",
  "/learn": "The Long Game",
  "/puzzles": "The Gauntlet",
  "/play": "Sparring",
  "/openings": "Openings",
  "/vault": "The Vault",
  "/progress": "Your file",
  "/start": "Calibration",
};

function pageTitle(pathname: string) {
  if (pathname.startsWith("/lesson/")) return "Lesson";
  if (pathname.startsWith("/vault/")) return "The Vault";
  return TITLES[pathname] ?? "howthefuckchess";
}

function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="howthefuckchess home">
      <span
        className={cn(
          "grid place-items-center rounded-[7px] bg-signal text-[#12160a]",
          small ? "h-7 w-7" : "h-9 w-9",
        )}
      >
        <PieceGlyph type="n" color="b" className={cn(small ? "h-5 w-5" : "h-6 w-6")} />
      </span>
      <span className={cn("brand-lockup", small && "text-[0.95rem]")}>
        howthefuck<em>chess</em>
      </span>
    </Link>
  );
}

function NavList({ onNavigate, compact = false }: { onNavigate?: () => void; compact?: boolean }) {
  const location = useLocation();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = "exact" in item && item.exact
          ? location.pathname === item.to
          : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className="nav-item"
            data-active={active}
            onClick={onNavigate}
          >
            <Icon size={compact ? 17 : 18} strokeWidth={1.8} />
            <span>{item.label}</span>
            {active && <ChevronRight size={14} className="ml-auto opacity-50" />}
          </Link>
        );
      })}
    </nav>
  );
}

function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { state } = useProgress();

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const items = useMemo(() => {
    const pages = NAV.map((item) => ({
      kind: "page" as const,
      label: item.label,
      detail: "Go to",
      icon: item.icon,
      action: () => navigate({ to: item.to }),
    }));
    const lessons = ALL_LESSONS.map((lesson) => ({
      kind: "lesson" as const,
      label: lesson.title,
      detail: state.completed[lesson.id] ? "Replay lesson" : `${lesson.minutes} min · ${lesson.xp} XP`,
      icon: BookOpen,
      action: () => navigate({ to: "/lesson/$lessonId", params: { lessonId: lesson.id } }),
    }));
    const all = [...pages, ...lessons];
    if (!query.trim()) return all.slice(0, 11);
    const needle = query.trim().toLowerCase();
    return all.filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(needle)).slice(0, 12);
  }, [navigate, query, state.completed]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <button type="button" className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm" onClick={onClose} aria-label="Close command palette" />
      <div className="surface-raised enter-up relative w-full max-w-xl overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5">
          <Search size={17} className="text-[var(--muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Jump to a lesson or a room…"
            className="h-7 w-full bg-transparent text-[15px] text-[var(--bone)] outline-none placeholder:text-[var(--muted-2)]"
          />
          <span className="kbd">esc</span>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-2">
          {items.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-[var(--muted)]">
              Nothing by that name. Try “fork” or “openings”.
            </p>
          )}
          {items.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={`${item.kind}-${item.label}-${index}`}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]"
              >
                <Icon size={16} className="text-[var(--muted)]" />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[var(--bone)]">{item.label}</span>
                <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--muted-2)]">{item.detail}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between border-t border-[var(--line)] px-4 py-2.5">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Your board, your shortcuts</span>
          <span className="flex items-center gap-1.5 font-mono text-[9.5px] text-[var(--muted-2)]"><span className="kbd">↵</span> to open</span>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state, setSound } = useProgress();
  const location = useLocation();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const rank = rankForXp(state.xp);
  const zoned = location.pathname === "/puzzles" || location.pathname === "/play";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-ground relative min-h-svh">
      <div className="relative z-10 flex min-h-svh">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-svh w-[236px] shrink-0 flex-col border-r border-[var(--line)] bg-[rgba(9,10,7,0.55)] px-4 pb-4 pt-5 backdrop-blur-xl lg:flex">
          <div className="px-1.5">
            <BrandMark />
          </div>

          <div className="mt-8 px-1.5">
            <p className="eyebrow">The rooms</p>
            <div className="mt-2.5">
              <NavList />
            </div>
          </div>

          <div className="mt-auto flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2.5 rounded-lg border border-[var(--line)] bg-white/[0.025] px-3 py-2.5 text-left transition-colors hover:border-[var(--line-strong)] hover:bg-white/[0.04]"
            >
              <Search size={14} className="text-[var(--muted)]" />
              <span className="flex-1 text-[12px] text-[var(--muted)]">Find anything</span>
              <span className="kbd">⌘K</span>
            </button>

            <Link to="/start" className="surface group flex items-center gap-3 p-3 transition-colors hover:border-[var(--line-strong)]">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--signal)]/30 bg-[var(--signal)]/10 font-mono text-[11px] text-[var(--signal)]">
                {state.profile.name ? state.profile.name.slice(0, 1).toUpperCase() : "?"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-[var(--bone)]">
                  {state.profile.name || "Uncalibrated"}
                </span>
                <span className="block truncate font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--muted-2)]">
                  {rank.current.name}
                </span>
              </span>
              <ChevronRight size={13} className="text-[var(--muted-2)] transition-transform group-hover:translate-x-0.5" />
            </Link>

            <div className="flex items-center justify-between px-1.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--muted-2)]">
                {state.xp.toLocaleString()} XP
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="icon-btn h-7 w-7"
                  onClick={() => setSound(!state.sound)}
                  aria-label={state.sound ? "Mute sounds" : "Enable sounds"}
                  title={state.sound ? "Mute sounds" : "Enable sounds"}
                >
                  {state.sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
                </button>
                <span className="tag !px-1.5 !py-1 !text-[8.5px]">v1.0</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex h-[58px] shrink-0 items-center gap-3 border-b border-[var(--line)] bg-[rgba(9,10,7,0.82)] px-4 backdrop-blur-xl md:px-7">
            <div className="lg:hidden">
              <BrandMark small />
            </div>
            <div className="hidden items-center gap-2 text-[12px] text-[var(--muted)] lg:flex">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[var(--muted-2)]">Room</span>
              <span className="text-[var(--line-strong)]">/</span>
              <span className="font-medium text-[var(--bone-dim)]">{pageTitle(location.pathname)}</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center gap-2 sm:flex">
                <span className="tag tag-signal !normal-case !tracking-[0.04em]">
                  <Flame size={11} /> {state.streak} day{state.streak === 1 ? "" : "s"}
                </span>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="icon-btn"
                  aria-label="Find anything"
                  title="Find anything (⌘K)"
                >
                  <Search size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn sm:hidden"
                  onClick={() => setSound(!state.sound)}
                  aria-label={state.sound ? "Mute sounds" : "Enable sounds"}
                >
                  {state.sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate({ to: "/progress" })}
                className="hidden h-9 items-center gap-2 rounded-full border border-[var(--line)] bg-white/[0.025] px-2.5 sm:flex"
                aria-label="Open your progress"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--signal)]/15 font-mono text-[9px] text-[var(--signal)]">
                  {state.profile.name ? state.profile.name.slice(0, 1).toUpperCase() : "?"}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--bone-dim)]">
                  {rank.current.name}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="icon-btn lg:hidden"
                aria-label="Open menu"
              >
                <Menu size={17} />
              </button>
            </div>
          </header>

          <main className={cn("flex-1", zoned ? "pb-0" : "pb-20 lg:pb-10")}>{children}</main>
        </div>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMenuOpen(false)} aria-label="Close menu" />
          <div className="absolute inset-y-0 right-0 flex w-[300px] max-w-[86vw] flex-col border-l border-[var(--line)] bg-[var(--ink-2)] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <BrandMark />
              <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <X size={17} />
              </button>
            </div>
            <div className="mt-8">
              <p className="eyebrow">The rooms</p>
              <div className="mt-3">
                <NavList compact onNavigate={() => setMenuOpen(false)} />
              </div>
            </div>
            <div className="mt-auto">
              <div className="surface p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Current rank</span>
                  <span className="tag tag-signal">{state.xp.toLocaleString()} XP</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-[var(--bone)]">{rank.current.name}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <span className="block h-full rounded-full bg-[var(--signal)]" style={{ width: `${Math.max(4, rank.progress * 100)}%` }} />
                </div>
                <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                  {rank.next ? `${rank.toNext} XP to ${rank.next.name}` : "Top of the ladder"}
                </p>
              </div>
              <button
                type="button"
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--line)] py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]"
                onClick={() => setSound(!state.sound)}
              >
                {state.sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
                {state.sound ? "Sound on" : "Sound off"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom nav */}
      <nav className="bottom-nav fixed inset-x-0 bottom-0 z-50 lg:hidden" aria-label="Primary">
        {[NAV[0], NAV[1], NAV[2], NAV[3], NAV[6]].map((item) => {
          const active = "exact" in item && item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to);
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} data-active={active}>
              <Icon size={17} strokeWidth={1.8} />
              <span>{item.short}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
