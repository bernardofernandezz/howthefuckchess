/**
 * Who gets an account e-mail (password reset, address confirmation), and when
 * not to send one.
 *
 * The provider's free plan sends 100 messages a day, so whoever could make the
 * site send them without bound could leave everyone without password reset.
 * Confirmations have a share of their own: nobody needs one to sign in, so
 * they wait for the next day rather than take messages from resets. The day's
 * resets are split in two: anyone can draw on the open share, and the reserve
 * is kept for people asking from a browser where they already signed in, to an
 * account that isn't brand new. Using up the open share doesn't take password
 * reset away from them, and they can draw on it once the reserve is over.
 *
 * A refusal is always explained, except a reset's hourly limit and cooldown:
 * they depend on the account, so explaining them would tell whether it exists.
 * Both leave a working link in its inbox, so "check your email" stays true.
 */
import type { Allowance, AttemptLimiter } from "./attempt-limiter";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How long a password reset link works. Not shorter than the PER_HOUR window (see above). */
export const RESET_LINK_MINUTES = 60;

/** Asking twice in a row (double click, retry after a lost answer) sends one message. */
const COOLDOWN = { name: "password-reset-cooldown", max: 1, windowMs: MINUTE };
/** Per account: enough for a lost message or two. */
const PER_HOUR = { name: "password-reset-hour", max: 3, windowMs: HOUR };
/** Known browsers have their own allowance, out of reach of strangers. */
const KNOWN_PER_HOUR = { name: "password-reset-known-hour", max: 3, windowMs: HOUR };
const KNOWN_PER_DAY = { name: "password-reset-known-day", max: 5, windowMs: DAY };
/** Per client address, for any account. */
const PER_ADDRESS = { name: "password-reset-address", max: 10, windowMs: DAY };

/** How long a confirmation link works: days, so that few people need a second one. */
export const CONFIRM_LINK_DAYS = 7;

/** Like the reset's, for confirmations. They go to whatever address was typed at sign-up. */
const CONFIRM_COOLDOWN = { name: "email-confirmation-cooldown", max: 1, windowMs: MINUTE };
const CONFIRM_PER_DAY = { name: "email-confirmation-day", max: 3, windowMs: DAY };
const CONFIRM_PER_ADDRESS = { name: "email-confirmation-address", max: 10, windowMs: DAY };

/**
 * The provider's 100 messages a day. A reset can cost two: the link and, once
 * it is used, the "password changed" notice. So 30 + 2 * (20 + 12), and the
 * rest is margin. Every day at the limit also fits in its 3,000 a month.
 */
const CONFIRMATIONS = { name: "email-confirmation-share", max: 30, windowMs: DAY };
const OPEN_SHARE = { name: "password-reset-open-share", max: 20, windowMs: DAY };
const RESERVE = { name: "password-reset-reserve", max: 12, windowMs: DAY };

/** Accounts younger than this can't draw on the reserve: they are free to create. */
const TRUSTED_ACCOUNT_AGE = 7 * DAY;

export type Account = { email: string; createdAt: Date };

/** `knownDevice`: the browser's last sign-in was to this account, with its current password. */
export type Requester = { account: Account; knownDevice: boolean };

export type Refusal =
  | { reason: "address" | "account"; retryAfter: number }
  /** One was asked for a moment ago, and may still be on its way. */
  | { reason: "cooldown"; retryAfter: number }
  /** Today's share is over; `reserveLeft` when a known browser could still ask. */
  | { reason: "quota"; reserveLeft: boolean };

/** The provider counts days in UTC, so the shares do too. */
const share = (limit: typeof OPEN_SHARE): Allowance => ({
  limit,
  subject: new Date().toISOString().slice(0, 10),
});

/** The shares someone can draw on, in order. */
const sharesFor = (requester: Requester | null): Allowance[] =>
  requester?.knownDevice && Date.now() - requester.account.createdAt.getTime() > TRUSTED_ACCOUNT_AGE
    ? [share(RESERVE), share(OPEN_SHARE)]
    : [share(OPEN_SHARE)];

const isQuotaError = (error: unknown) =>
  error instanceof Error && "quotaExceeded" in error && error.quotaExceeded === true;

export function createAccountMailPolicy(limiter: AttemptLimiter) {
  /** When the provider says the day is over, stop promising messages until tomorrow. */
  async function noteFailure(error: unknown): Promise<void> {
    if (!isQuotaError(error)) return;
    await Promise.all(
      [CONFIRMATIONS, OPEN_SHARE, RESERVE].map((limit) => limiter.exhaust(share(limit))),
    );
  }

  async function allUsedUp(allowances: readonly Allowance[]): Promise<boolean> {
    for (const allowance of allowances) {
      if (!(await limiter.isUsedUp(allowance))) return false;
    }
    return true;
  }

  /** Draws on the first share with something left. Null when there is none. */
  async function takeShare(requester: Requester): Promise<Allowance | null> {
    for (const allowance of sharesFor(requester)) {
      if ((await limiter.consume([allowance])) === null) return allowance;
    }
    return null;
  }

  return {
    noteFailure,

    /**
     * Decides on a reset request before anything else, and counts it against its
     * address. `knownAccount` is the account the browser is known to; for
     * anyone else the answer is the same whether or not the account exists.
     */
    async refuseReset(address: string, knownAccount: Account | null): Promise<Refusal | null> {
      const requester = knownAccount && { account: knownAccount, knownDevice: true };
      if (await allUsedUp(sharesFor(requester))) {
        const reserveLeft = !requester && !(await limiter.isUsedUp(share(RESERVE)));
        return { reason: "quota", reserveLeft };
      }
      if (knownAccount) {
        const day = { limit: KNOWN_PER_DAY, subject: knownAccount.email };
        if (await limiter.isUsedUp(day)) return { reason: "account", retryAfter: DAY / 1000 };
      }
      const retryAfter = await limiter.consume([{ limit: PER_ADDRESS, subject: address }]);
      return retryAfter === null ? null : { reason: "address", retryAfter };
    },

    /** Sends a reset link unless a limit was reached. A message that couldn't be sent isn't counted. */
    async sendReset(requester: Requester, deliver: () => Promise<void>): Promise<void> {
      const subject = requester.account.email;
      const limits = requester.knownDevice ? [KNOWN_PER_HOUR, KNOWN_PER_DAY] : [PER_HOUR];
      const own = [...limits, COOLDOWN].map((limit) => ({ limit, subject }));
      if ((await limiter.consume(own)) !== null) return;
      const drawnFrom = await takeShare(requester);
      if (!drawnFrom) return limiter.refund(own);
      try {
        await deliver();
      } catch (error) {
        await limiter.refund([...own, drawnFrom]);
        await noteFailure(error);
        throw error;
      }
    },

    /**
     * Sends a confirmation link, or says why not. As above, a message that
     * couldn't be sent isn't counted. The cooldown is per account, not per
     * e-mail: the link of one just deleted is no use to a new one.
     */
    async sendConfirmation(
      { userId, email, address }: { userId: string; email: string; address: string },
      deliver: () => Promise<void>,
    ): Promise<Refusal | null> {
      const cooldown = { limit: CONFIRM_COOLDOWN, subject: userId };
      const wait = await limiter.consume([cooldown]);
      if (wait !== null) return { reason: "cooldown", retryAfter: wait };
      const own = [
        { limit: CONFIRM_PER_DAY, subject: email },
        { limit: CONFIRM_PER_ADDRESS, subject: address },
      ];
      const retryAfter = await limiter.consume(own);
      if (retryAfter !== null) {
        await limiter.refund([cooldown]);
        return { reason: "account", retryAfter };
      }
      const today = share(CONFIRMATIONS);
      if ((await limiter.consume([today])) !== null) {
        await limiter.refund([cooldown, ...own]);
        return { reason: "quota", reserveLeft: false };
      }
      try {
        await deliver();
        return null;
      } catch (error) {
        await limiter.refund([cooldown, ...own, today]);
        await noteFailure(error);
        if (isQuotaError(error)) return { reason: "quota", reserveLeft: false };
        throw error;
      }
    },

    /**
     * After a reset, which cancels the account's other links: one can be asked
     * for again right away. The daily counts stay, or resetting over and over
     * would use up the shares.
     */
    async linksCancelled(email: string): Promise<void> {
      await limiter.reset(
        [PER_HOUR, KNOWN_PER_HOUR, COOLDOWN].map((limit) => ({ limit, subject: email })),
      );
    },
  };
}
