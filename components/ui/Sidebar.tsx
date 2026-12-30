import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { Button } from "./Button";
import { CalendarIcon, FriendsIcon, HomeIcon, PlusIcon, ProfileIcon } from "./icons";
import type { Tab } from "./BottomTabBar";

/**
 * Desktop left sidebar: logo, New task, the four pages, then page-specific sections
 * (`children`): e.g. <SidebarCategories> on Home, a mini month and <SidebarSection> with
 * category filters on Calendar. Calendar uses `compact` (24px gaps instead of 28px).
 * 232px wide: the main desktop designs size it `flex: 1 1 232px` beside a main column that
 * takes all spare room, so it stays 232px (the later static designs draw 260px).
 */
const NAV: { id: Tab; label: string; href: string; Icon: typeof HomeIcon }[] = [
  { id: "home", label: "Home", href: "/", Icon: HomeIcon },
  { id: "calendar", label: "Calendar", href: "/calendar", Icon: CalendarIcon },
  { id: "friends", label: "Friends", href: "/friends", Icon: FriendsIcon },
  { id: "profile", label: "Profile", href: "/profile", Icon: ProfileIcon },
];

type Props = {
  active: Tab;
  onNewTask: () => void;
  compact?: boolean;
  children?: ReactNode;
};

export function Logo() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <span aria-hidden="true" className="flex size-7.5 items-center justify-center rounded-9 bg-primary">
        <span className="size-3 rounded-[4px] bg-white" />
      </span>
      <span className="text-17 font-semibold">Buddy</span>
    </div>
  );
}

export function Sidebar({ active, onNewTask, compact, children }: Props) {
  return (
    <aside
      aria-label="Sidebar"
      className={cn(
        "flex w-58 shrink-0 flex-col border-r border-divider px-4.5 py-7",
        compact ? "gap-6" : "gap-7",
      )}
    >
      <Logo />
      <Button size={46} onClick={onNewTask} icon={<PlusIcon size={18} />}>
        New task
      </Button>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV.map(({ id, label, href, Icon }) => {
          const current = id === active;
          return (
            <Link
              key={id}
              href={href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-12 px-3 text-14",
                current ? "bg-chip font-semibold text-primary" : "text-secondary",
              )}
            >
              <Icon size={20} />
              {label}
            </Link>
          );
        })}
      </nav>
      {children}
    </aside>
  );
}

/** Small uppercase heading used in the sidebar ("Categories", "Show categories"). */
export function SidebarSection({ title, children, gap = "md" }: { title: string; children: ReactNode; gap?: "sm" | "md" }) {
  return (
    <section className={cn("flex flex-col", gap === "sm" ? "gap-1" : "gap-2.5 px-2")}>
      <h2
        className={cn(
          "text-11 font-semibold tracking-[0.5px] text-muted uppercase",
          gap === "sm" && "px-2 pb-1",
        )}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The category list on desktop Home: small coloured squares and names. */
export function SidebarCategories({ categories }: { categories: readonly { name: string; color: string }[] }) {
  return (
    <SidebarSection title="Categories">
      <ul className="flex flex-col gap-2.5">
        {categories.map((c) => (
          <li key={c.name} className="flex items-center gap-2.5 text-13 text-secondary">
            <span aria-hidden="true" className="size-2.5 rounded-3" style={{ background: c.color }} />
            {c.name}
          </li>
        ))}
      </ul>
    </SidebarSection>
  );
}
