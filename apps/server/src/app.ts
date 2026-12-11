import { getConnInfo } from "@hono/node-server/conninfo";
import { appRouter } from "@howthefuckchess/api/routers/index";
import { CLIENT_IP_HEADER } from "@howthefuckchess/auth";
import { sql } from "@howthefuckchess/db";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { SimpleCsrfProtectionHandlerPlugin } from "@orpc/server/plugins";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { Hono, type Context as HonoContext } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";

import {
  BODY_LIMIT_BYTES,
  RPC_BODY_LIMIT_BYTES,
  RPC_RATE_LIMIT,
  allowedOrigins,
  isProduction,
} from "./config";
import { createContext } from "./context";
import { ENV } from "./env.server";
import { logError } from "./log";
import { FixedWindowRateLimiter } from "./rate-limit";
import { auth, db } from "./services";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Better-Auth endpoints the app uses, by method. Everything else under
 * /api/auth answers 404 before Better-Auth runs: its rate limiter stores one
 * database row per client and path, so unknown paths would otherwise let
 * anyone grow that table without limit (and reach endpoints we don't use).
 * Add the path here when a new auth feature is enabled.
 */
const AUTH_ENDPOINTS: ReadonlyMap<string, "GET" | "POST"> = new Map([
  ["/api/auth/get-session", "GET"],
  ["/api/auth/sign-up/email", "POST"],
  ["/api/auth/sign-in/email", "POST"],
  ["/api/auth/sign-out", "POST"],
  ["/api/auth/update-user", "POST"],
  ["/api/auth/delete-user", "POST"],
  ["/api/auth/change-password", "POST"],
  ["/api/auth/request-password-reset", "POST"],
  ["/api/auth/reset-password", "POST"],
  ["/api/auth/send-verification-email", "POST"],
  ["/api/auth/confirm-email", "POST"],
  ["/api/auth/list-sessions", "GET"],
  ["/api/auth/revoke-session", "POST"],
  ["/api/auth/revoke-sessions", "POST"],
  ["/api/auth/revoke-other-sessions", "POST"],
]);

/** Errors the client caused (4xx) are expected; only log server-side failures. */
function reportUnexpected(scope: string) {
  return (error: unknown) => {
    if (error instanceof ORPCError && error.status < 500) return;
    logError(scope, error);
  };
}

/** Error body in the oRPC wire format, so the RPC client surfaces `code`/`message`. */
function rpcError(
  c: HonoContext,
  status: 413 | 429,
  code: string,
  message: string,
  headers?: Record<string, string>,
) {
  return c.json({ json: { defined: false, code, status, message } }, status, {
    ...NO_STORE,
    ...headers,
  });
}

/**
 * Client address: only the header our reverse proxy sets and overwrites
 * (nginx in production, vite's dev proxy locally). The API must not be
 * reachable except through that proxy. Falls back to the socket address.
 */
function clientIp(c: HonoContext): string {
  const forwarded = c.req.header(CLIENT_IP_HEADER)?.trim();
  if (forwarded) return forwarded;
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    return "unknown";
  }
}

// Procedures only run when the request carries `x-csrf-token: orpc`, which a
// cross-site form or navigation cannot send (403 CSRF_TOKEN_MISMATCH otherwise).
const csrfPlugin = () => new SimpleCsrfProtectionHandlerPlugin();

const rpcHandler = new RPCHandler(appRouter, {
  plugins: [csrfPlugin()],
  interceptors: [onError(reportUnexpected("rpc"))],
});

const apiReferenceHandler = isProduction
  ? null
  : new OpenAPIHandler(appRouter, {
      plugins: [
        csrfPlugin(),
        new OpenAPIReferencePlugin({
          schemaConverters: [new ZodToJsonSchemaConverter()],
        }),
      ],
      interceptors: [onError(reportUnexpected("openapi"))],
    });

const rpcIpLimiter = new FixedWindowRateLimiter(RPC_RATE_LIMIT.max, RPC_RATE_LIMIT.windowMs);
const rpcUserLimiter = new FixedWindowRateLimiter(RPC_RATE_LIMIT.max, RPC_RATE_LIMIT.windowMs);

/** The API, independent of how it is hosted: index.ts (Node server) or vercel.ts (function). */
export const app = new Hono();

app.onError((error, c) => {
  // Deliberate HTTP errors from middleware (e.g. CSRF origin check → 403).
  if (error instanceof HTTPException) return error.getResponse();
  logError("http", error);
  return c.json({ message: "Internal server error" }, 500, NO_STORE);
});
app.notFound((c) => c.json({ message: "Not found" }, 404, NO_STORE));

app.use(
  secureHeaders({
    xFrameOptions: "DENY",
    referrerPolicy: "strict-origin-when-cross-origin",
    // TLS is terminated (and HSTS set) by the edge; harmless to repeat.
    strictTransportSecurity: "max-age=31536000",
  }),
);

const HEALTH_CACHE_MS = 5_000;
let health: { checkedAt: number; ok: Promise<boolean> } | null = null;

/** Shared by concurrent callers and kept for a few seconds: anyone can call /healthz as often as they like. */
function databaseIsUp(): Promise<boolean> {
  if (!health || Date.now() - health.checkedAt > HEALTH_CACHE_MS) {
    const ok = db.execute(sql`select 1`).then(
      () => true,
      (error: unknown) => {
        logError("healthz", error);
        return false;
      },
    );
    health = { checkedAt: Date.now(), ok };
  }
  return health.ok;
}

// Liveness + database readiness. Before logging/session work on purpose.
app.get("/healthz", async (c) =>
  (await databaseIsUp())
    ? c.json({ status: "ok" }, 200, NO_STORE)
    : c.json({ status: "unavailable" }, 503, NO_STORE),
);

app.use(logger());

app.use(
  cors({
    origin: allowedOrigins,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "x-csrf-token"],
    credentials: true,
    maxAge: 600,
  }),
);

// Blocks cross-site form posts (form/text content types) whose Origin is not ours.
// JSON requests are covered by Better-Auth's origin check and oRPC's CSRF header.
app.use(csrf({ origin: allowedOrigins }));

const defaultBodyLimit = bodyLimit({
  maxSize: BODY_LIMIT_BYTES,
  onError: (c) => c.json({ message: "Request body too large" }, 413, NO_STORE),
});
const rpcBodyLimit = bodyLimit({
  maxSize: RPC_BODY_LIMIT_BYTES,
  onError: (c) => rpcError(c, 413, "PAYLOAD_TOO_LARGE", "Request body too large"),
});
app.use((c, next) =>
  c.req.path.startsWith("/rpc/") ? rpcBodyLimit(c, next) : defaultBodyLimit(c, next),
);

app.on(["GET", "POST"], "/api/auth/*", (c) => {
  // The raw path, exactly as Better-Auth will see it (no decoding, no
  // trailing slash, no "//"), so one endpoint can't fill many limiter rows.
  const { pathname } = new URL(c.req.url);
  if (AUTH_ENDPOINTS.get(pathname) !== c.req.method) return c.notFound();
  return auth.handler(c.req.raw);
});

app.all("/rpc/*", async (c) => {
  if (ENV.RATE_LIMIT_ENABLED) {
    const byIp = rpcIpLimiter.hit(clientIp(c));
    if (!byIp.allowed) {
      return rpcError(c, 429, "TOO_MANY_REQUESTS", "Too many requests. Try again shortly.", {
        "Retry-After": String(byIp.retryAfter),
      });
    }
  }

  const context = await createContext(c.req.raw.headers);

  if (ENV.RATE_LIMIT_ENABLED && context.session) {
    const byUser = rpcUserLimiter.hit(context.session.user.id);
    if (!byUser.allowed) {
      return rpcError(c, 429, "TOO_MANY_REQUESTS", "Too many requests. Try again shortly.", {
        "Retry-After": String(byUser.retryAfter),
      });
    }
  }

  const { matched, response } = await rpcHandler.handle(c.req.raw, { prefix: "/rpc", context });
  if (!matched) return c.notFound();
  // Progress and account data are personal: never stored by any cache.
  const result = c.newResponse(response.body, response);
  result.headers.set("Cache-Control", "no-store");
  return result;
});

if (apiReferenceHandler) {
  // Interactive API docs, development only.
  app.on(["GET", "POST"], ["/api-reference", "/api-reference/*"], async (c) => {
    const context = await createContext(c.req.raw.headers);
    const { matched, response } = await apiReferenceHandler.handle(c.req.raw, {
      prefix: "/api-reference",
      context,
    });
    if (matched) return c.newResponse(response.body, response);
    return c.notFound();
  });
}

app.get("/", (c) => c.text("OK"));

/** Stops the limiters' timers, for a clean shutdown. */
export function disposeApp(): void {
  rpcIpLimiter.dispose();
  rpcUserLimiter.dispose();
}
