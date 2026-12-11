/**
 * Transactional e-mail through Resend's HTTP API (https://resend.com/docs/api-reference).
 * Only messages about the account are sent, and only to its own address.
 *
 * The texts never include the account's name: anyone can sign up with someone
 * else's address and a made-up name, which would let them write into these messages.
 */
import { setTimeout as sleep } from "node:timers/promises";

import type { AccountEmails } from "@howthefuckchess/auth";
import { createHash } from "node:crypto";

import { isProduction } from "./config";
import { ENV } from "./env.server";

const ENDPOINT = "https://api.resend.com/emails";
const ATTEMPTS = 3;
/** All the attempts fit in the web app's 20 seconds (a person may be waiting) and a function's 30. */
const TIMEOUT_MS = 4_500;
/** Longest wait between attempts. */
const MAX_BACKOFF_MS = 4_000;
const APP_NAME = "howthefuckchess";

type Message = {
  to: string;
  subject: string;
  paragraphs: string[];
  link?: { label: string; url: string };
};

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );

function toText({ paragraphs, link }: Message): string {
  const [first = "", ...rest] = paragraphs;
  return [first, ...(link ? [`${link.label}:\n${link.url}`] : []), ...rest, APP_NAME].join("\n\n");
}

function toHtml({ paragraphs, link }: Message): string {
  const paragraph = (text: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:1.55">${escapeHtml(text)}</p>`;
  const [first = "", ...rest] = paragraphs;
  const button = link
    ? `<p style="margin:24px 0"><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#d7ff5f;color:#0c0c0c;font-size:15px;font-weight:600;text-decoration:none">${escapeHtml(link.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;line-height:1.55;color:#555">Or paste this link into your browser:<br><span style="word-break:break-all">${escapeHtml(link.url)}</span></p>`
    : "";
  return `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#ffffff;color:#111111;font-family:system-ui,-apple-system,'Segoe UI',sans-serif">
<div style="max-width:480px;margin:0 auto">
<p style="margin:0 0 24px;font-size:17px;font-weight:700">${APP_NAME}</p>
${paragraph(first)}${button}${rest.map(paragraph).join("")}
</div></body></html>`;
}

/** Status and Resend's error name only: the response body may repeat the address. */
class EmailError extends Error {
  override name = "EmailError";
  constructor(
    readonly status: number,
    readonly reason: string,
    /** Seconds the provider asked to wait, if it did. */
    readonly retryAfter: number | null,
  ) {
    super(`Resend answered ${status} (${reason})`);
  }

  /** Nothing more can be sent until the provider's quota resets (midnight UTC, or the month). */
  get quotaExceeded(): boolean {
    return this.reason.includes("quota");
  }

  /** Others (bad key, unverified domain, quota) fail the same way every time. */
  get transient(): boolean {
    if (this.quotaExceeded) return false;
    return (
      this.status >= 500 ||
      this.status === 429 ||
      // An earlier attempt of ours is still being processed.
      this.reason === "concurrent_idempotent_requests"
    );
  }
}

/** Exponential, with jitter so that instances retrying together spread out. */
function backoffMs(attempt: number, error: unknown): number {
  const asked = error instanceof EmailError ? (error.retryAfter ?? 0) * 1_000 : 0;
  const exponential = 500 * 2 ** attempt * (0.5 + Math.random() / 2);
  return Math.min(MAX_BACKOFF_MS, Math.max(asked, exponential));
}

async function send(message: Message, idempotencyKey: string): Promise<void> {
  const body = JSON.stringify({
    from: ENV.EMAIL_FROM,
    to: [message.to],
    subject: message.subject,
    text: toText(message),
    html: toHtml(message),
  });

  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${ENV.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          // A retry after a lost response must not send the message twice.
          "Idempotency-Key": idempotencyKey,
          // Resend rejects requests without one.
          "User-Agent": "node",
        },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) {
        await response.body?.cancel();
        return;
      }
      const details = (await response.json().catch(() => null)) as { name?: unknown } | null;
      const reason = typeof details?.name === "string" ? details.name : "unknown";
      const retryAfter = Number(response.headers.get("retry-after") ?? Number.NaN);
      throw new EmailError(
        response.status,
        reason,
        Number.isFinite(retryAfter) ? retryAfter : null,
      );
    } catch (error) {
      const permanent = error instanceof EmailError && !error.transient;
      if (permanent || attempt >= ATTEMPTS) throw error;
      await sleep(backoffMs(attempt, error));
    }
  }
}

/** Derived from the content, so it doesn't reveal the token to whoever sees the key. */
const keyOf = (...parts: string[]) => createHash("sha256").update(parts.join("\n")).digest("hex");

function resend(): AccountEmails {
  return {
    sendConfirmation: ({ email, url, expiresInDays }) =>
      send(
        {
          to: email,
          subject: "Confirm your email",
          paragraphs: [
            `Someone created a ${APP_NAME} account with this email address. If it was you, confirm that the address is yours:`,
            `You only do this once. The link works for ${expiresInDays} days, and you can use your account in the meantime.`,
            "If it wasn't you, ignore this email: the address stays unconfirmed.",
          ],
          link: { label: "Confirm my email", url },
        },
        `email-confirmation/${keyOf(url)}`,
      ),
    sendPasswordReset: ({ email, url, expiresInMinutes }) =>
      send(
        {
          to: email,
          subject: "Reset your password",
          paragraphs: [
            `Someone asked to reset the password of the ${APP_NAME} account for this email address. If it was you, choose a new password:`,
            `The link works once, for ${expiresInMinutes} minutes.`,
            "If it wasn't you, ignore this email: your password stays the same.",
          ],
          link: { label: "Choose a new password", url },
        },
        `password-reset/${keyOf(url)}`,
      ),
    sendPasswordChanged: ({ email, resetUrl, changedAt }) =>
      send(
        {
          to: email,
          subject: "Your password was changed",
          paragraphs: [
            `The password of your ${APP_NAME} account was just changed, and every device was signed out. If it was you, there's nothing else to do.`,
            "If it wasn't you, someone may have access to your email. Secure your email account first, then reset your password using the link above.",
          ],
          link: { label: "Reset your password", url: resetUrl },
        },
        `password-changed/${keyOf(email, changedAt.toISOString())}`,
      ),
  };
}

/** Development without an e-mail provider: the link goes to the terminal. */
const terminal: AccountEmails = {
  sendConfirmation: async ({ url }) => console.log(`[dev] Email confirmation link: ${url}`),
  sendPasswordReset: async ({ url }) => console.log(`[dev] Password reset link: ${url}`),
  sendPasswordChanged: async () => console.log("[dev] Password changed e-mail"),
};

/**
 * Null in production without a provider: password reset and address
 * confirmation are then turned off (the app says so) instead of pretending that a message was sent.
 */
export function createAccountEmails(): AccountEmails | null {
  const { RESEND_API_KEY: key, EMAIL_FROM: from } = ENV;
  if (key && from) return resend();
  if (key || from) throw new Error("Set both RESEND_API_KEY and EMAIL_FROM, or neither");
  if (!isProduction) return terminal;
  console.warn(
    "RESEND_API_KEY and EMAIL_FROM are not set: password reset and email confirmation are turned off",
  );
  return null;
}
