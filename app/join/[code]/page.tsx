import { Suspense } from "react";
import { AcceptInviteScreen } from "@/components/screens/onboarding/AcceptInviteScreen";

/** /join/<code>: accept a partner's invite. Signed-out visitors sign in (or up) first and come back. */
export default function Page({ params }: PageProps<"/join/[code]">) {
  return (
    <Suspense>
      <Join params={params} />
    </Suspense>
  );
}

async function Join({ params }: Pick<PageProps<"/join/[code]">, "params">) {
  const { code } = await params;
  return <AcceptInviteScreen code={code} />;
}
