import { rows, date, batch, type Route } from "@/server/community";
import { publicSteps } from "@/domain/community";
import { Shell, Box, Pager, Button } from "@/ui/community/Shell";
import { Contribution, Pulse } from "@/ui/community/Activity";
export default async function Journey({ searchParams }: Route) {
  const q = await searchParams;
  const events = await rows("journey", q);
  return (
    <Shell
      section="journey"
      title="My Journey"
      subtitle="Milestones are private by default. Sharing shows the activity type and month only when your profile is public."
    >
      <Box title="My timeline">
        {events.slice(0, batch).map((a) => (
          <div key={a.id} className="row between">
            <div className="entry">
              <strong>{a.kind}</strong>
              <small>{date(a.created_at)}</small>
            </div>
            {publicSteps.includes(a.kind) && (
              <Button
                op="share"
                id={a.id}
                label={a.shared ? "Stop sharing" : "Share on public profile"}
              />
            )}
          </div>
        ))}
        <Pager q={q} list={events} />
      </Box>
      <div className="columns">
        <Contribution />
        <Pulse />
      </div>
    </Shell>
  );
}
