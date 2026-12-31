"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BellIcon,
  BottomSheet,
  Button,
  Chip,
  EmptyBars,
  EmptyState,
  FullScreenModal,
  IconButton,
  LoadingBlocks,
  NowCard,
  PlusIcon,
  SparkleIcon,
  TaskRow,
} from "@/components/ui";
import { AppShell, PhoneBody, SectionTitle } from "@/components/screens/AppShell";
import { durationLabel, longDate, minutesBetween, rangeLabel, timeLabel } from "@/lib/data/format";
import { happeningNow, homeIsEmpty, minutesLeft, progress, QUICK_START, upNext } from "@/lib/data/schedule";
import { useActions, useCategories, useHasUnread, useNow, useQuickStart, useSettings, useTasks } from "@/lib/data/store";
import { useIsDesktop } from "@/lib/utils/use-desktop";
import { later } from "@/components/screens/later";
import { AddTaskForm } from "./AddTask";

// The desktop page and the assistant are downloaded separately (see later.tsx).
const HomeDesktop = later(() => import("./HomeDesktop").then((m) => m.HomeDesktop), "desktop", <LoadingBlocks />);
const ChatComposer = later(() => import("./AssistantChat").then((m) => m.ChatComposer), "idle");
const ChatMessages = later(() => import("./AssistantChat").then((m) => m.ChatMessages), "idle");

type Overlay = "add" | "ai" | null;

/** True when Home shows its first-day version (no tasks today; DECISIONS → Tasks and Home). */
export function useHomeEmpty(): boolean {
  const tasks = useTasks();
  const now = useNow();
  const quick = useQuickStart();
  return homeIsEmpty(tasks, now, Object.values(quick));
}

/** `assistant`: open the planning assistant straight away (from a notification's "Plan it"). */
export function HomeScreen({ assistant = false }: { assistant?: boolean }) {
  const [overlay, setOverlay] = useState<Overlay>(assistant ? "ai" : null);
  const router = useRouter();
  // Next keeps this page in the background with its state, and runs effects again when it is
  // shown: without this, the chat would open the first time only.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- being shown again only reaches us here
    if (assistant) setOverlay("ai");
  }, [assistant]);
  const close = () => {
    setOverlay(null);
    // So going back to Home later doesn't open the chat again.
    if (assistant) router.replace("/");
  };
  // On desktop the assistant is always on the right, so the phone's full-screen chat never opens.
  const desktop = useIsDesktop();

  return (
    <>
      <AppShell
        tab="home"
        phone={<PhoneHome open={setOverlay} />}
        desktop={<HomeDesktop focusChat={assistant} />}
      />
      <BottomSheet open={overlay === "add"} onClose={close} title="New task">
        <AddTaskForm onDone={close} />
      </BottomSheet>
      <FullScreenModal
        open={overlay === "ai" && !desktop}
        onClose={close}
        title="Planning assistant"
        subtitle="Knows your calendar and habits"
        footer={<ChatComposer surface="phone" />}
      >
        <ChatMessages surface="phone" />
      </FullScreenModal>
    </>
  );
}

function PhoneHome({ open }: { open: (o: Overlay) => void }) {
  return useHomeEmpty() ? <EmptyHomePhone open={open} /> : <HomePhone open={open} />;
}

function Greeting({ hello, bell }: { hello: string; bell: boolean }) {
  const now = useNow();
  const { name } = useSettings();
  const unread = useHasUnread();
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-13 text-muted">{longDate(now)}</p>
        <h1 className="mt-0.5 text-26 font-semibold tracking-[-0.3px]">
          {hello}, {name}
        </h1>
      </div>
      {bell ? (
        <div className="flex gap-2">
          <IconButton href="/notifications" label="Notifications" size={44} dot={unread}>
            <BellIcon size={20} />
          </IconButton>
          <IconButton href="/profile" label="Profile" size={44} className="text-15 font-semibold">
            {name.charAt(0)}
          </IconButton>
        </div>
      ) : (
        <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-chip text-15 font-semibold">
          {name.charAt(0)}
        </span>
      )}
    </div>
  );
}

/** The two big buttons: Add task (black) and Plan with AI (outlined). */
function BigActions({ open }: { open: (o: Overlay) => void }) {
  const cls = "flex h-22 flex-col items-start justify-between rounded-20 p-4 text-left text-14 font-medium";
  return (
    <div className="grid grid-cols-2 gap-3">
      <button type="button" onClick={() => open("add")} className={`${cls} bg-primary text-white`}>
        <PlusIcon size={22} strokeWidth={2} />
        Add task
      </button>
      <button type="button" onClick={() => open("ai")} className={`${cls} border-[1.5px] border-border bg-white`}>
        <SparkleIcon size={22} />
        Plan with AI
      </button>
    </div>
  );
}

function HomePhone({ open }: { open: (o: Overlay) => void }) {
  const now = useNow();
  const tasks = useTasks();
  const { setDone, extend } = useActions();
  const current = happeningNow(tasks, now);
  const next = upNext(tasks, now);

  return (
    <PhoneBody className="gap-5.5 pt-6 pb-5">
      <Greeting hello="Hi" bell />
      {current && (
        <NowCard
          title={current.title}
          color={current.category.color}
          category={current.category.name}
          timeRange={rangeLabel(current.start, current.end)}
          progress={progress(current, now)}
          timeLeft={`${minutesLeft(current, now)} min left`}
          detailHref={`/tasks/${current.id}`}
          onDone={() => setDone(current, true)}
          onAddTime={() => extend(current, 15)}
        />
      )}
      <BigActions open={open} />
      <section className="flex flex-col gap-2.5">
        <SectionTitle
          title="Up next"
          right={
            <Link href="/calendar" className="tap text-13 text-muted">
              See all
            </Link>
          }
        />
        {next.length === 0 && <p className="text-14 text-muted">Nothing else today.</p>}
        {next.map((t) => (
          <TaskRow
            key={t.id}
            variant="upNext"
            title={t.title}
            color={t.category.color}
            time={timeLabel(t.start)}
            meta={`${durationLabel(minutesBetween(t.start, t.end))} · ${t.category.name}`}
            href={`/tasks/${t.id}`}
          />
        ))}
      </section>
    </PhoneBody>
  );
}

function QuickStart() {
  const categories = useCategories();
  const now = useNow();
  const added = useQuickStart();
  const { toggleQuickStart } = useActions();
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-15 font-semibold">Quick start</h2>
      <p className="text-13 text-muted">Tap one to add it to today. You can change the time later.</p>
      <div className="flex flex-wrap gap-2">
        {QUICK_START.map((q) => (
          <Chip
            key={q.label}
            variant="quick"
            color={(categories.find((c) => c.name === q.category) ?? categories[0])?.color}
            selected={!!added[q.label]}
            onClick={() => toggleQuickStart(q.label, now)}
          >
            {q.label}
          </Chip>
        ))}
      </div>
    </section>
  );
}

function EmptyHomePhone({ open }: { open: (o: Overlay) => void }) {
  return (
    <PhoneBody className="gap-5.5 pt-6 pb-5">
      <Greeting hello="Welcome" bell={false} />
      <EmptyState
        framed
        size="md"
        picture={<EmptyBars colors={["#4F7CFF", "#FF8A3D", "#22B07D"]} />}
        title="Your day is wide open"
        body="Add one task to get started, or tell the assistant what your week looks like."
        actions={
          <div className="flex w-full flex-col gap-2.5">
            <Button size={50} fullWidth onClick={() => open("add")}>
              Add your first task
            </Button>
            <Button size={50} variant="outline" fullWidth onClick={() => open("ai")}>
              Plan my week with AI
            </Button>
          </div>
        }
      />
      <QuickStart />
    </PhoneBody>
  );
}

export { BigActions, Greeting, QuickStart };
