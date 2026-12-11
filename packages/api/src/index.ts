import { ORPCError, os } from "@orpc/server";

import type { Context } from "./context";
import { LEGAL_VERSION } from "./legal";

export const o = os.$context<Context>();

export const publicProcedure = o;

const requireAuth = o.middleware(async ({ context, next }) => {
  if (!context.session?.user) {
    throw new ORPCError("UNAUTHORIZED");
  }
  return next({
    context: {
      session: context.session,
    },
  });
});

/** Signed in. Enough to read and export one's own data, even before accepting new Terms. */
export const protectedProcedure = publicProcedure.use(requireAuth);

/**
 * The Terms say the account can only be used after accepting their current
 * version. The web app asks on its own; this makes the API hold to it too.
 */
const requireCurrentTerms = o
  .$context<Context & { session: NonNullable<Context["session"]> }>()
  .middleware(async ({ context, next }) => {
    if (context.session.user.termsVersion !== LEGAL_VERSION) {
      throw new ORPCError("TERMS_NOT_ACCEPTED", {
        status: 403,
        message: "Accept the current Terms of Use and Privacy Policy to continue.",
      });
    }
    return next();
  });

/** Signed in and up to date with the Terms: required for anything that changes data. */
export const termsAcceptedProcedure = protectedProcedure.use(requireCurrentTerms);
