import Image from "next/image";
import { signed } from "@/server/media";
import { redirect } from "next/navigation";
import { member } from "@/server/session";
import { batch, rows, type Route } from "@/server/community";
import { Shell, Box, Button, Empty, Pager } from "@/ui/community/Shell";
async function Evidence({ photo }: { photo: string }) {
  const url = await signed(photo, true);
  return url ? (
    <details>
      <summary>Review reported image</summary>
      <Image
        alt="Reported post attachment"
        unoptimized
        className="photo"
        width={800}
        height={600}
        src={url}
      />
    </details>
  ) : null;
}
export default async function SafetyQueue({ searchParams }: Route) {
  const { access } = await member();
  if (!access.capabilities.includes("safety.review")) redirect("/home");
  if (!access.mfa) redirect("/account");
  const q = await searchParams;
  const list = await rows("reports", q);
  return (
    <Shell
      section="safety"
      title="Safety review"
      subtitle="Access is logged. Review only reported material. Keep reports confidential."
    >
      {!list.length && <Empty>No open reports assigned to this queue.</Empty>}
      {list.slice(0, batch).map((r) => (
        <Box
          key={r.id}
          title={r.kind + (r.handle ? " · @" + r.handle : " · Community")}
        >
          <p>{r.reason}</p>
          {r.body && <blockquote className="entry">{r.body}</blockquote>}
          {r.photo && <Evidence photo={r.photo} />}
          <div className="row">
            {["post", "comment"].includes(r.kind) && (
              <Button
                op="resolve"
                id={r.id}
                values={{ decision: "remove" }}
                label="Remove reported content"
              />
            )}
            <Button
              op="resolve"
              id={r.id}
              values={{ decision: "close" }}
              label="Close report"
            />
          </div>
        </Box>
      ))}
      <Pager q={q} list={list} />
    </Shell>
  );
}
