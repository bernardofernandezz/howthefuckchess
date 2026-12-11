import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "./src/index.ts",
    migrate: "./src/migrate.ts",
  },
  format: "esm",
  outDir: "./dist",
  clean: true,
  deps: {
    alwaysBundle: [/@howthefuckchess\/.*/],
  },
  // Versioned SQL migrations ship next to the runner (dist/migrations).
  copy: [{ from: "../../packages/db/src/migrations", to: "./dist" }],
});
