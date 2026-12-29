import { member } from "@/server/session";
import { saveChecklist } from "@/server/actions";
import { checklist } from "@/domain/member";
import { Panel } from "@/ui/Panel";
import Link from "next/link";
export default async function Home() {
  const { client } = await member();
  const [{ data: p }, { data: progress }] = await Promise.all([
    client.rpc("my_profile"),
    client.from("onboarding_progress").select("checklist").single(),
  ]);
  if (!p || !progress) throw Error();
  return (
    <Panel title={"Welcome, " + p.display_name + "!"}>
      <p>Here’s what you want to do in the community.</p>
      <div className="chips">
        {p.goals.map((g: string) => (
          <span key={g} className="chip">
            {g}
          </span>
        ))}
      </div>
      <div className="pair">
        <Link href="/profile" className="btn">
          Edit profile
        </Link>
        <Link href="/preview" className="btn secondary">
          Preview profile
        </Link>
      </div>
      <h2>Your first steps</h2>
      <p>
        Track these at your own pace, including things you do outside the
        platform.
      </p>
      <form action={saveChecklist}>
        {checklist.map((label, i) => (
          <label key={i}>
            <input
              name="item"
              type="checkbox"
              value={i}
              defaultChecked={progress.checklist.includes(i)}
            />
            {label}
          </label>
        ))}
        <button className="btn secondary mt-4">Save progress</button>
      </form>
      <Link href="/privacy">Review privacy settings</Link>
    </Panel>
  );
}
