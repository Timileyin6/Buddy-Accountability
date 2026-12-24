import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Vitest 4 is used because it supports Node 20 (Vitest 5 needs Node 22+).
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "e2e/**", "supabase/**"],
  },
});
