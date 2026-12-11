import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { ENV } from "../env";
import { resilientFetch } from "./resilient-fetch";

/**
 * Empty VITE_SERVER_URL (the default) means the API lives on this origin:
 * /api/auth is reverse-proxied next to the SPA (nginx in production, vite in dev).
 */
const baseURL = ENV.VITE_SERVER_URL?.trim().replace(/\/+$/, "") || window.location.origin;

/** Our own endpoint (packages/auth/src/confirm-email.ts): Better-Auth's client has no method for it. */
const CONFIRM_EMAIL_PATH = "/confirm-email";

export const authClient = createAuthClient({
  baseURL,
  fetchOptions: {
    customFetchImpl: (input, init) =>
      resilientFetch(input, init, {
        // Of the endpoints in use, the GETs (the session check) are the ones that
        // only read, and confirming an e-mail twice is the same as once.
        repeatable: (init?.method ?? "GET") === "GET" || String(input).endsWith(CONFIRM_EMAIL_PATH),
      }),
  },
  plugins: [
    // Mirrors user.additionalFields in packages/auth/src/index.ts.
    inferAdditionalFields({
      user: {
        termsVersion: { type: "string", required: false, input: true },
        termsAcceptedAt: { type: "date", required: false, input: false },
      },
    }),
  ],
});

/** Confirms the address an e-mailed link was sent to. Needs no session. */
export const confirmEmail = (token: string) =>
  authClient.$fetch<{ status: boolean }, { code?: string }>(CONFIRM_EMAIL_PATH, {
    method: "POST",
    body: { token },
  });
