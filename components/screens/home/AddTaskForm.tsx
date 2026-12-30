"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Button,
  Chip,
  ColorSwatchPicker,
  DateField,
  SettingsRow,
  TextArea,
  TextField,
  TimeField,
} from "@/components/ui";
import { ScopeChoice } from "@/components/screens/task/ScopeChoice";
import {
  endsBeforeStart,
  isoDay,
  parseDateField,
  parseIsoDay,
  parseTimeRange,
  rangeLabel,
  shortDate,
} from "@/lib/data/format";
import { nextFreeSlot } from "@/lib/data/schedule";
import {
  useActions,
  useCategories,
  useNow,
  useSettings,
  useTasks,
} from "@/lib/data/store";
import { isoWeekday, onlyTimeChanged } from "@/lib/data/task-plans";
import type {
  EditScope,
  Repeat,
  RepeatRule,
  TaskEdit,
  TaskView,
} from "@/lib/data/types";

const REPEATS: [Repeat, string][] = [
  ["none", "Never"],
  ["daily", "Every day"],
  ["weekdays", "Weekdays"],
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const NO_REPEAT: RepeatRule = {
  freq: "none",
  interval: 1,
  days: [],
  until: null,
};

/**
 * The fields of "New task": name, date, time, colour (= category), Save.
 * Used inside the phone bottom sheet and the desktop dialog.
 * With `task` it edits that task, and adds Repeats, Notes and Private (DECISIONS → Tasks and Home).
 * Saving a repeating task asks "This one / This and future / All" first.
 * `onSaved` gets the task's address key after an edit, which changes if its date does.
 */
export function AddTaskForm({
  onDone,
  day,
  task,
  onSaved,
}: {
  onDone: () => void;
  day?: Date;
  task?: TaskView;
  onSaved?: (key: string) => void;
}) {
  const router = useRouter();
  const now = useNow();
  const tasks = useTasks();
  const settings = useSettings();
  const categories = useCategories();
  const { addTask, updateTask } = useActions();

  const [initial] = useState(() => {
    if (task)
      return {
        date: shortDate(task.start),
        time: rangeLabel(task.start, task.end),
      };
    const base = day ?? now;
    const slot = nextFreeSlot(
      tasks,
      base,
      settings.defaultTaskMinutes,
      settings.autoBuffer,
    );
    return { date: shortDate(base), time: rangeLabel(slot.start, slot.end) };
  });
  const [title, setTitle] = useState(task?.title ?? "");
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [categoryId, setCategoryId] = useState(
    task?.categoryId ?? categories[0]?.id ?? "",
  );
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [isPrivate, setIsPrivate] = useState(task?.isPrivate ?? false);
  const [rule, setRule] = useState<RepeatRule>(task?.rule ?? NO_REPEAT);
  const [until, setUntil] = useState(() => {
    const d = parseIsoDay(task?.rule.until);
    return d ? shortDate(d) : "";
  });
  const [error, setError] = useState<string | null>(null);
  /** Which picker is open (Date, Time or the repeat's Ends); only one at a time. */
  const [picker, setPicker] = useState<"date" | "time" | "until" | null>(null);
  /** A checked edit of a repeating task, waiting for "This one / This and future / All". */
  const [pending, setPending] = useState<TaskEdit | null>(null);

  /** Reads the fields; null (and an error shown) if something can't be read. */
  function read(): TaskEdit | null {
    const ref = task?.start ?? now;
    const d = parseDateField(date, ref);
    const range = d && parseTimeRange(time, d);
    if (!title.trim()) return fail("Give the task a name.");
    if (!d) return fail("Write the date like Mon, 14 Dec.");
    if (!range) {
      return fail(
        endsBeforeStart(time)
          ? "The end time must be after the start time."
          : "Write the time like 3:00 – 4:00 PM.",
      );
    }
    let end: string | null = null;
    if (rule.freq !== "none" && until.trim()) {
      const u = parseDateField(until, d, true);
      if (!u)
        return fail("Write the end date like Mon, 14 Dec, or leave it empty.");
      if (u < d) return fail("The end date can't be before the task's date.");
      end = isoDay(u);
    }
    return {
      title: title.trim(),
      categoryId,
      ...range,
      notes: notes.trim(),
      isPrivate,
      rule: { ...rule, until: rule.freq === "none" ? null : end },
    };
  }

  function fail(message: string): null {
    setError(message);
    return null;
  }

  function finish(edit: TaskEdit, scope: EditScope) {
    if (task) {
      const key = updateTask(task, edit, scope);
      onSaved?.(key);
    } else addTask(edit);
    onDone();
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const edit = read();
    if (!edit) return;
    setError(null);
    if (task && task.repeat !== "none") setPending(edit);
    else finish(edit, "all");
  }

  if (task && pending) {
    return (
      <ScopeChoice
        question="This task repeats. Save the changes for:"
        oneDisabled={!onlyTimeChanged(task, pending)}
        onPick={(scope) => finish(pending, scope)}
        onCancel={() => setPending(null)}
      />
    );
  }

  const color = categories.find((c) => c.id === categoryId)?.color ?? "";

  return (
    <form onSubmit={save} className="flex flex-col gap-4.5" noValidate>
      <TextField
        label="Task name"
        placeholder="e.g. Write chapter 2"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-3">
        <DateField
          label="Date"
          value={date}
          onChange={setDate}
          today={task?.start ?? now}
          open={picker === "date"}
          onOpenChange={(open) => setPicker(open ? "date" : null)}
        />
        <TimeField
          label="Time"
          value={time}
          onChange={setTime}
          open={picker === "time"}
          onOpenChange={(open) => setPicker(open ? "time" : null)}
        />
      </div>
      <div className="flex flex-col gap-2.5">
        <span className="text-12 font-medium text-muted">Colour</span>
        <ColorSwatchPicker
          label="Colour"
          colors={categories.map((c) => c.color)}
          names={categories.map((c) => c.name)}
          value={color}
          onChange={(hex) =>
            setCategoryId(
              categories.find((c) => c.color === hex)?.id ?? categoryId,
            )
          }
          onCustom={() => {
            onDone();
            router.push("/settings/colours");
          }}
        />
      </div>
      {task && (
        <>
          <RepeatFields
            rule={rule}
            onChange={setRule}
            until={until}
            onUntil={setUntil}
            start={task.start}
            day={parseDateField(date, task.start) ?? task.start}
            untilOpen={picker === "until"}
            onUntilOpen={(open) => setPicker(open ? "until" : null)}
          />
          <TextArea
            label="Notes"
            placeholder="Anything to remember"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="rounded-14 bg-surface px-3.5">
            <SettingsRow
              kind="toggle"
              label="Private"
              hint="Friends never see this task"
              checked={isPrivate}
              onChange={setIsPrivate}
            />
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-12 text-danger">
          {error}
        </p>
      )}
      {/* The desktop dialog has Cancel beside Save; the phone sheet has only Save. */}
      <div className="flex gap-2.5 lg:mt-1">
        <div className="hidden lg:flex">
          <Button
            variant="outline"
            size={52}
            textSize={14}
            weight="medium"
            padding="px-5.5"
            onClick={onDone}
          >
            Cancel
          </Button>
        </div>
        <Button type="submit" size={52} className="flex-1">
          Save task
        </Button>
      </div>
    </form>
  );
}

/** Repeats: Never / Every day / Weekdays / Weekly (days, every N weeks) / Monthly, and an end date. */
function RepeatFields({
  rule,
  onChange,
  until,
  onUntil,
  start,
  day,
  untilOpen,
  onUntilOpen,
}: {
  rule: RepeatRule;
  onChange: (r: RepeatRule) => void;
  until: string;
  onUntil: (s: string) => void;
  start: Date;
  /** The Date field's day: the end date can't be before it. */
  day: Date;
  untilOpen: boolean;
  onUntilOpen: (open: boolean) => void;
}) {
  function pick(freq: Repeat) {
    if (freq === rule.freq) return;
    onChange({
      ...rule,
      freq,
      interval: 1,
      days:
        freq === "weekly"
          ? rule.days.length
            ? rule.days
            : [isoWeekday(start)]
          : [],
    });
  }
  function toggleDay(d: number) {
    const days = rule.days.includes(d)
      ? rule.days.filter((x) => x !== d)
      : [...rule.days, d];
    if (days.length) onChange({ ...rule, days });
  }

  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-12 font-medium text-muted">Repeats</span>
      <div role="group" aria-label="Repeats" className="flex flex-wrap gap-2">
        {REPEATS.map(([value, label]) => (
          <Chip
            key={value}
            selected={rule.freq === value}
            onClick={() => pick(value)}
          >
            {label}
          </Chip>
        ))}
      </div>
      {rule.freq === "weekly" && (
        <>
          <div
            role="group"
            aria-label="On these days"
            className="flex flex-wrap gap-2"
          >
            {DAYS.map((label, i) => (
              <Chip
                key={label}
                selected={rule.days.includes(i + 1)}
                onClick={() => toggleDay(i + 1)}
              >
                {label}
              </Chip>
            ))}
          </div>
          <div
            role="group"
            aria-label="How often"
            className="flex flex-wrap gap-2"
          >
            {[1, 2, 3, 4].map((n) => (
              <Chip
                key={n}
                selected={rule.interval === n}
                onClick={() => onChange({ ...rule, interval: n })}
              >
                {n === 1 ? "Every week" : `Every ${n} weeks`}
              </Chip>
            ))}
          </div>
        </>
      )}
      {rule.freq !== "none" && (
        <div className="grid gap-2.5">
          <DateField
            label="Ends (optional)"
            emptyText="No end date"
            clearLabel="No end date"
            placeholder="e.g. Fri, 30 Apr"
            value={until}
            onChange={onUntil}
            today={day}
            after
            open={untilOpen}
            onOpenChange={onUntilOpen}
          />
        </div>
      )}
    </div>
  );
}
