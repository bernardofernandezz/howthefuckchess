import { ENV } from "./env.server";

function parseOrigins(value: string): string[] {
  const origins = value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const url = new URL(entry);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error(
          `CORS_ORIGIN entries must be http(s) origins, got protocol ${url.protocol}`,
        );
      }
      return url.origin;
    });
  if (origins.length === 0) throw new Error("CORS_ORIGIN must list at least one origin");
  return [...new Set(origins)];
}

export const isProduction = ENV.NODE_ENV === "production";

/** Public web origin(s): CORS, CSRF origin check and Better-Auth trustedOrigins. */
export const allowedOrigins = parseOrigins(ENV.CORS_ORIGIN);

/** Request body caps. /rpc carries the progress document (max 256 KiB of JSON) plus the RPC envelope. */
export const BODY_LIMIT_BYTES = 64 * 1024;
export const RPC_BODY_LIMIT_BYTES = 320 * 1024;

/** /rpc rate limit, applied per client IP and per signed-in user. */
export const RPC_RATE_LIMIT = { max: 120, windowMs: 60_000 } as const;
