import { Suspense } from "react";
import { TaskDetail } from "@/components/screens/task/TaskDetail";

export default function Page({ params }: PageProps<"/tasks/[id]">) {
  return (
    <Suspense>
      <Task params={params} />
    </Suspense>
  );
}

async function Task({ params }: Pick<PageProps<"/tasks/[id]">, "params">) {
  const { id } = await params;
  return <TaskDetail id={id} />;
}
