import { LEGAL_VERSION } from "@howthefuckchess/api/legal";
import { createAuth } from "@howthefuckchess/auth";
import { createDb } from "@howthefuckchess/db";
import { waitUntil } from "@vercel/functions";

import { allowedOrigins } from "./config";
import { createAccountEmails } from "./email";
import { ENV } from "./env.server";
import { authLog } from "./log";

const pending = new Set<Promise<unknown>>();

/** Work that outlives its response (e-mails). The promise must not reject. */
function runInBackground(work: Promise<unknown>): void {
  pending.add(work);
  void work.finally(() => pending.delete(work));
  // Keeps a Vercel function running until then; does nothing elsewhere.
  waitUntil(work);
}

/** Resolves when no background work is left, for a clean shutdown. */
export async function backgroundWorkDone(): Promise<void> {
  while (pending.size > 0) await Promise.allSettled(pending);
}

export const db = createDb(ENV);
const emails = createAccountEmails();
export const canSendEmail = emails !== null;
export const auth = createAuth(ENV, db, {
  trustedOrigins: allowedOrigins,
  legalVersion: LEGAL_VERSION,
  rateLimit: ENV.RATE_LIMIT_ENABLED,
  log: authLog,
  emails,
  runInBackground,
});
