import type { RouterClient } from "@orpc/server";

import { publicProcedure } from "../index";
import { accountRouter } from "./account";
import { progressRouter } from "./progress";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => {
    return "OK";
  }),
  /** What this instance offers, for the app to leave out what it doesn't. */
  features: publicProcedure.handler(({ context }) => ({ email: context.canSendEmail })),
  progress: progressRouter,
  account: accountRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
