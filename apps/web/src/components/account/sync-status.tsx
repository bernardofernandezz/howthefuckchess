import { cn } from "@howthefuckchess/ui/lib/utils";
import { CloudAlert, CloudCheck, CloudOff, LoaderCircle, type LucideIcon } from "lucide-react";

import { useProgress, type ProgressSyncState } from "@/lib/progress";

interface Presentation {
  icon: LucideIcon;
  label: string;
  detail: string;
  tone: "quiet" | "busy" | "warn";
  actionable: boolean;
}

function present(sync: ProgressSyncState): Presentation {
  switch (sync.status) {
    case "pending":
    case "saving":
      return {
        icon: LoaderCircle,
        label: "Saving…",
        detail: "Saving your progress to your account.",
        tone: "busy",
        actionable: false,
      };
    case "retrying":
      return sync.failure === "network"
        ? {
            icon: CloudOff,
            label: "Offline — changes will sync",
            detail:
              "You're offline. Your progress is kept here and syncs when you're back. Click to retry now.",
            tone: "warn",
            actionable: true,
          }
        : {
            icon: CloudAlert,
            label: "Sync delayed — retrying",
            detail:
              "The server didn't take the last save. It retries automatically; click to retry now.",
            tone: "warn",
            actionable: true,
          };
    case "error":
      if (sync.failure === "terms") {
        return {
          icon: CloudAlert,
          label: "Terms updated — not syncing",
          detail:
            "We've updated our Terms. Reload the page to review them and keep saving your progress.",
          tone: "warn",
          actionable: false,
        };
      }
      return {
        icon: CloudAlert,
        label: sync.failure === "unauthorized" ? "Signed out — not syncing" : "Couldn't save",
        detail:
          sync.failure === "unauthorized"
            ? "Your session ended. Sign in again to keep syncing."
            : "The server refused the last save. Click to try again.",
        tone: "warn",
        actionable: sync.failure !== "unauthorized",
      };
    default:
      return {
        icon: CloudCheck,
        label: "Saved",
        detail: "Your progress is saved to your account and syncs across your devices.",
        tone: "quiet",
        actionable: false,
      };
  }
}

/**
 * Small "Saved / Saving… / Offline" pill for signed-in learners. Guests have
 * nothing to sync, so it renders nothing for them.
 */
export function SyncStatus({ className }: { className?: string }) {
  const { sync, mode } = useProgress();
  if (mode !== "account" || !sync || sync.phase !== "ready") return null;
  const { icon: Icon, label, detail, tone, actionable } = present(sync);

  const body = (
    <>
      <Icon
        size={14}
        className={cn("shrink-0", tone === "busy" && "animate-spin")}
        aria-hidden="true"
      />
      {/* Icon only on phones; the label stays for screen readers. */}
      <span className="sr-only md:not-sr-only">{label}</span>
    </>
  );
  const classes = cn(
    "inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-colors md:w-auto md:px-3",
    tone === "warn" ? "bg-[var(--coral)]/[0.12] text-[var(--coral)]" : "text-[var(--muted)]",
    className,
  );

  return (
    <>
      {/* Only problems are announced; "Saving… / Saved" on every move would be noise. */}
      <span className="sr-only" role="status" aria-live="polite">
        {tone === "warn" ? label : ""}
      </span>
      {actionable ? (
        <button
          type="button"
          className={cn(classes, "cursor-pointer hover:bg-[var(--coral)]/[0.18]")}
          title={detail}
          onClick={sync.retry}
        >
          {body}
        </button>
      ) : (
        <span className={classes} title={detail}>
          {body}
        </span>
      )}
    </>
  );
}
