import { Suspense } from "react";
import { FriendWeek } from "@/components/screens/friends/FriendWeek";

/** Friend's week (phone). */
export default function Page({ params }: PageProps<"/friends/[id]">) {
  return (
    <Suspense>
      <Friend params={params} />
    </Suspense>
  );
}

async function Friend({ params }: Pick<PageProps<"/friends/[id]">, "params">) {
  const { id } = await params;
  return <FriendWeek id={id} />;
}
