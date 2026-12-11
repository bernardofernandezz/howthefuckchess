import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Check,
  Compass,
  type LucideIcon,
  Palette,
  Trophy,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ChessBoard } from "@/components/chess/board";
import { PieceGlyph } from "@/components/chess/piece-glyph";
import { RoutineList } from "@/components/guide";
import { chapterById } from "@/lib/content/lessons";
import { planFor, type DailyMinutes } from "@/lib/content/library";
import { authClient } from "@/lib/auth-client";
import { useProgress, type LearnerGoal, type LearnerLevel } from "@/lib/progress";
import { PROFILE_NAME_MAX } from "@/lib/progress-data";
import type { PieceType } from "@/lib/chess";
import { cn } from "@howthefuckchess/ui/lib/utils";

export const Route = createFileRoute("/start")({
  component: Onboarding,
});

const LEVELS: { id: LearnerLevel; label: string; line: string; piece: PieceType }[] = [
  { id: "curious", label: "I've never really played", line: "We'll start with how the pieces move.", piece: "p" },
  { id: "rules", label: "I know the rules", line: "You can play. Now you'll learn why moves are good.", piece: "n" },
  { id: "stuck", label: "I play, but I keep losing the same way", line: "Usually it's tactics. We'll fix that first.", piece: "b" },
  { id: "club", label: "I play seriously", line: "Plans, structures and endgames that win games.", piece: "q" },
];

const GOALS: { id: LearnerGoal; label: string; line: string; icon: LucideIcon }[] = [
  { id: "understand", label: "Understand the game", line: "More lessons and reading", icon: Brain },
  { id: "win", label: "Win more games", line: "More puzzles and practice games", icon: Trophy },
  { id: "create", label: "Play beautiful chess", line: "More classic games and ideas", icon: Palette },
  { id: "curiosity", label: "Just curious", line: "A relaxed mix of everything", icon: Compass },
];

const PACES: { minutes: DailyMinutes; label: string; line: string }[] = [
  { minutes: 10, label: "10 min", line: "A coffee break" },
  { minutes: 20, label: "20 min", line: "Steady progress" },
  { minutes: 40, label: "40 min", line: "Serious about it" },
];

const QUESTIONS = 4;
const START_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

function Onboarding() {
  const { state, completeOnboarding } = useProgress();
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const returning = state.onboarded;

  // Step 0 is the welcome, 1–4 are questions, 5 is the plan.
  const [step, setStep] = useState(returning ? 1 : 0);
  const [name, setName] = useState(state.profile.name || session?.user.name || "");
  const [level, setLevel] = useState<LearnerLevel>(state.profile.level);
  const [goal, setGoal] = useState<LearnerGoal>(state.profile.goal);
  const [minutes, setMinutes] = useState<DailyMinutes>(state.profile.minutes);

  const plan = planFor(level, goal, minutes);
  const firstChapter = chapterById(plan.stage.chapterIds[0]);
  const canContinue = step !== 1 || name.trim().length > 0;
  const next = () => canContinue && setStep((value) => value + 1);
  const back = () => setStep((value) => value - 1);

  const finish = () => {
    completeOnboarding({ name, level, goal, minutes, startingChapter: plan.stage.chapterIds[0] });
    toast.success(returning ? "Plan updated" : "Your plan is ready", {
      description: `Stage ${plan.stage.number}: ${plan.stage.title}. ${minutes} minutes a day.`,
    });
    // Finishing onboarding is a one-way door: back should not land here again.
    void navigate({ to: "/", replace: true });
  };

  return (
    <div className="app-ground min-h-svh">
      <div className="mx-auto flex min-h-svh max-w-[1180px] flex-col px-4 py-5 md:px-8">
        <header className="flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--signal)]">
              <PieceGlyph type="n" color="b" className="h-6 w-6" />
            </span>
            <span className="brand-lockup">
              howthefuck<em>chess</em>
            </span>
          </span>
          {returning && (
            <Link to="/" className="btn btn-ghost btn-sm">
              Cancel
            </Link>
          )}
        </header>

        <main className="grid flex-1 grid-cols-1 items-center gap-6 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          <section className="enter-up" key={step} aria-live="polite">
            {step === 0 && <Welcome onStart={next} />}

            {step > 0 && step <= QUESTIONS && (
              <div className="surface-raised p-5 md:p-8">
                <div className="flex items-center justify-between gap-4">
                  <p className="label">
                    Question {step} of {QUESTIONS}
                  </p>
                  <div className="flex w-32 gap-1.5" aria-hidden="true">
                    {Array.from({ length: QUESTIONS }, (_, index) => (
                      <span
                        key={index}
                        className={cn(
                          "h-1.5 flex-1 rounded-full transition-colors",
                          index < step ? "bg-[var(--signal)]" : "bg-white/10",
                        )}
                      />
                    ))}
                  </div>
                </div>

                {step === 1 && (
                  <Question title="What should we call you?" hint="This is how we'll greet you.">
                    <input
                      value={name}
                      onChange={(event) => setName(event.target.value.replace(/\p{Cc}/gu, ""))}
                      onKeyDown={(event) => event.key === "Enter" && next()}
                      autoFocus
                      autoComplete="given-name"
                      maxLength={PROFILE_NAME_MAX}
                      placeholder="Your name"
                      aria-label="Your name"
                      className="field !h-14 !text-lg"
                    />
                  </Question>
                )}

                {step === 2 && (
                  <Question title="How much chess have you played?" hint="Be honest. You can change this anytime.">
                    <div className="grid gap-2" role="radiogroup" aria-label="Experience">
                      {LEVELS.map((item) => (
                        <Option key={item.id} checked={level === item.id} onSelect={() => setLevel(item.id)}>
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--surface-3)]">
                            <PieceGlyph type={item.piece} color="w" className="h-7 w-7" />
                          </span>
                          <OptionText label={item.label} line={item.line} />
                        </Option>
                      ))}
                    </div>
                  </Question>
                )}

                {step === 3 && (
                  <Question title="What do you want from chess?" hint="This shapes the mix of your daily plan.">
                    <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Goal">
                      {GOALS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Option key={item.id} checked={goal === item.id} onSelect={() => setGoal(item.id)} stacked>
                            <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--surface-3)] text-[var(--bone)]">
                              <Icon size={17} />
                            </span>
                            <OptionText label={item.label} line={item.line} />
                          </Option>
                        );
                      })}
                    </div>
                  </Question>
                )}

                {step === 4 && (
                  <Question title="How much time per day?" hint="Small and daily beats long and rare.">
                    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Daily time">
                      {PACES.map((item) => (
                        <Option key={item.minutes} checked={minutes === item.minutes} onSelect={() => setMinutes(item.minutes)} stacked>
                          <span className="text-[26px] font-semibold leading-none tracking-[-0.04em] text-[var(--bone)]">
                            {item.label}
                          </span>
                          <span className="text-[12.5px] text-[var(--muted)]">{item.line}</span>
                        </Option>
                      ))}
                    </div>
                  </Question>
                )}

                <div className="mt-8 flex gap-2">
                  {step > 1 && (
                    <button type="button" className="btn btn-outline btn-lg" onClick={back} aria-label="Previous question">
                      <ArrowLeft size={16} />
                    </button>
                  )}
                  <button type="button" className="btn btn-primary btn-lg flex-1" onClick={next} disabled={!canContinue}>
                    {step === QUESTIONS ? "Build my plan" : "Continue"} <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {step > QUESTIONS && (
              <div>
                <p className="eyebrow">Your plan is ready</p>
                <h1 className="display mt-3 text-[clamp(2rem,4vw,3rem)] text-[var(--bone)]">
                  {name.trim().split(" ")[0]}, you start at stage {plan.stage.number}.
                </h1>
                <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[var(--muted)]">
                  {plan.stage.goal} Your first chapter is{" "}
                  <span className="text-[var(--bone)]">{firstChapter?.title}</span>, and your reading list starts with{" "}
                  <span className="text-[var(--bone)]">{plan.picks[0]?.title}</span>.
                </p>
                <div className="mt-8 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary btn-lg" onClick={finish}>
                    {returning ? "Save my plan" : "Start learning"} <ArrowRight size={16} />
                  </button>
                  <button type="button" className="btn btn-outline btn-lg" onClick={back}>
                    Change answers
                  </button>
                </div>
              </div>
            )}
          </section>

          <PlanPreview
            name={name}
            stageNumber={plan.stage.number}
            stageTitle={plan.stage.title}
            chapter={firstChapter ? `Chapter ${firstChapter.number} · ${firstChapter.title}` : ""}
            routine={plan.routine}
            minutes={minutes}
            answered={step}
          />
        </main>
      </div>
    </div>
  );
}

function Welcome({ onStart }: { onStart: () => void }) {
  const promises = [
    ["A path", "Five stages and seven chapters, with one clear next step each day."],
    ["A library", "The books, sites and videos worth your time, sorted by level."],
    ["Practice", "Puzzles, bots and classic games that use what you just learned."],
  ];
  return (
    <div>
      <h1 className="display text-[clamp(2.3rem,5vw,3.5rem)] text-[var(--bone)]">Learn chess properly.</h1>
      <p className="mt-4 max-w-md text-[16px] leading-relaxed text-[var(--muted)]">
        Answer four questions and we will build your plan: where to start, what to practice each day, and what to read
        next.
      </p>
      <dl className="mt-8 max-w-lg divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {promises.map(([title, line]) => (
          <div key={title} className="grid grid-cols-[6.5rem_1fr] gap-4 py-3.5">
            <dt className="text-[14px] font-semibold text-[var(--bone)]">{title}</dt>
            <dd className="text-[14px] leading-snug text-[var(--muted)]">{line}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="btn btn-primary btn-lg mt-8" onClick={onStart}>
        Get started <ArrowRight size={16} />
      </button>
      <p className="label mt-3">About a minute.</p>
    </div>
  );
}

function Question({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <h1 className="text-[clamp(1.6rem,3vw,2.1rem)] font-semibold leading-tight tracking-[-0.04em] text-[var(--bone)]">
        {title}
      </h1>
      <p className="mt-1.5 text-[14px] text-[var(--muted)]">{hint}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}

function Option({
  checked,
  onSelect,
  stacked = false,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  stacked?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn("option relative", stacked && "flex-col !items-start gap-3")}
    >
      {children}
      {checked && (
        <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[var(--signal)] text-[var(--signal-ink)]">
          <Check size={12} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

function OptionText({ label, line }: { label: string; line: string }) {
  return (
    <span className="min-w-0 pr-6">
      <span className="block text-[14.5px] font-semibold text-[var(--bone)]">{label}</span>
      <span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted)]">{line}</span>
    </span>
  );
}

/** The plan assembles itself while the learner answers. */
function PlanPreview({
  name,
  stageNumber,
  stageTitle,
  chapter,
  routine,
  minutes,
  answered,
}: {
  name: string;
  stageNumber: number;
  stageTitle: string;
  chapter: string;
  routine: ReturnType<typeof planFor>["routine"];
  minutes: DailyMinutes;
  answered: number;
}) {
  const knowsLevel = answered >= 2;
  const knowsRoutine = answered > 3;
  return (
    <aside className={cn("flex flex-col gap-3", answered <= QUESTIONS && "hidden lg:flex")}>
      <div className="hero-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="hero-muted text-[13px] font-medium">{name.trim() ? `${name.trim().split(" ")[0]}'s plan` : "Your plan"}</p>
            <p className="mt-2 text-[30px] font-semibold leading-none tracking-[-0.035em]">{knowsLevel ? `Stage ${stageNumber}` : "Stage –"}</p>
            <p className="mt-1 text-[16px] font-semibold">{knowsLevel ? stageTitle : "Tell us where you are"}</p>
          </div>
          <div className="w-[116px] shrink-0 rounded-[14px] bg-[var(--signal-ink)] p-1.5">
            <ChessBoard fen={START_FEN} interactive={false} showCoords={false} mini />
          </div>
        </div>
        <div className="mt-5 flex gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((number) => (
            <span
              key={number}
              className={cn("h-2 flex-1 rounded-full", knowsLevel && number <= stageNumber ? "bg-[var(--signal-ink)]" : "bg-black/10")}
            />
          ))}
        </div>
        {knowsLevel && <p className="hero-muted mt-3 text-[13px] font-medium">Starts with {chapter}</p>}
      </div>

      <div className="surface p-5">
        <div className="flex items-center justify-between">
          <p className="text-[15px] font-semibold text-[var(--bone)]">Every day</p>
          <span className="tag">{knowsRoutine ? `${minutes} min` : "— min"}</span>
        </div>
        <div className={cn("mt-3 transition-opacity", knowsRoutine ? "opacity-100" : "opacity-40")}>
          <RoutineList blocks={routine} />
        </div>
      </div>
    </aside>
  );
}
