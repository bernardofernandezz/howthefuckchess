import { desc, eq } from "@howthefuckchess/db";
import { session, user } from "@howthefuckchess/db/schema/auth";
import { ORPCError } from "@orpc/server";

import { protectedProcedure } from "../index";
import type { ProgressSnapshot } from "../progress";
import { readProgress } from "./progress";

/** Personal data export (LGPD art. 18, II and V: access and portability). */
export type AccountExport = {
  exportedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    createdAt: string;
    updatedAt: string;
    termsVersion: string | null;
    termsAcceptedAt: string | null;
  };
  sessions: {
    createdAt: string;
    updatedAt: string;
    expiresAt: string;
    ipAddress: string | null;
    userAgent: string | null;
  }[];
  progress: Omit<ProgressSnapshot, "recentSaves"> | null;
};

export const accountRouter = {
  export: protectedProcedure.handler(async ({ context }): Promise<AccountExport> => {
    const { db } = context;
    const userId = context.session.user.id;

    const [account] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        termsVersion: user.termsVersion,
        termsAcceptedAt: user.termsAcceptedAt,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    if (!account) throw new ORPCError("NOT_FOUND");

    // Session tokens are credentials, never part of an export.
    const sessions = await db
      .select({
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        expiresAt: session.expiresAt,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
      })
      .from(session)
      .where(eq(session.userId, userId))
      .orderBy(desc(session.createdAt));

    // The save ids only serve the sync protocol.
    const { recentSaves: _, ...progress } = await readProgress(db, userId);

    return {
      exportedAt: new Date().toISOString(),
      user: {
        ...account,
        createdAt: account.createdAt.toISOString(),
        updatedAt: account.updatedAt.toISOString(),
        termsAcceptedAt: account.termsAcceptedAt?.toISOString() ?? null,
      },
      sessions: sessions.map((entry) => ({
        ...entry,
        createdAt: entry.createdAt.toISOString(),
        updatedAt: entry.updatedAt.toISOString(),
        expiresAt: entry.expiresAt.toISOString(),
      })),
      progress: progress.version === 0 ? null : progress,
    };
  }),
};
