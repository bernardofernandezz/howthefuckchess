import { useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

import { authErrorMessage, NETWORK_ERROR, type FriendlyError } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { useProgress } from "@/lib/progress";

import { PasswordField } from "./password-field";

const CONFIRM_WORD = "DELETE";

/**
 * "Delete account" button plus its confirmation dialog: the password and
 * typing DELETE are both required. Uses a native <dialog> (focus trap,
 * Escape to close and an inert page come with it).
 */
export function DeleteAccountButton({ className }: { className?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Trash2 size={13} /> Delete account
      </button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        aria-labelledby="delete-account-title"
        className="m-auto w-[calc(100%-2rem)] max-w-[440px] rounded-[var(--radius-card)] border border-[var(--line-strong)] bg-[var(--surface)] p-0 text-[var(--bone)] shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        {open && <DeleteAccountForm onCancel={() => setOpen(false)} />}
      </dialog>
    </>
  );
}

function DeleteAccountForm({ onCancel }: { onCancel: () => void }) {
  const { endSession } = useProgress();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);
  const confirmId = useId();
  const errorId = useId();
  const confirmed = confirmation.trim() === CONFIRM_WORD;

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!confirmed || !password || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { error: failure } = await authClient.deleteUser({ password });
      if (failure) {
        setError(authErrorMessage(failure));
        return;
      }
    } catch {
      setError(NETWORK_ERROR);
      return;
    } finally {
      setBusy(false);
    }
    endSession();
    void navigate({ to: "/welcome", replace: true });
    toast.success("Your account was deleted", {
      description: "Your profile, progress and sessions were removed from our servers.",
    });
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 p-5 md:p-6"
      aria-describedby={error ? errorId : undefined}
    >
      <div>
        <h2
          id="delete-account-title"
          className="text-[19px] font-semibold tracking-[-0.03em] text-[var(--bone)]"
        >
          Delete your account?
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--muted)]">
          This permanently deletes your account, your progress and every session, on all devices. It
          can't be undone. Want a copy first? Use “Export my data”.
        </p>
      </div>

      <PasswordField
        label="Your password"
        name="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.currentTarget.value)}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={confirmId} className="text-[13px] font-medium text-[var(--bone-dim)]">
          Type {CONFIRM_WORD} to confirm
        </label>
        <input
          id={confirmId}
          name="confirm"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={confirmation}
          onChange={(event) => setConfirmation(event.currentTarget.value)}
          className="field"
        />
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="rounded-[var(--radius-tile)] bg-[var(--coral)]/[0.1] px-3.5 py-2.5 text-[13px] text-[var(--coral)]"
        >
          <strong className="font-semibold">{error.title}.</strong> {error.description}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn btn-coral" disabled={!confirmed || !password || busy}>
          {busy ? "Deleting…" : "Delete account"}
        </button>
      </div>
    </form>
  );
}
