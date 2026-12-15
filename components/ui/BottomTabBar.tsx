import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { CalendarIcon, FriendsIcon, HomeIcon, ProfileIcon } from "./icons";

/**
 * Phone navigation: 76px of tabs plus 8px padding and the 1px top border (85px in all,
 * as the design renders it). The current tab is black and semibold.
 */
export type Tab = "home" | "calendar" | "friends" | "profile";

const TABS: { id: Tab; label: string; href: string; Icon: typeof HomeIcon }[] = [
  { id: "home", label: "Home", href: "/", Icon: HomeIcon },
  { id: "calendar", label: "Calendar", href: "/calendar", Icon: CalendarIcon },
  { id: "friends", label: "Friends", href: "/friends", Icon: FriendsIcon },
  { id: "profile", label: "Profile", href: "/profile", Icon: ProfileIcon },
];

export function BottomTabBar({ active }: { active: Tab }) {
  return (
    <nav aria-label="Main" className="box-content grid h-19 shrink-0 grid-cols-4 border-t border-divider bg-white pb-2">
      {TABS.map(({ id, label, href, Icon }) => {
        const current = id === active;
        return (
          <Link
            key={id}
            href={href}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-11",
              current ? "font-semibold text-primary" : "font-medium text-icon",
            )}
          >
            <Icon size={22} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
