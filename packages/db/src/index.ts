import { drizzle } from "drizzle-orm/node-postgres";

import type { DatabaseConfig } from "./config";
import { RetryingPool } from "./pool";
import { relations } from "./relations";

export function createDb(env: DatabaseConfig) {
  const db = drizzle({ client: new RetryingPool(env.DATABASE_URL), relations });
  // The pool emits "error" when an idle connection drops (database restart or
  // scale-to-zero). Unhandled, that event would crash the process; the pool
  // already discards the connection and opens a new one on the next query.
  db.$client.on("error", (error) => {
    console.error(
      JSON.stringify({
        level: "error",
        scope: "db-pool",
        time: new Date().toISOString(),
        code: (error as { code?: string }).code ?? error.name,
      }),
    );
  });
  return db;
}

export type Database = ReturnType<typeof createDb>;

// Query helpers re-exported so consumers share this package's drizzle-orm instance.
export { and, asc, desc, eq, inArray, lt, notLike, or, sql } from "drizzle-orm";
