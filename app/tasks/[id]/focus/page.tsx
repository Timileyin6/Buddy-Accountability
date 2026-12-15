import { Suspense } from "react";
import { FocusTimer } from "@/components/screens/task/FocusTimer";

/** Focus timer: full screen on phone and desktop. */
export default function Page({ params }: PageProps<"/tasks/[id]/focus">) {
  return (
    <Suspense>
      <Focus params={params} />
    </Suspense>
  );
}

async function Focus({ params }: Pick<PageProps<"/tasks/[id]/focus">, "params">) {
  const { id } = await params;
  return <FocusTimer id={id} />;
}
