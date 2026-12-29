import Link from "next/link";
import { rows, date, batch, type Route } from "@/server/community";
import { Shell, Box, Pager, Empty, Button } from "@/ui/community/Shell";
import { Command } from "@/ui/CommunityForm";
function path(kind: string, id: string, space?: string) {
  if (kind.startsWith("Connection")) return "/connect?tab=connections";
  if (kind.startsWith("Team"))
    return kind === "Team application"
      ? "/teams?id=" + id
      : "/teams?tab=applied";
  if (kind.startsWith("Event")) return "/events?id=" + id;
  if (/Circle|Membership/.test(kind)) return "/groups?id=" + id;
  if (kind.startsWith("New"))
    return "/feed?id=" + id + (space ? "&space=" + space : "");
  return "/home";
}
export default async function Notifications({ searchParams }: Route) {
  const q = await searchParams;
  const [list, [prefs]] = await Promise.all([
    rows("notifications", q),
    rows("preferences"),
  ]);
  return (
    <Shell
      section="notifications"
      title="Notifications"
      subtitle="Updates about your requests, discussions and events."
    >
      <details>
        <summary>Notification preferences</summary>
        <Command op="preferences" label="Save preferences">
          <label>
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={prefs.enabled}
            />
            Allow in-app notifications
          </label>
          <label>
            <input
              type="checkbox"
              name="discussions"
              defaultChecked={prefs.discussions}
            />
            Comments and reactions
          </label>
          <label>
            <input
              type="checkbox"
              name="reminders"
              defaultChecked={prefs.reminders}
            />
            Event reminders within 24 hours
          </label>
        </Command>
      </details>
      <Box>
        {list.length ? (
          <Button op="read" label="Mark all read" />
        ) : (
          <Empty>You’re all caught up.</Empty>
        )}
        {list.slice(0, batch).map((a, i) => (
          <div className="row between" key={a.created_at + i}>
            <Link href={path(a.kind, a.target, a.space)}>
              {!a.read && "New · "}
              {a.kind === "Event tomorrow"
                ? "Event starts within 24 hours"
                : a.kind}
            </Link>
            <small>{date(a.created_at)}</small>
          </div>
        ))}
        <Pager list={list} q={q} />
      </Box>
    </Shell>
  );
}
