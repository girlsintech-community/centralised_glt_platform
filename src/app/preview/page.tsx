import { SharedJourney } from "@/ui/SharedJourney";
import { member } from "@/server/session";
import { Panel } from "@/ui/Panel";
import { Card } from "@/ui/Card";
import Link from "next/link";
export default async function Preview({
  searchParams,
}: {
  searchParams: Promise<{ as?: string }>;
}) {
  const { client } = await member();
  const { data: p } = await client.rpc("my_profile");
  const views = {
    public: "Public visitor",
    members: "Logged-in member",
    verified: "Verified member",
  };
  const as = (await searchParams).as;
  const preview = as && Object.hasOwn(views, as) ? as : "public";
  const { data, error } = await client.rpc("view_profile", {
    handle: p.username,
    preview,
  });
  if (error) throw Error();
  return (
    <Panel title="Profile preview">
      <div className="chips">
        {Object.entries(views).map(([id, label]) => (
          <Link
            key={id}
            className={id === preview ? "btn" : "btn secondary"}
            href={"/preview?as=" + id}
          >
            {label}
          </Link>
        ))}
      </div>
      {data ? (
        <>
          <Card data={data} />
          <SharedJourney handle={p.username} />
        </>
      ) : (
        <p className="notice">Your profile is hidden from this audience.</p>
      )}
      <p>Your profile link is /@{p.username}</p>
      <Link href="/privacy">Edit visibility</Link>
    </Panel>
  );
}
