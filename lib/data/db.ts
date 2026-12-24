/**
 * Database types for lib/data/. Generated types live in database.types.ts
 * (re-generate with `npm run db:types` after changing a migration). Don't edit that file.
 */
import type { Database } from "./database.types";

export type { Database, Json } from "./database.types";

type PublicSchema = Database["public"];
export type TableRow<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TableInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TableUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];

/** One occurrence from expand_tasks. */
export type OccurrenceRow = PublicSchema["Functions"]["expand_tasks"]["Returns"][number];

/**
 * One row from get_partner_day / get_partner_week. The generator can't tell that these
 * columns are empty (null) when the partner shares "busy" only, so they are corrected here.
 */
export type PartnerTaskRow = Omit<
  PublicSchema["Functions"]["get_partner_day"]["Returns"][number],
  "task_id" | "status" | "category_name" | "color"
> & {
  task_id: string | null;
  status: "todo" | "done" | "skipped" | null;
  category_name: string | null;
  color: string | null;
};
