import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Database tests (npm run test:db). They connect to the Supabase project in .env.local and run
// every test inside a transaction that is rolled back, so nothing is left in the database.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["supabase/tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
