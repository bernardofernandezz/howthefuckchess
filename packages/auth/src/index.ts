import { createHmac, timingSafeEqual } from "node:crypto";

import { getIP } from "@better-auth/core/utils/ip";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { and, eq, type Database } from "@howthefuckchess/db";
import * as schema from "@howthefuckchess/db/schema/auth";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { parseCookies } from "better-auth/cookies";

import {
  CONFIRM_LINK_DAYS,
  createAccountMailPolicy,
  RESET_LINK_MINUTES,
  type Account,
  type Refusal,
} from "./account-mail";
import { createAttemptLimiter, type Allowance } from "./attempt-limiter";
import { confirmEmail } from "./confirm-email";

export type AuthConfig = {
  NODE_ENV: "development" | "production" | "test";
  BETTER_AUTH_URL: string;
  BETTER_AUTH_SECRET: string;
};

/**
 * Messages about the account, to its own address. May take long: they run in
 * the background. Reject with an error whose `quotaExceeded` is true when the
 * provider won't send more today.
 */
export type AccountEmails = {
  sendConfirmation: (message: {
    email: string;
    url: string;
    expiresInDays: number;
  }) => Promise<void>;
  sendPasswordReset: (message: {
    email: string;
    url: string;
    expiresInMinutes: number;
  }) => Promise<void>;
  sendPasswordChanged: (message: {
    email: string;
    resetUrl: string;
    changedAt: Date;
  }) => Promise<void>;
};

export type AuthOptions = {
  /** Public origins allowed to call the auth API (the web app's origin(s)). */
  trustedOrigins: readonly string[];
  /** Version of the legal-documents bundle a sign-up must accept. */
  legalVersion: string;
  /** Enable Better-Auth's rate limiter. */
  rateLimit: boolean;
  /** Log sink; must not write secrets or personal data. Defaults to Better-Auth's console logger. */
  log?: (level: "debug" | "info" | "warn" | "error", message: string, ...args: unknown[]) => void;
  /** Null turns password reset and e-mail confirmation off (no e-mail provider). */
  emails: AccountEmails | null;
  /** Keeps the process alive until work that outlives the response is done. Must not throw. */
  runInBackground: (work: Promise<unknown>) => void;
};

export const NAME_MAX_LENGTH = 60;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Header carrying the client IP, set (and overwritten) by our own reverse
 * proxy. Nothing else is trusted for the client address. See README "IP trust chain".
 */
export const CLIENT_IP_HEADER = "x-real-ip";

export const AUTH_ERRORS = {
  TERMS_NOT_ACCEPTED: {
    code: "TERMS_NOT_ACCEPTED",
    message: "Accept the current Terms of Use and Privacy Policy to create an account.",
  },
  INVALID_NAME: {
    code: "INVALID_NAME",
    message: `Name must be between 1 and ${NAME_MAX_LENGTH} characters.`,
  },
  INVALID_EMAIL_LENGTH: {
    code: "INVALID_EMAIL_LENGTH",
    message: `Email must be at most ${EMAIL_MAX_LENGTH} characters.`,
  },
  PASSWORD_REQUIRED: {
    code: "PASSWORD_REQUIRED",
    message: "Confirm your password to delete your account.",
  },
  FIELD_NOT_ALLOWED: {
    code: "FIELD_NOT_ALLOWED",
    message: "image is not allowed to be set",
  },
  TOO_MANY_ATTEMPTS: {
    code: "TOO_MANY_ATTEMPTS",
    message: "Too many sign-in attempts for this account. Please try again later.",
  },
  TOO_MANY_RESET_REQUESTS: {
    code: "TOO_MANY_RESET_REQUESTS",
    message: "Too many password reset requests. Please try again tomorrow.",
  },
  TOO_MANY_CONFIRMATION_EMAILS: {
    code: "TOO_MANY_CONFIRMATION_EMAILS",
    message: "Too many confirmation emails. Please try again tomorrow.",
  },
  CONFIRMATION_JUST_REQUESTED: {
    code: "CONFIRMATION_JUST_REQUESTED",
    message: "A confirmation email was requested a moment ago. Please wait a minute.",
  },
  SIGN_IN_REQUIRED: {
    code: "SIGN_IN_REQUIRED",
    message: "Sign in to get a confirmation email.",
  },
  EMAIL_UNAVAILABLE: {
    code: "EMAIL_UNAVAILABLE",
    message: "No more emails can be sent today.",
  },
  EMAIL_UNAVAILABLE_ON_NEW_DEVICE: {
    code: "EMAIL_UNAVAILABLE_ON_NEW_DEVICE",
    message:
      "No more emails can be sent today, except to browsers whose last sign-in was to this account.",
  },
} as const;

const SECONDS = { minute: 60, hour: 60 * 60, day: 60 * 60 * 24 } as const;

/**
 * Failed sign-ins allowed per account, on top of the per-address limit; a
 * successful one resets the count. Three separate allowances, so that a
 * stranger who keeps failing on purpose can't lock the owner out:
 * - each address has its own, smaller than the account's;
 * - the account's, whatever the address, stops guessing from many addresses;
 * - browsers that already signed in to the account (KNOWN_DEVICE_COOKIE) don't
 *   share either of them.
 * If an attack from many addresses uses up the second one, a password reset
 * makes the browser a known one: the owner always has a way in.
 */
const SIGN_IN_LIMITS = {
  address: { name: "sign-in-address", max: 10, windowMs: 30 * SECONDS.minute * 1000 },
  account: { name: "sign-in-account", max: 60, windowMs: SECONDS.hour * 1000 },
  knownDevice: { name: "sign-in-known-device", max: 10, windowMs: 10 * SECONDS.minute * 1000 },
} as const;

/**
 * Set in a browser once it signs in to an account, or resets its password. It
 * holds a keyed hash of the e-mail and the stored password hash: it can't be
 * forged, it gives no access by itself, and a new password makes the ones set
 * before it worthless.
 */
const KNOWN_DEVICE_COOKIE = "htfc.device";
const KNOWN_DEVICE_DAYS = 180;

/** Better-Auth's endpoint to get the confirmation e-mail again. */
const RESEND_PATH = "/send-verification-email";

function normalizeName(value: unknown): string {
  if (typeof value !== "string") throw APIError.from("BAD_REQUEST", AUTH_ERRORS.INVALID_NAME);
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > NAME_MAX_LENGTH) {
    throw APIError.from("BAD_REQUEST", AUTH_ERRORS.INVALID_NAME);
  }
  return name;
}

function readBody(body: unknown): Record<string, unknown> {
  return body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

/** There are no avatars: a client-chosen URL would be stored and echoed unvalidated. */
function assertNoImage(body: Record<string, unknown>): void {
  if ("image" in body) throw APIError.from("BAD_REQUEST", AUTH_ERRORS.FIELD_NOT_ALLOWED);
}

type AuthError = (typeof AUTH_ERRORS)[keyof typeof AUTH_ERRORS];

function refusedEmail(refusal: Refusal, tooMany: AuthError): APIError {
  if (refusal.reason === "quota") {
    const error = refusal.reserveLeft
      ? AUTH_ERRORS.EMAIL_UNAVAILABLE_ON_NEW_DEVICE
      : AUTH_ERRORS.EMAIL_UNAVAILABLE;
    return APIError.from("SERVICE_UNAVAILABLE", error);
  }
  const error = refusal.reason === "cooldown" ? AUTH_ERRORS.CONFIRMATION_JUST_REQUESTED : tooMany;
  return new APIError("TOO_MANY_REQUESTS", error, {
    "X-Retry-After": String(refusal.retryAfter),
  });
}

export function createAuth(env: AuthConfig, database: Database, options: AuthOptions) {
  const { legalVersion } = options;
  // Secure (and __Secure- prefixed) cookies in production and whenever the
  // public URL is https; plain http://localhost development keeps them off so
  // the browser still stores the session cookie.
  const secureCookies = env.NODE_ENV === "production" || env.BETTER_AUTH_URL.startsWith("https://");

  const assertTermsAccepted = (termsVersion: unknown) => {
    if (termsVersion !== legalVersion) {
      throw APIError.from("BAD_REQUEST", AUTH_ERRORS.TERMS_NOT_ACCEPTED);
    }
  };

  // Same normalization as Better-Auth (case-insensitive addresses).
  const normalizeEmail = (email: string) => email.trim().toLowerCase();

  // Only the header our reverse proxy (nginx in production, vite in
  // development) sets and overwrites. Never X-Forwarded-For.
  const ipAddress = { ipAddressHeaders: [CLIENT_IP_HEADER] };

  const keyedHash = (purpose: string, value: string) =>
    createHmac("sha256", env.BETTER_AUTH_SECRET).update(`${purpose}:${value}`).digest("base64url");
  // Stored instead of the address, so the counters hold no readable e-mail.
  const limiter = options.rateLimit
    ? createAttemptLimiter(database, (subject) => keyedHash("throttle", subject))
    : null;
  const accountMail = limiter && createAccountMailPolicy(limiter);

  const deviceCookie = {
    name: `${secureCookies ? "__Secure-" : ""}${KNOWN_DEVICE_COOKIE}`,
    options: {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookies,
      path: "/api/auth",
      maxAge: KNOWN_DEVICE_DAYS * SECONDS.day,
    },
  } as const;
  /** The account a browser claims to know, with what its device cookie depends on. */
  const findCredential = async (email: string) => {
    const [found] = await database
      .select({
        email: schema.user.email,
        createdAt: schema.user.createdAt,
        password: schema.account.password,
      })
      .from(schema.user)
      .innerJoin(
        schema.account,
        and(eq(schema.account.userId, schema.user.id), eq(schema.account.providerId, "credential")),
      )
      .where(eq(schema.user.email, normalizeEmail(email)))
      .limit(1);
    return found ?? null;
  };
  const deviceToken = (account: { email: string; password: string | null }) =>
    keyedHash("known-device", `${account.email}:${account.password}`);
  /** The account, when the browser that sent this cookie already signed in to it. */
  const knownAccount = async (cookie: string | null | undefined, email: string) => {
    if (!cookie) return null;
    const account = await findCredential(email);
    if (!account) return null;
    const expected = Buffer.from(deviceToken(account));
    const actual = Buffer.from(cookie);
    return actual.length === expected.length && timingSafeEqual(actual, expected) ? account : null;
  };

  const addressOf = (headers: Headers | undefined) =>
    (headers && getIP(headers, { advanced: { ipAddress } })) || "unknown";
  const signInAllowances = (email: string, headers: Headers | undefined) => {
    const subject = normalizeEmail(email);
    return {
      stranger: [
        { limit: SIGN_IN_LIMITS.address, subject: `${subject} ${addressOf(headers)}` },
        { limit: SIGN_IN_LIMITS.account, subject },
      ] satisfies Allowance[],
      knownDevice: [{ limit: SIGN_IN_LIMITS.knownDevice, subject }] satisfies Allowance[],
    };
  };
  const forgetSignInAttempts = async (email: string, headers: Headers | undefined) => {
    const { stranger, knownDevice } = signInAllowances(email, headers);
    await limiter?.reset([...stranger, ...knownDevice]);
  };
  /** E-mail of the account whose password a request has just reset, for the hook that answers it. */
  const passwordResetBy = new WeakMap<Request, string>();

  const { emails } = options;
  const passwordReset = emails && {
    resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * SECONDS.minute,
    // Whoever knew the old password is signed out everywhere.
    revokeSessionsOnPasswordReset: true,
    // Runs in the background, so the response is the same, and as fast,
    // whether or not the address has an account.
    sendResetPassword: async (
      { user, token }: { user: { email: string; createdAt: Date }; token: string },
      request?: Request,
    ) => {
      // In the fragment, which browsers never send: the token stays out of
      // access logs and Referer headers.
      const url = new URL("/reset-password", env.BETTER_AUTH_URL);
      url.hash = new URLSearchParams({ token }).toString();
      const deliver = () =>
        emails.sendPasswordReset({
          email: user.email,
          url: url.href,
          expiresInMinutes: RESET_LINK_MINUTES,
        });
      if (!accountMail) return deliver();
      const cookie = parseCookies(request?.headers.get("cookie") ?? "").get(deviceCookie.name);
      const account: Account = { email: normalizeEmail(user.email), createdAt: user.createdAt };
      const knownDevice = (await knownAccount(cookie, user.email)) !== null;
      await accountMail.sendReset({ account, knownDevice }, deliver);
    },
    onPasswordReset: async (
      { user }: { user: { id: string; email: string } },
      request?: Request,
    ) => {
      if (request) passwordResetBy.set(request, user.email);
      options.runInBackground(
        emails
          .sendPasswordChanged({
            email: user.email,
            resetUrl: new URL("/forgot-password", env.BETTER_AUTH_URL).href,
            changedAt: new Date(),
          })
          .catch(async (error: unknown) => {
            options.log?.("error", "Password changed e-mail failed", error);
            await accountMail?.noteFailure(error);
          })
          .catch((error: unknown) => {
            options.log?.("error", "Recording an e-mail failure failed", error);
          }),
      );
      // The password has changed by now: a failure here must not look like the reset failed.
      try {
        // Other reset links of this account stop working (they are the only
        // verification records whose value is a user id), and what was counted
        // against it is forgotten: whoever got here controls its e-mail.
        await database.delete(schema.verification).where(eq(schema.verification.value, user.id));
        await Promise.all([
          forgetSignInAttempts(user.email, request?.headers),
          accountMail?.linksCancelled(normalizeEmail(user.email)),
          // For the same reason, the address is now confirmed too.
          database
            .update(schema.user)
            .set({ emailVerified: true })
            .where(eq(schema.user.id, user.id)),
        ]);
      } catch (error) {
        options.log?.("error", "Cleanup after a password reset failed", error);
      }
    },
  };

  const emailVerification = emails && {
    sendOnSignUp: true,
    expiresIn: CONFIRM_LINK_DAYS * SECONDS.day,
    // At sign-up it runs in the background, and nobody waits for it. When the
    // person asks for another one, the answer says whether it was sent.
    sendVerificationEmail: async (
      { user, token }: { user: { id: string; email: string }; token: string },
      request?: Request,
    ) => {
      // In the fragment, like the reset link's.
      const url = new URL("/confirm-email", env.BETTER_AUTH_URL);
      url.hash = new URLSearchParams({ token }).toString();
      const deliver = () =>
        emails.sendConfirmation({
          email: user.email,
          url: url.href,
          expiresInDays: CONFIRM_LINK_DAYS,
        });
      if (!accountMail) return deliver();
      const refusal = await accountMail.sendConfirmation(
        {
          userId: user.id,
          email: normalizeEmail(user.email),
          address: addressOf(request?.headers),
        },
        deliver,
      );
      const askedFor = request && new URL(request.url).pathname.endsWith(RESEND_PATH);
      if (refusal && askedFor) {
        throw refusedEmail(refusal, AUTH_ERRORS.TOO_MANY_CONFIRMATION_EMAILS);
      }
    },
  };

  return betterAuth({
    database: drizzleAdapter(database, {
      provider: "pg",
      schema,
      // Multi-step changes (using up a reset link, ending the sessions and
      // saving the new password) happen completely or not at all.
      transaction: true,
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    // "info" logs include e-mail addresses (e.g. duplicate sign-ups): keep them out.
    logger: { level: "warn", log: options.log },
    trustedOrigins: [...options.trustedOrigins],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      // Confirming the address never stands between a person and their account:
      // messages get lost, and the provider's daily quota can run out.
      requireEmailVerification: false,
      ...passwordReset,
    },
    ...(emailVerification && { emailVerification }),
    // Reset tokens are stored hashed: reading the database doesn't yield working links.
    verification: { storeIdentifier: "hashed" },
    user: {
      additionalFields: {
        termsVersion: {
          type: "string",
          required: false,
          input: true,
        },
        termsAcceptedAt: {
          type: "date",
          required: false,
          input: false,
        },
      },
      deleteUser: {
        // Password-confirmed deletion (enforced in hooks.before below).
        // user_progress, sessions and accounts are removed by ON DELETE CASCADE.
        enabled: true,
      },
    },
    session: {
      expiresIn: 7 * SECONDS.day,
      updateAge: SECONDS.day,
      freshAge: SECONDS.day,
      // Every request validates the session against the database, so a
      // revoked session or deleted account takes effect immediately.
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: options.rateLimit,
      storage: "database",
      window: SECONDS.minute,
      max: 100,
      customRules: {
        "/sign-in/email": { window: SECONDS.minute, max: 5 },
        "/sign-up/email": { window: 10 * SECONDS.minute, max: 5 },
        "/delete-user": { window: 10 * SECONDS.minute, max: 5 },
        "/change-password": { window: 10 * SECONDS.minute, max: 5 },
        // The limit that counts is in account-mail.ts. This one never starts over while
        // requests keep coming, so it is only a backstop; its window is what keeps
        // the daily counters from being pruned.
        "/request-password-reset": { window: SECONDS.day, max: 200 },
        "/reset-password": { window: 10 * SECONDS.minute, max: 10 },
        // As above, the limit that counts is in account-mail.ts.
        [RESEND_PATH]: { window: 10 * SECONDS.minute, max: 10 },
        "/confirm-email": { window: 10 * SECONDS.minute, max: 30 },
      },
    },
    advanced: {
      useSecureCookies: secureCookies,
      backgroundTasks: { handler: options.runInBackground },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: secureCookies,
        path: "/",
      },
      ipAddress,
    },
    hooks: {
      // Early, cheap validation with clear 400s (before password hashing).
      before: createAuthMiddleware(async (ctx) => {
        const body = readBody(ctx.body);
        switch (ctx.path) {
          case "/sign-in/email": {
            if (typeof body.email === "string") {
              const allowances = signInAllowances(body.email, ctx.headers);
              const known =
                limiter && (await knownAccount(ctx.getCookie(deviceCookie.name), body.email));
              const retryAfter = await limiter?.consume(
                known ? allowances.knownDevice : allowances.stranger,
              );
              if (retryAfter) {
                throw new APIError("TOO_MANY_REQUESTS", AUTH_ERRORS.TOO_MANY_ATTEMPTS, {
                  "X-Retry-After": String(retryAfter),
                });
              }
            }
            return;
          }
          case "/sign-up/email": {
            assertNoImage(body);
            assertTermsAccepted(body.termsVersion);
            normalizeName(body.name);
            if (typeof body.email === "string" && body.email.length > EMAIL_MAX_LENGTH) {
              throw APIError.from("BAD_REQUEST", AUTH_ERRORS.INVALID_EMAIL_LENGTH);
            }
            return;
          }
          case "/update-user": {
            assertNoImage(body);
            if ("name" in body) normalizeName(body.name);
            if ("termsVersion" in body) assertTermsAccepted(body.termsVersion);
            return;
          }
          case "/request-password-reset": {
            if (typeof body.email === "string" && body.email.length > EMAIL_MAX_LENGTH) {
              throw APIError.from("BAD_REQUEST", AUTH_ERRORS.INVALID_EMAIL_LENGTH);
            }
            if (emails && accountMail && typeof body.email === "string") {
              const known = await knownAccount(ctx.getCookie(deviceCookie.name), body.email);
              const refusal = await accountMail.refuseReset(addressOf(ctx.headers), known);
              if (refusal) throw refusedEmail(refusal, AUTH_ERRORS.TOO_MANY_RESET_REQUESTS);
            }
            return;
          }
          case RESEND_PATH: {
            // Better-Auth would also send one to any address a stranger types.
            if (!(await getSessionFromCtx(ctx))) {
              throw APIError.from("UNAUTHORIZED", AUTH_ERRORS.SIGN_IN_REQUIRED);
            }
            return;
          }
          case "/delete-user": {
            if (typeof body.password !== "string" || body.password.length === 0) {
              throw APIError.from("BAD_REQUEST", AUTH_ERRORS.PASSWORD_REQUIRED);
            }
            return;
          }
          default:
            return;
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (isAPIError(ctx.context.returned)) return;
        if (ctx.path === "/delete-user") {
          ctx.setCookie(deviceCookie.name, "", { ...deviceCookie.options, maxAge: 0 });
          return;
        }
        /** From now on strangers failing to sign in can't keep this browser out. */
        const rememberDevice = async (email: string) => {
          const account = await findCredential(email);
          if (account) {
            ctx.setCookie(deviceCookie.name, deviceToken(account), deviceCookie.options);
          }
        };
        switch (ctx.path) {
          case "/sign-in/email":
          case "/sign-up/email": {
            const { email } = readBody(ctx.body);
            if (typeof email !== "string") return;
            // The right password: earlier mistypes no longer count.
            await Promise.all([rememberDevice(email), forgetSignInAttempts(email, ctx.headers)]);
            return;
          }
          case "/reset-password": {
            // Proved to own the account's e-mail.
            const email = ctx.request && passwordResetBy.get(ctx.request);
            if (email) await rememberDevice(email);
            return;
          }
          case "/change-password": {
            const email = ctx.context.session?.user.email;
            if (email) await rememberDevice(email);
            return;
          }
          default:
            return;
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          // Invariant for every way a user can be created: consent to the
          // current legal version is recorded with a server-side timestamp.
          before: async (user) => {
            assertTermsAccepted(user.termsVersion);
            return {
              data: {
                ...user,
                image: null,
                name: normalizeName(user.name),
                termsVersion: legalVersion,
                termsAcceptedAt: new Date(),
              },
            };
          },
        },
        update: {
          before: async (user) => {
            const data: Record<string, unknown> = { ...user };
            if ("image" in data) data.image = null;
            if ("name" in user && user.name !== undefined) data.name = normalizeName(user.name);
            if ("termsVersion" in user && user.termsVersion !== undefined) {
              // Re-acceptance of a newer legal version.
              assertTermsAccepted(user.termsVersion);
              data.termsAcceptedAt = new Date();
            }
            return { data };
          },
        },
      },
    },
    plugins: [confirmEmail()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
