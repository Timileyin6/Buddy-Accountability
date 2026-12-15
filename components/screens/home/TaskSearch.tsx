"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { TextField } from "@/components/ui";
import { timeLabel } from "@/lib/data/format";
import { searchTasks } from "@/lib/data/schedule";
import { useNow, useTasks } from "@/lib/data/store";
import { format, isSameDay } from "date-fns";

/**
 * Desktop Home "Search tasks" (DECISIONS → Task search): titles and notes.
 * Results appear under the box; picking one opens Task details. Esc clears the search.
 * The design draws only the box, so the list uses the plain card style of the app.
 */
export function TaskSearch() {
  const now = useNow();
  const tasks = useTasks();
  const [query, setQuery] = useState("");
  const listId = useId();
  const results = searchTasks(tasks, query, now);
  const open = query.trim() !== "";

  return (
    <div className="relative">
      <TextField
        variant="search"
        label="Search tasks"
        placeholder="Search tasks"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setQuery("")}
        aria-controls={open ? listId : undefined}
      />
      {open && (
        <div
          id={listId}
          aria-live="polite"
          className="absolute top-full right-0 z-20 mt-2 flex w-full flex-col rounded-16 border-[1.5px] border-divider bg-white p-1.5"
        >
          {results.length === 0 ? (
            <p className="px-2.5 py-2 text-13 text-muted">No tasks match.</p>
          ) : (
            <ul aria-label="Search results" className="flex flex-col">
              {results.map((t) => (
                <li key={t.id}>
                  <Link href={`/tasks/${t.id}`} className="flex items-center gap-2.5 rounded-12 px-2.5 py-2 hover:bg-row">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: t.category.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-13 font-medium">{t.title}</span>
                      <span className="block text-11 text-muted">
                        {isSameDay(t.start, now) ? "Today" : format(t.start, "EEE d MMM")} · {timeLabel(t.start)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
