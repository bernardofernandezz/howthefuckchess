/**
 * Production migration runner: applies the versioned SQL migrations generated
 * by drizzle-kit (packages/db/src/migrations, copied to dist/migrations at
 * build time) with drizzle-orm's migrator. drizzle-kit is not needed at runtime.
 *
 * Needs only DATABASE_URL (the role that owns the tables), read directly so
 * the one-shot migrate container does not need the auth secrets. Safe to
 * re-run: applied migrations are skipped.
 *
 * With APP_DB_USER and APP_DB_PASSWORD set, it also creates/updates the
 * least-privileged role the API server connects with (docker-compose.yml).
 */
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { provisionAppRole } from "@howthefuckchess/db/app-role";
import { runMigrations } from "@howthefuckchess/db/migrate";

import { logError } from "./log";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }

  const migrationsFolder = resolve(
    process.env.MIGRATIONS_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "migrations"),
  );
  if (!existsSync(migrationsFolder)) {
    console.error(`Migrations folder not found: ${migrationsFolder}`);
    process.exit(1);
  }

  const started = Date.now();
  await runMigrations(databaseUrl, migrationsFolder);
  console.log(`Migrations up to date (${Date.now() - started} ms)`);

  const { APP_DB_USER: user, APP_DB_PASSWORD: password } = process.env;
  if (!user && !password) return;
  if (!user || !password) {
    console.error("Set both APP_DB_USER and APP_DB_PASSWORD, or neither");
    process.exit(1);
  }
  await provisionAppRole(databaseUrl, { user, password });
  console.log("App database role up to date");
}

main().catch((error: unknown) => {
  logError("migrate", error);
  process.exit(1);
});
