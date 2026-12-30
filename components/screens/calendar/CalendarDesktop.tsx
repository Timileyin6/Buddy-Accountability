"use client";

import { addDays, format, isSameDay } from "date-fns";
import {
  BackIcon,
  Button,
  Checkbox,
  ChevronRightIcon,
  DayTimeline,
  IconButton,
  MonthGrid,
  ProgressBar,
  SegmentedControl,
  SidebarSection,
  WeekGrid,
  YearGrid,
} from "@/components/ui";
import { DesktopFrame, DesktopMain } from "@/components/screens/DesktopFrame";
import {
  dayEvents,
  hoursFor,
  monthTasks,
  step,
  VIEWS,
  viewTitle,
  visibleRange,
  weekDates,
  weekStartOf,
  type CalendarView,
} from "@/lib/data/calendar";
import { decimalHours, minutesBetween } from "@/lib/data/format";
import { tasksOnDay } from "@/lib/data/schedule";
import { useActions, useCategories, useHiddenCategories, useLoadRange, useNow, useSettings, useTasks } from "@/lib/data/store";
import type { TaskView } from "@/lib/data/types";
import { CalendarLoadNote, type CalendarNav } from "./CalendarScreen";

const LABELS: Record<CalendarView, string> = { year: "Year", month: "Month", week: "Week", day: "Day" };
const UNIT: Record<CalendarView, string> = { year: "year", month: "month", week: "week", day: "day" };

/**
 * DesktopCalendar (+ the Year, Month and Day designs): sidebar with a small month and
 * category filters, the view on the right. "New task" adds to the date being shown.
 */
export function CalendarDesktop({ view, date, go, empty, add }: CalendarNav) {
  const now = useNow();
  const settings = useSettings();
  const { weekStart } = settings;
  const categories = useCategories();
  const all = useTasks({ empty });
  const hidden = useHiddenCategories();
  const { showCategory } = useActions();
  const tasks = all.filter((t) => !hidden.includes(t.categoryId));
  const load = useLoadRange(visibleRange(view, date, weekStart));

  const week = weekDates(date, weekStart).map((d) => ({ d, events: dayEvents(tasks, d, { style: "desktop" }) }));
  const weekHours = hoursFor(week.flatMap((w) => w.events), settings);
  const today = dayEvents(tasks, date, { style: "desktop", withCategory: true });
  // The desktop Day design runs an hour longer than Week (8 AM – 9 PM).
  const dayHours = hoursFor(today, settings, 1);

  const y = date.getFullYear();
  const m = date.getMonth();
  const first = weekStartOf(date, weekStart);
  const last = addDays(first, 6);
  // In Week view the small month highlights the shown week, clipped to the month.
  const range: [number, number] = [
    first.getMonth() === m ? first.getDate() : 1,
    last.getMonth() === m ? last.getDate() : new Date(y, m + 1, 0).getDate(),
  ];

  const sidebar = (
    <>
      <section className="flex flex-col gap-2 px-1">
        <h2 className="pl-1 text-13 font-semibold">{format(date, "MMMM yyyy")}</h2>
        <MonthGrid
          size="mini"
          year={y}
          month={m}
          weekStart={weekStart}
          today={isSameDay(new Date(y, m, now.getDate()), now) ? now.getDate() : undefined}
          range={view === "week" ? range : undefined}
          onSelect={(d) => go(view === "week" ? "week" : "day", new Date(y, m, d))}
        />
      </section>
      <SidebarSection title="Show categories" gap="sm">
        {categories.map((c) => (
          <Checkbox
            key={c.id}
            variant="filter"
            color={c.color}
            checked={!hidden.includes(c.id)}
            onChange={(on) => showCategory(c.id, on)}
          >
            {c.name}
          </Checkbox>
        ))}
      </SidebarSection>
    </>
  );

  return (
    <DesktopFrame active="calendar" compact sidebar={sidebar} onNewTask={() => add(date)}>
      <DesktopMain className="gap-5 px-8 py-7">
        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
            <h1 className="text-28 font-semibold tracking-[-0.4px]">{viewTitle(view, date, weekStart, true)}</h1>
            <div className="flex gap-1.5">
              <IconButton label={`Previous ${UNIT[view]}`} size={36} onClick={() => go(view, step(view, date, -1))}>
                <BackIcon size={16} strokeWidth={2.2} />
              </IconButton>
              <IconButton label={`Next ${UNIT[view]}`} size={36} onClick={() => go(view, step(view, date, 1))}>
                <ChevronRightIcon size={16} strokeWidth={2.2} />
              </IconButton>
            </div>
            <Button variant="outline" size={36} textSize={13} padding="px-3.5" onClick={() => go(view, now)}>
              Today
            </Button>
          </div>
          <SegmentedControl
            size="desktop"
            label="Calendar view"
            className="w-82"
            options={VIEWS.map((v) => ({ value: v, label: LABELS[v] }))}
            value={view}
            onChange={(v) => go(v, date)}
          />
        </div>

        <CalendarLoadNote {...load} />

        {view === "year" && (
          <YearGrid
            size="desktop"
            year={y}
            weekStart={weekStart}
            today={y === now.getFullYear() ? { month: now.getMonth(), day: now.getDate() } : undefined}
            onSelect={(month) => go("month", new Date(y, month, 1))}
          />
        )}
        {view === "month" && (
          <MonthGrid
            size="desktop"
            year={y}
            month={m}
            weekStart={weekStart}
            today={y === now.getFullYear() && m === now.getMonth() ? now.getDate() : undefined}
            tasks={monthTasks(tasks, y, m)}
            onSelect={(d) => go("day", new Date(y, m, d))}
          />
        )}
        {view === "week" && (
          <div className="overflow-x-auto">
            <div className="min-w-190">
              <WeekGrid
                size="desktop"
                {...weekHours}
                now={decimalHours(now)}
                days={week.map(({ d, events }) => ({
                  dow: format(d, "EEE"),
                  date: d.getDate(),
                  fullLabel: format(d, "EEEE d MMMM"),
                  isToday: isSameDay(d, now),
                  events,
                }))}
                onSelectDay={(i) => go("day", week[i].d)}
              />
            </div>
          </div>
        )}
        {view === "day" && (
          <div className="flex min-h-0 flex-1 gap-7">
            <div className="min-w-0 flex-1 overflow-y-auto pt-2">
              <DayTimeline
                size="desktop"
                label={format(date, "EEEE d MMMM")}
                {...dayHours}
                now={isSameDay(date, now) ? decimalHours(now) : undefined}
                events={today}
              />
            </div>
            {load.status === "ready" && <DaySummary date={date} tasks={tasksOnDay(tasks, date)} onAdd={() => add(date)} />}
          </div>
        )}
      </DesktopMain>
    </DesktopFrame>
  );
}

/** Day view's right column: "Today · Mon, Dec 14", "2 of 6 done", hours planned, Add a task. */
function DaySummary({ date, tasks, onAdd }: { date: Date; tasks: TaskView[]; onAdd: () => void }) {
  const now = useNow();
  const done = tasks.filter((t) => t.done).length;
  const hours = tasks.reduce((a, t) => a + minutesBetween(t.start, t.end), 0) / 60;
  const hoursText = `${Number.isInteger(hours) ? hours : hours.toFixed(1)} ${hours === 1 ? "hour" : "hours"} planned`;
  return (
    <aside aria-label="Day summary" className="flex w-75 shrink-0 flex-col gap-3.5">
      <div className="flex flex-col gap-1.5 rounded-18 bg-surface p-4.5">
        <span className="text-13 text-muted">
          {isSameDay(date, now) ? "Today · " : ""}
          {format(date, "EEE, MMM d")}
        </span>
        <span className="text-22 font-semibold">
          {done} of {tasks.length} done
        </span>
        <ProgressBar
          value={tasks.length ? done / tasks.length : 0}
          color="var(--color-primary)"
          height={6}
          track="white"
          roundFill={false}
          label={`${done} of ${tasks.length} done`}
        />
        <span className="text-12 text-muted">{hoursText}</span>
      </div>
      <Button variant="outline" size={46} fullWidth onClick={onAdd}>
        Add a task to this day
      </Button>
    </aside>
  );
}
