import { Toaster } from "@howthefuckchess/ui/components/sonner";
import { createRootRouteWithContext, HeadContent, Outlet } from "@tanstack/react-router";

import { ProgressProvider } from "@/lib/progress";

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
      <Outlet />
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
