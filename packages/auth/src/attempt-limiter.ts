/**
 * Limits on top of Better-Auth's per-address ones: how often something may
 * happen to one account, or to the whole site, whoever asks.
 *
 * Counts attempts in fixed windows in Better-Auth's `rate_limit` table (the
 * same retention job purges them). Keys hold a keyed hash of the subject,
 * never a readable e-mail. No window may be longer than the longest one in
 * Better-Auth's `rateLimit` settings: it prunes rows older than that.
 */
import { randomUUID } from "node:crypto";

import type { Database } from "@howthefuckchess/db";
import { rateLimit } from "@howthefuckchess/db/schema/auth";
import { eq, inArray, sql } from "drizzle-orm";

export type Limit = {
  /** What is being limited; part of the key. */
  name: string;
  /** Attempts allowed per window. */
  max: number;
  windowMs: number;
};

/** A limit applied to someone or something: an account, an account and address, a day. */
export type Allowance = { limit: Limit; subject: string };

export function createAttemptLimiter(database: Database, hash: (subject: string) => string) {
  const keyOf = ({ limit, subject }: Allowance) => `${limit.name}|${hash(subject)}`;

  /** Counts one attempt atomically. Null when it may go ahead, or the seconds to wait. */
  async function take(allowance: Allowance): Promise<number | null> {
    const { max, windowMs } = allowance.limit;
    const now = Date.now();
    const expired = sql`${rateLimit.lastRequest} <= ${now - windowMs}`;
    const key = keyOf(allowance);
    // A refused attempt changes nothing, so a refund always undoes one that went ahead.
    const [taken] = await database
      .insert(rateLimit)
      .values({ id: randomUUID(), key, count: 1, lastRequest: now })
      .onConflictDoUpdate({
        target: rateLimit.key,
        set: {
          count: sql`case when ${expired} then 1 else ${rateLimit.count} + 1 end`,
          lastRequest: sql`case when ${expired} then ${now} else ${rateLimit.lastRequest} end`,
        },
        setWhere: sql`${expired} or ${rateLimit.count} < ${max}`,
      })
      .returning({ key: rateLimit.key });
    if (taken) return null;
    const [row] = await database
      .select({ lastRequest: rateLimit.lastRequest })
      .from(rateLimit)
      .where(eq(rateLimit.key, key));
    return Math.max(1, Math.ceil(((row?.lastRequest ?? now) + windowMs - now) / 1000));
  }

  async function refund(allowances: readonly Allowance[]): Promise<void> {
    if (allowances.length === 0) return;
    await database
      .update(rateLimit)
      .set({ count: sql`greatest(${rateLimit.count} - 1, 0)` })
      .where(inArray(rateLimit.key, allowances.map(keyOf)));
  }

  return {
    /**
     * Counts an attempt against every allowance, or against none when one of
     * them is used up: returns null when it may go ahead, or the seconds to wait.
     */
    async consume(allowances: readonly Allowance[]): Promise<number | null> {
      for (const [index, allowance] of allowances.entries()) {
        const retryAfter = await take(allowance);
        if (retryAfter === null) continue;
        await refund(allowances.slice(0, index));
        return retryAfter;
      }
      return null;
    },

    /** Gives one attempt back, when it came to nothing through no fault of the person. */
    refund,

    /** Whether the next attempt would be refused. Counts nothing. */
    async isUsedUp(allowance: Allowance): Promise<boolean> {
      const [row] = await database
        .select({ count: rateLimit.count, lastRequest: rateLimit.lastRequest })
        .from(rateLimit)
        .where(eq(rateLimit.key, keyOf(allowance)));
      const { max, windowMs } = allowance.limit;
      return !!row && row.count >= max && row.lastRequest > Date.now() - windowMs;
    },

    /** Uses up an allowance for the rest of its window. */
    async exhaust(allowance: Allowance): Promise<void> {
      const { max } = allowance.limit;
      const row = { count: max + 1, lastRequest: Date.now() };
      await database
        .insert(rateLimit)
        .values({ id: randomUUID(), key: keyOf(allowance), ...row })
        .onConflictDoUpdate({ target: rateLimit.key, set: row });
    },

    /** Forgets the attempts counted so far. */
    async reset(allowances: readonly Allowance[]): Promise<void> {
      await database.delete(rateLimit).where(inArray(rateLimit.key, allowances.map(keyOf)));
    },
  };
}

export type AttemptLimiter = ReturnType<typeof createAttemptLimiter>;
