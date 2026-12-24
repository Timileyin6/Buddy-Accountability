import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  PASSWORD,
  createTestUser,
  deleteTestUser,
  deleteTestUserByEmail,
  field,
  formAlert,
  newEmail,
  onboardedAt,
  realEmailConfigured,
  signInWithForm,
} from "./auth-helpers";

// These tests start signed out and use their own throwaway accounts.
test.use({ storageState: { cookies: [], origins: [] } });

const submit = (page: Page) => page.locator("form#auth ~ button[type=submit]").filter({ visible: true });
const needsRealEmail = "Add E2E_EMAIL=<your email> to .env.local to run the sign-up tests";

async function signOutFromApp(page: Page) {
  const phone = (page.viewportSize()?.width ?? 0) < 1024;
  // Phone: the Sign out row on Profile. Desktop: the Sign out button on Settings.
  await page.goto(phone ? "/profile" : "/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
}

test("signed-out visitors can only see Sign in", async ({ page }) => {
  for (const path of ["/", "/calendar", "/friends", "/profile", "/settings", "/notifications", "/welcome"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in/);
  }
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Apple/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("sign up → Welcome → Home, sign out, sign in again", async ({ page }) => {
  test.skip(!realEmailConfigured, needsRealEmail);
  const email = newEmail();
  try {
    await page.goto("/sign-in");
    await page.getByRole("button", { name: "Create account" }).first().click();
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await field(page, "Your name").fill("Ada");
    await field(page, "Email").fill(email);
    await field(page, "Password").fill(PASSWORD);
    await submit(page).click();

    // New accounts see the three Welcome steps first.
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByText("I already have an account")).toHaveCount(0);
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("heading", { name: "Let AI plan your week" })).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("button", { name: "Get started" }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(await onboardedAt(email)).not.toBeNull();

    // Welcome only shows once.
    await page.goto("/welcome");
    await expect(page).toHaveURL(/\/$/);

    await signOutFromApp(page);
    await page.goto("/calendar");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fcalendar$/);

    // Signing in again goes back to where they were heading, with no Welcome.
    await signInWithForm(page, email);
    await expect(page).toHaveURL(/\/calendar$/);
  } finally {
    await deleteTestUserByEmail(email);
  }
});

test("sign in, sign out, and pages are locked again", async ({ page }) => {
  const user = await createTestUser({ onboarded: true });
  try {
    await page.goto("/friends");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Ffriends$/);
    await signInWithForm(page, user.email);
    await expect(page).toHaveURL(/\/friends$/);

    await signOutFromApp(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/sign-in/);
  } finally {
    await deleteTestUser(user.id);
  }
});

test("a new account that hasn't finished Welcome is sent there; Skip finishes it", async ({ page }) => {
  const user = await createTestUser({ onboarded: false });
  try {
    await page.goto("/sign-in");
    await signInWithForm(page, user.email);
    await expect(page).toHaveURL(/\/welcome$/);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/welcome");
    await expect(page).toHaveURL(/\/$/);
  } finally {
    await deleteTestUser(user.id);
  }
});

test("friendly message: wrong password", async ({ page }) => {
  const user = await createTestUser({ onboarded: true });
  try {
    await page.goto("/sign-in");
    await signInWithForm(page, user.email, "not-the-password");
    await expect(formAlert(page)).toHaveText("That email or password isn't right.");
    await expect(page).toHaveURL(/\/sign-in$/);
  } finally {
    await deleteTestUser(user.id);
  }
});

test("friendly messages: short password, email taken", async ({ page }) => {
  test.skip(!realEmailConfigured, needsRealEmail);
  const user = await createTestUser({ onboarded: true });
  try {
    await page.goto("/sign-in");
    await page.getByRole("button", { name: "Create account" }).first().click();
    await field(page, "Your name").fill("Ada");
    await field(page, "Email").fill(user.email);
    await field(page, "Password").fill("short");
    await submit(page).click();
    await expect(formAlert(page)).toHaveText("Password needs at least 8 characters.");

    await field(page, "Password").fill(PASSWORD);
    await submit(page).click();
    await expect(formAlert(page)).toHaveText("There's already an account with this email. Try signing in.");
  } finally {
    await deleteTestUser(user.id);
  }
});

test("Forgot password opens from Sign in and checks the email", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await field(page, "Email").fill("not-an-email");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(formAlert(page)).toHaveText("Please enter a valid email.");
});
