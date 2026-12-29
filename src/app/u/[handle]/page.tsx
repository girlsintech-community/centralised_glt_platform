import { SharedJourney } from "@/ui/SharedJourney";
import { db } from "@/server/session";
import { username } from "@/domain/member";
import { Card } from "@/ui/Card";
import { Panel } from "@/ui/Panel";
import { notFound } from "next/navigation";
export default async function PublicProfile({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const result = username.safeParse((await params).handle);
  if (!result.success) notFound();
  const { data, error } = await (
    await db()
  ).rpc("view_profile", { handle: result.data });
  if (error) throw Error();
  if (!data) notFound();
  return (
    <Panel title="Community profile">
      <Card data={data} />
      <SharedJourney handle={result.data} />
    </Panel>
  );
}
