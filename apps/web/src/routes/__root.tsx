import { Toaster } from "@howthefuckchess/ui/components/sonner";
import {
  createRootRouteWithContext,
  HeadContent,
  Navigate,
  Outlet,
  useLocation,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import Loader from "@/components/loader";
import { authClient } from "@/lib/auth-client";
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
          },
        }}
      />
    </ProgressProvider>
  );
}

/** Everything except /welcome needs an account or an explicit "continue as guest". */
function AccessGate({ children }: { children: ReactNode }) {
  const { state } = useProgress();
  const { data, error, isPending } = authClient.useSession();
  const location = useLocation();
  // An unreachable server (no 401) shouldn't lock out someone who signed in here: the app works offline.
  const offlineAccount = state.access === "account" && error && error.status !== 401;
  if (state.access === "guest" || data || offlineAccount || location.pathname === "/welcome") return children;
  if (isPending) return <Loader />;
  return <Navigate to="/welcome" search={{ redirect: location.href }} replace />;
}
