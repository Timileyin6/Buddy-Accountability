import { Suspense } from "react";
import { WelcomeScreen } from "@/components/screens/onboarding/WelcomeScreen";

export default function Page() {
  // Reading ?next= must happen inside <Suspense> (cacheComponents is on).
  return (
    <Suspense>
      <WelcomeScreen />
    </Suspense>
  );
}
