import { member } from "@/server/session";
import { Panel } from "@/ui/Panel";
import { ProfileEditor } from "@/ui/ProfileEditor";
import Link from "next/link";
export default async function Profile({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const { client } = await member();
  const { data } = await client.rpc("my_profile");
  if (!data) throw Error();
  return (
    <Panel title="Edit profile">
      <Link href="/preview">Preview @{data.username}</Link>
      {(await searchParams).saved && (
        <p role="status" className="success">
          Profile saved.
        </p>
      )}
      <ProfileEditor p={data} />
    </Panel>
  );
}
