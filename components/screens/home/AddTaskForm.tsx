"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, ColorSwatchPicker, TextField } from "@/components/ui";
import { parseShortDate, parseTimeRange, rangeLabel, shortDate } from "@/lib/data/format";
import { nextFreeSlot } from "@/lib/data/schedule";
import { useActions, useCategories, useNow, useSettings, useTasks } from "@/lib/data/store";

/**
 * The fields of "New task": name, date, time, colour (= category), Save.
 * Used inside the phone bottom sheet and the desktop dialog.
 */
export function AddTaskForm({ onDone, day }: { onDone: () => void; day?: Date }) {
  const router = useRouter();
  const now = useNow();
  const tasks = useTasks();
  const settings = useSettings();
  const categories = useCategories();
  const { addTask } = useActions();

  const [initial] = useState(() => {
    const base = day ?? now;
    const slot = nextFreeSlot(tasks, base, settings.defaultTaskMinutes, settings.autoBuffer);
    return { date: shortDate(base), time: rangeLabel(slot.start, slot.end) };
  });
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);

  function save(e: FormEvent) {
    e.preventDefault();
    const d = parseShortDate(date, now);
    const range = d && parseTimeRange(time, d);
    if (!title.trim()) return setError("Give the task a name.");
    if (!d) return setError("Write the date like Mon, 14 Dec.");
    if (!range) return setError("Write the time like 3:00 – 4:00 PM.");
    addTask({ title: title.trim(), categoryId, ...range });
    onDone();
  }

  const color = categories.find((c) => c.id === categoryId)?.color ?? "";

  return (
    <form onSubmit={save} className="flex flex-col gap-4.5" noValidate>
      <TextField label="Task name" placeholder="e.g. Write chapter 2" value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Date" value={date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="Time" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2.5">
        <span className="text-12 font-medium text-muted">
          Colour
        </span>
        <ColorSwatchPicker
          label="Colour"
          colors={categories.map((c) => c.color)}
          names={categories.map((c) => c.name)}
          value={color}
          onChange={(hex) => setCategoryId(categories.find((c) => c.color === hex)?.id ?? categoryId)}
          onCustom={() => {
            onDone();
            router.push("/settings/colours");
          }}
        />
      </div>
      {error && (
        <p role="alert" className="text-12 text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size={52} fullWidth>
        Save task
      </Button>
    </form>
  );
}
