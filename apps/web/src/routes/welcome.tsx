import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PasswordField } from "@/components/account/password-field";
import { PieceGlyph } from "@/components/chess/piece-glyph";
import { Field } from "@/components/field";
import { LegalLinks, TermsConsent } from "@/components/legal";
import {
  authErrorMessage,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NETWORK_ERROR,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { LEGAL_VERSION } from "@/lib/legal";
import { useProgress } from "@/lib/progress";
import { safeRedirect } from "@/lib/redirect";

export const Route = createFileRoute("/welcome")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string; mode?: "sign-in" } => ({
    ...safeRedirect(search.redirect),
    ...(search.mode === "sign-in" ? { mode: "sign-in" } : {}),
  }),
  component: Welcome,
});

function Welcome() {
  const { access, mode: progressMode, setAccess } = useProgress();
  const search = Route.useSearch();
  const target = search.redirect ?? "/";
  const navigate = useNavigate();
  // In the URL, so going back from another page returns to the same form.
  const mode = search.mode ?? "sign-up";
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const signedIn = progressMode === "account";
  /** Sign-up whose answer never came: the account may exist already. */
  const unansweredSignUp = useRef<string | null>(null);

  // Signing in or up refreshes the session, which lands here and moves on.
  useEffect(() => {
    if (signedIn) void navigate({ href: target, replace: true });
  }, [signedIn, navigate, target]);
  if (signedIn) return null;

  const signingUp = mode === "sign-up";

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (signingUp && !accepted) return;
    setBusy(true);
    try {
      let { error } = signingUp
        ? await authClient.signUp.email({
            name: String(form.get("name") ?? "").trim(),
            email,
            password,
            termsVersion: LEGAL_VERSION,
          })
        : await authClient.signIn.email({ email, password });
      if (error?.code?.startsWith("USER_ALREADY_EXISTS") && unansweredSignUp.current === email) {
        // The first try did create it: sign in with what was just typed instead.
        const signIn = await authClient.signIn.email({ email, password });
        if (!signIn.error) error = null;
      }
      if (error) {
        const message = authErrorMessage(error);
        toast.error(message.title, { description: message.description });
      }
      // On success the session updates and the effect above moves on; any
      // guest progress in this browser is then added to the account.
    } catch {
      if (signingUp) unansweredSignUp.current = email;
      toast.error(NETWORK_ERROR.title, {
        description: "Try again, or continue as a guest for now.",
      });
    } finally {
      setBusy(false);
    }
  };

  const asGuest = () => {
    setAccess("guest");
    void navigate({ href: target, replace: true });
  };

  const switchMode = () => {
    setAccepted(false);
    void navigate({
      to: "/welcome",
      search: { ...safeRedirect(search.redirect), ...(signingUp ? { mode: "sign-in" } : {}) },
      replace: true,
    });
  };

  return (
    <div className="app-ground min-h-svh">
      <div className="mx-auto flex min-h-svh max-w-[520px] flex-col px-4 py-5 md:px-8">
        <header className="flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--signal)]">
              <PieceGlyph type="n" color="b" className="h-6 w-6" />
            </span>
            <span className="brand-lockup">
              howthefuck<em>chess</em>
            </span>
          </span>
          {access === "guest" && (
            <Link to="/" className="btn btn-ghost btn-sm">
              Cancel
            </Link>
          )}
        </header>

        <main className="flex flex-1 flex-col justify-center py-8">
          <h1 className="display text-[clamp(2.1rem,5vw,3rem)] text-[var(--bone)]">
            {signingUp ? "Create your account." : "Welcome back."}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">
            {signingUp
              ? "Free. Your progress is saved to your account and syncs across your devices."
              : "Sign in to pick up where you left off, on any device."}
          </p>

          <form onSubmit={submit} className="surface-raised mt-6 flex flex-col gap-4 p-5 md:p-6">
            {signingUp && (
              <Field
                label="Name"
                name="name"
                required
                maxLength={NAME_MAX_LENGTH}
                autoComplete="name"
                disabled={busy}
              />
            )}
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
            <PasswordField
              // Remount when switching modes so the browser offers the right autofill.
              key={mode}
              label="Password"
              name="password"
              required
              minLength={signingUp ? PASSWORD_MIN_LENGTH : undefined}
              maxLength={PASSWORD_MAX_LENGTH}
              autoComplete={signingUp ? "new-password" : "current-password"}
              hint={
                signingUp
                  ? `At least ${PASSWORD_MIN_LENGTH} characters. A short phrase is easy to remember.`
                  : undefined
              }
              disabled={busy}
            />
            {!signingUp && (
              <Link
                to="/forgot-password"
                search={safeRedirect(search.redirect)}
                className="label -mt-1 self-end underline underline-offset-2 hover:text-[var(--bone)]"
              >
                Forgot your password?
              </Link>
            )}
            {signingUp && (
              <TermsConsent checked={accepted} onChange={setAccepted} disabled={busy} />
            )}
            <button
              type="submit"
              className="btn btn-primary btn-lg mt-1"
              disabled={busy || (signingUp && !accepted)}
            >
              {busy ? "One moment…" : signingUp ? "Create account" : "Sign in"}{" "}
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm self-center"
              onClick={switchMode}
              disabled={busy}
            >
              {signingUp ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
          </form>

          {access !== "guest" && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <button type="button" className="btn btn-outline btn-lg w-full" onClick={asGuest}>
                <UserRound size={16} /> Continue as guest
              </button>
              <p className="label text-center">
                Guest progress stays in this browser only. Create an account later and it comes with
                you.
              </p>
            </div>
          )}
        </main>

        <footer className="flex justify-center pb-2">
          <LegalLinks newTab className="justify-center" />
        </footer>
      </div>
    </div>
  );
}
