import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";

import { Client, escapeIdentifier, escapeLiteral } from "pg";

export type AppRole = { user: string; password: string };

// Arbitrary constant ("htfr"): serializes concurrent provisioning runs.
const PROVISION_LOCK_ID = 0x68746672;
const ROLE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;
const PASSWORD = /^[\x21-\x7e]{16,256}$/;
const SCRAM_ITERATIONS = 4096;

/**
 * SCRAM-SHA-256 verifier in the format Postgres stores (RFC 5803), so the
 * plaintext password never appears in a SQL statement or the server's logs.
 * Passwords are printable ASCII (checked below), which SASLprep leaves as is.
 */
function scramVerifier(password: string): string {
  const salt = randomBytes(16);
  const salted = pbkdf2Sync(password, salt, SCRAM_ITERATIONS, 32, "sha256");
  const clientKey = createHmac("sha256", salted).update("Client Key").digest();
  const storedKey = createHash("sha256").update(clientKey).digest("base64");
  const serverKey = createHmac("sha256", salted).update("Server Key").digest("base64");
  return `SCRAM-SHA-256$${SCRAM_ITERATIONS}:${salt.toString("base64")}$${storedKey}:${serverKey}`;
}

/**
 * Creates (or updates) the least-privileged role the API server connects
 * with: row access to the app's tables, no DDL, never superuser. Run it after
 * the migrations, as the role that owns the tables. Idempotent; also applies
 * a changed password.
 */
export async function provisionAppRole(databaseUrl: string, role: AppRole): Promise<void> {
  const { user, password } = role;
  if (!ROLE_NAME.test(user)) {
    throw new Error("App database user must be a lowercase identifier ([a-z_][a-z0-9_]*)");
  }
  if (!PASSWORD.test(password)) {
    throw new Error("App database password must be 16-256 printable ASCII characters, no spaces");
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query<{ me: string; db: string }>(
      "select current_user as me, current_database() as db",
    );
    const current = rows[0];
    if (!current) throw new Error("Could not read the current database role");
    // Altering our own role would strip the migration runner's privileges.
    if (current.me === user) {
      throw new Error("The app database user must differ from the one that runs migrations");
    }

    const name = escapeIdentifier(user);
    const verifier = escapeLiteral(scramVerifier(password));
    await client.query("begin");
    try {
      await client.query("select pg_advisory_xact_lock($1)", [PROVISION_LOCK_ID]);
      const existing = await client.query("select 1 from pg_roles where rolname = $1", [user]);
      if (existing.rowCount === 0) await client.query(`create role ${name}`);
      await client.query(
        `alter role ${name} with login nosuperuser nocreatedb nocreaterole noreplication nobypassrls password ${verifier}`,
      );
      await client.query(`grant connect on database ${escapeIdentifier(current.db)} to ${name}`);
      await client.query(`revoke create on schema public from public, ${name}`);
      await client.query(`grant usage on schema public to ${name}`);
      await client.query(
        `grant select, insert, update, delete on all tables in schema public to ${name}`,
      );
      await client.query(`grant usage, select on all sequences in schema public to ${name}`);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback").catch(() => {});
      throw error;
    }
  } finally {
    await client.end();
  }
}
