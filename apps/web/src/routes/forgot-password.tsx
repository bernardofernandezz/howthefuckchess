import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, KeyRound, MailCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { FocusedMessage, GateScreen } from "@/components/account/screens";
import { Field } from "@/components/field";
import { authErrorMessage, EMAIL_MAX_LENGTH, NETWORK_ERROR } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { RESET_LINK_MINUTES } from "@/lib/legal";
import { safeRedirect } from "@/lib/redirect";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Reset your password · howthefuckchess" }] }),
  validateSearch: (search: Record<string, unknown>) => safeRedirect(search.redirect),
  component: ForgotPassword,
});

function ForgotPassword() {
  const search = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setBusy(true);
    try {
      const { error } = await authClient.requestPasswordReset({ email });
      if (error) {
        // Whichever limit on this request was reached, it lasts for the day.
        const message = authErrorMessage(
          error.status === 429 ? { ...error, code: "TOO_MANY_RESET_REQUESTS" } : error,
        );
        toast.error(message.title, { description: message.description });
        return;
      }
      setSentTo(email);
    } catch {
      toast.error(NETWORK_ERROR.title, { description: NETWORK_ERROR.description });
    } finally {
      setBusy(false);
    }
  };

  if (sentTo !== null) return <CheckYourEmail email={sentTo} onRetry={() => setSentTo(null)} />;

  return (
    <GateScreen
      icon={KeyRound}
      title="Forgot your password?"
      actions={
        <>
          <form onSubmit={submit} className="surface-raised flex flex-col gap-4 p-5 md:p-6">
            <Field
              label="Email"
              name="email"
              type="email"
              required
              maxLength={EMAIL_MAX_LENGTH}
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              disabled={busy}
            />
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? "One moment…" : "Email me a link"} <ArrowRight size={16} />
            </button>
          </form>
          <Link
            to="/welcome"
            search={{ ...search, mode: "sign-in" }}
            className="btn btn-ghost btn-sm self-center"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      <p>Enter the email you signed up with. We'll send you a link to choose a new password.</p>
    </GateScreen>
  );
}

/** Worded as "if": the server never says whether an address has an account. */
function CheckYourEmail({ email, onRetry }: { email: string; onRetry: () => void }) {
  const search = Route.useSearch();
  return (
    <GateScreen
      icon={MailCheck}
      title="Check your email."
      actions={
        <>
          <Link
            to="/welcome"
            search={{ ...search, mode: "sign-in" }}
            className="btn btn-primary btn-lg w-full"
          >
            Back to sign in
          </Link>
          <button type="button" className="btn btn-ghost btn-sm self-center" onClick={onRetry}>
            Try another email
          </button>
        </>
      }
    >
      <FocusedMessage>
        <p>
          If there's an account for{" "}
          <strong className="break-all text-[var(--bone)]">{email}</strong>, a link to choose a new
          password is on its way. It works once, for {RESET_LINK_MINUTES} minutes.
        </p>
        <p className="mt-3">
          Nothing after a few minutes? Check your spam folder and the address above.
        </p>
      </FocusedMessage>
    </GateScreen>
  );
}
