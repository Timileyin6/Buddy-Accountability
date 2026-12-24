/**
 * Visual check: screenshots of the designs and of the app, side by side.
 *
 *   npm run screens              (app at http://localhost:3000 must be running: npm run dev)
 *   npm run screens -- app       only the app pages
 *   npm run screens -- ref       only the designs
 *   npm run screens -- app home  only pages whose name contains "home"
 *
 * Writes:
 *   test-results/reference/<name>.png  each design frame from design/screenshots/ and design/Desktop*.html
 *   test-results/screens/<name>.png    each app page at 390x844 (phone-*) and 1440x900 (desktop-*)
 *   test-results/compare.html          design and app next to each other
 *
 * The app pages are taken signed in as a new test account holding the design's Monday of tasks,
 * with the browser clock at the design's moment (Mon 14 Dec 2026, 12:55 PM). Empty states use a
 * second new account with no tasks. The seeded account gets partners like the designs' (on the
 * real today, since partner weeks use the database clock) and an invite from "Tolu". All the
 * accounts are deleted at the end.
 */
import { chromium } from "@playwright/test";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { api, createPartner, createSeededUser, createTestUser, deleteTestUser, DESIGN_NOW, PASSWORD } from "../e2e/test-users.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, "test-results");
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

const [mode = "all", filter = ""] = process.argv.slice(2);

/** Canvas frame title → reference file name. */
const FRAMES = {
  Home: "phone-home",
  Calendar: "phone-calendar-month",
  Friends: "phone-friends",
  Profile: "phone-profile",
  Welcome: "phone-welcome",
  "Sign in": "phone-sign-in",
  "Accept invite": "phone-accept-invite",
  Settings: "phone-settings",
  "Task details": "phone-task-details",
  "Task colours": "phone-task-colours",
  Notifications: "phone-notifications",
  "Friend's week": "phone-friend-week",
  "Home, first day": "phone-home-empty",
  "Calendar, nothing planned": "phone-calendar-empty",
  "Friends, no partners yet": "phone-friends-empty",
  "Focus timer": "phone-focus-timer",
  "Calendar · Year": "phone-calendar-year",
  "Calendar · Month": "phone-calendar-month-2",
  "Calendar · Week": "phone-calendar-week",
  "Calendar · Day": "phone-calendar-day",
  "Desktop · Home": "desktop-home",
  "Desktop · Calendar": "desktop-calendar-week",
  "Desktop · Profile": "desktop-profile",
  "Desktop · Friends": "desktop-friends",
};

/** design/Desktop*.html → reference file name. */
const STATIC = {
  "DesktopAddTask.html": "desktop-add-task",
  "DesktopTaskDetail.html": "desktop-task-details",
  "DesktopFocusTimer.html": "desktop-focus-timer",
  "DesktopNotifications.html": "desktop-notifications",
  "DesktopSettings.html": "desktop-settings",
  "DesktopTaskColours.html": "desktop-task-colours",
  "DesktopCalendarYear.html": "desktop-calendar-year",
  "DesktopCalendarMonth.html": "desktop-calendar-month",
  "DesktopCalendarDay.html": "desktop-calendar-day",
};

const click = (name) => async (page) => {
  await page.getByRole("button", { name, exact: true }).first().click();
  await page.waitForTimeout(300);
};

/** App pages. `ref` is the reference image to compare with. */
const PAGES = [
  // Phone
  { name: "phone-home", path: "/", ref: "phone-home" },
  { name: "phone-home-add-task", path: "/", act: click("Add task"), note: "Add task sheet open" },
  { name: "phone-home-ai-chat", path: "/", act: click("Plan with AI"), note: "Planning assistant open" },
  { name: "phone-home-empty", path: "/", ref: "phone-home-empty", as: "empty" },
  { name: "phone-calendar-year", path: "/calendar?view=year", ref: "phone-calendar-year" },
  { name: "phone-calendar-month", path: "/calendar?view=month", ref: "phone-calendar-month" },
  { name: "phone-calendar-week", path: "/calendar?view=week", ref: "phone-calendar-week" },
  { name: "phone-calendar-day", path: "/calendar?view=day", ref: "phone-calendar-day" },
  { name: "phone-calendar-empty", path: "/calendar?empty=1", ref: "phone-calendar-empty" },
  { name: "phone-friends", path: "/friends", ref: "phone-friends" },
  { name: "phone-friends-empty", path: "/friends?empty=1", ref: "phone-friends-empty" },
  { name: "phone-friend-week", path: "/friends/TOLU", ref: "phone-friend-week" },
  { name: "phone-profile", path: "/profile", ref: "phone-profile" },
  { name: "phone-task-details", path: "TASK", ref: "phone-task-details" },
  { name: "phone-focus-timer", path: "TASK/focus", ref: "phone-focus-timer" },
  { name: "phone-notifications", path: "/notifications", ref: "phone-notifications" },
  { name: "phone-settings", path: "/settings", ref: "phone-settings" },
  { name: "phone-task-colours", path: "/settings/colours", ref: "phone-task-colours" },
  { name: "phone-welcome", path: "/welcome", ref: "phone-welcome", as: "fresh" },
  { name: "phone-sign-in", path: "/sign-in", ref: "phone-sign-in", as: "out" },
  { name: "phone-accept-invite", path: "/join/INVITE", ref: "phone-accept-invite" },
  // Desktop
  { name: "desktop-home", path: "/", ref: "desktop-home", desktop: true },
  { name: "desktop-add-task", path: "/", act: click("New task"), ref: "desktop-add-task", desktop: true },
  { name: "desktop-calendar-week", path: "/calendar", ref: "desktop-calendar-week", desktop: true },
  { name: "desktop-calendar-year", path: "/calendar?view=year", ref: "desktop-calendar-year", desktop: true },
  { name: "desktop-calendar-month", path: "/calendar?view=month", ref: "desktop-calendar-month", desktop: true },
  { name: "desktop-calendar-day", path: "/calendar?view=day", ref: "desktop-calendar-day", desktop: true },
  { name: "desktop-friends", path: "/friends", ref: "desktop-friends", desktop: true },
  { name: "desktop-profile", path: "/profile", ref: "desktop-profile", desktop: true },
  { name: "desktop-task-details", path: "TASK", ref: "desktop-task-details", desktop: true },
  { name: "desktop-focus-timer", path: "TASK/focus", ref: "desktop-focus-timer", desktop: true },
  { name: "desktop-notifications", path: "/notifications", ref: "desktop-notifications", desktop: true },
  { name: "desktop-settings", path: "/settings", ref: "desktop-settings", desktop: true },
  { name: "desktop-task-colours", path: "/settings/colours", ref: "desktop-task-colours", desktop: true },
  { name: "desktop-home-empty", path: "/", as: "empty", desktop: true, note: "No desktop design; phone empty state in the desktop layout" },
];

async function settle(page) {
  // Hide the Next.js dev-tools badge so it never covers the screen.
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}

async function references(browser) {
  const dir = join(OUT, "reference");
  await mkdir(dir, { recursive: true });

  // The design canvas: one iframe per screen, titled with the screen's name.
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(pathToFileURL(join(ROOT, "design", "screenshots", "Calendar planner app design.html")).href);
  await page.waitForFunction(() => document.querySelectorAll("iframe").length >= 24, null, { timeout: 60_000 });
  await page.waitForTimeout(3000);
  for (const [title, name] of Object.entries(FRAMES)) {
    if (filter && !name.includes(filter)) continue;
    const frame = page.locator(`iframe[title="${title}"]`);
    if ((await frame.count()) === 0) {
      console.warn(`  ! no frame titled "${title}"`);
      continue;
    }
    // Chromium does not paint frames far off screen: scroll to it and let it paint first.
    // A blank capture is a tiny PNG: wait and try again.
    await frame.first().scrollIntoViewIfNeeded();
    let shot;
    for (let attempt = 0; attempt < 5; attempt++) {
      await page.waitForTimeout(1200);
      shot = await frame.first().screenshot();
      if (shot.length > 15_000) break;
    }
    await writeFile(join(dir, `${name}.png`), shot);
    console.log(`  reference ${name}`);
  }
  await page.close();

  // The extra desktop designs open directly.
  const desk = await browser.newPage({ viewport: DESKTOP });
  for (const [file, name] of Object.entries(STATIC)) {
    if (filter && !name.includes(filter)) continue;
    await desk.goto(pathToFileURL(join(ROOT, "design", file)).href);
    await settle(desk);
    await desk.screenshot({ path: join(dir, `${name}.png`) });
    console.log(`  reference ${name}`);
  }
  await desk.close();
}

/** A browser context with the clock at the design's moment, signed in as `email` (or signed out). */
async function signedIn(browser, email) {
  const context = await browser.newContext({ viewport: PHONE });
  await context.clock.install({ time: DESIGN_NOW });
  if (!email) return context;
  const page = await context.newPage();
  await page.goto(BASE + "/sign-in");
  await page.getByLabel("Email", { exact: true }).filter({ visible: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(PASSWORD);
  await page.locator("form#auth ~ button[type=submit]").filter({ visible: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"));
  await page.close();
  return context;
}

async function app(browser) {
  const dir = join(OUT, "screens");
  await mkdir(dir, { recursive: true });
  // seeded: the design's tasks; empty: no tasks; fresh: hasn't finished Welcome; out: signed out
  const seeded = await createSeededUser();
  const empty = await createTestUser({ onboarded: true });
  const fresh = await createTestUser({ onboarded: false });
  const partners = [
    await createPartner(seeded.id, {
      name: "Tolu A.",
      color: "#4F7CFF",
      tasks: [
        { title: "Morning run", from: 8, to: 9, done: true, category: "Health" },
        { title: "Thesis writing", from: 9.5, to: 11, done: true },
        { title: "Lab meeting", from: 13, to: 14, done: true, category: "Work" },
        { title: "Read 2 papers", from: 15, to: 16 },
        { title: "Cook dinner", from: 18, to: 19, category: "Personal" },
        { title: "Thesis writing", from: 9, to: 11, days: 1 },
        { title: "Gym", from: 18, to: 19, days: 1, category: "Health" },
      ],
    }),
    await createPartner(seeded.id, {
      name: "Maya R.",
      color: "#FF8A3D",
      tasks: [
        { title: "Stats lecture", from: 9, to: 10, done: true, category: "Classes" },
        { title: "Problem set", from: 11, to: 12, done: true, category: "Classes" },
        { title: "Gym", from: 15, to: 16, category: "Health" },
      ],
    }),
    await createPartner(seeded.id, { name: "Kemi O.", color: "#22B07D", shares: "busy", tasks: [{ title: "Gym", from: 7, to: 8 }, { title: "Client report", from: 10, to: 12 }] }),
  ];
  // Someone not yet a partner, whose invite the seeded account opens.
  const inviter = await createTestUser({ onboarded: true, name: "Tolu A." });
  const code = Array.from({ length: 10 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 31)]).join("");
  await api("/rest/v1/invites", { method: "POST", body: { code, inviter_id: inviter.id } });
  try {
    const contexts = {
      seeded: await signedIn(browser, seeded.email),
      empty: await signedIn(browser, empty.email),
      fresh: await signedIn(browser, fresh.email),
      out: await signedIn(browser, null),
    };
    // Task details and the focus timer show Literature review on the design's Monday.
    const task = `/tasks/${seeded.ids["Literature review"]}_2026-12-14`;
    for (const p of PAGES) {
      if (filter && !p.name.includes(filter)) continue;
      const path = p.path.replace("TASK", task).replace("TOLU", partners[0].id).replace("INVITE", code);
      await shoot(contexts[p.as ?? "seeded"], p, path, dir);
    }
    await Promise.all(Object.values(contexts).map((c) => c.close()));
  } finally {
    await Promise.all([seeded, empty, fresh, inviter, ...partners].map((u) => deleteTestUser(u.id)));
  }
}

async function shoot(context, p, path, dir) {
  await context.clock.setSystemTime(DESIGN_NOW);
  const page = await context.newPage();
  await page.setViewportSize(p.desktop ? DESKTOP : PHONE);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto(BASE + path);
  // Pages stay blank until the data has loaded.
  await page.locator("h1, h2").filter({ visible: true }).first().waitFor({ timeout: 20_000 }).catch(() => {});
  await settle(page);
  if (p.act) await p.act(page);
  await page.screenshot({ path: join(dir, `${p.name}.png`) });
  const status = res?.status() ?? 0;
  console.log(`  screen ${p.name} ${status !== 200 ? `(HTTP ${status})` : ""}${errors.length ? ` errors: ${errors.join("; ")}` : ""}`);
  await page.close();
}

async function comparePage() {
  const refs = new Set(await readdir(join(OUT, "reference")).catch(() => []));
  const rows = PAGES.map((p) => {
    const ref = p.ref && refs.has(`${p.ref}.png`) ? `<img src="reference/${p.ref}.png" alt="Design: ${p.ref}">` : `<p class="none">${p.note ?? "No design for this state"}</p>`;
    return `<section class="${p.desktop ? "desk" : "phone"}">
  <h2>${p.name} <small>${p.path}</small></h2>
  <div class="pair"><figure><figcaption>Design</figcaption>${ref}</figure>
  <figure><figcaption>App</figcaption><img src="screens/${p.name}.png" alt="App: ${p.name}"></figure></div>
</section>`;
  });
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Buddy: design vs app</title>
<style>
body{font:14px system-ui,sans-serif;margin:24px;background:#f6f6f8;color:#111}
h1{font-size:22px} h2{font-size:15px;margin:0 0 8px} small{color:#6b6b6b;font-weight:400}
section{background:#fff;border-radius:12px;padding:16px;margin:0 0 20px}
.pair{display:flex;gap:16px;align-items:flex-start;overflow-x:auto}
figure{margin:0} figcaption{font-size:12px;color:#6b6b6b;margin-bottom:4px}
img{display:block;border:1px solid #e6e6ea}
.phone img{width:390px} .desk img{width:720px}
.none{width:390px;color:#6b6b6b}
</style>
<h1>Design (left) and app (right)</h1>
<p>Made by <code>npm run screens</code>. Phone 390×844, desktop 1440×900 (shown at half size).</p>
${rows.join("\n")}
</html>`;
  await writeFile(join(OUT, "compare.html"), html);
  console.log(`  wrote ${join(OUT, "compare.html")}`);
}

const browser = await chromium.launch();
try {
  if (mode === "all" || mode === "ref") {
    console.log("Designs:");
    await references(browser);
  }
  if (mode === "all" || mode === "app") {
    console.log("App:");
    await app(browser);
  }
  await comparePage();
} finally {
  await browser.close();
}
