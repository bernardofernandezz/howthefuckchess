import type { Server } from "node:http";

import { serve } from "@hono/node-server";

import { app, disposeApp } from "./app";
import { isProduction } from "./config";
import { ENV } from "./env.server";
import { logError } from "./log";
import { startRetentionJob } from "./maintenance";
import { backgroundWorkDone, db } from "./services";

const server = serve({ fetch: app.fetch, port: ENV.PORT, hostname: ENV.HOST }, (info) => {
  console.log(`Server listening on ${info.address}:${info.port} (${ENV.NODE_ENV})`);
}) as Server;

// Data retention (expired sessions, rate-limit counters). Production only:
// development databases are left alone.
const stopRetentionJob = isProduction ? startRetentionJob(db) : () => {};

let shuttingDown = false;

async function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down`);
  const forceExit = setTimeout(() => {
    console.error("Graceful shutdown timed out, exiting");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeIdleConnections();
    });
    stopRetentionJob();
    disposeApp();
    await backgroundWorkDone();
    await db.$client.end();
    process.exit(0);
  } catch (error) {
    logError("shutdown", error);
    process.exit(1);
  }
}

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));
