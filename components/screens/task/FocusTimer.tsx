"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, CategoryPill, CheckIcon, CloseIcon, IconButton, PauseIcon, PlayIcon, TimerRing } from "@/components/ui";
import { BackButton } from "@/components/screens/BackButton";
import { clockLabel } from "@/lib/data/format";
import { focusSeconds } from "@/lib/data/schedule";
import { useActions, useNow, usePartners, useTask } from "@/lib/data/store";
import type { TaskView } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import {
  addFive,
  end,
  focusedMinutes,
  initTimer,
  pause,
  play,
  remaining,
  takeBreak,
  tick,
  type TimerState,
} from "@/lib/utils/focus-timer";
import { MissingTask } from "./TaskDetail";

export function FocusTimer({ id }: { id: string }) {
  const task = useTask(id);
  return task ? <FocusScreen task={task} /> : <MissingTask />;
}

/** Re-renders every half second while running so the clock moves. */
function useClock(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(iv);
  }, [running]);
  return now;
}

function FocusScreen({ task }: { task: TaskView }) {
  const router = useRouter();
  const appNow = useNow();
  const partners = usePartners();
  const { setDone } = useActions();
  // DECISIONS: the timer starts at the task's length, or the time left if it has started.
  const [timer, setTimer] = useState<TimerState>(() => initTimer(focusSeconds(task, appNow)));
  const now = useClock(timer.running);

  // Moves on when the time is up (focus → done, break → focus).
  // Stored during render (React's "adjust state when a value changes" pattern), so the clock stops.
  const state = tick(timer, now);
  if (state !== timer) setTimer(state);

  const left = remaining(state, now);
  const nextStep = task.steps.find((s) => !s.done);
  const partner = partners[0]?.name.split(" ")[0];
  const onBreak = state.phase === "break";

  return (
    <div className="flex h-dvh flex-col px-6 pt-5 pb-8 lg:px-9 lg:pt-7">
      <div className="flex items-center justify-between">
        <BackButton fallback={`/tasks/${task.id}`} label="Close" icon={<CloseIcon size={16} />} />
        <CategoryPill name="Notifications paused" color="#22B07D" background="status" />
      </div>

      {state.phase !== "done" ? (
        <main className="flex flex-1 flex-col items-center justify-center gap-7">
          <div className="flex flex-col items-center text-center">
            <CategoryPill name={task.category.name} color={task.category.color} background="tint" />
            <h1 className="mt-2.5 text-22 font-semibold">{task.title}</h1>
            <p className="mt-1 text-13 text-muted">
              {onBreak ? "Break · back to it in a moment" : nextStep ? `Now: ${nextStep.label}` : "Stay with this one task"}
            </p>
          </div>
          <TimerRing
            remaining={state.total ? left / state.total : 0}
            color={task.category.color}
            clock={clockLabel(left)}
            status={state.running ? (onBreak ? "On a break" : "Focusing") : "Paused · tap play"}
          />
          <div className="flex items-center gap-4.5">
            <IconButton label="Add 5 minutes" size={60} onClick={() => setTimer(addFive(state))} className="text-13 font-semibold">
              +5
            </IconButton>
            <IconButton
              label={state.running ? "Pause" : "Start"}
              size={84}
              tone="primary"
              onClick={() => setTimer(state.running ? pause(state, Date.now()) : play(state, Date.now()))}
            >
              {state.running ? <PauseIcon size={30} /> : <PlayIcon size={30} />}
            </IconButton>
            <IconButton
              label={onBreak ? "End break" : "End"}
              size={60}
              onClick={() => setTimer(end(state, Date.now()))}
              className="text-12 font-semibold"
            >
              End
            </IconButton>
          </div>
        </main>
      ) : (
        <main className="mx-auto flex w-full max-w-110 flex-1 flex-col items-center justify-center gap-5 text-center">
          <span
            aria-hidden="true"
            className="flex size-24 items-center justify-center rounded-full text-white"
            style={{ background: task.category.color }}
          >
            <CheckIcon size={44} strokeWidth={2.6} />
          </span>
          <div>
            <h1 className="text-26 font-semibold">Nice work</h1>
            <p className="mt-1.5 text-14 leading-[1.6] text-secondary">
              You focused for {focusedMinutes(state)} minutes on {task.title}.
              {partner && (
                <>
                  <br />
                  {partner} will see you finished.
                </>
              )}
            </p>
          </div>
          <div className={cn("mt-3 flex w-full flex-col gap-2.5")}>
            <Button
              size={54}
              fullWidth
              onClick={() => {
                setDone(task.id, true);
                router.push("/");
              }}
            >
              Mark task as done
            </Button>
            <Button size={50} variant="outline" radius={16} fullWidth onClick={() => setTimer(takeBreak(state, Date.now()))}>
              Take a 5 min break, then continue
            </Button>
          </div>
        </main>
      )}
    </div>
  );
}
