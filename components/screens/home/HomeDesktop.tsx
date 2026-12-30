"use client";

import Link from "next/link";
import {
  Avatar,
  BellIcon,
  Button,
  EmptyBars,
  EmptyState,
  IconButton,
  LoadNote,
  NowCard,
  ProgressBar,
  SidebarCategories,
  SparkleOneIcon,
  TaskRow,
} from "@/components/ui";
import { DesktopFrame, DesktopMain, useNewTask } from "@/components/screens/DesktopFrame";
import { durationLabel, longDate, minutesBetween, rangeLabel, timeLabel } from "@/lib/data/format";
import { firstName, partnerToday, progressText } from "@/lib/data/partners";
import { happeningNow, progress, upNext } from "@/lib/data/schedule";
import { useActions, useCategories, useHasUnread, useNow, usePartners, usePartnersStatus, useSettings, useTasks } from "@/lib/data/store";
import type { Partner } from "@/lib/data/types";
import { ChatComposer, ChatMessages } from "./AssistantChat";
import { QuickStart, useHomeEmpty } from "./HomeScreen";
import { TaskSearch } from "./TaskSearch";

/** "Good morning" before noon, "Good afternoon" until 5 PM, then "Good evening". */
function greeting(now: Date): string {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/**
 * DesktopHome: sidebar with categories, the day in the middle, the planning assistant on the right.
 * `focusChat` puts the cursor in the message box (from a notification's "Plan it").
 */
export function HomeDesktop({ focusChat }: { focusChat: boolean }) {
  const categories = useCategories();
  const empty = useHomeEmpty();
  return (
    <DesktopFrame active="home" sidebar={<SidebarCategories categories={categories} />}>
      <DesktopMain>{empty ? <EmptyHomeMain /> : <HomeMain />}</DesktopMain>
      <AssistantPanel focusChat={focusChat} />
    </DesktopFrame>
  );
}

function Header({ hello }: { hello: string }) {
  const now = useNow();
  const { name } = useSettings();
  const unread = useHasUnread();
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="text-14 text-muted">{longDate(now)}</p>
        <h1 className="mt-0.5 text-30 font-semibold tracking-[-0.4px]">
          {hello}, {name}
        </h1>
      </div>
      <div className="flex items-center gap-2.5">
        <TaskSearch />
        <IconButton href="/notifications" label="Notifications" size={44} dot={unread}>
          <BellIcon size={20} />
        </IconButton>
      </div>
    </div>
  );
}

function HomeMain() {
  const now = useNow();
  const tasks = useTasks();
  const partners = usePartners();
  const partnersStatus = usePartnersStatus();
  const { setDone, retryPartners } = useActions();
  const current = happeningNow(tasks, now);
  const next = upNext(tasks, now);

  return (
    <>
      <Header hello={greeting(now)} />
      {current && (
        <NowCard
          size="desktop"
          title={current.title}
          color={current.category.color}
          category={current.category.name}
          timeRange={rangeLabel(current.start, current.end)}
          progress={progress(current, now)}
          steps={
            current.steps.length
              ? `${current.steps.filter((s) => s.done).length} of ${current.steps.length} steps done`
              : undefined
          }
          detailHref={`/tasks/${current.id}`}
          focusHref={`/tasks/${current.id}/focus`}
          onDone={() => setDone(current, true)}
        />
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-18 font-semibold">Up next today</h2>
            <Link href="/calendar" className="tap text-13 text-muted">
              Open calendar
            </Link>
          </div>
          {next.length === 0 && <p className="text-14 text-muted">Nothing else today.</p>}
          {next.map((t) => (
            <TaskRow
              key={t.id}
              variant="upNextDesktop"
              title={t.title}
              color={t.category.color}
              time={timeLabel(t.start)}
              meta={durationLabel(minutesBetween(t.start, t.end), "desktop")}
              href={`/tasks/${t.id}`}
            />
          ))}
        </section>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-18 font-semibold">Partners today</h2>
            <Link href="/friends" className="tap text-13 text-muted">
              See all
            </Link>
          </div>
          <LoadNote
            status={partnersStatus}
            loading="Loading your partners…"
            error="Couldn't load your partners."
            onRetry={retryPartners}
          />
          {partnersStatus === "ready" && partners.length === 0 && (
            <p className="text-14 text-muted">
              No partners yet.{" "}
              <Link href="/friends" className="font-medium text-accent">
                Invite a friend
              </Link>
            </p>
          )}
          {partners.map((p) => (
            <PartnerTodayRow key={p.id} partner={p} />
          ))}
        </section>
      </div>
    </>
  );
}

function PartnerTodayRow({ partner }: { partner: Partner }) {
  const today = partnerToday(partner);
  const sent = partner.sent.cheer;
  const { send } = useActions();
  const first = firstName(partner.name);
  return (
    <div className="flex items-center gap-3 rounded-16 border-[1.5px] border-divider px-4 py-3">
      <Avatar name={partner.name} color={partner.color} size={38} decorative />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex justify-between text-14 font-medium">
          {partner.name}
          <span className="text-12 font-normal text-muted">{progressText(today)}</span>
        </span>
        {today.done !== null && (
          <ProgressBar
            value={today.total ? today.done / today.total : 0}
            color={partner.color}
            roundFill={false}
            label={`${partner.name}: ${progressText(today)}`}
          />
        )}
      </span>
      <Button
        size={34}
        variant="soft"
        padding="px-3"
        onClick={() => send(partner.id, "cheer")}
        disabled={sent}
        aria-label={sent ? `Cheer sent, ${first}` : `Cheer ${first} on`}
      >
        {sent ? "Cheered" : "Cheer"}
      </Button>
    </div>
  );
}

/** Desktop has no empty-Home design: the phone's EmptyHome content, in the desktop page. */
function EmptyHomeMain() {
  const newTask = useNewTask();
  const { sendMessage } = useActions();
  return (
    <>
      <Header hello="Welcome" />
      <div className="flex max-w-140 flex-col gap-5.5">
        <EmptyState
          framed
          size="md"
          picture={<EmptyBars colors={["#4F7CFF", "#FF8A3D", "#22B07D"]} />}
          title="Your day is wide open"
          body="Add one task to get started, or tell the assistant what your week looks like."
          actions={
            <div className="flex w-full flex-col gap-2.5">
              <Button size={50} fullWidth onClick={newTask}>
                Add your first task
              </Button>
              <Button size={50} variant="outline" fullWidth onClick={() => sendMessage("Plan my week")}>
                Plan my week with AI
              </Button>
            </div>
          }
        />
        <QuickStart />
      </div>
    </>
  );
}

/** "Plan with AI" on the right: the conversation, suggestion chips and the message box. */
function AssistantPanel({ focusChat }: { focusChat: boolean }) {
  return (
    <aside aria-label="Plan with AI" className="flex w-85 shrink-0 flex-col border-l border-divider bg-row">
      <div className="flex items-center gap-2.5 px-6 pt-7 pb-4">
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-12 bg-primary text-white">
          <SparkleOneIcon size={18} />
        </span>
        <div>
          <h2 className="text-16 font-semibold">Plan with AI</h2>
          <p className="text-12 text-muted">Knows your calendar and habits</p>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-2">
        <ChatMessages surface="desktop" />
      </div>
      <div className="flex flex-col gap-2.5 px-6 pt-4 pb-7">
        <ChatComposer surface="desktop" autoFocus={focusChat} />
      </div>
    </aside>
  );
}
