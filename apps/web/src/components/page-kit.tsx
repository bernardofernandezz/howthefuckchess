import type { ReactNode } from "react";

import { cn } from "@howthefuckchess/ui/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  lede,
  aside,
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-6 md:flex-row md:items-end md:justify-between", className)}>
      <div className="max-w-3xl">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display mt-3 text-[clamp(2.4rem,5.4vw,4.6rem)] text-[var(--bone)]">{title}</h1>
        {lede && (
          <p className="mt-4 max-w-2xl text-[15px] leading-[1.65] text-[var(--muted)] md:text-base">
            {lede}
          </p>
        )}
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
        <h2 className="mt-1.5 text-[19px] font-semibold tracking-[-0.03em] text-[var(--bone)] md:text-[21px]">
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
  tone?: "signal" | "coral" | "amber" | "sage";
  className?: string;
  label?: string;
}) {
  const colors = {
    signal: "bg-[var(--signal)]",
    coral: "bg-[var(--coral)]",
    amber: "bg-[var(--amber)]",
    sage: "bg-[var(--sage)]",
  };
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-white/[0.07]", className)} aria-label={label}>
      <span
        className={cn("block h-full rounded-full transition-[width] duration-700", colors[tone])}
        style={{ width: `${Math.max(value > 0 ? 3 : 0, Math.min(100, value * 100))}%` }}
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
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--muted-2)]">{label}</p>
      <p className={cn("mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.04em]", accent ? "text-[var(--signal)]" : "text-[var(--bone)]")}>
        {value}
      </p>
      {detail && <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.05em] text-[var(--muted-2)]">{detail}</p>}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="surface flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 h-px w-12 bg-[var(--line-strong)]" />
      <p className="text-lg font-semibold text-[var(--bone)]">{title}</p>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--muted)]">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
