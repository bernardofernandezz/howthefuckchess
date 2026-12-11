/**
 * Account helpers shared by sign-up/sign-in, the Terms prompt and the
 * "Account & privacy" section: friendly error messages and the data export.
 */
import { client } from "@/utils/orpc";

import { todayKey } from "./progress";

/** Server-side limits (packages/auth): keep the form hints in step with them. */
export const NAME_MAX_LENGTH = 60;
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;

interface AuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
}

export interface FriendlyError {
  title: string;
  description?: string;
}

/**
 * Maps a Better-Auth error to copy a person can act on. It never says more
 * than the server already said (e.g. sign-in failures stay "wrong email or
 * password"), so it adds no account enumeration of its own.
 */
export function authErrorMessage(error: AuthErrorLike | null | undefined): FriendlyError {
  if (!error) return { title: "Something went wrong", description: "Please try again." };
  if (error.code === "TOO_MANY_ATTEMPTS") {
    return {
      title: "Too many attempts on this account",
      description:
        "Try again in an hour. If it's your account, resetting your password lets you in right away.",
    };
  }
  if (error.code === "TOO_MANY_RESET_REQUESTS") {
    return {
      title: "Too many reset requests today",
      description:
        "They came from your account or your network. Try again tomorrow. A link we emailed you in the last hour still works.",
    };
  }
  if (error.code === "TOO_MANY_CONFIRMATION_EMAILS") {
    return {
      title: "Too many confirmation emails today",
      description:
        "They came from your account or your network. If you got one, its link still works. Otherwise try again tomorrow: your account works as usual.",
    };
  }
  if (error.code === "CONFIRMATION_JUST_REQUESTED") {
    return {
      title: "You asked for one a moment ago",
      description: "Give it a minute, and look in your spam folder. Then you can ask again.",
    };
  }
  if (error.status === 429) {
    return {
      title: "Too many attempts",
      description: "For your security, wait a few minutes and try again.",
    };
  }
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return { title: "Wrong email or password", description: "Check both and try again." };
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return {
        title: "That email already has an account",
        description: "Sign in instead, or use another email.",
      };
    case "PASSWORD_TOO_SHORT":
      return {
        title: "Password too short",
        description: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
      };
    case "PASSWORD_TOO_LONG":
      return {
        title: "Password too long",
        description: `Use at most ${PASSWORD_MAX_LENGTH} characters.`,
      };
    case "INVALID_EMAIL":
    case "INVALID_EMAIL_LENGTH":
      return { title: "That email doesn't look right", description: "Check it for typos." };
    case "INVALID_NAME":
      return {
        title: "Check your name",
        description: `Use between 1 and ${NAME_MAX_LENGTH} characters.`,
      };
    case "TERMS_NOT_ACCEPTED":
      return {
        title: "Please accept the current Terms",
        description: "They may have just been updated. Reload the page, read them and try again.",
      };
    case "INVALID_PASSWORD":
      return {
        title: "That password isn't right",
        description: "Enter the password you sign in with.",
      };
    case "PASSWORD_REQUIRED":
      return { title: "Enter your password", description: "It confirms it's really you." };
    case "RESET_PASSWORD_DISABLED":
      return {
        title: "Password reset isn't available",
        description:
          "This site can't send emails right now. Contact us at the address in the Privacy Policy.",
      };
    case "EMAIL_UNAVAILABLE":
      return {
        title: "We can't send more emails today",
        description: "Try again tomorrow, or write to the address in the Privacy Policy.",
      };
    case "EMAIL_UNAVAILABLE_ON_NEW_DEVICE":
      return {
        title: "We can't send more emails today",
        description:
          "Try again tomorrow. If your account is over a week old, the browser you last signed in to it with may still work.",
      };
    case "VERIFICATION_EMAIL_NOT_ENABLED":
      return { title: "This site can't send emails right now" };
    case "SIGN_IN_REQUIRED":
    case "SESSION_EXPIRED":
      return {
        title: "Please sign in again",
        description: "For your security, this needs a recent sign-in.",
      };
    default:
      break;
  }
  if (error.status !== undefined && error.status >= 500) {
    return {
      title: "Something went wrong on our side",
      description: "Please try again in a moment.",
    };
  }
  return { title: error.message || "Something went wrong", description: "Please try again." };
}

export const NETWORK_ERROR: FriendlyError = {
  title: "Can't reach the server",
  description: "Check your connection and try again.",
};

/** Downloads everything the server holds about the account (LGPD access and portability). */
export async function downloadAccountExport(): Promise<void> {
  const data = await client.account.export();
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `howthefuckchess-data-${todayKey()}.json`;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before releasing the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
