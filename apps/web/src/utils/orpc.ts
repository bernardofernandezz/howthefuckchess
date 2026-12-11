import type { AppRouterClient } from "@howthefuckchess/api/routers/index";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { SimpleCsrfProtectionLinkPlugin } from "@orpc/client/plugins";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { resilientFetch } from "@/lib/resilient-fetch";

import { ENV } from "../env";

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        toast.error(`Error: ${error.message}`, {
          action: {
            label: "retry",
            onClick: () => {
              query.invalidate();
            },
          },
        });
      },
    }),
  });
}

export const queryClient = createQueryClient();

/** Empty VITE_SERVER_URL (the default) means /rpc is served on this origin. */
const apiOrigin = ENV.VITE_SERVER_URL?.trim().replace(/\/+$/, "") || window.location.origin;

/** Procedures that only read, and may be repeated when a request fails. */
const READS: ReadonlySet<string> = new Set(["features", "progress.get", "account.export"]);

export const link = new RPCLink({
  url: `${apiOrigin}/rpc`,
  // Sends `x-csrf-token: orpc`, required by the server's CSRF protection plugin.
  plugins: [new SimpleCsrfProtectionLinkPlugin()],
  fetch(request, init, _options, path) {
    return resilientFetch(
      request,
      { ...init, credentials: "include" },
      { repeatable: READS.has(path.join(".")) },
    );
  },
});

export const client: AppRouterClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
