import { Suspense } from "react";
import { SignInScreen } from "@/components/screens/onboarding/SignInScreen";
import { first } from "@/lib/utils/first";

/** Sign in / Create account. */
export default function Page({ searchParams }: PageProps<"/sign-in">) {
  // Reading the address must happen inside <Suspense> (cacheComponents is on). It is read here, on the
  // server, so the page arrives ready to show instead of empty until its code has run.
  return (
    <Suspense>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const params = await searchParams;
  return <SignInScreen next={first(params.next)} linkError={first(params.error)} />;
}
