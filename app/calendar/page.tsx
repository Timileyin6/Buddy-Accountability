import { Suspense } from "react";
import { CalendarScreen } from "@/components/screens/calendar/CalendarScreen";
import { isView } from "@/lib/data/calendar";
import { parseIsoDay } from "@/lib/data/format";

/** /calendar?view=year|month|week|day&date=yyyy-MM-dd (&empty=1 for the first-run version) */
export default function Page({ searchParams }: PageProps<"/calendar">) {
  return (
    <Suspense>
      <Calendar searchParams={searchParams} />
    </Suspense>
  );
}

async function Calendar({ searchParams }: Pick<PageProps<"/calendar">, "searchParams">) {
  const { view, date, empty } = await searchParams;
  return (
    <CalendarScreen
      view={isView(view) ? view : "month"}
      date={parseIsoDay(typeof date === "string" ? date : null)}
      empty={empty === "1"}
    />
  );
}
