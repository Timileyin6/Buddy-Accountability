import { expect, test } from "@playwright/test";

test("start page is white and uses Poppins", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Buddy");

  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(255, 255, 255)");
  const fontFamily = await body.evaluate((el) => getComputedStyle(el).fontFamily);
  expect(fontFamily).toMatch(/Poppins/);
});

test("manifest is served", async ({ request }) => {
  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  expect((await res.json()).name).toBe("Buddy");
});

test("app icons are served", async ({ request }) => {
  for (const path of ["/icon-192.png", "/icon-512.png", "/apple-icon.png", "/icon.png"]) {
    const res = await request.get(path);
    expect(res.ok(), path).toBe(true);
    expect(res.headers()["content-type"]).toContain("image/png");
  }
});
