import { cn } from "@howthefuckchess/ui/lib/utils";
import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import {
  Compass,
  House,
  RefreshCw,
  ServerCrash,
  TriangleAlert,
  UserRound,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { PieceGlyph } from "@/components/chess/piece-glyph";
import { LegalLinks, TermsConsent } from "@/components/legal";
import { authErrorMessage, NETWORK_ERROR } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { LEGAL_VERSION } from "@/lib/legal";
import { useProgress, type ProgressSyncState } from "@/lib/progress";

import { ExportDataButton } from "./account-privacy";
import { DeleteAccountButton } from "./delete-account-dialog";

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--signal)]">
        <PieceGlyph type="n" color="b" className="h-6 w-6" />
      </span>
      <span className="brand-lockup">
        howthefuck<em>chess</em>
      </span>
    </span>
  );
}

/** Full-page message in the app's style, for when the app itself can't be shown. */
export function GateScreen({
  icon: Icon,
  title,
  children,
  actions,
  footer,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="app-ground min-h-svh">
      <div className="mx-auto flex min-h-svh max-w-[520px] flex-col px-4 py-5 md:px-8">
        <header>
          <Brand />
        </header>
        <main className="flex flex-1 flex-col justify-center py-8">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--bone-dim)]">
            <Icon size={19} aria-hidden="true" />
          </span>
          <h1 className="display mt-5 text-[clamp(1.9rem,5vw,2.6rem)] text-[var(--bone)]">
            {title}
          </h1>
          <div className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">{children}</div>
          <div className="mt-6 flex flex-col gap-2.5">{actions}</div>
        </main>
        <footer className="flex justify-center pb-2">{footer ?? <LegalLinks />}</footer>
      </div>
    </div>
  );
}

/**
 * Outcome that replaced a form. The form had the focus: moving it here lets
 * screen readers announce the outcome and keyboard users carry on from it.
 */
export function FocusedMessage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}

/** Message block that fits inside a layout (route errors render within the app shell). */
function InlineScreen({
  icon: Icon,
  title,
  children,
  actions,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[60svh] w-full max-w-[560px] flex-col justify-center px-4 py-10 md:px-7">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--bone-dim)]">
        <Icon size={19} aria-hidden="true" />
      </span>
      <h1 className="display mt-5 text-[clamp(1.7rem,4vw,2.3rem)] text-[var(--bone)]">{title}</h1>
      <div className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">{children}</div>
      <div className="mt-6 flex flex-wrap gap-2.5">{actions}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Access gate states                                                  */
/* ------------------------------------------------------------------ */

/** The session check failed for a reason other than "not signed in". */
export function ServerUnreachableScreen() {
  const { setAccess } = useProgress();
  const session = authClient.useSession();
  return (
    <GateScreen
      icon={WifiOff}
      title="Can't reach the server."
      actions={
        <>
          <button
            type="button"
            className="btn btn-primary btn-lg w-full"
            onClick={() => void session.refetch()}
            disabled={session.isRefetching}
          >
            <RefreshCw size={16} className={cn(session.isRefetching && "animate-spin")} />
            {session.isRefetching ? "Trying…" : "Try again"}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-lg w-full"
            onClick={() => setAccess("guest")}
          >
            <UserRound size={16} /> Continue as guest
          </button>
          <p className="label text-center">
            Guest progress stays in this browser only. Sign in later and it's added to your account.
          </p>
        </>
      }
    >
      <p>
        We couldn't check whether you're signed in. You may be offline, or we're having trouble on
        our side.
      </p>
    </GateScreen>
  );
}

/** Signed in, but the account's progress couldn't be loaded. */
export function ProgressLoadErrorScreen({ sync }: { sync: ProgressSyncState }) {
  const { signOut } = useProgress();
  const offline = sync.loadFailure === "network";
  return (
    <GateScreen
      icon={offline ? WifiOff : ServerCrash}
      title={offline ? "You're offline." : "Couldn't load your progress."}
      actions={
        <>
          <button type="button" className="btn btn-primary btn-lg w-full" onClick={sync.retry}>
            <RefreshCw size={16} /> Try again
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm self-center"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </>
      }
    >
      <p>
        {offline
          ? "Your progress lives in your account, so we need a connection to load it. Reconnect and try again."
          : "Something went wrong on our side. Your progress is safe; try again in a moment."}
      </p>
    </GateScreen>
  );
}

/** The legal documents changed since this account accepted them (or it never did). */
export function TermsUpdateScreen({ firstTime }: { firstTime: boolean }) {
  const { signOut } = useProgress();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const accept = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accepted) return;
    setBusy(true);
    try {
      const { error } = await authClient.updateUser({ termsVersion: LEGAL_VERSION });
      if (error) {
        const message = authErrorMessage(error);
        toast.error(message.title, { description: message.description });
        return;
      }
      authClient.$store.notify("$sessionSignal");
    } catch {
      toast.error(NETWORK_ERROR.title, { description: NETWORK_ERROR.description });
    } finally {
      setBusy(false);
    }
  };

  const secondary = "btn btn-ghost btn-sm";
  return (
    <GateScreen
      icon={TriangleAlert}
      title={firstTime ? "Please review our Terms." : "We've updated our Terms."}
      actions={
        <form onSubmit={accept} className="surface-raised flex flex-col gap-4 p-5 md:p-6">
          <TermsConsent checked={accepted} onChange={setAccepted} disabled={busy} />
          <button type="submit" className="btn btn-primary btn-lg" disabled={!accepted || busy}>
            {busy ? "One moment…" : "Accept and continue"}
          </button>
        </form>
      }
      footer={
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap justify-center gap-1">
            <button type="button" className={secondary} onClick={() => void signOut()}>
              Sign out
            </button>
            <ExportDataButton className={secondary} />
            <DeleteAccountButton className={cn(secondary, "text-[var(--coral)]")} />
          </div>
          <LegalLinks newTab />
        </div>
      }
    >
      <p>
        To keep using your account, read and accept the current Terms of Use and Privacy Policy
        (version {LEGAL_VERSION}). If you don't agree, you can export your data or delete your
        account below.
      </p>
    </GateScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Router fallbacks                                                    */
/* ------------------------------------------------------------------ */

/** After a deploy, lazy route chunks from the old build no longer exist: only a reload helps. */
function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Failed to fetch dynamically/i.test(
    message,
  );
}

/** Default error component: friendly copy, Retry and Home; details only in development. */
export function RouteErrorScreen({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const stale = isStaleChunkError(error);

  const retry = () => {
    if (stale) {
      window.location.reload();
      return;
    }
    reset();
    void router.invalidate();
  };

  return (
    <InlineScreen
      icon={TriangleAlert}
      title={stale ? "A new version is available." : "Something went wrong."}
      actions={
        <>
          <button type="button" className="btn btn-primary" onClick={retry}>
            <RefreshCw size={15} /> {stale ? "Reload" : "Try again"}
          </button>
          <a href="/" className="btn btn-outline">
            <House size={15} /> Home
          </a>
        </>
      }
    >
      <p>
        {stale
          ? "The app was updated while you had it open. Reload to get the latest version."
          : "This page hit an unexpected problem. Your progress is safe. Try again, or head home."}
      </p>
      {import.meta.env.DEV && error instanceof Error && (
        <details className="mt-4 rounded-[var(--radius-tile)] bg-[var(--surface-2)] p-3 text-[12px]">
          <summary className="cursor-pointer text-[var(--bone-dim)]">{error.message}</summary>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[var(--muted)]">
            {error.stack}
          </pre>
        </details>
      )}
    </InlineScreen>
  );
}

/** Default not-found component. */
export function NotFoundScreen() {
  return (
    <InlineScreen
      icon={Compass}
      title="Nothing on this square."
      actions={
        <>
          <Link to="/" className="btn btn-primary">
            <House size={15} /> Home
          </Link>
          <button type="button" className="btn btn-outline" onClick={() => window.history.back()}>
            Go back
          </button>
        </>
      }
    >
      <p>The page you're looking for doesn't exist or has moved.</p>
    </InlineScreen>
  );
}
