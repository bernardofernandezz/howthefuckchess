# howthefuckchess

This project was created with [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack), a modern TypeScript stack that combines React, TanStack Router, Hono, ORPC, and more.

## Features

- **TypeScript** - For type safety and improved developer experience
- **TanStack Router** - File-based routing with full type safety
- **TailwindCSS** - Utility-first CSS for rapid UI development
- **Shared UI package** - shadcn/ui primitives live in `packages/ui`
- **Hono** - Lightweight, performant server framework
- **oRPC** - End-to-end type-safe APIs with OpenAPI integration
- **Node.js** - Runtime environment
- **Drizzle** - TypeScript-first ORM
- **PostgreSQL** - Database engine
- **Authentication** - Better-Auth
- **Oxlint** - Oxlint + Oxfmt (linting & formatting)
- **PWA** - Progressive Web App support
- **Turborepo** - Optimized monorepo build system

## Local development

Requirements: Node.js 26, pnpm 12, Docker (or any PostgreSQL 18).

```bash
pnpm install
pnpm run db:start        # Postgres from docker-compose.dev.yml on 127.0.0.1:5432
pnpm run db:push         # sync the Drizzle schema into the dev database
pnpm run dev             # web on http://localhost:3001, API on http://localhost:3000
```

Configure `apps/server/.env` (schema and docs in `apps/server/.env.schema`):

| Variable             | Dev value                                                     |
| -------------------- | ------------------------------------------------------------- |
| `DATABASE_URL`       | `postgres://postgres:password@localhost:5432/howthefuckchess` |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 48`                                     |
| `BETTER_AUTH_URL`    | `http://localhost:3001` (the origin the browser uses)         |
| `CORS_ORIGIN`        | `http://localhost:3001`                                       |

Dev is same-origin like production: the browser only talks to the vite dev
server, which proxies `/api/*`, `/rpc/*` and `/healthz` to the API. Leave
`VITE_SERVER_URL` in `apps/web/.env` empty. To point a second web dev server at
another API instance, set `VITE_DEV_API_PROXY`, e.g.
`VITE_DEV_API_PROXY=http://localhost:3105 pnpm -F web dev --port 3106`.

Rate limiting is off by default outside production (`RATE_LIMIT_ENABLED=true`
turns it on locally). `/api-reference` (OpenAPI docs) is only served when
`NODE_ENV` is not `production`.

### Database schema and migrations

- `pnpm run db:push` applies the schema directly. **Development only.**
- Production uses versioned SQL migrations in `packages/db/src/migrations`.
  After changing `packages/db/src/schema/*`, run `pnpm run db:generate --name <change>`
  and commit the generated folder. Migrations run automatically on deploy (below);
  `pnpm run db:migrate` applies them to the database in `DATABASE_URL`.

## UI Customization

React web apps in this stack share shadcn/ui primitives through `packages/ui`.

- Change design tokens and global styles in `packages/ui/src/styles/globals.css`
- Update shared primitives in `packages/ui/src/components/*`
- Adjust shadcn aliases or style config in `packages/ui/components.json` and `apps/web/components.json`

### Add more shared components

Run this from the project root to add more primitives to the shared UI package:

```bash
npx shadcn@latest add accordion dialog popover sheet table -c packages/ui
```

Import shared components like this:

```tsx
import { Button } from "@howthefuckchess/ui/components/button";
```

### Add app-specific blocks

If you want to add app-specific blocks instead of shared primitives, run the shadcn CLI from `apps/web`.

## Environment Configuration

Each app owns its environment schema in `.env.schema`. Varlock generates `src/env.ts` during installation; run `pnpm run env:generate` after changing a schema. Commit schemas, and keep secrets in ignored env files or your deployment platform.

Import the generated `ENV` accessor in application code. Shared database and auth packages receive configuration or initialized clients from the application. See [Varlock's monorepo guide](https://varlock.dev/guides/monorepos/).

Bun's automatic env loading is disabled in `bunfig.toml`; the framework integration or server bootstrap loads Varlock. Node deployments must include Varlock and its dependencies alongside the app schema.

Run standalone Node/Bun tools that use Varlock from the owning app directory so they load that app's schema and env files. `env:generate` only generates TypeScript files; it does not initialize environment values in a subsequent command.

## Production deployment

Two supported ways, from the same code: **Vercel + Neon** (free plans, no server or
domain needed) or **Docker Compose** on your own server.

### Vercel + Neon

The site and the API are deployed together on one `*.vercel.app` address: the SPA as
static files and the API as a single function in São Paulo (`deploy/vercel/build.mjs`
writes Vercel's Build Output API format). Vercel's free Hobby plan is only for personal
or non-commercial use.

You need a domain (a subdomain is enough) only to send e-mails: without `RESEND_API_KEY` and
`EMAIL_FROM`, password reset and address confirmation are turned off and everything else works.

1. In Vercel, open **Team Settings → Data Preferences** and turn off AI model training.
   It is on by default on the Hobby plan, and the privacy policy says it is off.
2. Import the GitHub repository. Keep the repository root as the root directory;
   `vercel.json` sets the rest. The first deployment fails until step 4 is done.
3. In the project's **Storage** tab, create a **Neon** database in **São Paulo**
   and connect it to **Production** only. This adds `DATABASE_URL` (pooled) and
   `DATABASE_URL_UNPOOLED` (direct, used for migrations).
4. In **Settings → Environment Variables**, add for **Production** only:

   | Variable                       | Value                                                                                       |
   | ------------------------------ | ------------------------------------------------------------------------------------------- |
   | `BETTER_AUTH_SECRET`           | `openssl rand -base64 48`                                                                   |
   | `CRON_SECRET`                  | `openssl rand -hex 32`                                                                      |
   | `RESEND_API_KEY`               | To send e-mails: API key from [Resend](https://resend.com) that can only send               |
   | `EMAIL_FROM`                   | To send e-mails: `howthefuckchess <no-reply@your-domain>`, on the domain verified in Resend |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` (uses the pnpm version pinned in `package.json`)                                        |

   Keep "Automatically expose System Environment Variables" on: the app's address comes
   from `VERCEL_PROJECT_PRODUCTION_URL`, so a custom domain added later only needs a
   new deployment. Set `BETTER_AUTH_URL` only to override that address.

5. Redeploy. `https://<project>.vercel.app/healthz` must answer `{"status":"ok"}`.

**E-mails** (address confirmation and password reset). In Resend, add your domain in the **São Paulo** region and
create the DNS records it shows. Keep open and click tracking off (the default): click
tracking would rewrite the links. The free plan sends up to 100 e-mails a day.

**Custom domain.** In **Settings → Domains**, add for example `chess.your-domain`, create
the DNS record Vercel shows, and redeploy so that links and cookies use the new address.
Do this before launch: sign-in only works on the current address, and sessions and guest
progress stay in the address where they were created. If people already use the
`*.vercel.app` address, also set `CORS_ORIGIN` to both origins, separated by a comma
(`https://chess.your-domain,https://<project>.vercel.app`), so that it keeps working.

Every production deployment applies pending migrations before it goes live, so keep
migrations compatible with the version that is still running. A daily cron
(`/api/cron/purge`) deletes expired records. Preview deployments only show the
interface: they have no database or secrets, so their API does not work.

Differences from Docker Compose: the API connects as the database owner instead of the
restricted `APP_DB_USER`, and the in-memory `/rpc` rate limit counts per function
instance (the sign-in and account limits are in Postgres and count globally).
Neon's free plan only restores the last few hours, so take your own backups with
`pg_dump -Fc "$DATABASE_URL_UNPOOLED" > backup.dump`, and delete them after 30 days.

### Docker Compose

`docker-compose.yml` runs the whole stack on one host:

```
client ──https──> caddy (:80/:443, TLS) ──> web (nginx: SPA + reverse proxy for /api, /rpc, /healthz)
                                              └──> server (Hono API, :3000) ──> postgres (internal network)
migrate (one-shot, same image as server) ──> postgres
```

1. Point a DNS record for your domain at the host and open ports 80 and 443.
2. `cp deploy/.env.example deploy/.env && chmod 600 deploy/.env`, then fill it in
   (`DOMAIN`, `ACME_EMAIL`, `BETTER_AUTH_SECRET` from `openssl rand -base64 48`,
   `POSTGRES_PASSWORD` and `APP_DB_PASSWORD` from `openssl rand -hex 32`). To send
   e-mails (address confirmation and password reset), also set `RESEND_API_KEY` and
   `EMAIL_FROM`; without them both are turned off.
3. `docker compose --env-file deploy/.env up -d --build` (or `pnpm run docker:up`).

The `migrate` service applies pending migrations (`node dist/migrate.mjs`, no
drizzle-kit at runtime, serialized with an advisory lock), creates or updates
the API's own database role (`APP_DB_USER`), and the API only starts once it has
succeeded. Caddy obtains and renews the TLS certificate.
Logs: `pnpm run docker:logs`. Update: pull, then run step 3 again.

**Behind another TLS terminator** (load balancer, Cloudflare, an existing
reverse proxy): drop the `caddy` service, publish the `web` service's port 80
to that proxy only, and set the `web` service's `TRUSTED_PROXY_CIDR` to the
proxy's address range. The proxy must overwrite `X-Forwarded-For` with the
client address and send `X-Forwarded-Proto`.

**Backups**: the data lives in the `postgres_data` volume. Take logical backups with
`docker compose --env-file deploy/.env exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > backup.dump`
and restore with `pg_restore`. Keep copies off the host. On a new server, start
the stack once before restoring, so that the `APP_DB_USER` role exists.

**Log retention**: the privacy policy promises that access logs are deleted within
30 days (`ACCESS_LOG_RETENTION_DAYS` in `apps/web/src/lib/legal.ts`). By default
Docker only limits their size, so enforce the age on a systemd host:

1. Set `MaxRetentionSec=30day` and `MaxFileSec=1day` under `[Journal]` in `/etc/systemd/journald.conf`,
   then `sudo systemctl restart systemd-journald`. This applies to the whole host's journal.
2. Start the stack with the journald override:
   `docker compose --env-file deploy/.env -f docker-compose.yml -f deploy/journald.yml up -d --build`

Also delete backups after 30 days (`BACKUP_RETENTION_DAYS`).

### Legal documents

`/privacy`, `/terms` and `/cookies` describe an instance run by an individual on
Vercel + Neon. The facts they state are in `apps/web/src/lib/legal.ts`: if you host
elsewhere, change `SERVICE_PROVIDERS` and the region. If you self-host a fork, you are
the data controller of your instance: put your own name and contact there.

## Security notes

- **Single origin.** The SPA and the API share one origin; CORS is restricted to
  `CORS_ORIGIN` with credentials.
- **Cookies.** Session cookies are `HttpOnly`, `SameSite=Lax`, `Secure` and
  `__Secure-`-prefixed in production (or whenever `BETTER_AUTH_URL` is https).
  Sessions last 7 days, refreshed daily; no cookie cache, so revocation is immediate.
- **CSRF.** Better-Auth checks `Origin` against the trusted origins; `/rpc`
  requires the `x-csrf-token: orpc` header (oRPC `SimpleCsrfProtection`), which
  cross-site forms cannot send; Hono's `csrf()` rejects cross-origin form posts.
- **Accounts.** Passwords are 10–128 characters. Sign-up requires accepting the
  current legal version (`LEGAL_VERSION` in `packages/api/src/legal.ts`), stored
  as `termsVersion`/`termsAcceptedAt`. Users can export their data
  (`account.export`) and delete their account with password confirmation
  (LGPD art. 18).
- **Email confirmation.** Sign-up emails a link that confirms the address, once and for good.
  It is never required: people sign in and use everything before confirming, and only see a
  reminder. The link works for 7 days, on any device; it confirms the address but signs nobody
  in, and opening it twice is harmless. Its token is signed, not stored, and travels in the URL
  fragment and a POST body (`packages/auth/src/confirm-email.ts`), so it stays out of access
  logs. Resetting the password also confirms the address.
- **Password reset.** Links work once, for 60 minutes, and the token is in the URL
  fragment, so it never reaches access logs. The database only stores its hash. A reset
  ends every session, cancels the account's other links and notifies the owner by email.
  The answer is the same whether or not the address has an account. Messages never include the
  account's name, which whoever signed up with the address chose.
- **Email quota** (`packages/auth/src/account-mail.ts`). Each IP can ask for 10 reset emails a
  day. Strangers can make the site send at most 3 per hour to one account, and links work for
  an hour, so the owner always has a valid one then; browsers that already signed in to the
  account have their own 3 per hour and 5 per day. Asking twice within a minute sends one
  message. The provider's 100 a day are split into 30 confirmations (at most 3 per account and
  10 per IP) and 32 resets, which can cost two emails each (the link and the "password changed"
  notice). Of those, 20 are for anyone and 12 are reserved for browsers that already signed in
  to an account at least a week old, which fall back to the first share when theirs is over.
  Using up one share doesn't affect the others, and the page says when no more emails can be
  sent. When the confirmations are over, new accounts work as usual and can ask for the link
  the next day. Someone with many IPs or old accounts could still use up all the resets until
  midnight UTC. On a larger email plan, raise `CONFIRMATIONS`, `OPEN_SHARE` and `RESERVE`.
- **Auth endpoints.** Only the Better-Auth endpoints the app uses are reachable
  (`AUTH_ENDPOINTS` in `apps/server/src/app.ts`); add to that list when you
  enable a new auth feature.
- **Terms.** Saving progress requires the current `LEGAL_VERSION` to be accepted
  (403 `TERMS_NOT_ACCEPTED` otherwise); export and account deletion always work.
- **Rate limiting.** Better-Auth limits all auth endpoints per IP (stricter on
  sign-in, sign-up, password change and account deletion), stored in Postgres.
  Failed sign-ins are also counted per account: 10 per 30 minutes from one IP and 60 per hour
  from all of them (the counters' keys are keyed hashes of the email). Browsers that already
  signed in to the account carry a `htfc.device` cookie and count separately, so a stranger
  failing on purpose can't lock the owner out of them, nor, from a single IP, out of a new
  one. If an attack from many IPs does block new browsers, resetting the password lets the
  owner in from the browser used for it. A new password invalidates
  the cookies set before it, and a browser is only known to the last account that signed in
  with it. `/rpc` is limited to 120
  requests/min per IP and per user (in memory, per API process).
- **Retries and idempotency.** Opening a database connection is retried with backoff
  (a scaled-to-zero database only costs a short wait); statements never are. Emails are
  retried with an `Idempotency-Key`. The web app has a 20 s limit per request and repeats only
  reads (`apps/web/src/lib/resilient-fetch.ts`). Each progress save has an id that names the
  copy it produces (`user_progress.recent_saves`) and lists the copies it may replace, so a
  save whose answer was lost isn't counted twice (unless 200 saves from other devices arrive
  before this one reconnects: `PROGRESS_RECENT_SAVES`), and two devices never overwrite each
  other. Progress requests also name the account, so a forgotten tab can't write to another one.
- **Caching.** Hashed assets are cached for a year and the HTML is always revalidated. API
  answers are `no-store`, and sessions are not cached on purpose, so revocation is immediate.
  Progress polling names the copy the device has and gets the document only when it changed.
  `/healthz` asks the database at most every 5 seconds.
- **Known gap.** Sign-up tells whether an email already has an account, and an account can be
  created with someone else's email. It stays unconfirmed, and the owner of the address can take
  it over by resetting its password. Closing this would mean requiring confirmation to sign in.
- **Retention.** In production the API deletes expired sessions, verification
  tokens and rate-limit counters at start-up and every hour
  (`apps/server/src/maintenance.ts`); on Vercel, a daily cron does it.
- **Database privileges.** The API connects as `APP_DB_USER`, which can only read
  and write rows. Only the one-shot `migrate` service uses the owner credentials.
- **IP trust chain.** Caddy replaces `X-Forwarded-For` with the connecting
  address. nginx trusts that header only from Caddy's fixed address
  (`EDGE_PROXY_IP`, real_ip module) and sends the result to the API as
  `X-Real-IP`, overwriting anything the client sent. The API and Better-Auth read
  only `X-Real-IP`, so the API must stay unreachable except through nginx (it
  has no published port; in development it binds to 127.0.0.1).
  The edge network has IPv6 enabled: otherwise Docker relays IPv6 visitors through
  its userland proxy and they all share the gateway's address, and therefore one
  rate-limit budget. This needs Docker 27+ and IPv6 on the host. After going live,
  check that real client addresses arrive, over both IPv4 and IPv6:
  `docker compose --env-file deploy/.env exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB" -c "select ip_address, count(*) from session group by 1"'`
  must not show only `172.29.240.1`.
  On Vercel, the platform sets `X-Real-IP` and overwrites any client-sent value.
- **Headers.** nginx (and Vercel, which reads them from `nginx.conf` at build time) sends a strict Content-Security-Policy (`'self'` only, no
  inline scripts; `'wasm-unsafe-eval'` for the WebAssembly engine), HSTS,
  `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` and `Permissions-Policy`.
  The service worker never serves the SPA shell for `/api`, `/rpc` or `/healthz`
  and never caches API responses.
- **Containers.** Non-root API image, read-only root filesystems,
  `no-new-privileges`, all capabilities dropped except what nginx/Postgres/Caddy
  need. Postgres has no published port. Secrets come only from `deploy/.env` at
  runtime and are never baked into images. Logs never include request bodies,
  cookies, passwords or SQL parameters.

## Git Hooks and Formatting

- Run checks: `pnpm run check`

## Project Structure

```
howthefuckchess/
├── apps/
│   ├── web/         # Frontend application (React + TanStack Router)
│   └── server/      # Backend API (Hono, ORPC)
├── packages/
│   ├── ui/          # Shared shadcn/ui components and styles
│   ├── api/         # API layer / business logic
│   ├── auth/        # Authentication configuration & logic
│   └── db/          # Database schema & queries
```

## Available Scripts

- `pnpm run dev`: Start all applications in development mode
- `pnpm run build`: Build all applications
- `pnpm run dev:web`: Start only the web application
- `pnpm run dev:server`: Start only the server
- `pnpm run check-types`: Check TypeScript types across all apps
- `pnpm run db:start` / `db:stop` / `db:down`: Manage the local dev Postgres (`docker-compose.dev.yml`)
- `pnpm run db:push`: Push schema changes to the dev database (development only)
- `pnpm run db:generate`: Generate a versioned SQL migration from the schema
- `pnpm run db:migrate`: Apply migrations to the database in `DATABASE_URL`
- `pnpm run db:studio`: Open database studio UI
- `pnpm run check`: Run Oxlint and Oxfmt
- `cd apps/web && pnpm run generate-pwa-assets`: Generate PWA assets
- `pnpm run docker:build`: Build the production images (reads `deploy/.env`)
- `pnpm run docker:up`: Build and start the production stack
- `pnpm run docker:logs`: Tail logs from the production stack
- `pnpm run docker:down`: Stop the production stack

## Better Auth Schema Generation

After changing auth plugins or schema options, run `pnpm run auth:generate` from the project root. The script runs the Better Auth CLI through `varlock run` from the owning app directory, loading the auth instance from `src/services.ts`. Review the schema changes, then generate a migration with `pnpm run db:generate --name <change>`.

## License

Copyright (C) 2026 Bernardo Fernandez and contributors.

Licensed under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`).
You may use, study, change and share it. If you run a modified version for other people
over a network, you must offer them its source code: point `REPOSITORY_URL` in
`apps/web/src/lib/legal.ts` (the "Source" link in the app) to your repository.

Third-party material keeps its own license:

- Chess pieces by Colin M.L. Burnett (Cburnett), [BSD license](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces).
- Bricolage Grotesque and JetBrains Mono fonts, [SIL Open Font License 1.1](https://openfontlicense.org).
