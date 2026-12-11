import { Toaster } from "@howthefuckchess/ui/components/sonner";
import {
  createRootRouteWithContext,
  HeadContent,
  Navigate,
  Outlet,
  useMatches,
  useRouter,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import {
  ProgressLoadErrorScreen,
  ServerUnreachableScreen,
  TermsUpdateScreen,
} from "@/components/account/screens";
import { CookieNotice } from "@/components/legal";
import Loader from "@/components/loader";
import { authClient } from "@/lib/auth-client";
import { LEGAL_VERSION } from "@/lib/legal";
import { ProgressProvider, useProgress } from "@/lib/progress";

import "../index.css";

export interface RouterAppContext {}

export const Route = createRootRouteWithContext<RouterAppContext>()({
  component: RootComponent,
  head: () => ({
    meta: [
      { title: "howthefuckchess · learn chess properly" },
      {
        name: "description",
        content:
          "Learn chess with a guided path, daily puzzles, classic games, bots and a curated library of the best books and resources.",
      },
      { name: "theme-color", content: "#090a07" },
    ],
    links: [{ rel: "icon", href: "/favicon.ico" }],
  }),
});

function RootComponent() {
  return (
    <ProgressProvider>
      <HeadContent />
      <CookieNotice />
      <AccessGate>
        <Outlet />
      </AccessGate>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: "#171a11",
            border: "1px solid rgba(236,240,222,0.14)",
            color: "#f2eee1",
            fontFamily: "inherit",
          },
          // Sonner's own color is made for light toasts: unreadable on this one.
          descriptionClassName: "!text-[var(--bone-dim)]",
        }}
      />
    </ProgressProvider>
  );
}

/** Pages anyone can open: signing in, the pages e-mailed links open, and the legal documents (linked from the sign-up form). */
const PUBLIC_ROUTES: ReadonlySet<string> = new Set([
  "/welcome",
  "/forgot-password",
  "/reset-password",
  "/confirm-email",
  "/privacy",
  "/terms",
  "/cookies",
]);

/**
 * Everything else needs an account (with its progress loaded and the
 * current Terms accepted) or an explicit "continue as guest".
 */
function AccessGate({ children }: { children: ReactNode }) {
  const { mode, sync } = useProgress();
  const session = authClient.useSession();
  const { stringifySearch } = useRouter().options;
  // Decide on the matches <Outlet> is rendering, not on the location: while a
  // navigation is pending the location is already the destination, but the
  // outlet still shows the page being left. Trusting it let a gated page
  // render (and redirect) during the trip to /welcome, in an endless loop.
  const publicPage = useMatches({
    select: (matches) => matches.some((match) => PUBLIC_ROUTES.has(match.routeId)),
  });
  const href = useMatches({
    select: (matches) => {
      const page = matches.at(-1);
      return page ? page.pathname + stringifySearch(page.search) : "/";
    },
  });

  if (publicPage) return children;

  switch (mode) {
    case "guest":
      return children;
    case "account": {
      const termsVersion = session.data?.user.termsVersion ?? null;
      if (termsVersion !== LEGAL_VERSION) return <TermsUpdateScreen firstTime={termsVersion === null} />;
      if (!sync || sync.phase === "loading") return <Loader />;
      if (sync.phase === "failed") return <ProgressLoadErrorScreen sync={sync} />;
      return children;
    }
    case "pending":
      return <Loader />;
    default:
      // Not signed in (401) goes to /welcome; anything else means we couldn't tell.
      if (session.error && session.error.status !== 401) return <ServerUnreachableScreen />;
      return <Navigate to="/welcome" search={{ redirect: href }} replace />;
  }
}
