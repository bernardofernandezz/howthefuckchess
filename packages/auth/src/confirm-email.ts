/**
 * POST /confirm-email: the web app's confirmation page sends the link's token
 * here. Better-Auth's own /verify-email takes it in the URL, which would put
 * the token, and the address inside it, in access logs.
 *
 * Confirming again succeeds and changes nothing, so it is safe to repeat. It
 * doesn't sign anyone in: whoever opens the link may not have the password.
 */
import { APIError, BASE_ERROR_CODES } from "@better-auth/core/error";
import { createAuthEndpoint } from "better-auth/api";
import { verifyJWT } from "better-auth/crypto";
import { z } from "zod";

/** Made by Better-Auth for `sendVerificationEmail`. Anything else it signs has other fields. */
const confirmation = z.strictObject({
  email: z.string(),
  userId: z.string(),
  iat: z.number(),
  exp: z.number(),
});

export const confirmEmail = () => ({
  id: "confirm-email" as const,
  endpoints: {
    confirmEmail: createAuthEndpoint(
      "/confirm-email",
      { method: "POST", body: z.object({ token: z.string().min(1).max(2048) }) },
      async (ctx) => {
        const payload = confirmation.safeParse(await verifyJWT(ctx.body.token, ctx.context.secret));
        const { internalAdapter } = ctx.context;
        const user = payload.success && (await internalAdapter.findUserById(payload.data.userId));
        // Expired, forged, or of an account that was deleted.
        if (!user || user.email !== payload.data.email) {
          throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_TOKEN);
        }
        if (!user.emailVerified) {
          await internalAdapter.updateUser(user.id, { emailVerified: true });
        }
        return ctx.json({ status: true });
      },
    ),
  },
});
