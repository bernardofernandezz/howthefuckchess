import { cn } from "@howthefuckchess/ui/lib/utils";
import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { authErrorMessage, NETWORK_ERROR } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { useProgress } from "@/lib/progress";
import { client } from "@/utils/orpc";

let emailAvailable: Promise<boolean> | null = null;

/** Asked once per visit. If the answer doesn't come, nothing is shown and the next page asks again. */
function canSendEmail(): Promise<boolean> {
  emailAvailable ??= client.features().then(
    (features) => features.email,
    () => {
      emailAvailable = null;
      return false;
    },
  );
  return emailAvailable;
}

/**
 * The signed-in account's address, while it waits to be confirmed. Null once it
 * is, for guests, and where the site can't send e-mails. Nothing in the app
 * depends on it: it only decides whether to show a reminder.
 */
export function useUnconfirmedEmail() {
  const { mode } = useProgress();
  const { data: session } = authClient.useSession();
  const user = mode === "account" && session && !session.user.emailVerified ? session.user : null;
  const waiting = user !== null;
  const [available, setAvailable] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!waiting) return;
    let current = true;
    void canSendEmail().then((answer) => current && setAvailable(answer));
    return () => {
      current = false;
    };
  }, [waiting]);

  if (!user || !available) return null;

  const resend = async () => {
    setSending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({ email: user.email });
      if (error?.code === "EMAIL_ALREADY_VERIFIED") {
        // Confirmed meanwhile, on another device.
        authClient.$store.notify("$sessionSignal");
      } else if (error) {
        const message = authErrorMessage(error);
        toast.error(message.title, { description: message.description });
      } else {
        toast.success("Check your email", {
          description: "The link is on its way. Look in your spam folder too.",
        });
      }
    } catch {
      toast.error(NETWORK_ERROR.title, { description: NETWORK_ERROR.description });
    } finally {
      setSending(false);
    }
  };

  return { id: user.id, email: user.email, sending, resend };
}

/** Account whose reminder was put off, until the app is opened again. */
let putOffBy: string | null = null;

/** Reminder on the home page. The app works the same with or without it. */
export function ConfirmEmailNotice({ className }: { className?: string }) {
  const unconfirmed = useUnconfirmedEmail();
  const [putOff, setPutOff] = useState(putOffBy);
  if (!unconfirmed || putOff === unconfirmed.id) return null;

  return (
    <section
      className={cn(
        "surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
      aria-label="Confirm your email"
    >
      <div className="flex min-w-0 items-start gap-3">
        <MailCheck size={18} className="mt-0.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
        <p className="min-w-0 text-[13.5px] leading-relaxed text-[var(--muted)]">
          <strong className="font-semibold text-[var(--bone)]">Confirm your email.</strong> Password
          resets go to <span className="break-all text-[var(--bone-dim)]">{unconfirmed.email}</span>
          , so make sure it's right: open the link in our email, or get a new one.
        </p>
      </div>
      <div className="flex shrink-0 gap-1 pl-[30px] sm:pl-0">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => void unconfirmed.resend()}
          disabled={unconfirmed.sending}
        >
          {unconfirmed.sending ? "Sending…" : "Email me a link"}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            putOffBy = unconfirmed.id;
            setPutOff(unconfirmed.id);
          }}
        >
          Later
        </button>
      </div>
    </section>
  );
}

/** Under the address in "Account & privacy". */
export function ConfirmEmailStatus() {
  const unconfirmed = useUnconfirmedEmail();
  if (!unconfirmed) return null;
  return (
    <p className="mt-1 text-[12px] text-[var(--muted)]">
      Not confirmed yet.{" "}
      <button
        type="button"
        className="underline underline-offset-2 hover:text-[var(--bone)] disabled:opacity-50"
        onClick={() => void unconfirmed.resend()}
        disabled={unconfirmed.sending}
      >
        {unconfirmed.sending ? "Sending…" : "Email me a link"}
      </button>
    </p>
  );
}
