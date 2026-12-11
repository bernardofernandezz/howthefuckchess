/**
 * `fetch` with a time limit and, for requests that are safe to repeat, retries.
 *
 * Only reads are repeated here. Writes are repeated by whoever knows how to do
 * it without applying them twice: progress saves by ProgressSync (each one
 * names its version and id), forms by the person.
 */
const TIMEOUT_MS = 20_000;
const ATTEMPTS = 3;
const BACKOFF_MS = 400;

/** The server, or the proxy in front of it, is briefly unavailable. */
const TRANSIENT_STATUS: ReadonlySet<number> = new Set([502, 503, 504]);

/** The signal, plus the time limit every request has. */
export function withTimeout(signal: AbortSignal): AbortSignal {
  // Browsers from before 2024 have no AbortSignal.any: no time limit there.
  if (typeof AbortSignal.any !== "function") return signal;
  return AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
}

/** Exponential, with jitter so that devices coming back together spread out. */
function backoff(attempt: number): Promise<void> {
  const ms = BACKOFF_MS * 2 ** (attempt - 1) * (0.5 + Math.random() / 2);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resilientFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  { repeatable = false }: { repeatable?: boolean } = {},
): Promise<Response> {
  const request = new Request(input, init);
  const attempts = repeatable ? ATTEMPTS : 1;
  for (let attempt = 1; ; attempt += 1) {
    const last = attempt >= attempts;
    try {
      // A request's body can only be sent once: keep the original for the next attempt.
      const response = await fetch(last ? request : request.clone(), {
        signal: withTimeout(request.signal),
      });
      if (last || !TRANSIENT_STATUS.has(response.status)) return response;
    } catch (error) {
      // Offline, cancelled or timed out: trying again at once won't help.
      if (last || !navigator.onLine || !(error instanceof TypeError)) throw error;
    }
    await backoff(attempt);
  }
}
