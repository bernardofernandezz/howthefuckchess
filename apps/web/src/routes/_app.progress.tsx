import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  Archive,
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  Crown,
  Flame,
  LineChart,
  Lock,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Meter, PageHeader, StatBlock } from "@/components/page-kit";
import { ALL_LESSONS, CHAPTERS, chapterProgress } from "@/lib/content/lessons";
import { VAULT_GAMES } from "@/lib/content/vault";
import { BOTS } from "@/lib/engine";
import {
  rankForXp,
  todayKey,
  useProgress,
  type LearnerGoal,
  type LearnerLevel,
} from "@/lib/progress";

export const Route = createFileRoute("/_app/progress")({
  component: ProgressPage,
});

const LEVEL_LABEL: Record<LearnerLevel, string> = {
  curious: "Never played",
  rules: "Knows the rules",
  stuck: "Loses the same way",
  club: "Plays seriously",
};

const GOAL_LABEL: Record<LearnerGoal, string> = {
  understand: "Understand the board",
  win: "Win more games",
  create: "Play beautiful chess",
  curiosity: "Satisfy the itch",
};

const ACTIVITY_META = {
  lesson: { icon: BookOpen, color: "#dcff5a" },
  puzzle: { icon: Target, color: "#ff7050" },
  game: { icon: Swords, color: "#91a988" },
  vault: { icon: Archive, color: "#efc765" },
  opening: { icon: LineChart, color: "#91a988" },
  streak: { icon: Flame, color: "#ff7050" },
} as const;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(iso));
}

function ProgressPage() {
  const { state, reset, setSound } = useProgress();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);
  const rank = rankForXp(state.xp);
  const lessonCount = Object.keys(state.completed).length;
  const puzzleCount = Object.keys(state.puzzles).length;
  const chapterCount = CHAPTERS.filter((chapter) =>
    chapter.lessons.every((lesson) => state.completed[lesson.id]),
  ).length;
  const learnedLines = Object.keys(state.openingLines).length;
  const openedVault = Object.keys(state.vaultOpened).length;

  const achievements = useMemo(
    () => [
      {
        id: "first",
        title: "First contact",
        note: "Finish a single lesson.",
        earned: lessonCount >= 1,
        icon: Sparkles,
      },
      {
        id: "chapter",
        title: "Room key",
        note: "Clear every lesson in one chapter.",
        earned: chapterCount >= 1,
        icon: Crown,
      },
      {
        id: "tactics",
        title: "Tactics gremlin",
        note: "Solve ten different positions.",
        earned: puzzleCount >= 10,
        icon: Target,
      },
      {
        id: "daily",
        title: "Daily ritual",
        note: "Solve the daily position at least once.",
        earned: Boolean(state.daily.date),
        icon: Flame,
      },
      {
        id: "intern",
        title: "Intern disposed",
        note: "Beat The Intern in a full game.",
        earned: (state.botGames.intern?.wins ?? 0) >= 1,
        icon: Bot,
      },
      {
        id: "shark",
        title: "Shark bait",
        note: "Beat The Shark. On purpose.",
        earned: (state.botGames.shark?.wins ?? 0) >= 1,
        icon: Swords,
      },
      {
        id: "vault",
        title: "Shelf life",
        note: "Open all four Vault games.",
        earned: openedVault >= VAULT_GAMES.length,
        icon: Archive,
      },
      {
        id: "lines",
        title: "Line cook",
        note: "Study six opening lines.",
        earned: learnedLines >= 6,
        icon: BookOpen,
      },
      {
        id: "xp",
        title: "Thousand club",
        note: "Bank 1,000 XP.",
        earned: state.xp >= 1000,
        icon: Zap,
      },
      {
        id: "streak",
        title: "Unbroken",
        note: "Keep a seven-day streak.",
        earned: state.bestStreak >= 7,
        icon: Trophy,
      },
    ],
    [lessonCount, chapterCount, puzzleCount, state.daily.date, state.botGames, openedVault, learnedLines, state.xp, state.bestStreak],
  );

  const earnedAchievements = achievements.filter((achievement) => achievement.earned).length;

  const days = useMemo(() => {
    return Array.from({ length: 14 }, (_, index) => {
      const date = new Date(Date.now() - (13 - index) * 86_400_000);
      const key = todayKey(date);
      const count = state.activity.filter((item) => todayKey(new Date(item.at)) === key).length;
      return {
        key,
        count,
        label: new Intl.DateTimeFormat("en", { weekday: "narrow" }).format(date),
        display: new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date),
      };
    });
  }, [state.activity]);

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    reset();
    toast.success("The file is empty.", {
      description: "Your progress has been wiped from this browser. The board remembers nothing.",
    });
    void navigate({ to: "/start" });
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-7 md:px-7 md:py-9">
      <PageHeader
        eyebrow="You · local file · this browser only"
        title={
          <>
            The file on
            <br className="hidden sm:block" />{" "}
            <span className="serif-italic font-normal text-[var(--signal)]">
              {state.profile.name || "nobody yet"}.
            </span>
          </>
        }
        lede="No public rating, no leaderboard, no performative progress bar. This is just the honest record: what you have finished, what you keep missing, and what the board has learned about you."
        aside={
          <div className="surface flex items-center gap-5 px-5 py-4">
            <StatBlock label="Rank" value={rank.current.name} detail={`${state.xp.toLocaleString()} XP`} accent />
            <div className="h-8 w-px bg-[var(--line)]" />
            <StatBlock label="Streak" value={`${state.streak}d`} detail={`Best ${state.bestStreak}`} />
          </div>
        }
      />

      <div className="mt-7 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_345px]">
        <div className="space-y-4">
          {/* Rank + summary */}
          <section className="surface-raised corner-ticks relative overflow-hidden p-5 md:p-6">
            <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-[var(--signal)]/[0.05] blur-3xl" />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Current standing</p>
                <h2 className="display mt-1.5 text-[clamp(2rem,4vw,3rem)] text-[var(--bone)]">{rank.current.name}</h2>
                <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[var(--muted)]">{rank.current.note}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Next rank</p>
                <p className="mt-1 text-[15px] font-medium text-[var(--bone-dim)]">{rank.next?.name ?? "Top of the ladder"}</p>
                <p className="mt-0.5 font-mono text-[9px] text-[var(--signal)]">
                  {rank.next ? `${rank.toNext.toLocaleString()} XP away` : "Nothing left to climb"}
                </p>
              </div>
            </div>
            <Meter value={rank.progress} className="relative mt-5 h-2" label="Rank progress" />
            <div className="relative mt-2 flex justify-between font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
              <span>{rank.current.at.toLocaleString()} XP</span>
              <span>{state.xp.toLocaleString()} XP</span>
              <span>{rank.next ? rank.next.at.toLocaleString() : "∞"}</span>
            </div>
            <div className="relative mt-5 grid grid-cols-2 gap-4 border-t border-[var(--line)] pt-4 sm:grid-cols-4">
              <StatBlock label="Lessons" value={`${lessonCount}/${ALL_LESSONS.length}`} />
              <StatBlock label="Puzzles" value={puzzleCount} detail={`rating ${state.puzzleRating}`} />
              <StatBlock label="Games" value={state.games.played} detail={`${state.games.wins} wins`} />
              <StatBlock label="Badges" value={`${earnedAchievements}/${achievements.length}`} accent />
            </div>
          </section>

          {/* Achievements */}
          <section>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow">The trophy shelf</p>
                <h2 className="mt-1.5 text-[19px] font-semibold tracking-[-0.03em] text-[var(--bone)]">
                  Proof that something happened.
                </h2>
              </div>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--muted-2)]">
                {earnedAchievements} earned
              </span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {achievements.map((achievement) => {
                const Icon = achievement.earned ? achievement.icon : Lock;
                return (
                  <div
                    key={achievement.id}
                    className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                      achievement.earned
                        ? "border-[var(--signal)]/20 bg-[var(--signal)]/[0.035]"
                        : "border-[var(--line)] bg-white/[0.012] opacity-60"
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${
                        achievement.earned
                          ? "border-[var(--signal)]/30 bg-[var(--signal)]/[0.08] text-[var(--signal)]"
                          : "border-[var(--line)] text-[var(--muted-2)]"
                      }`}
                    >
                      <Icon size={14} />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[12.5px] font-medium ${achievement.earned ? "text-[var(--bone)]" : "text-[var(--muted)]"}`}>
                        {achievement.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--muted-2)]">
                        {achievement.note}
                      </span>
                    </span>
                    {achievement.earned && <Check size={13} className="ml-auto shrink-0 text-[var(--signal)]" />}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Chapters */}
          <section className="surface p-4 md:p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">The Long Game</p>
                <h2 className="mt-1.5 text-[17px] font-semibold tracking-[-0.03em] text-[var(--bone)]">Chapter by chapter</h2>
              </div>
              <Link to="/learn" className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--muted)] hover:text-[var(--bone)]">
                Open map <ArrowRight size={11} />
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {CHAPTERS.map((chapter) => {
                const ratio = chapterProgress(chapter, state.completed);
                const complete = chapter.lessons.filter((lesson) => state.completed[lesson.id]).length;
                return (
                  <div key={chapter.id} className="flex items-center gap-3">
                    <span className="w-4 shrink-0 font-mono text-[9px]" style={{ color: chapter.accent }}>
                      {chapter.number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-[12px] font-medium ${ratio === 1 ? "text-[var(--muted)]" : "text-[var(--bone-dim)]"}`}>
                          {chapter.title}
                        </span>
                        <span className="shrink-0 font-mono text-[8.5px] text-[var(--muted-2)]">
                          {complete}/{chapter.lessons.length}
                        </span>
                      </div>
                      <Meter value={ratio} className="mt-1 h-1" tone={ratio === 1 ? "signal" : "sage"} />
                    </div>
                    {ratio === 1 && <Check size={12} className="shrink-0 text-[var(--signal)]" />}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Activity */}
          <section>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">The log</p>
                <h2 className="mt-1.5 text-[17px] font-semibold tracking-[-0.03em] text-[var(--bone)]">What you actually did</h2>
              </div>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--muted-2)]">
                Last {Math.min(state.activity.length, 24)} events
              </span>
            </div>
            <div className="surface mt-3 overflow-hidden">
              {state.activity.length === 0 && (
                <div className="px-5 py-12 text-center">
                  <Activity size={20} className="mx-auto text-[var(--muted-2)]" />
                  <p className="mt-3 text-sm font-medium text-[var(--bone)]">Nothing in the log yet.</p>
                  <p className="mt-1 text-[12px] text-[var(--muted)]">Do something small. The log is patient.</p>
                  <Link to="/learn" className="btn btn-primary btn-sm mt-4">Open the Long Game</Link>
                </div>
              )}
              {state.activity.map((item, index) => {
                const meta = ACTIVITY_META[item.kind] ?? ACTIVITY_META.lesson;
                const Icon = meta.icon;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 px-4 py-2.5 ${index > 0 ? "border-t border-[var(--line)]" : ""}`}
                  >
                    <span
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full border"
                      style={{ borderColor: `${meta.color}33`, color: meta.color, background: `${meta.color}0d` }}
                    >
                      <Icon size={12} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-[var(--bone-dim)]">{item.title}</p>
                      <p className="truncate font-mono text-[9px] uppercase tracking-[0.05em] text-[var(--muted-2)]">{item.detail}</p>
                    </div>
                    {item.xp ? <span className="shrink-0 font-mono text-[9px] text-[var(--signal)]">+{item.xp}</span> : null}
                    <span className="w-16 shrink-0 text-right font-mono text-[8.5px] uppercase tracking-[0.04em] text-[var(--muted-2)]">
                      {timeAgo(item.at)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Side rail */}
        <aside className="space-y-3 lg:sticky lg:top-[78px]">
          <section className="surface p-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">The calibration</p>
              <Link to="/start" className="icon-btn h-7 w-7" aria-label="Recalibrate">
                <RotateCcw size={12} />
              </Link>
            </div>
            <div className="mt-3 space-y-2.5">
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--muted-2)]">Chess body</p>
                <p className="mt-0.5 text-[12.5px] text-[var(--bone-dim)]">{LEVEL_LABEL[state.profile.level]}</p>
              </div>
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--muted-2)]">Reason for being here</p>
                <p className="mt-0.5 text-[12.5px] text-[var(--bone-dim)]">{GOAL_LABEL[state.profile.goal]}</p>
              </div>
              <div>
                <p className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--muted-2)]">Calibrated</p>
                <p className="mt-0.5 text-[12.5px] text-[var(--bone-dim)]">
                  {state.profile.calibratedAt
                    ? new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(new Date(state.profile.calibratedAt))
                    : "Not yet"}
                </p>
              </div>
            </div>
            <Link to="/start" className="btn btn-outline btn-sm mt-3.5 w-full">
              Recalibrate <ArrowRight size={12} />
            </Link>
          </section>

          <section className="surface p-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">The regulars</p>
              <Swords size={13} className="text-[var(--sage)]" />
            </div>
            <div className="mt-2.5 space-y-2">
              {BOTS.map((bot) => {
                const record = state.botGames[bot.id];
                return (
                  <div key={bot.id} className="flex items-center gap-2.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: bot.color }} />
                    <span className="min-w-0 flex-1 truncate text-[11.5px] text-[var(--bone-dim)]">{bot.name}</span>
                    <span className="shrink-0 font-mono text-[9px] text-[var(--muted-2)]">
                      {record ? `${record.wins}W · ${record.losses}L · ${record.draws}D` : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
            <Link to="/play" className="btn btn-outline btn-sm mt-3 w-full">
              Pick a fight <ArrowRight size={12} />
            </Link>
          </section>

          <section className="surface p-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Puzzle rating</p>
              <Target size={13} className="text-[var(--coral)]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-[30px] font-semibold leading-none tracking-[-0.05em] text-[var(--bone)]">{state.puzzleRating}</p>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                {state.puzzleAttempts} attempts
              </span>
            </div>
            <Meter
              value={Math.max(0, Math.min(1, (state.puzzleRating - 400) / 1200))}
              tone="coral"
              className="mt-3"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[8.5px] uppercase tracking-[0.06em] text-[var(--muted-2)]">
              <span>400</span>
              <span>1600</span>
            </div>
            <Link to="/puzzles" className="btn btn-outline btn-sm mt-3 w-full">
              Enter the Gauntlet <ArrowRight size={12} />
            </Link>
          </section>

          <section className="surface p-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Last 14 days</p>
              <Activity size={13} className="text-[var(--muted-2)]" />
            </div>
            <div className="mt-3 flex h-16 items-end gap-1">
              {days.map((day) => (
                <div key={day.key} className="group relative flex h-full flex-1 items-end" title={`${day.display}: ${day.count} events`}>
                  <span
                    className={`w-full rounded-sm transition-colors ${day.count ? "bg-[var(--signal)]/70 group-hover:bg-[var(--signal)]" : "bg-white/[0.06]"}`}
                    style={{ height: day.count ? `${Math.min(100, 24 + day.count * 18)}%` : "8%" }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[8px] uppercase tracking-[0.05em] text-[var(--muted-2)]">
              <span>2 weeks ago</span>
              <span>today</span>
            </div>
          </section>

          <section className="surface p-4">
            <p className="eyebrow">Housekeeping</p>
            <button
              type="button"
              onClick={() => setSound(!state.sound)}
              className="mt-3 flex w-full items-center justify-between rounded-lg border border-[var(--line)] px-3 py-2 text-left transition-colors hover:border-[var(--line-strong)]"
            >
              <span className="flex items-center gap-2 text-[12px] text-[var(--bone-dim)]">
                {state.sound ? <Volume2 size={13} /> : <VolumeX size={13} />}
                Sound
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                {state.sound ? "on" : "off"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className={`mt-2 flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                confirmReset
                  ? "border-[var(--coral)]/50 bg-[var(--coral)]/[0.06]"
                  : "border-[var(--line)] hover:border-[var(--line-strong)]"
              }`}
            >
              <span className="flex items-center gap-2 text-[12px] text-[var(--coral)]">
                {confirmReset ? <RotateCcw size={13} /> : <Zap size={13} />}
                {confirmReset ? "Click again to erase" : "Reset everything"}
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)]">
                {confirmReset ? "sure?" : "local"}
              </span>
            </button>
            {confirmReset && (
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="mt-2 w-full text-center font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--muted-2)] hover:text-[var(--bone)]"
              >
                Never mind, keep the file
              </button>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
