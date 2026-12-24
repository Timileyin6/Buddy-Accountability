import { existsSync, readFileSync, rmSync } from "node:fs";
import { test as teardown } from "@playwright/test";
import { STATE_FILE, STATE_USER_FILE, deleteTestUser } from "./auth-helpers";

/** Deletes the screens test user made in auth.setup.ts. */
teardown("delete the screens test user", async () => {
  if (!existsSync(STATE_USER_FILE)) return;
  await deleteTestUser(readFileSync(STATE_USER_FILE, "utf8").trim());
  rmSync(STATE_USER_FILE);
  rmSync(STATE_FILE, { force: true });
});
