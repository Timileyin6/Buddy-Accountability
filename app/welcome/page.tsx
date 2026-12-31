import { Suspense } from "react";
import { WelcomeScreen } from "@/components/screens/onboarding/WelcomeScreen";
import { first } from "@/lib/utils/first";

/** Welcome, once after signing up. */
export default function Page({ searchParams }: PageProps<"/welcome">) {
  // Reading the address must happen inside <Suspense> (cacheComponents is on). It is read here, on the
  // server, so the page arrives ready to show instead of empty until its code has run.
  return (
    <Suspense>
      <Welcome searchParams={searchParams} />
    </Suspense>
  );
}

async function Welcome({ searchParams }: Pick<PageProps<"/welcome">, "searchParams">) {
  const params = await searchParams;
  return <WelcomeScreen next={first(params.next)} />;
}
