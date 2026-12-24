import { defineConfig, devices } from "@playwright/test";
import { STATE_FILE } from "./e2e/auth-helpers";

/** Set BASE_URL to test a server that is already running elsewhere (e.g. `next start -p 3100`). */
const baseURL = process.env.BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results/e2e",
  fullyParallel: true,
  reporter: "list",
  // Signing in waits on Supabase, and `next dev` builds each page on its first visit.
  expect: { timeout: 15_000 },
  use: {
    baseURL,
  },
  projects: [
    // Signs in once as a test user (deleted again by the teardown); the screen tests reuse it.
    { name: "setup", testMatch: /auth\.setup\.ts/, teardown: "teardown" },
    { name: "teardown", testMatch: /auth\.teardown\.ts/ },
    {
      name: "phone",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, storageState: STATE_FILE },
    },
    {
      name: "desktop",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, storageState: STATE_FILE },
    },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3000",
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
