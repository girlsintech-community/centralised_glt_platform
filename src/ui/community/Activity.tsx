import { Box, Empty } from "./Shell";
import { rows } from "@/server/community";
export async function Contribution() {
  const [s] = await rows("summary");
  return (
    <Box title="My contributions">
      <div className="row">
        <strong className="metric">{s.activities}</strong> verified activities
      </div>
      <small>
        {s.contributions} contribution activities · {s.impact} impact activities
      </small>
      <p>
        Impact Score and Contribution Score are pending review. No points or
        rankings are published.
      </p>
    </Box>
  );
}
export async function Pulse() {
  const stats = await rows("pulse");
  return (
    <Box title="Community Pulse">
      <small>
        Last seven days · Categories with at least five distinct members
      </small>
      {!stats.length && (
        <Empty>We’ll show trends when enough people have participated.</Empty>
      )}
      {stats.map((s) => (
        <div className="row between" key={s.kind}>
          <span>{s.kind}</span>
          <strong className="metric">{s.count}</strong>
        </div>
      ))}
    </Box>
  );
}
