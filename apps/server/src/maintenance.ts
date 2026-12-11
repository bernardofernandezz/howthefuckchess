/**
 * Periodic data-retention job (runs in every API process; concurrent runs
 * are harmless because every statement is an idempotent DELETE):
 *
 * - rate_limit: attempt counters (client IP + path, or a keyed hash of the
 *   e-mail) once they are older than any rate-limit window.
 *   Better-Auth only prunes opportunistically, so without this job counters
 *   from one-off visitors would be kept forever.
 * - session: expired sessions (with IP address and user agent). Better-Auth
 *   only removes an expired session when its cookie is presented again.
 * - verification: expired password reset tokens (stored hashed).
 *
 * The privacy policy promises these are deleted within 48 hours of expiry
 * (apps/web/src/lib/legal.ts RATE_LIMIT_RECORD_MAX_HOURS); this job keeps it
 * to a few hours. On Vercel a daily cron calls the purge instead (vercel.ts),
 * which keeps it to about 27.
 */
import { and, lt, notLike, or, type Database } from "@howthefuckchess/db";
import { rateLimit, session, verification } from "@howthefuckchess/db/schema/auth";

import { logError } from "./log";

/**
 * Longer than the rate-limit windows in packages/auth: up to 1 hour, except
 * for e-mails (password reset and address confirmation), counted per day.
 */
export const RATE_LIMIT_RECORD_TTL_MS = 2 * 60 * 60 * 1000;
export const EMAIL_LIMIT_RECORD_TTL_MS = 25 * 60 * 60 * 1000;
export const PURGE_INTERVAL_MS = 60 * 60 * 1000;
export type PurgeResult = { rateLimits: number; sessions: number; verifications: number };

export async function purgeExpiredRecords(db: Database, now = new Date()): Promise<PurgeResult> {
  const rateLimits = await db
    .delete(rateLimit)
    .where(
      or(
        lt(rateLimit.lastRequest, now.getTime() - EMAIL_LIMIT_RECORD_TTL_MS),
        and(
          lt(rateLimit.lastRequest, now.getTime() - RATE_LIMIT_RECORD_TTL_MS),
          notLike(rateLimit.key, "%password-reset%"),
          notLike(rateLimit.key, "email-confirmation%"),
        ),
      ),
    );
  const sessions = await db.delete(session).where(lt(session.expiresAt, now));
  const verifications = await db.delete(verification).where(lt(verification.expiresAt, now));
  return {
    rateLimits: rateLimits.rowCount ?? 0,
    sessions: sessions.rowCount ?? 0,
    verifications: verifications.rowCount ?? 0,
  };
}

/**
 * Runs the purge at start-up and then every hour. The timer is unref'd so it
 * never keeps the process alive; call the returned function on shutdown.
 */
export function startRetentionJob(db: Database): () => void {
  let running: Promise<void> | null = null;
  const run = () => {
    if (running) return;
    running = purgeExpiredRecords(db)
      .then((result) => {
        const total = result.rateLimits + result.sessions + result.verifications;
        // Counts only: no keys, addresses or user ids.
        if (total > 0) {
          console.log(
            JSON.stringify({
              level: "info",
              scope: "retention",
              time: new Date().toISOString(),
              deleted: result,
            }),
          );
        }
      })
      .catch((error: unknown) => logError("retention", error))
      .finally(() => {
        running = null;
      });
  };

  run();
  const interval = setInterval(run, PURGE_INTERVAL_MS);
  interval.unref();
  return () => clearInterval(interval);
}
