import Link from "next/link";
import { db, key, url } from "@/server/session";
import { batch, type Route, type Row } from "@/server/community";
import { pageNumber } from "@/domain/community";
import { Box, Cover } from "@/ui/community/Shell";
import { Panel } from "@/ui/Panel";

export default async function PublicGroups({ searchParams }: Route) {
  const page = pageNumber((await searchParams).page);
  const result =
    url && key
      ? await (
          await db()
        ).rpc("group_catalog", { start_at: (page - 1) * batch })
      : null;
  if (result?.error) throw Error("Catalog unavailable");
  const groups: (Pick<Row, "name" | "cover" | "category" | "description"> & {
    slug: string;
  })[] = result?.data ?? [];
  return (
    <Panel title="Public groups">
      <p>
        Explore our interest groups. Sign in and join a group to see its members
        and discussions.
      </p>
      {!groups.length && <p>No groups to show here yet.</p>}
      {groups.slice(0, batch).map((g) => (
        <Box key={g.slug}>
          <Cover theme={g.cover} />
          <small>{g.category}</small>
          <h2>{g.name}</h2>
          <p>{g.description}</p>
        </Box>
      ))}
      <div className="row">
        {page > 1 && <Link href={"?page=" + (page - 1)}>Previous</Link>}
        {groups.length > batch && page < 1000 && (
          <Link href={"?page=" + (page + 1)}>Next</Link>
        )}
      </div>
      <Link href="/groups" className="btn">
        Explore as a member
      </Link>
    </Panel>
  );
}
