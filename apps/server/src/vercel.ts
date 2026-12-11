/**
 * Vercel Function entry (bundled by tsdown.vercel.config.ts, packaged by
 * deploy/vercel/build.mjs). Same API as the Node server; only hosting differs:
 * no listening socket, and the retention job is a daily cron call instead of
 * a timer, because functions are suspended between requests.
 */
import { createHash, timingSafeEqual } from "node:crypto";

import { getRequestListener } from "@hono/node-server";
import { attachDatabasePool } from "@vercel/functions";

import { app } from "./app";
import { logError } from "./log";
import { purgeExpiredRecords } from "./maintenance";
import { db } from "./services";

// Keeps the instance awake until idle connections are closed. Otherwise it could
// be suspended holding them, and the next request would pick up a dead one.
attachDatabasePool(db.$client);

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** Vercel sends `Authorization: Bearer $CRON_SECRET` on cron calls. Closed when the secret is unset. */
function isCronCall(authorization: string | undefined): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authorization) return false;
  return timingSafeEqual(sha256(authorization), sha256(`Bearer ${secret}`));
}

app.get("/api/cron/purge", async (c) => {
  const noStore = { "Cache-Control": "no-store" };
  if (!isCronCall(c.req.header("authorization"))) {
    return c.json({ message: "Unauthorized" }, 401, noStore);
  }
  try {
    return c.json({ deleted: await purgeExpiredRecords(db) }, 200, noStore);
  } catch (error) {
    logError("retention", error);
    return c.json({ message: "Purge failed" }, 500, noStore);
  }
});

export default getRequestListener(app.fetch);
