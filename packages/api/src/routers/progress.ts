import { eq, inArray, sql, type Database } from "@howthefuckchess/db";
import { userProgress } from "@howthefuckchess/db/schema/progress";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { protectedProcedure, termsAcceptedProcedure } from "../index";
import {
  PROGRESS_MAX_BYTES,
  PROGRESS_MAX_REPLACES,
  PROGRESS_RECENT_SAVES,
  progressByteLength,
  progressDataSchema,
  saveIdSchema,
  type GetProgressResult,
  type ProgressData,
  type ProgressSnapshot,
  type SaveProgressResult,
} from "../progress";

const EMPTY_SNAPSHOT: ProgressSnapshot = {
  data: null,
  version: 0,
  updatedAt: null,
  recentSaves: [],
};

/** Id of the save that produced the stored copy. Arrays start at 1 in Postgres. */
const latestSave = sql<string | null>`(${userProgress.recentSaves})[1]`;

/**
 * The account a device believes it is working with. The session decides who is
 * asking; this stops a tab that still shows another account (signed out and in
 * again elsewhere) from mixing the two.
 */
const account = z.string().min(1).max(64);

function assertSameAccount(claimed: string, userId: string): void {
  if (claimed !== userId) {
    throw new ORPCError("UNAUTHORIZED", { message: "Signed in to another account." });
  }
}

export async function readProgress(db: Database, userId: string): Promise<ProgressSnapshot> {
  const [row] = await db
    .select({
      data: userProgress.data,
      version: userProgress.version,
      updatedAt: userProgress.updatedAt,
      recentSaves: userProgress.recentSaves,
    })
    .from(userProgress)
    .where(eq(userProgress.userId, userId))
    .limit(1);
  if (!row) return EMPTY_SNAPSHOT;
  return {
    // Validated on every write, so the stored document has this shape.
    data: row.data as ProgressData,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
    recentSaves: row.recentSaves,
  };
}

/** Name of the stored copy, without reading the document. */
async function readLatestSave(db: Database, userId: string): Promise<string | null> {
  const [row] = await db
    .select({ latestSave })
    .from(userProgress)
    .where(eq(userProgress.userId, userId))
    .limit(1);
  return row?.latestSave ?? null;
}

export const progressRouter = {
  /**
   * With `knownSave` (the copy the device already has), answers "unchanged"
   * instead of sending the whole document again: devices ask every minute.
   */
  get: protectedProcedure
    .input(z.object({ account, knownSave: saveIdSchema.optional() }))
    .handler(async ({ context, input }): Promise<GetProgressResult> => {
      const userId = context.session.user.id;
      assertSameAccount(input.account, userId);
      if (input.knownSave && (await readLatestSave(context.db, userId)) === input.knownSave) {
        return { status: "unchanged" };
      }
      return { status: "changed", ...(await readProgress(context.db, userId)) };
    }),

  save: termsAcceptedProcedure
    .input(
      z.object({
        account,
        data: progressDataSchema,
        /** Names this save, so that a device can tell later whether it got through. */
        saveId: saveIdSchema,
        /**
         * The copies this document was built on, any of which it may replace:
         * the last one received, and the device's own saves still unanswered.
         * Empty when the account had nothing saved.
         */
        replaces: z.array(saveIdSchema).max(PROGRESS_MAX_REPLACES),
      }),
    )
    .handler(async ({ context, input }): Promise<SaveProgressResult> => {
      const { db } = context;
      const userId = context.session.user.id;
      assertSameAccount(input.account, userId);
      if (progressByteLength(input.data) > PROGRESS_MAX_BYTES) {
        throw new ORPCError("PAYLOAD_TOO_LARGE", {
          message: `Progress must be at most ${PROGRESS_MAX_BYTES} bytes.`,
        });
      }

      // Compare-and-swap in a single statement: replaces the stored copy only
      // if it is one this document already contains. Everyone else gets the
      // current copy back.
      const [saved] = await db
        .insert(userProgress)
        .values({ userId, data: input.data, recentSaves: [input.saveId] })
        .onConflictDoUpdate({
          target: userProgress.userId,
          set: {
            data: input.data,
            version: sql`${userProgress.version} + 1`,
            recentSaves: sql`(array_prepend(${input.saveId}::text, ${userProgress.recentSaves}))[1:${sql.raw(`${PROGRESS_RECENT_SAVES}`)}]`,
            updatedAt: sql`now()`,
          },
          setWhere: input.replaces.length > 0 ? inArray(latestSave, input.replaces) : sql`false`,
        })
        .returning({ version: userProgress.version, updatedAt: userProgress.updatedAt });

      if (saved) {
        return {
          status: "saved",
          version: saved.version,
          updatedAt: saved.updatedAt.toISOString(),
        };
      }
      return { status: "conflict", ...(await readProgress(db, userId)) };
    }),
};
