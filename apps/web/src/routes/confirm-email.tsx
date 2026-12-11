import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle, MailCheck, RefreshCw, Unlink, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

import { useUnconfirmedEmail } from "@/components/account/confirm-email";
import { FocusedMessage, GateScreen } from "@/components/account/screens";
import { authClient, confirmEmail } from "@/lib/auth-client";
import { CONFIRM_LINK_DAYS } from "@/lib/legal";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/confirm-email")({
  head: () => ({ meta: [{ title: "Confirm your email · howthefuckchess" }] }),
  component: ConfirmEmail,
});

/**
 * The e-mailed link is /confirm-email#token=…: the fragment never reaches the
 * server or its logs. It stays in the address bar, unlike a reset link's, so
 * that reloading or coming back works: confirming twice is the same as once,
 * and the token does nothing else.
 */
function tokenFrom(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get("token") || null;
}

/** The address a link is for, as written in it. Only to choose what to say: the server decides. */
function addressIn(token: string): string | null {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
    const { email } = JSON.parse(new TextDecoder().decode(bytes)) as { email?: unknown };
    return typeof email === "string" ? email : null;
  } catch {
    return null;
  }
}

type Outcome = "confirming" | "confirmed" | "refused" | "unreachable";

async function confirm(token: string): Promise<Outcome> {
  try {
    const { error } = await confirmEmail(token);
    if (error) return error.code === "INVALID_TOKEN" ? "refused" : "unreachable";
  } catch {
    return "unreachable";
  }
  // If this browser is signed in, its session has the old answer.
  authClient.$store.notify("$sessionSignal");
  return "confirmed";
}

function ConfirmEmail() {
  const token = tokenFrom(useLocation({ select: (location) => location.hash }));
  // A new link opened in the same tab starts over.
  return token ? <FromLink key={token} token={token} /> : <NoLink />;
}

function FromLink({ token }: { token: string }) {
  const [outcome, setOutcome] = useState<Outcome>("confirming");
  const [attempt, setAttempt] = useState(0);
  const address = addressIn(token);

  useEffect(() => {
    let current = true;
    setOutcome("confirming");
    void confirm(token).then((result) => current && setOutcome(result));
    return () => {
      current = false;
    };
  }, [attempt, token]);

  switch (outcome) {
    case "confirming":
      return <Confirming />;
    case "confirmed":
      return <Confirmed address={address} />;
    case "refused":
      return <DeadLink address={address} />;
    case "unreachable":
      return (
        <GateScreen
          icon={WifiOff}
          title="We couldn't confirm it yet."
          actions={
            <button
              type="button"
              className="btn btn-primary btn-lg w-full"
              onClick={() => setAttempt((count) => count + 1)}
            >
              <RefreshCw size={16} /> Try again
            </button>
          }
        >
          <FocusedMessage>
            <p>
              We couldn't confirm your email because the server didn't answer as expected. Check
              your connection and try again in a moment.
            </p>
          </FocusedMessage>
        </GateScreen>
      );
  }
}

function ContinueLink() {
  return (
    <Link to="/" className="btn btn-primary btn-lg w-full">
      Continue <ArrowRight size={16} />
    </Link>
  );
}

function Address({ children }: { children: string }) {
  return <strong className="break-all text-[var(--bone)]">{children}</strong>;
}

function Confirming() {
  return (
    <GateScreen icon={LoaderCircle} title="Confirming your email…" actions={null}>
      <p role="status">This only takes a moment.</p>
    </GateScreen>
  );
}

function Confirmed({ address }: { address: string | null }) {
  return (
    <GateScreen icon={MailCheck} title="Your email is confirmed." actions={<ContinueLink />}>
      <FocusedMessage>
        <p>
          {address ? <Address>{address}</Address> : "Your email"} is confirmed. You won't need to do
          this again.
        </p>
      </FocusedMessage>
    </GateScreen>
  );
}

/** Expired, cut short when copied, or of an account that no longer exists. */
function DeadLink({ address }: { address: string | null }) {
  const { mode } = useProgress();
  const { data: session } = authClient.useSession();
  const unconfirmed = useUnconfirmedEmail();

  if (mode === "pending") return <Confirming />;
  // An old link, opened after a newer one did the job.
  if (mode === "account" && session?.user.emailVerified && session.user.email === address) {
    return <Confirmed address={address} />;
  }
  // The link may be for another account than the one signed in here.
  const resend = unconfirmed && (!address || address === unconfirmed.email) ? unconfirmed : null;

  return (
    <GateScreen
      icon={Unlink}
      title="This link doesn't work."
      actions={
        <>
          {resend && (
            <button
              type="button"
              className="btn btn-outline btn-lg w-full"
              onClick={() => void resend.resend()}
              disabled={resend.sending}
            >
              {resend.sending ? "Sending…" : "Email me a new link"}
            </button>
          )}
          <ContinueLink />
        </>
      }
    >
      <FocusedMessage>
        {resend ? (
          <p>
            This confirmation link is incomplete or over {CONFIRM_LINK_DAYS} days old. We can email
            a new one to <Address>{resend.email}</Address>. Your account works as usual meanwhile.
          </p>
        ) : (
          <p>
            This confirmation link is incomplete, over {CONFIRM_LINK_DAYS} days old, or for an
            account that no longer exists. If your address still needs confirming, you'll see a
            reminder when you sign in, and can get a new link there.
          </p>
        )}
      </FocusedMessage>
    </GateScreen>
  );
}

/** The page opened by itself, without what the link carries. */
function NoLink() {
  return (
    <GateScreen icon={MailCheck} title="Confirm your email." actions={<ContinueLink />}>
      <p>Open this page from the link in the email we sent you.</p>
    </GateScreen>
  );
}
