/**
 * Error logging that never leaks secrets or personal data: no request
 * bodies, cookies, headers, query parameters or bound SQL values. Database
 * driver errors embed bound parameters in their message ("params: ..."), so
 * only the first line of a message and the stack frames are kept.
 */

const MAX_MESSAGE_LENGTH = 300;
const EMAIL_PATTERN = /[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g;

type ErrorSummary = {
  name: string;
  message: string;
  code?: string;
  status?: number;
  frames?: string[];
  cause?: ErrorSummary;
};

function firstLine(message: string): string {
  const line = message.split("\n", 1)[0] ?? "";
  const safe = line.replace(EMAIL_PATTERN, "[email]");
  return safe.length > MAX_MESSAGE_LENGTH ? `${safe.slice(0, MAX_MESSAGE_LENGTH)}…` : safe;
}

export function summarizeError(error: unknown, depth = 0): ErrorSummary {
  if (!(error instanceof Error)) {
    return {
      name: typeof error,
      message: typeof error === "string" ? firstLine(error) : "non-error value thrown",
    };
  }
  const summary: ErrorSummary = { name: error.name, message: firstLine(error.message) };
  const { code, status } = error as { code?: unknown; status?: unknown };
  if (typeof code === "string") summary.code = code;
  if (typeof status === "number") summary.status = status;
  const frames = error.stack
    ?.split("\n")
    .filter((line) => line.trimStart().startsWith("at "))
    .slice(0, 8)
    .map((line) => line.trim());
  if (frames?.length) summary.frames = frames;
  if (error.cause !== undefined && depth < 2)
    summary.cause = summarizeError(error.cause, depth + 1);
  return summary;
}

export function logError(scope: string, error: unknown): void {
  console.error(
    JSON.stringify({
      level: "error",
      scope,
      time: new Date().toISOString(),
      error: summarizeError(error),
    }),
  );
}

/** Logger for Better-Auth: messages are reduced to one line, arguments to error summaries. */
export function authLog(
  level: "debug" | "info" | "warn" | "error",
  message: string,
  ...args: unknown[]
): void {
  const entry = {
    level,
    scope: "auth",
    time: new Date().toISOString(),
    message: firstLine(message),
    ...(args.length
      ? { details: args.map((arg) => (arg instanceof Error ? summarizeError(arg) : typeof arg)) }
      : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
