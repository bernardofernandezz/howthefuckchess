import { defineRelationsPart, sql } from "drizzle-orm";
import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import { user } from "./auth";

/**
 * One progress document per account, synced across devices.
 * `data` is validated by the API (packages/api/src/progress.ts) before it is
 * written. `recentSaves` holds the ids of the last saves, newest first. The
 * first one names the stored copy and drives optimistic concurrency
 * (compare-and-swap on save); the others tell a device whose save got through,
 * but whose answer was lost, that it did. `version` only counts saves.
 */
export const userProgress = pgTable("user_progress", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<unknown>().notNull(),
  version: integer("version").default(1).notNull(),
  recentSaves: text("recent_saves")
    .array()
    .default(sql`'{}'::text[]`)
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const progressRelations = defineRelationsPart({ user, userProgress }, (r) => ({
  userProgress: {
    user: r.one.user({
      from: r.userProgress.userId,
      to: r.user.id,
    }),
  },
}));
