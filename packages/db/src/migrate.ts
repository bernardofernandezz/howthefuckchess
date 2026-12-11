import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { RetryingPool } from "./pool";

// Arbitrary constant shared by every migration runner of this app ("htfc").
const MIGRATION_LOCK_ID = 0x68746663;

/**
 * Applies drizzle-kit's versioned SQL migrations from `migrationsFolder`.
 * Idempotent (applied migrations are recorded in drizzle.__drizzle_migrations)
 * and serialized across concurrent runners with a Postgres advisory lock.
 */
export async function runMigrations(databaseUrl: string, migrationsFolder: string): Promise<void> {
  const pool = new RetryingPool(databaseUrl, { max: 1 });
  try {
    const client = await pool.connect();
    try {
      await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK_ID]);
      try {
        await migrate(drizzle({ client }), { migrationsFolder });
      } finally {
        await client.query("select pg_advisory_unlock($1)", [MIGRATION_LOCK_ID]);
      }
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}
