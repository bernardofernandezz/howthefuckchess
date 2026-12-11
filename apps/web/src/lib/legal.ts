/**
 * Facts the legal documents (Privacy, Terms, Cookies) depend on.
 *
 * Every value in [square brackets] is a placeholder the owner MUST replace
 * before launch: the pages render these constants verbatim, and in dev a
 * banner warns while any placeholder is left. When a document changes
 * materially, bump LEGAL_VERSION in packages/api/src/legal.ts: sign-ups must
 * accept the current version and the cookie notice shows again.
 */
import { LEGAL_VERSION } from "@howthefuckchess/api/legal";

export { LEGAL_VERSION };

export const SERVICE_NAME = "howthefuckchess";

/** Public source code. Anyone can read, audit and self-host it. */
export const REPOSITORY_URL = "https://github.com/bernardofernandezz/howthefuckchess";

/** Name of the license in the repository's LICENSE file, shown in the Terms. */
export const LICENSE_NAME = "AGPL-3.0";

/**
 * Who runs this instance and decides how personal data is processed (controlador, LGPD art. 5º, VI).
 * This is an individual's open-source project, not a company: there is no CNPJ or registered office.
 * If you self-host a fork, you are the controller of your instance: put your own name and e-mail here.
 */
export const CONTROLLER = { name: "Bernardo Fernandez" } as const;

/**
 * Private channel for data-protection requests and everything else. An individual is a small-scale
 * agent (Resolução CD/ANPD 2/2022, art. 2º, I) and doesn't have to appoint an encarregado, but must
 * offer this channel (art. 11, § 1º). Not GitHub issues: those are public.
 */
export const CONTACT_EMAIL = "contato@bernardofernandezz.dev";

/**
 * Companies that process data for this instance (LGPD art. 39) and what each one does, as deployed
 * with deploy/vercel and Resend for e-mail. Hosting elsewhere (docker-compose.yml on a VPS)? List that provider instead.
 */
export const SERVICE_PROVIDERS = [
  {
    name: "Vercel Inc.",
    role: "entrega o site, executa a API e registra os acessos",
    privacyUrl: "https://vercel.com/legal/privacy-notice",
  },
  {
    name: "Databricks, Inc. (serviço Neon)",
    role: "guarda o banco de dados e as cópias usadas para recuperá-lo",
    privacyUrl: "https://www.databricks.com/legal/privacynotice",
  },
  {
    name: "Plus Five Five, Inc. (serviço Resend)",
    role: "envia os e-mails da conta, como os de confirmação do endereço e de recuperação de senha; recebe seu endereço de e-mail e o conteúdo da mensagem",
    privacyUrl: "https://resend.com/legal/privacy-policy",
  },
] as const;

/** Where the API and the database run: REGION in deploy/vercel/build.mjs and the Neon project's region. */
export const HOSTING_REGION = "São Paulo, Brasil";

/** Where those companies are based, and may also process data (LGPD art. 33, international transfer). */
export const PROVIDERS_COUNTRY = "Estados Unidos";

/** Database backups are overwritten after this many days, so deleted data leaves them by then. */
export const BACKUP_RETENTION_DAYS = 30;

/**
 * Age policy (ECA art. 2º; LGPD art. 14; Código Civil arts. 3º e 4º).
 * - From ADULT_AGE: may create an account on their own.
 * - From CHILD_AGE_LIMIT up to ADULT_AGE (adolescents): need a parent's or guardian's authorization.
 * - Below CHILD_AGE_LIMIT (children): no own account; only guest mode or an account the
 *   parent/guardian creates and controls, which is the specific consent of art. 14, § 1º.
 */
export const AGE_POLICY = { childAgeLimit: 12, adultAge: 18 } as const;

/** How long a sign-in lasts, renewed while the app is used (session.expiresIn in packages/auth). */
export const SESSION_DAYS = 7;

/** How long a browser is remembered for sign-in protection (KNOWN_DEVICE_DAYS in packages/auth). */
export const KNOWN_DEVICE_DAYS = 180;

/** Password reset links work for this long (RESET_LINK_MINUTES in packages/auth). */
export const RESET_LINK_MINUTES = 60;

/** Links that confirm an account's address work for this long (CONFIRM_LINK_DAYS in packages/auth). */
export const CONFIRM_LINK_DAYS = 7;

/** E-mail provider's free plan: message contents and logs are kept this long. */
export const EMAIL_LOG_RETENTION_DAYS = 30;

/** Rate-limit counters work in windows from 1 minute to 1 day; expired records must be purged within this many hours. */
export const RATE_LIMIT_RECORD_MAX_HOURS = 48;

/**
 * Server access logs are deleted after this many days. The 6 months of the Marco Civil (art. 15) bind
 * only legal entities run professionally for profit, so logs are kept just for security. The host must
 * enforce this: see "Log retention" in README.md.
 */
export const ACCESS_LOG_RETENTION_DAYS = 30;

/** Target to answer a data subject request (LGPD art. 19, II). */
export const REQUEST_RESPONSE_DAYS = 15;

/** Dismissal of the cookie notice; versioned so a new policy shows it again. */
export const COOKIE_NOTICE_STORAGE_KEY = `htfc.cookie-notice.${LEGAL_VERSION}`;

export const ANPD_URL = "https://www.gov.br/anpd";

export type LegalDocumentId = "privacy" | "terms" | "cookies";

export const LEGAL_DOCUMENTS = {
  privacy: { path: "/privacy", label: "Privacy", title: "Política de Privacidade" },
  terms: { path: "/terms", label: "Terms", title: "Termos de Uso" },
  cookies: { path: "/cookies", label: "Cookies", title: "Política de Cookies" },
} as const satisfies Record<LegalDocumentId, { path: string; label: string; title: string }>;

/** LEGAL_VERSION (an ISO date) as Brazilian readers expect it, e.g. "10 de dezembro de 2026". */
export const LAST_UPDATED = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(`${LEGAL_VERSION}T00:00:00Z`));

const PLACEHOLDER = /\[[^\]]+\]/;

/** Every value the documents render that the owner has to fill in. */
const OWNER_FACTS: readonly string[] = [
  ...Object.values(CONTROLLER),
  CONTACT_EMAIL,
  LICENSE_NAME,
  ...SERVICE_PROVIDERS.map((provider) => provider.name),
  HOSTING_REGION,
  PROVIDERS_COUNTRY,
];

/** True while any of these facts is still a "[PLACEHOLDER]"; drives the dev-only warning. */
export function legalPlaceholdersPresent(): boolean {
  return OWNER_FACTS.some((value) => PLACEHOLDER.test(value));
}
