/**
 * The progress API as the sync module needs it.
 *
 * Regular calls go through the app's oRPC client. Saves sent while the page
 * is going away use a second link whose requests carry `keepalive`, so the
 * browser finishes them after the page is gone.
 */
import type { AppRouterClient } from "@howthefuckchess/api/routers/index";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { SimpleCsrfProtectionLinkPlugin } from "@orpc/client/plugins";

import { ENV } from "@/env";
import { client } from "@/utils/orpc";

import type { ProgressTransport } from "./progress-sync";
import { withTimeout } from "./resilient-fetch";

/** Same origin rule as utils/orpc.ts: empty VITE_SERVER_URL means /rpc on this origin. */
const apiOrigin = ENV.VITE_SERVER_URL?.trim().replace(/\/+$/, "") || window.location.origin;

const keepaliveClient: AppRouterClient = createORPCClient(
  new RPCLink({
    url: `${apiOrigin}/rpc`,
    plugins: [new SimpleCsrfProtectionLinkPlugin()],
    fetch(request, init) {
      return fetch(request, {
        ...init,
        credentials: "include",
        keepalive: true,
        // The page may come back while this is in flight, and waits for it.
        signal: withTimeout(request.signal),
      });
    },
  }),
);

/** Every request names the account: the session may have moved on to another one in another tab. */
export function createProgressTransport(account: string): ProgressTransport {
  return {
    get: (input) => client.progress.get({ account, ...input }),
    save: (input, { keepalive }) =>
      (keepalive ? keepaliveClient : client).progress.save({ account, ...input }),
  };
}
