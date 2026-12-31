"use client";

import { format, isSameDay } from "date-fns";
import { useState } from "react";
import {
  BackIcon,
  BottomSheet,
  Button,
  CalendarAddIcon,
  ChevronRightIcon,
  Chip,
  DayTimeline,
  EmptyIconTile,
  EmptyState,
  LoadingBlocks,
  LoadNote,
  IconButton,
  MonthGrid,
  SegmentedControl,
  TaskRow,
  WeekGrid,
  YearGrid,
} from "@/components/ui";
import { AppShell, PageTitle, PhoneBody } from "@/components/screens/AppShell";
import { AddTaskForm } from "@/components/screens/home/AddTask";
import { later } from "@/components/screens/later";
import {
  dayEvents,
  hoursFor,
  monthDots,
  showsEmptyCalendar,
  step,
  VIEWS,
  viewTitle,
  visibleRange,
  weekDates,
  type CalendarView,
} from "@/lib/data/calendar";
import { isoDay, rangeLabelFull } from "@/lib/data/format";
import { tasksOnDay } from "@/lib/data/schedule";
import { useLoadRange, useNow, useSettings, useTaskCount, useTasks } from "@/lib/data/store";
import type { TaskView } from "@/lib/data/types";

const CalendarDesktop = later(() => import("./CalendarDesktop").then((m) => m.CalendarDesktop), "desktop", <LoadingBlocks />);

const LABELS: Record<CalendarView, string> = { year: "Year", month: "Month", week: "Week", day: "Day" };

/** `view` null = not in the address: Month on the phone, Week on desktop (as the designs open). */
type Props = { view: CalendarView | null; date: Date | null; empty: boolean };

/**
 * Calendar: Year / Month / Week / Day. The view and date are kept in the address
 * (?view=week&date=2026-12-14) so a reload or a shared link opens the same place.
 */
export function CalendarScreen({ view: initialView, date: initialDate, empty }: Props) {
  const now = useNow();
  const [view, setView] = useState<CalendarView | null>(initialView);
  // null = today (worked out from the clock, which is only real once the page runs in the browser)
  const [picked, setDate] = useState<Date | null>(initialDate);
  const date = picked ?? now;
  const [addFor, setAddFor] = useState<Date | null>(null);

  function go(nextView: CalendarView, nextDate: Date) {
    setView(nextView);
    setDate(nextDate);
    const q = new URLSearchParams({ view: nextView, date: isoDay(nextDate) });
    if (empty) q.set("empty", "1");
    window.history.replaceState(null, "", `?${q}`);
  }

  const nav = { date, go, empty, add: (d: Date) => setAddFor(d) };

  return (
    <>
      <AppShell
        tab="calendar"
        phone={<CalendarPhone {...nav} view={view ?? "month"} />}
        desktop={<CalendarDesktop {...nav} view={view ?? "week"} />}
      />
      <BottomSheet open={addFor !== null} onClose={() => setAddFor(null)} title="New task">
        {addFor && <AddTaskForm day={addFor} onDone={() => setAddFor(null)} />}
      </BottomSheet>
    </>
  );
}

/** Shown while the days on screen are loading, or when they couldn't be loaded. */
export function CalendarLoadNote({ status, retry }: ReturnType<typeof useLoadRange>) {
  return <LoadNote status={status} loading="Loading your tasks…" error="Couldn't load your tasks for these days." onRetry={retry} />;
}

export type CalendarNav = {
  view: CalendarView;
  date: Date;
  go: (view: CalendarView, date: Date) => void;
  empty: boolean;
  add: (day: Date) => void;
};

function CalendarPhone({ view, date, go, empty, add }: CalendarNav) {
  const now = useNow();
  const settings = useSettings();
  const { weekStart } = settings;
  const tasks = useTasks({ empty });
  const { ready, count } = useTaskCount();
  const load = useLoadRange(visibleRange(view, date, weekStart));
  const nothingPlanned = showsEmptyCalendar({ view, preview: empty, ready, taskCount: count });

  const week = weekDates(date, weekStart).map((d) => ({ d, events: dayEvents(tasks, d) }));
  const weekHours = hoursFor(week.flatMap((w) => w.events), settings);
  const today = dayEvents(tasks, date);
  const dayHours = hoursFor(today, settings);

  return (
    <>
      <header className="flex flex-col gap-4 px-5 pt-6 pb-3">
        <div className="flex items-center justify-between">
          <PageTitle title={viewTitle(view, date, weekStart)} size={24} />
          {!nothingPlanned && (
            <div className="flex items-center gap-1.5">
              <IconButton label="Previous" size={36} onClick={() => go(view, step(view, date, -1))}>
                <BackIcon size={16} strokeWidth={2.2} />
              </IconButton>
              <Chip variant="soft" onClick={() => go(view, now)}>
                Today
              </Chip>
              <IconButton label="Next" size={36} onClick={() => go(view, step(view, date, 1))}>
                <ChevronRightIcon size={16} strokeWidth={2.2} />
              </IconButton>
            </div>
          )}
        </div>
        <SegmentedControl
          label="Calendar view"
          options={VIEWS.map((v) => ({ value: v, label: LABELS[v] }))}
          value={view}
          onChange={(v) => go(v, date)}
        />
      </header>
      <PhoneBody className="pt-1 pb-5">
        {load.status !== "ready" && (
          <div className="pb-3">
            <CalendarLoadNote {...load} />
          </div>
        )}
        {view === "year" && (
          <YearGrid
            year={date.getFullYear()}
            weekStart={weekStart}
            today={date.getFullYear() === now.getFullYear() ? { month: now.getMonth(), day: now.getDate() } : undefined}
            onSelect={(m) => go("month", new Date(date.getFullYear(), m, 1))}
          />
        )}
        {view === "month" &&
          (nothingPlanned ? (
            <EmptyMonth date={date} add={add} />
          ) : (
            <MonthView date={date} tasks={tasks} loaded={load.status === "ready"} onSelect={(d) => go("month", d)} />
          ))}
        {view === "week" && (
          <WeekGrid
            {...weekHours}
            days={week.map(({ d, events }) => ({
              dow: format(d, "EEEEE"),
              date: d.getDate(),
              fullLabel: format(d, "EEEE d MMMM"),
              isToday: isSameDay(d, now),
              events,
            }))}
            onSelectDay={(i) => go("day", week[i].d)}
          />
        )}
        {view === "day" && <DayTimeline {...dayHours} events={today} label={format(date, "EEEE d MMMM")} />}
      </PhoneBody>
    </>
  );
}

function sameMonthDay(date: Date, now: Date): number | undefined {
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() ? now.getDate() : undefined;
}

function MonthView({
  date,
  tasks,
  loaded,
  onSelect,
}: {
  date: Date;
  tasks: TaskView[];
  loaded: boolean;
  onSelect: (d: Date) => void;
}) {
  const now = useNow();
  const { weekStart } = useSettings();
  const y = date.getFullYear();
  const m = date.getMonth();
  const list = tasksOnDay(tasks, date);
  const label = `${isSameDay(date, now) ? "Today · " : ""}${format(date, "EEE, MMM d")}`;

  return (
    <div className="flex flex-col gap-4.5">
      <MonthGrid
        year={y}
        month={m}
        weekStart={weekStart}
        today={sameMonthDay(date, now)}
        selected={date.getDate()}
        dots={monthDots(tasks, y, m)}
        onSelect={(d) => onSelect(new Date(y, m, d))}
      />
      <div aria-hidden="true" className="h-px bg-divider" />
      <section className="flex flex-col gap-2.5">
        <h2 className="text-16 font-semibold">{label}</h2>
        {loaded && list.length === 0 && <p className="text-14 text-muted">Nothing planned. Enjoy the free time.</p>}
        {list.map((t) => (
          <TaskRow
            key={t.id}
            variant="tinted"
            title={t.title}
            color={t.category.color}
            time={rangeLabelFull(t.start, t.end)}
            meta={t.category.name}
            href={`/tasks/${t.id}`}
          />
        ))}
      </section>
    </div>
  );
}

/** First-run month (EmptyCalendar). "Connect calendar" is hidden for now (DECISIONS #4). */
function EmptyMonth({ date, add }: { date: Date; add: (d: Date) => void }) {
  const now = useNow();
  const { weekStart } = useSettings();
  const y = date.getFullYear();
  const m = date.getMonth();
  return (
    <div className="flex flex-col gap-4.5">
      <MonthGrid
        compact
        year={y}
        month={m}
        weekStart={weekStart}
        today={sameMonthDay(date, now)}
        onSelect={(d) => add(new Date(y, m, d))}
      />
      <div aria-hidden="true" className="h-px bg-divider" />
      <EmptyState
        picture={
          <EmptyIconTile>
            <CalendarAddIcon size={26} />
          </EmptyIconTile>
        }
        title="Nothing planned for today"
        body="Tap any date to add a task."
        actions={
          <Button size={46} textSize={13} fullWidth onClick={() => add(now)}>
            Add a task
          </Button>
        }
      />
    </div>
  );
}
