/**
 * Build for Vercel (vercel.json buildCommand). Writes .vercel/output in the
 * Build Output API v3 format: the SPA as static files and the whole API as one
 * function, on the same origin, so cookies stay first-party and SameSite=Lax.
 * https://vercel.com/docs/build-output-api
 *
 * On production deployments it first applies pending database migrations.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REGION = "gru1"; // São Paulo. Create the database in the same region.
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const output = join(root, ".vercel/output");
const server = join(root, "apps/server");

const run = (command, args, env = {}) =>
  execFileSync(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });

/** nginx.conf is the single source of the security headers, so the two hosts can't drift apart. */
function securityHeaders() {
  const conf = readFileSync(join(root, "apps/web/nginx.conf"), "utf8");
  const headers = Object.fromEntries(
    [...conf.matchAll(/^\s*add_header (\S+) "([^"]+)" always;/gm)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
  for (const name of [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
  ]) {
    if (!headers[name]) throw new Error(`${name} not found in apps/web/nginx.conf`);
  }
  return headers;
}

const production = process.env.VERCEL_ENV === "production";
// Migrations take session-level locks: they need the direct, not the pooled, connection.
const migrationUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (production) {
  const email = ["EMAIL_FROM", "RESEND_API_KEY"];
  const emailConfigured = email.some((name) => process.env[name]);
  if (!emailConfigured) {
    console.warn(
      `WARNING: password reset and address confirmation will be turned off: ${email.join(" and ")} are not set`,
    );
  }
  const missing = [
    "BETTER_AUTH_SECRET",
    "CRON_SECRET",
    "DATABASE_URL",
    ...(emailConfigured ? email : []),
  ].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(`Set these variables in the Vercel project: ${missing.join(", ")}`);
  }
}

run("pnpm", ["--filter", "web", "run", "build"], { VITE_SERVER_URL: "" });
run("pnpm", ["--filter", "server", "run", "build"]);
run("pnpm", ["--filter", "server", "exec", "tsdown", "--config", "tsdown.vercel.config.ts"]);

if (production) run("node", [join(server, "dist/migrate.mjs")], { DATABASE_URL: migrationUrl });

rmSync(output, { recursive: true, force: true });
const fn = join(output, "functions/api.func");
mkdirSync(fn, { recursive: true });
cpSync(join(root, "apps/web/dist"), join(output, "static"), { recursive: true });
cpSync(join(server, "dist-vercel"), fn, { recursive: true });

const write = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
write(join(fn, "package.json"), { type: "module" });
write(join(fn, ".vc-config.json"), {
  runtime: "nodejs26.x",
  handler: "index.mjs",
  launcherType: "Nodejs",
  shouldAddHelpers: false,
  regions: [REGION],
  maxDuration: 30,
});
write(join(output, "config.json"), {
  version: 3,
  routes: [
    { src: "/(.*)", headers: securityHeaders(), continue: true },
    { src: "/(?:api|rpc)/(?:.*)", dest: "/api" },
    { src: "/healthz", dest: "/api" },
    { handle: "filesystem" },
    // Anything that looks like a file must exist: never answer with index.html.
    { src: "/.*\\.[A-Za-z0-9]{1,10}", status: 404, headers: { "Cache-Control": "no-store" } },
    { src: "/(.*)", dest: "/index.html" },
    { handle: "hit" },
    {
      src: "/assets/(.*)",
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
      continue: true,
    },
    // Not hashed: kept for a while, as in nginx.conf. Everything else is revalidated.
    {
      src: "/fonts/(.*)",
      headers: { "Cache-Control": "public, max-age=604800" },
      continue: true,
    },
    {
      src: "/[^/]+\\.(?:png|ico|svg)",
      headers: { "Cache-Control": "public, max-age=86400" },
      continue: true,
    },
  ],
  // Data retention. Daily is the most the free plan allows.
  crons: [{ path: "/api/cron/purge", schedule: "0 6 * * *" }],
});
console.log("Wrote .vercel/output");
