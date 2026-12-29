import { expect, saved, test } from "./fixtures";

// Add task "Date" and "Time" pickers (owner's request, 2026-12-29). Run on phone and desktop.
test.use({ seeded: true });

test("Time wheel: set the start and end, keep the length, explain an end before the start", async ({
  page,
}, info) => {
  await page.goto("/");
  const opener = info.project.name === "phone" ? "Add task" : "New task";
  await page.getByRole("button", { name: opener, exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "New task" });
  await sheet.getByLabel("Task name").fill("Wheel test");

  // Type a time, then go back to the wheel: it shows that time.
  const field = sheet.getByRole("button", { name: /^Time / });
  await field.click();
  await expect(field).toHaveAttribute("aria-expanded", "true");
  await sheet.getByRole("button", { name: "Type the time" }).click();
  const typed = sheet.getByLabel("Time", { exact: true });
  await expect(typed).toBeFocused();
  await typed.fill("3:00 – 4:00 PM");
  await sheet.getByRole("button", { name: "Use the time wheel" }).click();

  const startHour = sheet.getByRole("spinbutton", { name: "Start hour" });
  await expect(startHour).toHaveAttribute("aria-valuetext", "03");
  await expect(
    sheet.getByRole("spinbutton", { name: "Start minute" }),
  ).toHaveAttribute("aria-valuetext", "00");
  await expect(
    sheet.getByRole("button", { name: "PM", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  if (info.project.name === "phone") {
    await sheet.screenshot({ path: info.outputPath("sheet.png") });
  }

  // Arrow up on the start hour moves the whole task by an hour.
  await startHour.focus();
  await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Time 4:00 – 5:00 PM");

  // Scrolling the minute wheel by two rows picks :02 (a finger or mouse wheel does the same).
  const startMinute = sheet.getByRole("spinbutton", { name: "Start minute" });
  await startMinute.evaluate((el) => el.scrollBy({ top: 96 }));
  await expect(startMinute).toHaveAttribute("aria-valuetext", "02");
  await expect(field).toHaveAccessibleName("Time 4:02 – 5:02 PM");

  // The end: the minute wheel loops 02 → 01 → 00 → 59 and leaves the hour alone.
  await sheet.getByRole("button", { name: "Ends 5:02 PM" }).click();
  const endMinute = sheet.getByRole("spinbutton", { name: "End minute" });
  await expect(endMinute).toHaveAttribute("aria-valuetext", "02");
  await endMinute.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  await expect(endMinute).toHaveAttribute("aria-valuetext", "59");
  await expect(field).toHaveAccessibleName("Time 4:02 – 5:59 PM");

  // AM on the end puts it before the start: saving explains it.
  await sheet.getByRole("button", { name: "AM", exact: true }).click();
  await sheet.getByRole("button", { name: "Save task" }).click();
  await expect(sheet.getByRole("alert")).toHaveText(
    "The end time must be after the start time.",
  );

  await sheet.getByRole("button", { name: "PM", exact: true }).click();
  await sheet.getByRole("button", { name: "Save task" }).click();
  await expect(sheet).toBeHidden();
  await expect(
    page.getByRole("link", { name: /Wheel test/ }).first(),
  ).toBeVisible();
});

test("Date wheel: pick a day, month and year; one picker open at a time", async ({
  page,
}, info) => {
  await page.goto("/");
  const opener = info.project.name === "phone" ? "Add task" : "New task";
  await page.getByRole("button", { name: opener, exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "New task" });
  await sheet.getByLabel("Task name").fill("Date wheel test");

  // The browser's clock is Mon 14 Dec 2026.
  const field = sheet.getByRole("button", { name: /^Date / });
  await expect(field).toHaveAccessibleName("Date Mon, 14 Dec");
  await field.click();
  const day = sheet.getByRole("spinbutton", { name: "Day" });
  const month = sheet.getByRole("spinbutton", { name: "Month" });
  const year = sheet.getByRole("spinbutton", { name: "Year" });
  await expect(day).toHaveAttribute("aria-valuetext", "14");
  await expect(month).toHaveAttribute("aria-valuetext", "Dec");
  await expect(year).toHaveAttribute("aria-valuetext", "2026");
  if (info.project.name === "phone")
    await sheet.screenshot({ path: info.outputPath("date-sheet.png") });

  // Opening Time closes Date.
  await sheet.getByRole("button", { name: /^Time / }).click();
  await expect(sheet.getByRole("group", { name: "Date wheel" })).toBeHidden();
  await expect(sheet.getByRole("group", { name: "Time wheel" })).toBeVisible();
  await field.click();
  await expect(sheet.getByRole("group", { name: "Time wheel" })).toBeHidden();

  // December → January by scrolling one row loops round; 31 Jan → Feb keeps the day in February.
  await day.focus();
  for (let i = 0; i < 17; i++) await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Date Thu, 31 Dec");
  await month.evaluate((el) => el.scrollBy({ top: 40 }));
  await expect(month).toHaveAttribute("aria-valuetext", "Jan");
  // January 2026 is long past, so the field says the year.
  await expect(field).toHaveAccessibleName("Date Sat, 31 Jan 2026");
  await year.focus();
  await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Date Sun, 31 Jan");
  await month.focus();
  await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Date Sun, 28 Feb");
  await expect(day).toHaveAttribute("aria-valuemax", "27");

  // A date two years ahead keeps its year; typing still works.
  await year.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Date Wed, 28 Feb 2029");
  await sheet.getByRole("button", { name: "Type the date" }).click();
  const typed = sheet.getByLabel("Date", { exact: true });
  await expect(typed).toHaveValue("Wed, 28 Feb 2029");
  await typed.fill("Tue, 15 Dec");
  await sheet.getByRole("button", { name: "Use the date wheel" }).click();
  await expect(day).toHaveAttribute("aria-valuetext", "15");

  await sheet.getByRole("button", { name: "Save task" }).click();
  await expect(sheet).toBeHidden();
});

test("Ends wheel: optional end date for a repeating task", async ({
  page,
  seededUser,
}, info) => {
  test.skip(info.project.name !== "phone", "same form on desktop");
  // Literature review repeats every weekday; this is Monday 14 Dec.
  await page.goto(`/tasks/${seededUser!.ids["Literature review"]}_2026-12-14`);
  await page.getByRole("button", { name: "Edit" }).click();
  const sheet = page.getByRole("dialog", { name: "Edit task" });
  const field = sheet.getByRole("button", { name: /^Ends \(optional\) / });
  await expect(field).toHaveAccessibleName("Ends (optional) No end date");

  // Opening it fills in the task's date; the wheels change it.
  await field.click();
  await expect(field).toHaveAccessibleName("Ends (optional) Mon, 14 Dec");
  const wheel = sheet.getByRole("group", { name: "Ends (optional) wheel" });
  await wheel.getByRole("spinbutton", { name: "Month" }).focus();
  await page.keyboard.press("ArrowUp");
  // The month wheel loops without touching the year, so this is January 2026 until the year moves.
  await expect(field).toHaveAccessibleName("Ends (optional) Wed, 14 Jan 2026");
  await wheel.getByRole("spinbutton", { name: "Year" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Ends (optional) Thu, 14 Jan");

  // "No end date" empties it again and closes the wheel.
  await wheel.getByRole("button", { name: "No end date" }).click();
  await expect(field).toHaveAccessibleName("Ends (optional) No end date");
  await expect(wheel).toBeHidden();

  // Only one wheel at a time: opening Ends closes Date.
  await sheet.getByRole("button", { name: /^Date / }).click();
  await field.click();
  await expect(sheet.getByRole("group", { name: "Date wheel" })).toBeHidden();
  await wheel.getByRole("spinbutton", { name: "Day" }).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Ends (optional) Fri, 18 Dec");

  // Typed: a date before the task's date without a year means next year.
  await wheel.getByRole("button", { name: "Type the date" }).click();
  const typed = sheet.getByLabel("Ends (optional)", { exact: true });
  await typed.fill("1 Dec");
  await sheet.getByRole("button", { name: "Use the date wheel" }).click();
  await expect(wheel.getByRole("spinbutton", { name: "Year" })).toHaveAttribute(
    "aria-valuetext",
    "2027",
  );
  await wheel.getByRole("spinbutton", { name: "Year" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(field).toHaveAccessibleName("Ends (optional) Tue, 1 Dec 2026");
  await sheet.getByRole("button", { name: "Save task" }).click();
  await expect(sheet.getByRole("alert")).toHaveText(
    "The end date can't be before the task's date.",
  );

  // Friday 18 Dec 2026: saved, the task stops after that week.
  await wheel.getByRole("spinbutton", { name: "Day" }).focus();
  for (let i = 0; i < 17; i++) await page.keyboard.press("ArrowUp");
  await expect(field).toHaveAccessibleName("Ends (optional) Fri, 18 Dec");
  await sheet.screenshot({ path: info.outputPath("ends-sheet.png") });
  await sheet.getByRole("button", { name: "Save task" }).click();
  await sheet.getByRole("button", { name: "All" }).click();
  await expect(sheet).toBeHidden();
  await saved(page);
  await page.goto(`/tasks/${seededUser!.ids["Literature review"]}_2026-12-21`);
  await expect(
    page.getByRole("heading", { name: "This task isn't here any more" }),
  ).toBeVisible();
});
