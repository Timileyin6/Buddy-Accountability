import { Suspense } from "react";
import { HomeScreen } from "@/components/screens/home/HomeScreen";

/** Home. `?assistant=1` opens the planning assistant. */
export default function Page({ searchParams }: PageProps<"/">) {
  // Reading the address must happen inside <Suspense> (cacheComponents is on).
  return (
    <Suspense>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { assistant } = await searchParams;
  return <HomeScreen assistant={assistant === "1"} />;
}
