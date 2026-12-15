import { Suspense } from "react";
import { HomeScreen } from "@/components/screens/home/HomeScreen";

/**
 * Home. `?empty=1` shows the first-day version (until real data arrives in Phase 7);
 * `?assistant=1` opens the planning assistant.
 */
export default function Page({ searchParams }: PageProps<"/">) {
  // Reading the address must happen inside <Suspense> (cacheComponents is on).
  return (
    <Suspense>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { empty, assistant } = await searchParams;
  return <HomeScreen empty={empty === "1"} assistant={assistant === "1"} />;
}
