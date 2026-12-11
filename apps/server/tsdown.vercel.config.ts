import { fileURLToPath } from "node:url";

import { defineConfig } from "tsdown";

const vercelEnv = fileURLToPath(new URL("./src/env.vercel.ts", import.meta.url));

/** Self-contained bundle for the Vercel Function: no node_modules at runtime. */
export default defineConfig({
  entry: { index: "./src/vercel.ts" },
  format: "esm",
  platform: "node",
  outDir: "./dist-vercel",
  clean: true,
  deps: { alwaysBundle: [/.*/], neverBundle: ["pg-native", "cloudflare:sockets"] },
  plugins: [
    {
      name: "vercel-env",
      resolveId: (id) => (id === "./env.server" ? vercelEnv : null),
    },
  ],
});
