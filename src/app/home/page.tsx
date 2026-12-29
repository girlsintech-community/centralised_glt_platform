import Link from "next/link";
import { member } from "@/server/session";
import { saveChecklist } from "@/server/actions";
import { checklist } from "@/domain/member";
import { rows, date } from "@/server/community";
import { Shell, Box, Empty } from "@/ui/community/Shell";
import { Contribution, Pulse } from "@/ui/community/Activity";
export default async function Home() {
  const { client } = await member();
  const [
    { data: p },
    { data: progress },
    spaces,
    events,
    people,
    teams,
    activity,
    journey,
    alerts,
  ] = await Promise.all([
    client.rpc("my_profile"),
    client.from("onboarding_progress").select("checklist").single(),
    rows("spaces", { discover: "true", kind: "group" }, 2),
    rows("events", {}, 2),
    rows("people", {}, 2),
    rows("teams", { tab: "open" }, 2),
    rows("feed", {}, 3),
    rows("journey", {}, 3),
    rows("notifications", {}, 3),
  ]);
  if (!p || !progress) throw Error();
  const filled = [p.collaboration, p.mentorship].filter(
    (s) => s !== "Undecided",
  ).length;
  return (
    <Shell
      section="home"
      title={"Welcome, " + p.display_name + "!"}
      subtitle="Your community, at your pace."
      hero
    >
      <div className="row">
        <Link className="btn" href="/feed">
          Start a conversation
        </Link>
        <Link className="btn secondary" href="/notifications">
          {alerts.some((a) => !a.read) ? "New notifications" : "Notifications"}
        </Link>
      </div>
      <details>
        <summary>
          Profile essentials complete · {filled}/2 optional preferences
        </summary>
        <div className="stack">
          <p>Your goals · {p.goals.join(" · ")}</p>
          <div className="row">
            <Link href="/profile">Edit profile</Link>
            <Link href="/preview">Preview</Link>
            <Link href="/privacy">Privacy settings</Link>
          </div>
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
            <button className="small-action">Save progress</button>
          </form>
        </div>
      </details>
      <div className="columns">
        <div className="stack">
          <Box title="Groups for you" href="/groups">
            {!spaces.length && (
              <Empty>No new groups yet. Explore your spaces.</Empty>
            )}
            {spaces.map((g) => (
              <div className="entry" key={g.id}>
                <Link href={"/groups?id=" + g.id}>{g.name}</Link>
                <small>
                  {g.recommended ? "Matches your interests" : g.category} ·{" "}
                  {g.count} members
                </small>
              </div>
            ))}
          </Box>
          <Box title="Recent conversations" href="/feed">
            {!activity.length && <Empty>Be the first to share an idea.</Empty>}
            {activity.map((a) => (
              <div key={a.id}>
                <small>
                  @{a.handle} · {a.category}
                </small>
                <Link href={"/feed?id=" + a.id}>{a.body.slice(0, 110)}</Link>
              </div>
            ))}
          </Box>
          <Box title="People to meet" href="/connect">
            {!people.length && (
              <Empty>
                No discoverable members yet. Add your matching preferences in
                Connect.
              </Empty>
            )}
            {people.map((u) => (
              <div key={u.handle}>
                <Link href={"/@" + u.handle}>@{u.handle}</Link>
                <small>{u.why.join(" · ") || u.interests.join(" · ")}</small>
              </div>
            ))}
          </Box>
          <Contribution />
        </div>
        <div className="stack">
          <Box title="Upcoming events" href="/events">
            {!events.length && <Empty>No upcoming events yet.</Empty>}
            {events.map((e) => (
              <div className="entry" key={e.id}>
                <Link href={"/events?id=" + e.id}>{e.title}</Link>
                <small>
                  {date(e.starts)} UTC · {e.mode}
                </small>
              </div>
            ))}
          </Box>
          <Box title="Open teams" href="/teams">
            {!teams.length && (
              <Empty>Looking for teammates? Create a team request.</Empty>
            )}
            {teams.map((t) => (
              <div key={t.id}>
                <Link href={"/teams?id=" + t.id}>{t.title}</Link>
                <small>{t.skills}</small>
              </div>
            ))}
          </Box>
          <Box title="My Journey" href="/journey">
            {journey.map((j) => (
              <div className="entry" key={j.id}>
                {j.kind}
                <small>{date(j.created_at)}</small>
              </div>
            ))}
          </Box>
          <Pulse />
        </div>
      </div>
    </Shell>
  );
}
