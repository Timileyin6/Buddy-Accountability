import { Suspense } from "react";
import { SignInScreen } from "@/components/screens/onboarding/SignInScreen";

export default function Page() {
  // Reading ?next= and ?error= must happen inside <Suspense> (cacheComponents is on).
  return (
    <Suspense>
      <SignInScreen />
    </Suspense>
  );
}
