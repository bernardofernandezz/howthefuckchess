import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PieceGlyph } from "@/components/chess/piece-glyph";
import { authClient } from "@/lib/auth-client";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/welcome")({
  // Only same-site paths, so the link can't bounce people to another site.
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const target = search.redirect;
    return typeof target === "string" && target.startsWith("/") && !target.startsWith("//") ? { redirect: target } : {};
  },
  component: Welcome,
});

type Mode = "sign-up" | "sign-in";

function Welcome() {
  const { state, setAccess } = useProgress();
  const target = Route.useSearch().redirect ?? "/";
  const { data: session } = authClient.useSession();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-up");
  const [busy, setBusy] = useState(false);

  // Signing in or up refreshes the session, which lands here and moves on.
  useEffect(() => {
    if (session) void navigate({ href: target, replace: true });
  }, [session, navigate, target]);
  if (session) return null;

  const signingUp = mode === "sign-up";

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setBusy(true);
    try {
      const { error } = signingUp
        ? await authClient.signUp.email({ name: String(form.get("name")).trim(), email, password })
        : await authClient.signIn.email({ email, password });
      if (error) {
        toast.error(error.message || error.statusText);
        return;
      }
      setAccess("account");
    } catch {
      toast.error("Can't reach the server", { description: "Try again, or continue as a guest for now." });
    } finally {
      setBusy(false);
    }
  };

  const asGuest = () => {
    setAccess("guest");
    void navigate({ href: target, replace: true });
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
          {state.access === "guest" && (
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
            {signingUp ? "Free. Takes a few seconds." : "Sign in to pick up where you left off."}
          </p>

          <form onSubmit={submit} className="surface-raised mt-6 flex flex-col gap-3 p-5 md:p-6">
            {signingUp && (
              <input name="name" required autoComplete="name" placeholder="Your name" aria-label="Name" className="field" />
            )}
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="Email"
              aria-label="Email"
              className="field"
            />
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete={signingUp ? "new-password" : "current-password"}
              placeholder={signingUp ? "Password (8+ characters)" : "Password"}
              aria-label="Password"
              className="field"
            />
            <button type="submit" className="btn btn-primary btn-lg mt-1" disabled={busy}>
              {busy ? "One moment…" : signingUp ? "Create account" : "Sign in"} <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm self-center"
              onClick={() => setMode(signingUp ? "sign-in" : "sign-up")}
            >
              {signingUp ? "Already have an account? Sign in" : "New here? Create an account"}
            </button>
          </form>

          {state.access !== "guest" && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <button type="button" className="btn btn-outline btn-lg w-full" onClick={asGuest}>
                <UserRound size={16} /> Continue as guest
              </button>
              <p className="label text-center">Progress stays in this browser only.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
