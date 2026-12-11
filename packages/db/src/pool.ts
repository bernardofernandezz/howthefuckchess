import { setTimeout as sleep } from "node:timers/promises";

import { Pool, type PoolClient, type PoolConfig } from "pg";

const ATTEMPTS = 3;
const CONNECTION_TIMEOUT_MS = 5_000;

/** Failures of a database that is starting, restarting or briefly out of reach. */
const TRANSIENT_CODES: ReadonlySet<string> = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "53300", // too_many_connections
  "57P03", // cannot_connect_now
  "08000",
  "08001",
  "08004",
  "08006",
]);

function isTransient(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const { code } = error as { code?: unknown };
  // pg reports a connection lost, or too slow, while connecting without a code.
  // Waiting too long for a free connection is different: retrying adds to the load.
  return typeof code === "string"
    ? TRANSIENT_CODES.has(code)
    : error.message.startsWith("Connection terminated");
}

type ConnectCallback = Parameters<Pool["connect"]>[0];

/**
 * Pool that tries again when it can't open a connection, with exponential
 * backoff and jitter: a serverless database that scaled to zero, or one being
 * restarted, only costs the request a short wait. Only connecting is retried,
 * before any statement is sent, so nothing can run twice.
 */
export class RetryingPool extends Pool {
  constructor(connectionString: string, config?: PoolConfig) {
    // Without a timeout, a connection that never answers holds its request forever.
    super({ connectionString, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS, ...config });
  }

  override connect(): Promise<PoolClient>;
  override connect(callback: ConnectCallback): void;
  override connect(callback?: ConnectCallback): Promise<PoolClient> | void {
    const connecting = this.#connect();
    if (!callback) return connecting;
    connecting.then(
      (client) => callback(undefined, client, (release) => client.release(release)),
      (error: Error) => callback(error, undefined, () => {}),
    );
  }

  async #connect(): Promise<PoolClient> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await super.connect();
      } catch (error) {
        if (attempt >= ATTEMPTS || this.ending || !isTransient(error)) throw error;
        await sleep(100 * 2 ** attempt * (0.5 + Math.random() / 2));
      }
    }
  }
}
