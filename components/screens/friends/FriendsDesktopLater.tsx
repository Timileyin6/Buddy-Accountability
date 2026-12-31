"use client";

import { later } from "@/components/screens/later";
import { LoadingBlocks } from "@/components/ui";

/** The desktop Friends page, downloaded separately (see later.tsx). */
export const FriendsDesktop = later(() => import("./FriendsDesktop").then((m) => m.FriendsDesktop), "desktop", <LoadingBlocks />);
