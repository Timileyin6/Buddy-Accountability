import type { Partner, PartnerTask } from "./types";

/** The grey used for "Busy" blocks (DESIGN_SPEC → Extra colours). */
export const BUSY_COLOR = "#B8B8BE";

/**
 * What you may see of a partner's tasks: names become "Busy" when they share busy/free only.
 * (From Phase 10 the server's get_partner_* functions do this; screens never see the names.)
 */
export function visibleTasks(p: Pick<Partner, "shareLevel">, tasks: PartnerTask[]): PartnerTask[] {
  return p.shareLevel === "busy" ? tasks.map((t) => ({ ...t, title: "Busy", color: BUSY_COLOR })) : tasks;
}

/** Today's tasks and how many are done. */
export function partnerToday(p: Partner) {
  const tasks = p.week[0]?.tasks ?? [];
  return { tasks: visibleTasks(p, tasks), done: tasks.filter((t) => t.done).length, total: tasks.length };
}
