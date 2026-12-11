import type { Context as ApiContext } from "@howthefuckchess/api/context";

import { auth, canSendEmail, db } from "./services";

export async function createContext(headers: Headers): Promise<ApiContext> {
  const session = await auth.api.getSession({ headers });
  return {
    db,
    canSendEmail,
    session,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
