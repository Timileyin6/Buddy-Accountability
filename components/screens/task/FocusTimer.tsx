"use client";

import { useRouter } from "next/navigation";
import { Button, CategoryPill, CheckIcon, CloseIcon, IconButton, LoadingBlocks, PauseIcon, PlayIcon, TimerRing } from "@/components/ui";
import { AppShell } from "@/components/screens/AppShell";
import { useGoBack } from "@/components/screens/BackButton";
import { useFocusRun } from "@/lib/data/focus";
import { clockLabel, timeLabel } from "@/lib/data/format";
import { focusSeconds } from "@/lib/data/schedule";
import { firstName } from "@/lib/data/partners";
import { useActions, useNow, usePartners, useTask } from "@/lib/data/store";
import type { TaskView } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import type { FocusAction } from "@/lib/utils/focus-session";
import { focusedMinutes, remaining, type TimerState } from "@/lib/utils/focus-timer";
import { MissingTask, TaskLoading } from "./TaskDetail";

export function FocusTimer({ id }: { id: string }) {
  const task = useTask(id);
  if (task === undefined) return <TaskLoading id={id} />;
  return task ? <FocusScreen task={task} /> : <MissingTask />;
}

type Size = "phone" | "desktop";

/** One timer, drawn by the phone and the desktop screen (CSS shows one), so resizing keeps it. */
function FocusScreen({ task }: { task: TaskView }) {
  const appNow = useNow();
  // DECISIONS: the timer starts at the task's length, or the time left if it has started.
  // It runs straight away, as the designs show it ("Focusing", with a Pause button).
  // An unfinished timer for this task (reload, locked phone) carries on instead (lib/data/focus.ts).
  const { run, now, act } = useFocusRun(task, focusSeconds(task, appNow));
  if (!run) return <AppShell phone={<LoadingBlocks />} />;

  const state = run.timer;
  // Desktop shows "ends 1:30 PM".
  const endsAt = state.endsAt === null ? null : new Date(state.endsAt);
  const view = { task, state, now, endsAt, act };
  return <AppShell phone={<FocusView size="phone" {...view} />} desktop={<FocusView size="desktop" {...view} />} />;
}

type ViewProps = {
  size: Size;
  task: TaskView;
  state: TimerState;
  now: number;
  endsAt: Date | null;
  act: (a: Exclude<FocusAction, "tick">) => void;
};

function FocusView({ size, task, state, now, endsAt, act }: ViewProps) {
  const router = useRouter();
  const goBack = useGoBack(`/tasks/${task.id}`);
  const partners = usePartners();
  const { setDone } = useActions();
  const desktop = size === "desktop";
  const left = remaining(state, now);
  const nextStep = task.steps.find((s) => !s.done);
  // Only a partner who will actually see it: not a private task, and you share task names with them.
  const seenBy = task.isPrivate ? undefined : partners.find((p) => p.myShareLevel === "full");
  const partner = seenBy && firstName(seenBy.name);
  const onBreak = state.phase === "break";

  let status = "Paused · tap play";
  if (state.running) status = onBreak ? "On a break" : desktop && endsAt ? `Focusing · ends ${timeLabel(endsAt)}` : "Focusing";

  return (
    <div className={cn("flex h-dvh w-full flex-col", desktop ? "relative items-center justify-center" : "px-6 pt-5 pb-8")}>
      <header className={cn("flex items-center justify-between", desktop && "absolute top-7 right-9 left-9")}>
        {/* Close stops the timer and saves the time focused so far. */}
        <IconButton
          label="Close"
          size={desktop ? 44 : 40}
          tone="soft"
          onClick={() => {
            act("close");
            goBack();
          }}
        >
          <CloseIcon size={16} />
        </IconButton>
        <CategoryPill name="Notifications paused" color="#22B07D" background="status" large={desktop} />
      </header>

      {state.phase !== "done" ? (
        <main className={cn("flex flex-col items-center justify-center", desktop ? "gap-8.5" : "flex-1 gap-7")}>
          <div className="flex flex-col items-center text-center">
            <CategoryPill name={task.category.name} color={task.category.color} background="tint" large={desktop} center />
            <h1 className={cn("font-semibold", desktop ? "mt-3 text-28" : "mt-2.5 text-22")}>{task.title}</h1>
            <p className={cn("mt-1 text-muted", desktop ? "text-14" : "text-13")}>
              {onBreak ? "Break · back to it in a moment" : nextStep ? `Now: ${nextStep.label}` : "Stay with this one task"}
            </p>
          </div>
          <TimerRing
            size={size}
            remaining={state.total ? left / state.total : 0}
            color={task.category.color}
            clock={clockLabel(left)}
            status={status}
          />
          <div className={cn("flex items-center", desktop ? "gap-5.5" : "gap-4.5")}>
            <IconButton
              label="Add 5 minutes"
              size={desktop ? 64 : 60}
              onClick={() => act("addFive")}
              className={cn("font-semibold", desktop ? "text-14" : "text-13")}
            >
              +5
            </IconButton>
            <IconButton
              label={state.running ? "Pause" : "Start"}
              size={desktop ? 92 : 84}
              tone="primary"
              onClick={() => act(state.running ? "pause" : "play")}
            >
              {state.running ? <PauseIcon size={desktop ? 30 : 28} /> : <PlayIcon size={desktop ? 30 : 28} />}
            </IconButton>
            <IconButton
              label={onBreak ? "End break" : "End"}
              size={desktop ? 64 : 60}
              onClick={() => act("end")}
              className={cn("font-semibold", desktop ? "text-13" : "text-12")}
            >
              End
            </IconButton>
          </div>
        </main>
      ) : (
        <main
          className={cn(
            "flex w-full max-w-110 flex-col items-center justify-center gap-5 text-center",
            !desktop && "mx-auto flex-1",
          )}
        >
          <span
            aria-hidden="true"
            className={cn("flex items-center justify-center rounded-full text-white", desktop ? "size-26" : "size-24")}
            style={{ background: task.category.color }}
          >
            <CheckIcon size={desktop ? 48 : 44} strokeWidth={2.6} />
          </span>
          <div>
            <h1 className={cn("font-semibold", desktop ? "text-30" : "text-26")}>Nice work</h1>
            <p className={cn("mt-1.5 leading-[1.6] text-secondary", desktop ? "text-15" : "text-14")}>
              You focused for {focusedMinutes(state)} minutes on {task.title}.
              {partner && (
                <>
                  <br />
                  {partner} will see you finished.
                </>
              )}
            </p>
          </div>
          <div className="mt-3 flex w-full flex-col gap-2.5">
            <Button
              size={54}
              fullWidth
              onClick={() => {
                act("close");
                setDone(task, true);
                router.push("/");
              }}
            >
              Mark task as done
            </Button>
            <Button size={50} variant="outline" radius={16} fullWidth onClick={() => act("takeBreak")}>
              Take a 5 min break, then continue
            </Button>
          </div>
        </main>
      )}
    </div>
  );
}
