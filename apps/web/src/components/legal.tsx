import { cn } from "@howthefuckchess/ui/lib/utils";
import { Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Printer, TriangleAlert } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import {
  AGE_POLICY,
  CONTACT_EMAIL,
  COOKIE_NOTICE_STORAGE_KEY,
  LAST_UPDATED,
  LEGAL_DOCUMENTS,
  LEGAL_VERSION,
  REPOSITORY_URL,
  type LegalDocumentId,
  legalPlaceholdersPresent,
} from "@/lib/legal";

const ORDER: readonly LegalDocumentId[] = ["privacy", "terms", "cookies"];

/* ------------------------------------------------------------------ */
/* Links                                                               */
/* ------------------------------------------------------------------ */

/**
 * "Privacy · Terms · Cookies · Source", small and muted, for footers and menus.
 * The source link is required: the AGPL (section 13) makes whoever runs the app offer its code to users.
 * `newTab` keeps whatever the person was doing (a half-filled form) open.
 */
export function LegalLinks({
  className,
  newTab = false,
}: {
  className?: string;
  newTab?: boolean;
}) {
  return (
    <nav
      aria-label="Legal"
      className={cn("label flex flex-wrap items-center gap-x-2 gap-y-1", className)}
    >
      {ORDER.map((id, index) => (
        <span key={id} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden="true">·</span>}
          <Link
            to={LEGAL_DOCUMENTS[id].path}
            className="underline-offset-2 transition-colors hover:text-[var(--bone)] hover:underline"
            {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {LEGAL_DOCUMENTS[id].label}
          </Link>
        </span>
      ))}
      <span className="flex items-center gap-2">
        <span aria-hidden="true">·</span>
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="underline-offset-2 transition-colors hover:text-[var(--bone)] hover:underline"
        >
          Source
        </a>
      </span>
    </nav>
  );
}

/**
 * Required "I agree" checkbox for the sign-up form. Native `required`, so the
 * browser blocks submission until it's ticked. Its value is the accepted
 * LEGAL_VERSION, so `new FormData(form).get("acceptTerms")` yields the version
 * to send. The document links open in a new tab, so nothing typed is lost.
 */
export function TermsConsent({
  checked,
  onChange,
  disabled,
  id,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? `terms-${generatedId}`;
  const hintId = `${inputId}-hint`;
  const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;
  const linkClass =
    "font-medium text-[var(--bone)] underline decoration-[var(--signal)] underline-offset-2 hover:text-[var(--signal)]";

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-start gap-3">
        <input
          id={inputId}
          type="checkbox"
          name="acceptTerms"
          value={LEGAL_VERSION}
          required
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.currentTarget.checked)}
          aria-describedby={hintId}
          className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer accent-[var(--signal)] disabled:cursor-not-allowed"
        />
        <label
          htmlFor={inputId}
          className="cursor-pointer text-[13.5px] leading-snug text-[var(--bone-dim)]"
        >
          I've read and agree to the{" "}
          <Link to={LEGAL_DOCUMENTS.terms.path} className={linkClass} {...newTab}>
            Terms of Use
          </Link>{" "}
          and{" "}
          <Link to={LEGAL_DOCUMENTS.privacy.path} className={linkClass} {...newTab}>
            Privacy Policy
          </Link>
        </label>
      </div>
      <p id={hintId} className="label pl-[30px]">
        Links open in a new tab. Under {AGE_POLICY.adultAge}? You need a parent's or guardian's
        permission; under {AGE_POLICY.childAgeLimit}, they create the account.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cookie notice                                                       */
/* ------------------------------------------------------------------ */

function noticeDismissed(): boolean {
  try {
    return window.localStorage.getItem(COOKIE_NOTICE_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Non-blocking notice: the app only uses strictly necessary cookies and
 * storage, so there is nothing to consent to, but people must be told.
 * Dismissal is remembered per LEGAL_VERSION; without storage it only lasts
 * until the page reloads.
 *
 * A bar at the top of the document, in the normal flow: a floating notice
 * would sit on top of whatever the page keeps in that corner (the onboarding
 * button, the sidebar). Render it once, in the root layout, before the page.
 */
export function CookieNotice({ className }: { className?: string }) {
  const [open, setOpen] = useState(() => !noticeDismissed());
  if (!open) return null;

  const dismiss = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(COOKIE_NOTICE_STORAGE_KEY, new Date().toISOString());
    } catch {
      // Storage blocked (private mode, policy): the notice comes back next visit.
    }
  };

  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className={cn(
        "border-b border-[var(--line)] bg-[var(--surface-2)] pt-[env(safe-area-inset-top)] print:hidden",
        className,
      )}
    >
      <div className="mx-auto flex max-w-[1180px] flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 md:px-8">
        <p className="text-[13px] leading-snug text-[var(--bone-dim)]">
          We only use essential cookies and browser storage: to keep you signed in, save your
          progress and work offline. No ads, no analytics, no trackers.
        </p>
        <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto">
          <Link to={LEGAL_DOCUMENTS.cookies.path} className="btn btn-ghost btn-sm">
            Learn more
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={dismiss}>
            OK
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Document layout                                                     */
/* ------------------------------------------------------------------ */

export interface LegalSection {
  /** Anchor id (ASCII, kebab-case); also the table-of-contents target. */
  id: string;
  title: string;
  content: ReactNode;
}

// Body text rules for the documents; the content stays plain JSX.
const PROSE = cn(
  "text-[15px] leading-[1.7] text-[var(--bone-dim)]",
  "[&_p]:mt-3 [&_p:first-child]:mt-0",
  "[&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5",
  "[&_li]:pl-1 [&_li]:marker:text-[var(--muted-2)]",
  "[&_h3]:mt-6 [&_h3]:text-[16px] [&_h3]:font-semibold [&_h3]:tracking-[-0.02em] [&_h3]:text-[var(--bone)]",
  "[&_strong]:font-semibold [&_strong]:text-[var(--bone)]",
  "[&_a]:text-[var(--bone)] [&_a]:underline [&_a]:decoration-[var(--signal)] [&_a]:underline-offset-2 [&_a:hover]:text-[var(--signal)]",
  "[&_code]:rounded [&_code]:bg-white/[0.06] [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.86em] [&_code]:text-[var(--bone)]",
);

// Printing: swap the theme tokens for black on white; the chrome is print:hidden.
const PRINT = cn(
  "print:[--ink:#fff] print:[--surface:transparent] print:[--surface-2:transparent] print:[--bone:#000]",
  "print:[--bone-dim:#111] print:[--muted:#333] print:[--muted-2:#555] print:[--signal:#000]",
  "print:[--line:rgba(0,0,0,0.2)] print:[--line-strong:rgba(0,0,0,0.3)]",
);

/** mailto link that shows the address; placeholders render as-is until filled in. */
export function EmailLink({ address }: { address: string }) {
  return (
    <a
      href={`mailto:${address.replace(/^\[|\]$/g, "")}`}
      className="break-all text-[var(--bone)] underline decoration-[var(--signal)] underline-offset-2 hover:text-[var(--signal)]"
    >
      {address}
    </a>
  );
}

/** Highlighted box for plain-language summaries inside a document. */
export function LegalCallout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="mt-4 rounded-[var(--radius-tile)] border border-[var(--line)] bg-[var(--surface-2)] p-4 md:p-5 print:bg-transparent">
      <p className="!mt-0 font-semibold text-[var(--bone)]">{title}</p>
      <div className="mt-2">{children}</div>
    </aside>
  );
}

/**
 * Data table. On phones each row stacks into a card with inline labels, so it
 * reads top to bottom; wider screens get a regular table that scrolls inside
 * its own box if it has to, never the page. Explicit roles keep the table
 * semantics when CSS changes the display of its parts.
 */
export function LegalTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}) {
  const captionId = useId();
  const stackedCell = "max-sm:block max-sm:px-4 max-sm:py-1";
  const stackedLabel =
    "max-sm:before:mb-0.5 max-sm:before:block max-sm:before:text-[11.5px] max-sm:before:font-medium max-sm:before:text-[var(--muted-2)] max-sm:before:content-[attr(data-label)]";
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      // Keyboard users must be able to scroll the box when the table overflows it.
      tabIndex={0}
      className="mt-4 overflow-x-auto rounded-[var(--radius-tile)] border border-[var(--line)] print:overflow-visible"
    >
      <table
        role="table"
        className={cn(
          "w-full border-collapse text-left text-[13.5px] leading-snug max-sm:block print:min-w-0",
          columns.length > 2 && "sm:min-w-[600px]",
        )}
      >
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        <thead role="rowgroup" className="bg-[var(--surface-2)] max-sm:hidden print:bg-transparent">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column}
                role="columnheader"
                scope="col"
                className="px-3.5 py-2.5 align-bottom font-semibold text-[var(--bone)]"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-sm:block">
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              role="row"
              className="border-t border-[var(--line)] max-sm:block max-sm:py-2.5 max-sm:first:border-t-0"
            >
              {row.map((cell, cellIndex) =>
                cellIndex === 0 ? (
                  <th
                    key={cellIndex}
                    role="rowheader"
                    scope="row"
                    className={cn(
                      "px-3.5 py-3 align-top font-semibold text-[var(--bone)]",
                      stackedCell,
                    )}
                  >
                    {cell}
                  </th>
                ) : (
                  <td
                    key={cellIndex}
                    role="cell"
                    data-label={columns[cellIndex]}
                    className={cn("px-3.5 py-3 align-top", stackedCell, stackedLabel)}
                  >
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BackButton() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  if (canGoBack) {
    return (
      <button
        type="button"
        className="btn btn-ghost btn-sm -ml-2"
        onClick={() => router.history.back()}
      >
        <ArrowLeft size={16} /> Back
      </button>
    );
  }
  return (
    <Link to="/" className="btn btn-ghost btn-sm -ml-2">
      <ArrowLeft size={16} /> Back to the app
    </Link>
  );
}

/**
 * Shared page for /privacy, /terms and /cookies. The document body is pt-BR
 * (the authoritative version for Brazilian users) while the chrome around it
 * stays in English like the rest of the app. Needs no session or progress.
 */
export function LegalPage({
  document,
  summary,
  sections,
}: {
  document: LegalDocumentId;
  /** Plain-language summary shown above the table of contents. */
  summary?: ReactNode;
  sections: readonly LegalSection[];
}) {
  const current = LEGAL_DOCUMENTS[document];
  const showDevWarning = import.meta.env.DEV && legalPlaceholdersPresent();

  return (
    <div className={cn("app-ground min-h-svh", PRINT)}>
      <div className="mx-auto max-w-[760px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))] md:px-8">
        <header className="flex items-center justify-between gap-3 print:hidden">
          <BackButton />
          <button
            type="button"
            className="btn btn-ghost btn-sm -mr-2"
            onClick={() => window.print()}
          >
            <Printer size={15} /> Print
          </button>
        </header>

        {showDevWarning && (
          <div
            role="note"
            className="mt-4 flex items-start gap-2.5 rounded-[var(--radius-tile)] border border-[var(--amber)]/40 bg-[var(--amber)]/10 p-3.5 text-[13px] leading-snug text-[var(--amber)] print:hidden"
          >
            <TriangleAlert size={16} className="mt-px shrink-0" />
            <p>
              Dev only: some project details are still placeholders. Fill them in{" "}
              <code className="font-mono">apps/web/src/lib/legal.ts</code> before launch.
            </p>
          </div>
        )}

        <p lang="en" className="label mt-5 text-[12.5px] leading-relaxed print:hidden">
          This document is in Brazilian Portuguese, the authoritative version for users in Brazil.
          Version {LEGAL_VERSION}.
        </p>

        <article lang="pt-BR" className="mt-3" aria-labelledby="legal-title">
          <h1
            id="legal-title"
            className="display text-[clamp(2rem,5vw,2.75rem)] text-[var(--bone)]"
          >
            {current.title}
          </h1>
          <p className="label mt-3 text-[12.5px]">
            Última atualização: {LAST_UPDATED} · Versão {LEGAL_VERSION}
          </p>

          {summary && (
            <div className={cn("surface mt-6 p-5 md:p-6 print:border print:p-4", PROSE)}>
              {summary}
            </div>
          )}

          <nav aria-labelledby="legal-toc" className="mt-8 border-y border-[var(--line)] py-5">
            <h2 id="legal-toc" className="eyebrow">
              Nesta página
            </h2>
            <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-[14px] sm:grid-cols-2">
              {sections.map((section, index) => (
                <li key={section.id} className="flex gap-2">
                  <span className="mono w-5 shrink-0 text-right text-[12px] leading-[1.6] text-[var(--muted-2)]">
                    {index + 1}.
                  </span>
                  <Link
                    to={current.path}
                    hash={section.id}
                    resetScroll={false}
                    hashScrollIntoView={{ block: "start" }}
                    className="leading-snug text-[var(--bone-dim)] underline-offset-2 hover:text-[var(--bone)] hover:underline"
                  >
                    {section.title}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>

          {sections.map((section, index) => (
            <section key={section.id} aria-labelledby={section.id} className="mt-10">
              <h2
                id={section.id}
                className="scroll-mt-6 break-after-avoid text-[clamp(1.25rem,2.4vw,1.45rem)] font-semibold leading-tight text-[var(--bone)]"
              >
                <span className="mono mr-2 text-[0.8em] text-[var(--muted-2)]">{index + 1}.</span>
                {section.title}
              </h2>
              <div className={cn("mt-3", PROSE)}>{section.content}</div>
            </section>
          ))}
        </article>

        <footer className="mt-14 border-t border-[var(--line)] pt-6">
          <p className="label text-[12.5px]" lang="pt-BR">
            Dúvidas sobre este documento ou sobre seus dados: <EmailLink address={CONTACT_EMAIL} />.
          </p>
          <nav aria-label="Legal documents" className="mt-4 flex flex-wrap gap-2 print:hidden">
            {ORDER.filter((id) => id !== document).map((id) => (
              <Link
                key={id}
                to={LEGAL_DOCUMENTS[id].path}
                className="btn btn-outline btn-sm"
                lang="pt-BR"
              >
                {LEGAL_DOCUMENTS[id].title}
              </Link>
            ))}
          </nav>
        </footer>
      </div>
    </div>
  );
}
