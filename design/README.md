# Designs

Each `.dc.html` file is one approved screen, exported from the design canvas.
They are specs to read, not pages to run (they need a design runtime that is not included).
Put exported PNG screenshots of the same screens in `screenshots/`, named after the file
(e.g. `Main.png` for Home, `DesktopCalendar.png`).

CalendarYear / Month / Week / Day only set the starting view of `Calendar.dc.html`.

## Extra desktop designs (added 2026-12-14)
`Desktop*.html` (plain `.html`, no `.dc`) are static pages drawn in the same style for the desktop
screens that were missing: AddTask, TaskDetail, FocusTimer, Notifications, Settings, TaskColours,
CalendarYear, CalendarMonth, CalendarDay. They open directly in a browser. See docs/DECISIONS.md.

## Reference screenshots
`screenshots/Calendar planner app design.html` is the whole design canvas as one page. It opens in a
browser. Phase 4d uses it to take a screenshot of every design automatically, so no PNG export is needed.
