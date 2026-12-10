import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { PieceGlyph } from "@/components/chess/piece-glyph";
import { CHAPTERS } from "@/lib/content/lessons";
import { useProgress, type LearnerGoal, type LearnerLevel } from "@/lib/progress";

export const Route = createFileRoute("/start")({
  component: Start,
});

const LEVELS: { id: LearnerLevel; label: string; line: string; chapter: string }[] = [
  {
    id: "curious",
    label: "I have never played",
    line: "You know the pieces exist. That is enough.",
    chapter: "zero",
  },
  {
    id: "rules",
    label: "I know the rules",
    line: "You can move without breaking the law. The strategy is still a mystery.",
    chapter: "point",
  },
  {
    id: "stuck",
    label: "I play, and I keep losing the same way",
    line: "You are not a beginner. You are a person with a pattern.",
    chapter: "tactics",
  },
  {
    id: "club",
    label: "I play seriously",
    line: "You want the deeper stuff: plans, endgames, and the nerve to sacrifice.",
    chapter: "middle",
  },
];

const GOALS: { id: LearnerGoal; label: string; line: string }[] = [
  { id: "understand", label: "Understand what I'm looking at", line: "The board as a language, not a slot machine." },
  { id: "win", label: "Win more games", line: "Punish blunders. Stop making the expensive ones." },
  { id: "create", label: "Play beautiful chess", line: "Sacrifices, plans, and moves that make people lean in." },
  { id: "curiosity", label: "Satisfy the itch", line: "No ladder. No pressure. Just the game." },
];

function Start() {
  const { state, completeOnboarding } = useProgress();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.profile.name);
  const [level, setLevel] = useState<LearnerLevel>(state.profile.level ?? "curious");
  const [goal, setGoal] = useState<LearnerGoal>(state.profile.goal ?? "understand");
  const [chapterId, setChapterId] = useState(
    state.onboarded ? state.profile.startingChapter : "zero",
  );

  const recommended = useMemo(() => LEVELS.find((item) => item.id === level)?.chapter ?? "zero", [level]);
  const chosen = CHAPTERS.find((chapter) => chapter.id === chapterId) ?? CHAPTERS[0];
  const steps = 4;
  const canAdvance = step === 0 ? name.trim().length > 0 : true;

  const pickLevel = (value: LearnerLevel) => {
    setLevel(value);
    const chapter = LEVELS.find((item) => item.id === value)?.chapter;
    if (chapter) setChapterId(chapter);
  };

  const finish = () => {
    completeOnboarding({
      name: name.trim() || "Player",
      level,
      goal,
      startingChapter: chapterId,
    });
    toast.success("Calibrated.", {
      description: `Starting in ${chosen.title}. The board is ready when you are.`,
    });
    void navigate({ to: "/" });
  };

  return (
    <div className="app-ground relative min-h-svh overflow-hidden">
      <div className="pointer-events-none absolute -left-40 top-1/4 h-[34rem] w-[34rem] rounded-full bg-[var(--signal)]/[0.035] blur-[100px]" />
      <div className="relative z-10 mx-auto grid min-h-svh max-w-[1200px] grid-cols-1 gap-10 px-5 py-6 md:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:py-8">
        {/* Left: editorial */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[6px] bg-signal">
              <PieceGlyph type="n" color="b" className="h-5 w-5" />
            </span>
            <span className="brand-lockup">howthefuck<em>chess</em></span>
          </div>

          <div className="mt-10 max-w-xl lg:mt-0">
            <p className="eyebrow flex items-center gap-2">
              <Sparkles size={11} /> Calibration · {step + 1} of {steps}
            </p>
            <h1 className="display mt-4 text-[clamp(2.8rem,6vw,5.6rem)] text-[var(--bone)]">
              Let’s calibrate
              <br />
              the <span className="serif-italic font-normal text-[var(--signal)]">person</span>,
              <br />
              not the chess.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-[1.7] text-[var(--muted)]">
              Four questions. No rating exam. We use the answers to drop you somewhere useful
              and build a path that does not waste your time explaining what a horse does.
            </p>

            <div className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-[var(--line)] pt-5">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Chapters</p>
                <p className="mt-1 text-xl font-semibold text-[var(--bone)]">07</p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Lessons</p>
                <p className="mt-1 text-xl font-semibold text-[var(--bone)]">24</p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">Mercy</p>
                <p className="mt-1 text-xl font-semibold text-[var(--bone)]">None</p>
              </div>
            </div>
          </div>

          <div className="mt-10 hidden max-w-md items-start gap-3 lg:flex">
            <div className="mt-1 h-px w-8 shrink-0 bg-[var(--line-strong)]" />
            <p className="text-[12px] leading-relaxed text-[var(--muted-2)]">
              “I don’t want to learn openings. I want to stop hanging my queen.” — every honest
              chess player, eventually
            </p>
          </div>
        </div>

        {/* Right: questionnaire */}
        <div className="flex flex-col pb-6 lg:pb-0">
          {state.onboarded && (
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                className="btn btn-ghost btn-sm px-0"
                onClick={() => void navigate({ to: "/" })}
              >
                <ArrowLeft size={14} /> Back to the atelier
              </button>
            </div>
          )}
          <div className="step-dots mb-6">
            {Array.from({ length: steps }, (_, index) => (
              <span
                key={index}
                className="step-dot"
                data-state={index < step ? "done" : index === step ? "current" : "idle"}
              />
            ))}
          </div>

          <div className="surface-raised enter-up relative flex min-h-[520px] flex-col p-6 md:p-8">
            {step === 0 && (
              <div className="flex flex-1 flex-col">
                <p className="eyebrow">First, a name</p>
                <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.04em] text-[var(--bone)]">
                  What should the board call you?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  This stays on your machine. No account, no newsletter, no “growth journey”.
                </p>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && name.trim()) setStep(1);
                  }}
                  autoFocus
                  placeholder="Your name, or a good alias"
                  className="mt-7 h-14 w-full rounded-xl border border-[var(--line-strong)] bg-white/[0.025] px-4 text-lg text-[var(--bone)] outline-none transition-colors placeholder:text-[var(--muted-2)] focus:border-[var(--signal)]"
                />
                <div className="mt-5 flex items-center gap-2 text-[11px] text-[var(--muted-2)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--signal)]" />
                  You can recalibrate later. No one is watching.
                </div>
                <div className="mt-auto pt-8">
                  <button
                    type="button"
                    className="btn btn-primary btn-lg w-full"
                    disabled={!canAdvance}
                    onClick={() => setStep(1)}
                  >
                    Continue <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="flex flex-1 flex-col">
                <p className="eyebrow">Where are you, really?</p>
                <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.04em] text-[var(--bone)]">
                  How much chess is in your body?
                </h2>
                <div className="mt-5 grid gap-2">
                  {LEVELS.map((item) => {
                    const active = level === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => pickLevel(item.id)}
                        className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors ${
                          active
                            ? "border-[var(--signal)]/60 bg-[var(--signal)]/[0.06]"
                            : "border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-white/[0.025]"
                        }`}
                      >
                        <span
                          className={`mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                            active ? "border-[var(--signal)] bg-[var(--signal)] text-[var(--signal-ink)]" : "border-[var(--line-strong)]"
                          }`}
                        >
                          {active && <Check size={10} strokeWidth={3} />}
                        </span>
                        <span>
                          <span className="block text-[14px] font-medium text-[var(--bone)]">{item.label}</span>
                          <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--muted)]">{item.line}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-auto flex gap-2 pt-6">
                  <button type="button" className="btn btn-outline" onClick={() => setStep(0)}>
                    <ArrowLeft size={15} /> Back
                  </button>
                  <button type="button" className="btn btn-primary flex-1" onClick={() => setStep(2)}>
                    Continue <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-1 flex-col">
                <p className="eyebrow">The honest reason</p>
                <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.04em] text-[var(--bone)]">
                  What are you actually here for?
                </h2>
                <div className="mt-5 grid gap-2">
                  {GOALS.map((item) => {
                    const active = goal === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setGoal(item.id)}
                        className={`rounded-xl border px-4 py-3.5 text-left transition-colors ${
                          active
                            ? "border-[var(--signal)]/60 bg-[var(--signal)]/[0.06]"
                            : "border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-white/[0.025]"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-medium text-[var(--bone)]">{item.label}</span>
                          {active && <Check size={14} className="text-[var(--signal)]" />}
                        </span>
                        <span className="mt-0.5 block text-[12px] leading-relaxed text-[var(--muted)]">{item.line}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-auto flex gap-2 pt-6">
                  <button type="button" className="btn btn-outline" onClick={() => setStep(1)}>
                    <ArrowLeft size={15} /> Back
                  </button>
                  <button type="button" className="btn btn-primary flex-1" onClick={() => setStep(3)}>
                    Continue <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-1 flex-col">
                <p className="eyebrow">The drop point</p>
                <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.04em] text-[var(--bone)]">
                  Where should we start you?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  Recommended from your answers: <span className="text-[var(--bone-dim)]">{CHAPTERS.find((chapter) => chapter.id === recommended)?.title}</span>.
                  You can start anywhere. You can always come back.
                </p>
                <div className="mt-4 grid max-h-[280px] gap-1.5 overflow-y-auto pr-1">
                  {CHAPTERS.map((chapter) => {
                    const active = chapterId === chapter.id;
                    return (
                      <button
                        key={chapter.id}
                        type="button"
                        onClick={() => setChapterId(chapter.id)}
                        className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? "border-[var(--signal)]/60 bg-[var(--signal)]/[0.06]"
                            : "border-transparent hover:bg-white/[0.03]"
                        }`}
                      >
                        <span className="font-mono text-[10px]" style={{ color: chapter.accent }}>{chapter.number}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-[var(--bone)]">{chapter.title}</span>
                          <span className="block truncate text-[11px] text-[var(--muted)]">{chapter.tagline}</span>
                        </span>
                        {chapter.id === recommended && <span className="tag tag-signal shrink-0">Picked</span>}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-auto flex gap-2 pt-5">
                  <button type="button" className="btn btn-outline" onClick={() => setStep(2)}>
                    <ArrowLeft size={15} /> Back
                  </button>
                  <button type="button" className="btn btn-primary flex-1" onClick={finish}>
                    Enter the atelier <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>

          <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--muted-2)]">
            Local-first · your progress never leaves this browser
          </p>
        </div>
      </div>
    </div>
  );
}
