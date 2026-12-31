"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BottomSheet, Button, CategoryPill, Checkbox, CloseIcon, EmptyState, LoadingBlocks, SidePanel } from "@/components/ui";
import { AppShell } from "@/components/screens/AppShell";
import { BackButton, useGoBack } from "@/components/screens/BackButton";
import { AddTaskForm } from "@/components/screens/home/AddTask";
import { later } from "@/components/screens/later";
import { whenLabel } from "@/lib/data/format";
import { useActions, useNow, useSettings, useTask, useTaskLoad } from "@/lib/data/store";
import type { EditScope, Repeat, TaskView } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";
import { useIsDesktop } from "@/lib/utils/use-desktop";
import { ScopeChoice } from "./ScopeChoice";

const REPEAT: Record<Repeat, string> = {
  none: "Never",
  daily: "Every day",
  weekdays: "Weekdays",
  weekly: "Weekly",
  monthly: "Monthly",
};
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const HomeDesktop = later(() => import("@/components/screens/home/HomeDesktop").then((m) => m.HomeDesktop), "desktop", <LoadingBlocks />);

/** "Weekdays", "Mon, Wed", "Every 2 weeks" for the Repeats tile. */
export function repeatLabel(task: Pick<TaskView, "rule">): string {
  const { freq, interval, days } = task.rule;
  if (freq === "weekly") {
    if (interval > 1) return `Every ${interval} weeks`;
    if (days.length > 0 && days.length <= 2) return [...days].sort().map((d) => DAY_NAMES[d - 1]).join(", ");
  }
  if (freq === "daily" && interval > 1) return `Every ${interval} days`;
  if (freq === "monthly" && interval > 1) return `Every ${interval} months`;
  return REPEAT[freq];
}

/** "Friends see: Name / Busy / Nothing" (DESIGN_SPEC → Privacy). */
export function useFriendsSee(task: TaskView): string {
  const { shareLevel } = useSettings();
  if (task.isPrivate) return "Nothing";
  return shareLevel === "busy" ? "Busy" : "Name";
}

/** Shown when the address names a task that doesn't exist (or was just deleted). */
export function MissingTask() {
  return (
    <main className="flex h-dvh items-center justify-center p-5">
      <EmptyState
        page
        title="This task isn't here any more"
        body="It may have been deleted."
        actions={
          <Button href="/" size={46}>
            Go to Home
          </Button>
        }
      />
    </main>
  );
}

/** While a task is loading (or couldn't be): grey shapes, or Try again. */
export function TaskLoading({ id }: { id: string }) {
  const { status, retry } = useTaskLoad(id);
  return <AppShell phone={null} load={{ status, retry, problem: "Couldn't load this task" }} />;
}

/** Repeats / Reminder / Friends see, three grey tiles. */
export function TaskFacts({ task }: { task: TaskView }) {
  const friendsSee = useFriendsSee(task);
  const facts = [
    ["Repeats", repeatLabel(task)],
    ["Reminder", task.reminderMinutes === null ? "Off" : `${task.reminderMinutes} min`],
    ["Friends see", friendsSee],
  ];
  return (
    <dl className="grid grid-cols-3 gap-2.5">
      {facts.map(([k, v]) => (
        <div key={k} className="rounded-14 bg-surface p-3">
          <dt className="text-11 text-muted">{k}</dt>
          <dd className="text-13 font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The steps checklist with "+ Add a step" (which turns into a text box). */
export function TaskSteps({ task }: { task: TaskView }) {
  const { toggleStep, addStep } = useActions();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const done = task.steps.filter((s) => s.done).length;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (label.trim()) addStep(task, label.trim());
    setLabel("");
    setAdding(false);
  }

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-16 font-semibold">Steps</h2>
        {task.steps.length > 0 && (
          <span className="text-12 text-muted">
            {done} of {task.steps.length} done
          </span>
        )}
      </div>
      {task.steps.map((s) => (
        <Checkbox
          key={s.id}
          variant="step"
          checked={s.done}
          color={task.category.color}
          onChange={() => toggleStep(task, s.id)}
        >
          {s.label}
        </Checkbox>
      ))}
      {adding ? (
        <form onSubmit={submit}>
          <label className="sr-only" htmlFor="new-step">
            New step
          </label>
          <input
            id="new-step"
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={submit}
            placeholder="Describe the step, then press Enter"
            className="h-11 w-full rounded-14 border-[1.5px] border-dashed border-(--color-dashed) bg-white px-3.5 text-13 outline-none placeholder:text-icon focus:border-primary"
          />
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="h-11 rounded-14 border-[1.5px] border-dashed border-(--color-dashed) bg-white text-13 text-secondary"
        >
          + Add a step
        </button>
      )}
    </section>
  );
}

export function TaskNotes({ notes }: { notes: string }) {
  if (!notes) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-16 font-semibold">Notes</h2>
      <p className="rounded-14 bg-row p-3.5 text-14 leading-[1.6] text-secondary">{notes}</p>
    </section>
  );
}

export function TaskDetail({ id }: { id: string }) {
  const task = useTask(id);
  const desktop = useIsDesktop();
  const close = useGoBack("/");
  if (task === undefined) return <TaskLoading id={id} />;
  if (!task) return <MissingTask />;
  // Desktop: a panel from the right over Home (DECISIONS → Missing screens, DesktopTaskDetail).
  return (
    <AppShell
      phone={<TaskDetailBody task={task} size="phone" />}
      desktop={
        <>
          <HomeDesktop focusChat={false} />
          <SidePanel open={desktop} onClose={close} label={task.title}>
            <TaskDetailBody task={task} size="desktop" />
          </SidePanel>
        </>
      }
    />
  );
}

/** Header on the category tint, facts, steps, notes, Delete; Start focus and Mark as done at the bottom. */
function TaskDetailBody({ task, size }: { task: TaskView; size: "phone" | "desktop" }) {
  const router = useRouter();
  const now = useNow();
  const { setDone, deleteTask } = useActions();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const desktop = size === "desktop";
  // On desktop this is a panel over Home, which has the page's main area.
  const Main = desktop ? "div" : "main";

  function remove(scope: EditScope) {
    deleteTask(task, scope);
    setDeleting(false);
    router.push("/");
  }

  return (
    <div className={cn("flex flex-col", desktop ? "h-full" : "h-dvh")}>
      <header
        className={cn("flex flex-col gap-4.5", desktop ? "px-7 py-6" : "px-5 pt-5 pb-6")}
        style={{ background: tint(task.category.color, "card") }}
      >
        <div className="flex justify-between">
          {desktop ? (
            <BackButton fallback="/" label="Close" tone="white" icon={<CloseIcon size={16} />} />
          ) : (
            <BackButton fallback="/" tone="white" />
          )}
          <Button size={40} variant="white" radius="full" textSize={13} onClick={() => setEditing(true)}>
            Edit
          </Button>
        </div>
        <div className="flex flex-col gap-2">
          <CategoryPill name={task.category.name} color={task.category.color} />
          {desktop ? (
            <h2 className="text-26 leading-[1.25] font-semibold">{task.title}</h2>
          ) : (
            <h1 className="text-26 leading-[1.25] font-semibold">{task.title}</h1>
          )}
          <p className="text-14 text-secondary">{whenLabel(task.start, task.end, now)}</p>
        </div>
      </header>

      <Main className={cn("flex min-h-0 flex-1 flex-col gap-5.5 overflow-y-auto", desktop ? "px-7 py-5.5" : "p-5")}>
        <TaskFacts task={task} />
        <TaskSteps task={task} />
        <TaskNotes notes={task.notes} />
        <Button
          size={46}
          variant="dangerText"
          onClick={() => (task.repeat === "none" ? remove("all") : setDeleting(true))}
        >
          Delete task
        </Button>
      </Main>

      <footer className={cn("flex gap-2.5 border-t border-divider", desktop ? "px-7 pt-3.5 pb-6" : "px-5 pt-3 pb-7")}>
        <Button href={`/tasks/${task.id}/focus`} variant="outline" size={52} radius={16} textSize={14} weight="medium" padding="px-4.5">
          Start focus
        </Button>
        <Button size={52} className="flex-1" onClick={() => setDone(task, !task.done)}>
          {task.done ? "Mark as not done" : "Mark as done"}
        </Button>
      </footer>

      <BottomSheet open={editing} onClose={() => setEditing(false)} title="Edit task">
        <AddTaskForm
          task={task}
          onDone={() => setEditing(false)}
          onSaved={(key) => key !== task.id && router.replace(`/tasks/${key}`)}
        />
      </BottomSheet>
      <BottomSheet open={deleting} onClose={() => setDeleting(false)} title="Delete task">
        <ScopeChoice danger question="This task repeats. Delete:" onPick={remove} onCancel={() => setDeleting(false)} />
      </BottomSheet>
    </div>
  );
}
