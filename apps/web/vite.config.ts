import type { IncomingMessage } from "node:http";

import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { varlockVitePlugin } from "@varlock/vite-integration";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import { VitePWA } from "vite-plugin-pwa";

/** Same-origin API paths: served by the API server, never by the SPA or its service worker. */
const API_PATHS = ["/api/", "/api-reference", "/rpc/", "/healthz"] as const;

export default defineConfig(({ mode }) => {
  // Where the dev server forwards API calls. Override to point a second web
  // dev server at another API instance, e.g.
  //   VITE_DEV_API_PROXY=http://localhost:3105 pnpm -F web dev --port 3106
  const apiTarget =
    loadEnv(mode, process.cwd(), "VITE_DEV_").VITE_DEV_API_PROXY || "http://localhost:3000";

  const apiProxy: ProxyOptions = {
    target: apiTarget,
    // Keep the browser's Host/Origin so the API sees the public origin, like behind nginx.
    changeOrigin: false,
    configure(proxy) {
      // Mirror production: the proxy sets (and overwrites) the client IP header.
      proxy.on("proxyReq", (proxyReq, req: IncomingMessage) => {
        proxyReq.setHeader("x-real-ip", req.socket.remoteAddress ?? "");
      });
    },
  };

  return {
    server: {
      port: 3001,
      proxy: Object.fromEntries(API_PATHS.map((path) => [path, apiProxy])),
    },
    resolve: {
      tsconfigPaths: true,
    },
    plugins: [
      varlockVitePlugin({ ssrInjectMode: "auto-load" }),
      tailwindcss(),
      tanstackRouter({
        target: "react",
        autoCodeSplitting: true,
      }),
      react(),
      VitePWA({
        registerType: "autoUpdate",
        workbox: {
          globPatterns: ["**/*.{js,css,html,png,svg,ico,woff2,webmanifest}"],
          // Never answer API requests (or their navigations) with the cached SPA shell.
          navigateFallbackDenylist: [/^\/api(\/|-reference)/, /^\/rpc\//, /^\/healthz$/],
          // Only the precached build is cached; API responses always go to the network.
          runtimeCaching: [],
        },
        manifest: {
          name: "howthefuckchess",
          short_name: "howthefuckchess",
          description: "howthefuckchess - PWA Application",
          theme_color: "#0c0c0c",
        },
        pwaAssets: { disabled: false, config: true },
        devOptions: { enabled: true },
      }),
    ],
  };
});
