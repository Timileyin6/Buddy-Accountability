import { NewPasswordScreen } from "@/components/screens/onboarding/PasswordScreens";

/** Opened from the reset email (via /auth/callback, which signs the person in first). */
export default function Page() {
  return <NewPasswordScreen />;
}
