"use client";

import { later } from "@/components/screens/later";

/** The Add / Edit task form, downloaded after the page (see later.tsx). The space holds the sheet open meanwhile. */
export const AddTaskForm = later(
  () => import("./AddTaskForm").then((m) => m.AddTaskForm),
  "idle",
  <div role="status" className="h-90">
    <span className="sr-only">Loading…</span>
  </div>,
);
