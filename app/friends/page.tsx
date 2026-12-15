import { Suspense } from "react";
import { FriendsScreen } from "@/components/screens/friends/FriendsScreen";

/** Friends. `?empty=1` shows the no-partners-yet version. */
export default function Page({ searchParams }: PageProps<"/friends">) {
  return (
    <Suspense>
      <Friends searchParams={searchParams} />
    </Suspense>
  );
}

async function Friends({ searchParams }: Pick<PageProps<"/friends">, "searchParams">) {
  const { empty } = await searchParams;
  return <FriendsScreen empty={empty === "1"} />;
}
