import { createFileRoute, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { ArrowRight, KeyRound, Unlink } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PasswordField } from "@/components/account/password-field";
import { FocusedMessage, GateScreen } from "@/components/account/screens";
import { LegalLinks } from "@/components/legal";
import {
  authErrorMessage,
  NETWORK_ERROR,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { RESET_LINK_MINUTES } from "@/lib/legal";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Choose a new password · howthefuckchess" }] }),
  component: ResetPassword,
});

/** The e-mailed link is /reset-password#token=…: the fragment never reaches the server or its logs. */
function tokenFrom(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get("token") || null;
}

/** Survives leaving the page and coming back in this tab, since the URL no longer has it. */
let linkToken: string | null = null;

function ResetPassword() {
  const { mode, flush, endSession } = useProgress();
  const navigate = useNavigate();
  const hash = useLocation({ select: (location) => location.hash });
  const [token, setToken] = useState(() => tokenFrom(hash) ?? linkToken);
  const [rejected, setRejected] = useState(false);
  // A try whose answer never came may have changed the password, and used the link.
  const [unanswered, setUnanswered] = useState(false);
  const [busy, setBusy] = useState(false);

  // Keep the token in memory only: out of the address bar, the history and screenshots.
  useEffect(() => {
    const fromLink = tokenFrom(hash);
    if (!fromLink) return;
    linkToken = fromLink;
    setToken(fromLink);
    setRejected(false);
    setUnanswered(false);
    void navigate({ to: "/reset-password", hash: "", replace: true });
  }, [hash, navigate]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    const newPassword = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    try {
      // A new password ends every session, this one included: save its progress first.
      if (mode === "account" && !(await flush())) {
        toast.error("Your latest progress isn't saved yet", {
          description:
            "Check your connection and try again. Changing your password now would lose it.",
        });
        return;
      }
      const { error } = await authClient.resetPassword({ newPassword, token });
      if (error) {
        if (error.code === "INVALID_TOKEN" || error.code === "USER_NOT_FOUND") {
          linkToken = null;
          setToken(null);
          setRejected(true);
          return;
        }
        const message = authErrorMessage(error);
        toast.error(message.title, { description: message.description });
        return;
      }
    } catch {
      setUnanswered(true);
      toast.error(NETWORK_ERROR.title, { description: NETWORK_ERROR.description });
      return;
    } finally {
      setBusy(false);
    }
    linkToken = null;
    if (mode === "account") {
      // The link may be for another account than the one signed in here, whose
      // session is then still valid. Already ended otherwise, so a failure is fine.
      await authClient.signOut().catch(() => null);
      endSession();
    }
    toast.success("Password changed", { description: "Sign in with your new password." });
    void navigate({ to: "/welcome", search: { mode: "sign-in" }, replace: true });
  };

  if (rejected && unanswered) {
    return (
      <GateScreen
        icon={KeyRound}
        title="Your password may already be changed."
        actions={
          <>
            <Link
              to="/welcome"
              search={{ mode: "sign-in" }}
              className="btn btn-primary btn-lg w-full"
            >
              Sign in
            </Link>
            <Link to="/forgot-password" className="btn btn-ghost btn-sm self-center">
              Get a new link
            </Link>
          </>
        }
      >
        <FocusedMessage>
          <p>
            The connection dropped the first time, and the link has been used since. Try signing in
            with the new password. If it doesn't work, get a new link.
          </p>
        </FocusedMessage>
      </GateScreen>
    );
  }

  if (!token) {
    const explanation = (
      <p>
        Reset links work once and expire after {RESET_LINK_MINUTES} minutes. If you just opened
        yours, open it again from the email, or get a new one.
      </p>
    );
    return (
      <GateScreen
        icon={Unlink}
        title="This link doesn't work anymore."
        actions={
          <>
            <Link to="/forgot-password" className="btn btn-primary btn-lg w-full">
              Get a new link
            </Link>
            <Link
              to="/welcome"
              search={{ mode: "sign-in" }}
              className="btn btn-ghost btn-sm self-center"
            >
              Back to sign in
            </Link>
          </>
        }
      >
        {rejected ? <FocusedMessage>{explanation}</FocusedMessage> : explanation}
      </GateScreen>
    );
  }

  return (
    <GateScreen
      footer={<LegalLinks newTab />}
      icon={KeyRound}
      title="Choose a new password."
      actions={
        <form onSubmit={submit} className="surface-raised flex flex-col gap-4 p-5 md:p-6">
          <PasswordField
            label="New password"
            name="password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={PASSWORD_MAX_LENGTH}
            autoComplete="new-password"
            hint={`At least ${PASSWORD_MIN_LENGTH} characters. A short phrase is easy to remember.`}
            disabled={busy}
          />
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
            {busy ? "One moment…" : "Change password"} <ArrowRight size={16} />
          </button>
        </form>
      }
    >
      <p>For your security, this signs you out on every device. Your progress is safe.</p>
    </GateScreen>
  );
}
