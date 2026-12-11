import {
  Archive,
  ArrowUpRight,
  BookOpen,
  Compass,
  Flame,
  GitBranch,
  House,
  Library,
  type LucideIcon,
  Menu,
  Search,
  Swords,
  Target,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { SyncStatus } from "@/components/account/sync-status";
import { PieceGlyph } from "@/components/chess/piece-glyph";
import { LegalLinks } from "@/components/legal";
import { Meter } from "@/components/page-kit";
import { authClient } from "@/lib/auth-client";
import { ALL_LESSONS } from "@/lib/content/lessons";
import { RESOURCES, stageForLevel } from "@/lib/content/library";
import { rankForXp, useProgress } from "@/lib/progress";
import { cn } from "@howthefuckchess/ui/lib/utils";

const NAV = [
  { to: "/", label: "Home", icon: House, group: "Learn" },
  { to: "/learn", label: "Learning path", short: "Path", icon: Compass, group: "Learn" },
  { to: "/library", label: "Library", icon: Library, group: "Learn" },
  { to: "/puzzles", label: "Puzzles", icon: Target, group: "Practice" },
  { to: "/play", label: "Play a bot", short: "Play", icon: Swords, group: "Practice" },
  { to: "/openings", label: "Openings", icon: GitBranch, group: "Practice" },
  { to: "/vault", label: "Classic games", short: "Classics", icon: Archive, group: "Practice" },
  { to: "/progress", label: "Progress", icon: UserRound, group: "You" },
] as const;

type NavItem = (typeof NAV)[number];

const GROUPS = ["Learn", "Practice", "You"] as const;
const MOBILE_TABS = ["/", "/learn", "/puzzles", "/library", "/progress"];

function isActive(pathname: string, to: string) {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

function initial(name: string) {
  return name ? name.slice(0, 1).toUpperCase() : "?";
}

function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="howthefuckchess home">
      <span
        className={cn(
          "grid place-items-center rounded-full bg-[var(--signal)] text-[var(--signal-ink)]",
          small ? "h-8 w-8" : "h-9 w-9",
        )}
      >
        <PieceGlyph type="n" color="b" className={small ? "h-5 w-5" : "h-6 w-6"} />
      </span>
      <span className="brand-lockup">
        howthefuck<em>chess</em>
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  return (
    <nav className="flex flex-col gap-5" aria-label="Main">
      {GROUPS.map((group) => (
        <div key={group}>
          <p className="label px-3.5">{group}</p>
          <div className="mt-1.5 flex flex-col gap-0.5">
            {NAV.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="nav-item"
                  data-active={active}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                >
                  <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

interface PaletteItem {
  key: string;
  label: string;
  detail: string;
  icon: LucideIcon;
  run: () => void;
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { state } = useProgress();

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const pages = NAV.map((item) => ({
      key: `page-${item.to}`,
      label: item.label,
      detail: "Page",
      icon: item.icon,
      run: () => navigate({ to: item.to }),
    }));
    const lessons = ALL_LESSONS.map((lesson) => ({
      key: `lesson-${lesson.id}`,
      label: lesson.title,
      detail: state.completed[lesson.id] ? "Lesson · done" : `Lesson · ${lesson.minutes} min`,
      icon: BookOpen,
      run: () => navigate({ to: "/lesson/$lessonId", params: { lessonId: lesson.id } }),
    }));
    const resources = RESOURCES.map((resource) => ({
      key: `resource-${resource.id}`,
      label: resource.title,
      detail: resource.author.split(/[,&]/)[0].trim(),
      icon: ArrowUpRight,
      run: () => window.open(resource.url, "_blank", "noopener,noreferrer"),
    }));
    const needle = query.trim().toLowerCase();
    if (!needle) return [...pages, ...lessons.slice(0, 4)];
    return [...pages, ...lessons, ...resources]
      .filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(needle))
      .slice(0, 12);
  }, [navigate, query, state.completed]);

  useEffect(() => setActive(0), [query]);

  if (!open) return null;

  const run = (item: PaletteItem | undefined) => {
    if (!item) return;
    item.run();
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") onClose();
    if (event.key === "Enter") run(items[active]);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (index + step + items.length) % Math.max(items.length, 1));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close search"
      />
      <div className="surface-raised enter-up relative w-full max-w-xl overflow-hidden shadow-2xl">
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
          <Search size={17} className="text-[var(--muted)]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages, lessons and books…"
            className="h-7 w-full bg-transparent text-[15px] text-[var(--bone)] outline-none placeholder:text-[var(--muted-2)]"
            aria-activedescendant={items[active] ? `palette-${items[active].key}` : undefined}
          />
          <span className="kbd">esc</span>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-2" role="listbox">
          {items.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-[var(--muted)]">
              Nothing by that name. Try “fork”, “endgame” or “Silman”.
            </p>
          )}
          {items.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                id={`palette-${item.key}`}
                type="button"
                role="option"
                aria-selected={index === active}
                onMouseEnter={() => setActive(index)}
                onClick={() => run(item)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left",
                  index === active && "bg-white/[0.06]",
                )}
              >
                <Icon size={16} className="text-[var(--muted)]" />
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-[var(--bone)]">{item.label}</span>
                <span className="label shrink-0">{item.detail}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-[var(--line)] px-5 py-2.5">
          <span className="label flex items-center gap-1.5">
            <span className="kbd">↑</span>
            <span className="kbd">↓</span> to move
          </span>
          <span className="label flex items-center gap-1.5">
            <span className="kbd">↵</span> to open
          </span>
        </div>
      </div>
    </div>
  );
}

function SoundToggle({ className }: { className?: string }) {
  const { state, setSound } = useProgress();
  const label = state.sound ? "Mute sounds" : "Turn sounds on";
  return (
    <button type="button" className={cn("icon-btn", className)} onClick={() => setSound(!state.sound)} aria-label={label} title={label}>
      {state.sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
    </button>
  );
}

/** Small "where am I" card: stage on the roadmap and XP towards the next rank. */
function StandingCard() {
  const { state } = useProgress();
  const rank = rankForXp(state.xp);
  const stage = stageForLevel(state.profile.level);
  return (
    <Link to="/progress" className="tile block p-3.5">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--signal)] text-[13px] font-bold text-[var(--signal-ink)]">
          {initial(state.profile.name)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13.5px] font-semibold text-[var(--bone)]">
            {state.profile.name || "Guest"}
          </span>
          <span className="label block truncate">
            Stage {stage.number} · {stage.title}
          </span>
        </span>
      </div>
      <Meter value={rank.progress} className="mt-3" label="Progress to next rank" />
      <p className="label mt-1.5">
        {rank.next ? `${rank.toNext} XP to ${rank.next.name}` : rank.current.name}
      </p>
    </Link>
  );
}

/** Who is signed in, with the one action that makes sense for them. */
function AccountLine() {
  const { data: session } = authClient.useSession();
  const { mode, signOut } = useProgress();
  const [busy, setBusy] = useState(false);
  const signedIn = mode === "account" && session;
  // Saves pending progress first, then forgets the account on this device.
  const onSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center justify-between gap-2 px-1 pt-2">
      <span className="label min-w-0 truncate">{signedIn ? session.user.email : "Guest mode"}</span>
      {signedIn ? (
        <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={() => void onSignOut()} disabled={busy}>
          {busy ? "Signing out…" : "Sign out"}
        </button>
      ) : (
        <Link to="/welcome" className="btn btn-ghost btn-sm shrink-0">
          Create account
        </Link>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state } = useProgress();
  const { pathname } = useLocation();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const fullBleed = pathname === "/puzzles" || pathname === "/play";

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

  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="app-ground min-h-svh">
      <div className="flex min-h-svh">
        {/* Desktop sidebar: a floating panel */}
        <aside className="sticky top-0 hidden h-svh w-[264px] shrink-0 p-3 lg:block">
          <div className="flex h-full flex-col rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] px-3 pb-3 pt-5">
            <div className="px-2">
              <BrandMark />
            </div>
            <div className="mt-8 min-h-0 flex-1 overflow-y-auto">
              <NavList />
            </div>
            <StandingCard />
            <AccountLine />
            <LegalLinks className="mt-2 px-1" />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 bg-[rgba(9,9,11,0.8)] px-4 backdrop-blur-xl md:px-7">
            <div className="lg:hidden">
              <BrandMark small />
            </div>

            <div className="ml-auto flex items-center gap-2">
              <SyncStatus />
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden h-10 w-64 items-center gap-2.5 rounded-full bg-[var(--surface-2)] px-4 text-left transition-colors hover:bg-[var(--surface-3)] md:flex"
              >
                <Search size={15} className="text-[var(--muted)]" />
                <span className="flex-1 text-[13px] text-[var(--muted)]">Search lessons, books…</span>
                <span className="kbd">⌘K</span>
              </button>
              <button type="button" onClick={() => setPaletteOpen(true)} className="icon-btn md:hidden" aria-label="Search">
                <Search size={16} />
              </button>
              <span
                className="tag tag-signal hidden h-10 !px-3.5 !text-[13px] sm:inline-flex"
                title={`Best streak: ${state.bestStreak} days`}
              >
                <Flame size={14} /> {state.streak} day{state.streak === 1 ? "" : "s"}
              </span>
              <SoundToggle className="hidden sm:inline-flex" />
              <button type="button" onClick={() => setMenuOpen(true)} className="icon-btn lg:hidden" aria-label="Open menu">
                <Menu size={17} />
              </button>
            </div>
          </header>

          <main className={cn("flex-1", fullBleed ? "pb-24 lg:pb-0" : "pb-28 lg:pb-10")}>{children}</main>
        </div>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          />
          <div className="absolute inset-y-3 right-3 flex w-[300px] max-w-[calc(100vw-24px)] flex-col rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-2xl">
            <div className="flex items-center justify-between px-1">
              <BrandMark small />
              <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                <X size={17} />
              </button>
            </div>
            <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
              <NavList onNavigate={() => setMenuOpen(false)} />
            </div>
            <div className="flex flex-col gap-2">
              <StandingCard />
              <AccountLine />
              <div className="flex items-center justify-between px-1">
                <span className="tag tag-signal">
                  <Flame size={12} /> {state.streak} day streak
                </span>
                <SoundToggle />
              </div>
              <LegalLinks className="px-1 pt-1" />
            </div>
          </div>
        </div>
      )}

      {/* Mobile tab bar */}
      <nav className="bottom-nav fixed inset-x-3 bottom-3 z-50 lg:hidden" aria-label="Primary">
        {MOBILE_TABS.map((to) => {
          const item = NAV.find((entry) => entry.to === to) as NavItem;
          const Icon = item.icon;
          const active = isActive(pathname, to);
          return (
            <Link key={to} to={item.to} data-active={active} aria-current={active ? "page" : undefined}>
              <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
              <span>{"short" in item ? item.short : item.label}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
