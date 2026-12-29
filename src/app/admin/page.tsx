import Link from "next/link";
import { staff } from "@/server/session";
import { roles, username } from "@/domain/member";
import { adminChange } from "@/server/actions";
import { Action, Field, Select } from "@/ui/Forms";
import { Panel } from "@/ui/Panel";
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ handle?: string }>;
}) {
  const { client, access } = await staff();
  if ((await client.rpc("admin_open")).error) throw Error();
  const raw = (await searchParams).handle;
  const handle = username.safeParse(raw);
  const result = handle.success
    ? await client.rpc("admin_lookup", { handle: handle.data })
    : null;
  if (result?.error) throw Error();
  const data = result?.data;
  const assign = access.capabilities.includes("role.assign");
  return (
    <Panel title="Member administration">
      <p>Access and changes are logged. Look up an exact username.</p>
      <form className="stack">
        <Field name="handle" label="Username" max={30} initial={raw} />
        <button className="btn">Look up member</button>
      </form>
      {raw && !data && <p>No matching member</p>}
      {data && (
        <div key={data.username} className="stack">
          <h2>
            @{data.username} · {data.status}
          </h2>
          <p>Global roles · {data.roles.join(", ")}</p>
          {access.capabilities.includes("status.change") && (
            <Action run={adminChange} submit="Update status">
              <input type="hidden" name="handle" value={data.username} />
              <input type="hidden" name="op" value="status" />
              <Select
                label="Status"
                name="val"
                options={["active", "suspended", "banned"]}
              />
              <Field label="Reason (5–300 characters)" name="why" max={300} />
            </Action>
          )}
          {(assign || access.capabilities.includes("verification.change")) && (
            <Action run={adminChange} submit="Update role">
              <input type="hidden" name="handle" value={data.username} />
              <div className="pair">
                <Select
                  name="op"
                  label="Action"
                  options={["grant", "revoke"]}
                />
                <Select
                  label="Role"
                  name="val"
                  options={assign ? roles : ["Verified Member"]}
                />
              </div>
              {assign && (
                <Field
                  label="Scope UUID (only for circle, event or program)"
                  name="scope"
                  optional
                />
              )}
              <Field label="Reason (5–300 characters)" name="why" max={300} />
            </Action>
          )}
        </div>
      )}
      <div className="pair">
        <Link href="/safety">Safety reports</Link>
        <Link href="/events?tab=review">Event submissions</Link>
        <Link href="/groups?kind=circle">Circle requests</Link>
        <Link href="/groups">Manage groups</Link>
      </div>
      <details>
        <summary>Operations roadmap</summary>
        <p>
          System health, feature flags and the audit viewer are reserved for
          later releases.
        </p>
      </details>
    </Panel>
  );
}
