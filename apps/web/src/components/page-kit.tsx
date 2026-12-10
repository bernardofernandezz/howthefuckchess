import type { ReactNode } from "react";

import { cn } from "@howthefuckchess/ui/lib/utils";

export function PageHeader({
  title,
  lede,
  meta,
  aside,
  className,
}: {
  title: string;
  lede?: string;
  meta?: string;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-5 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-2xl">
        <h1 className="text-[clamp(1.75rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-0.035em] text-[var(--bone)]">
          {title}
        </h1>
        {lede && <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{lede}</p>}
        {meta && <p className="label mt-3">{meta}</p>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  action,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-1 text-[20px] font-semibold tracking-[-0.03em] text-[var(--bone)] md:text-[22px]">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

export function Meter({
  value,
  tone = "signal",
  className,
  label,
}: {
  value: number;
  tone?: "signal" | "coral" | "amber" | "sage" | "ink";
  className?: string;
  label?: string;
}) {
  const colors = {
    signal: "bg-[var(--signal)]",
    coral: "bg-[var(--coral)]",
    amber: "bg-[var(--amber)]",
    sage: "bg-[var(--sage)]",
    ink: "bg-[var(--signal-ink)]",
  };
  const percent = Math.max(value > 0 ? 3 : 0, Math.min(100, value * 100));
  return (
    <div
      className={cn(
        "h-1.5 overflow-hidden rounded-full",
        tone === "ink" ? "bg-black/10" : "bg-white/[0.07]",
        className,
      )}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span
        className={cn("block h-full rounded-full transition-[width] duration-700", colors[tone])}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function StatBlock({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="label">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.04em]",
          accent ? "text-[var(--signal)]" : "text-[var(--bone)]",
        )}
      >
        {value}
      </p>
      {detail && <p className="label mt-1">{detail}</p>}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="surface flex flex-col items-center justify-center px-6 py-14 text-center">
      <p className="text-lg font-semibold text-[var(--bone)]">{title}</p>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--muted)]">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
