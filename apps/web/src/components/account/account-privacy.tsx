import { cn } from "@howthefuckchess/ui/lib/utils";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Download, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { LegalLinks } from "@/components/legal";
import { authErrorMessage, downloadAccountExport, NETWORK_ERROR } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { useProgress } from "@/lib/progress";

import { ConfirmEmailStatus } from "./confirm-email";
import { DeleteAccountButton } from "./delete-account-dialog";

const ROW =
  "flex w-full items-center gap-2 rounded-[var(--radius-tile)] border border-[var(--line)] px-3 py-2 text-left text-[12px] text-[var(--bone-dim)] transition-colors hover:border-[var(--line-strong)] disabled:pointer-events-none disabled:opacity-50";

/** Export, sign out everywhere, delete: the account rights the Privacy Policy promises, in one place. */
export function AccountPrivacySection() {
  const { mode } = useProgress();
  return (
    <section className="surface p-4" aria-labelledby="account-privacy-title">
      <div className="flex items-center justify-between">
        <h2 id="account-privacy-title" className="eyebrow">
          Account &amp; privacy
        </h2>
        <ShieldCheck size={13} className="text-[var(--muted)]" aria-hidden="true" />
      </div>
      {mode === "account" ? <AccountActions /> : <GuestActions />}
      <LegalLinks className="mt-3.5" />
    </section>
  );
}

/** "Export my data" as a standalone button (also offered on the Terms prompt). */
export function ExportDataButton({ className }: { className?: string }) {
  const { flush } = useProgress();
  const [busy, setBusy] = useState(false);
  const exportData = async () => {
    setBusy(true);
    try {
      // Include the latest changes in the export.
      await flush();
      await downloadAccountExport();
      toast.success("Your data is downloading", {
        description: "A JSON file with everything we hold about your account.",
      });
    } catch {
      toast.error("Couldn't export your data", {
        description: "Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      className={className}
      onClick={() => void exportData()}
      disabled={busy}
      aria-busy={busy}
    >
      <Download size={13} /> {busy ? "Preparing your file…" : "Export my data"}
    </button>
  );
}

function AccountActions() {
  const { data: session } = authClient.useSession();
  const { flush, endSession } = useProgress();
  const navigate = useNavigate();
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const revokeAll = async () => {
    if (!confirmRevoke) {
      setConfirmRevoke(true);
      return;
    }
    setRevoking(true);
    try {
      if (!(await flush())) {
        toast.error("Your latest progress isn't saved yet", {
          description: "Check your connection and try again. Signing out now would lose it.",
        });
        return;
      }
      const { error } = await authClient.revokeSessions();
      if (error) {
        const message = authErrorMessage(error);
        toast.error(message.title, { description: message.description });
        return;
      }
    } catch {
      toast.error(NETWORK_ERROR.title, { description: NETWORK_ERROR.description });
      return;
    } finally {
      setRevoking(false);
      setConfirmRevoke(false);
    }
    endSession();
    void navigate({ to: "/welcome", replace: true });
    toast.success("Signed out on all devices", {
      description: "Every session for your account has ended, including this one.",
    });
  };

  return (
    <>
      {session && (
        <div className="mt-3 space-y-2.5">
          <div>
            <p className="label text-[var(--muted-2)]">Name</p>
            <p className="mt-0.5 truncate text-[12.5px] text-[var(--bone-dim)]">
              {session.user.name}
            </p>
          </div>
          <div>
            <p className="label text-[var(--muted-2)]">Email</p>
            <p className="mt-0.5 truncate text-[12.5px] text-[var(--bone-dim)]">
              {session.user.email}
            </p>
            <ConfirmEmailStatus />
          </div>
        </div>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-[var(--muted)]">
        Your progress is saved to your account and syncs across your devices.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        <ExportDataButton className={ROW} />
        <button
          type="button"
          onClick={() => void revokeAll()}
          disabled={revoking}
          className={cn(ROW, confirmRevoke && "border-[var(--coral)]/50 bg-[var(--coral)]/[0.06]")}
        >
          <LogOut size={13} />
          {revoking
            ? "Signing out everywhere…"
            : confirmRevoke
              ? "Click again to sign out everywhere"
              : "Sign out of all devices"}
        </button>
        {confirmRevoke && !revoking && (
          <button
            type="button"
            onClick={() => setConfirmRevoke(false)}
            className="label w-full text-center text-[var(--muted-2)] hover:text-[var(--bone)]"
          >
            Never mind
          </button>
        )}
        <DeleteAccountButton className={cn(ROW, "text-[var(--coral)]")} />
      </div>
    </>
  );
}

function GuestActions() {
  const { clearGuestData } = useProgress();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteGuestData = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    clearGuestData();
    toast.success("Guest data deleted", {
      description: "Nothing from your guest session is left in this browser.",
    });
  };

  return (
    <>
      <p className="mt-3 text-[12px] leading-relaxed text-[var(--muted)]">
        You're playing as a guest. Guest progress stays in this browser only: clearing site data or
        switching devices loses it.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        <Link to="/welcome" className="btn btn-primary btn-sm w-full">
          Create an account to sync <ArrowRight size={12} />
        </Link>
        <button
          type="button"
          onClick={deleteGuestData}
          className={cn(
            ROW,
            "text-[var(--coral)]",
            confirmDelete && "border-[var(--coral)]/50 bg-[var(--coral)]/[0.06]",
          )}
        >
          <Trash2 size={13} />
          {confirmDelete ? "Click again to delete" : "Delete guest data on this device"}
        </button>
        {confirmDelete && (
          <button
            type="button"
            onClick={() => setConfirmDelete(false)}
            className="label w-full text-center text-[var(--muted-2)] hover:text-[var(--bone)]"
          >
            Never mind, keep it
          </button>
        )}
      </div>
    </>
  );
}
