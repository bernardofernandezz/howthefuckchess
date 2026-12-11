/**
 * Replaces env.server.ts in the Vercel bundle: varlock loads .env.schema
 * through its CLI, which a single-file function doesn't ship. Same variables
 * and rules as .env.schema, read from the project's environment variables.
 */
import { z } from "zod";

import type { CoercedEnvSchema } from "./env";

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const publicUrl =
  process.env.BETTER_AUTH_URL || (productionHost ? `https://${productionHost}` : undefined);

const schema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https$/ }),
  CORS_ORIGIN: z.string().min(1),
  DATABASE_URL: z.string().min(1),
  RESEND_API_KEY: z.string().startsWith("re_").optional(),
  EMAIL_FROM: z.string().min(1).optional(),
});

const parsed = schema.safeParse({
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: publicUrl,
  CORS_ORIGIN: process.env.CORS_ORIGIN || publicUrl,
  DATABASE_URL: process.env.DATABASE_URL,
  RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
  EMAIL_FROM: process.env.EMAIL_FROM || undefined,
});
if (!parsed.success) {
  // Names only, never values.
  const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
  throw new Error(`Missing or invalid environment variables: ${names.join(", ")}`);
}

export const ENV: CoercedEnvSchema = {
  ...parsed.data,
  NODE_ENV: "production",
  // Unused: the platform owns the socket.
  PORT: 3000,
  HOST: "127.0.0.1",
  RATE_LIMIT_ENABLED: true,
};
