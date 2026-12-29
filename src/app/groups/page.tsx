import Link from "next/link";
import {
  requestTime,
  rows,
  batch,
  date,
  type Row,
  type Route,
} from "@/server/community";
import { member } from "@/server/session";
import {
  Shell,
  Box,
  Button,
  Text,
  Filter,
  Empty,
  Pager,
  Cover,
  Report,
} from "@/ui/community/Shell";
import { Command } from "@/ui/CommunityForm";
import { Field, Select } from "@/ui/Forms";
import { covers } from "@/domain/community";

function Create({ circle = true }: { circle?: boolean }) {
  return (
    <details>
      <summary>{circle ? "Request a Circle" : "Create a group"}</summary>
      <Command
        op={circle ? "circle" : "group"}
        label={circle ? "Submit request" : "Create group"}
      >
        <div className="pair">
          <Field name="name" label="Name" max={90} />
          <Field
            name="slug"
            label="Slug (lowercase letters, numbers, hyphens)"
          />
        </div>
        <Text name="description" label="Description" max={1400} />
        <div className="pair">
          <Field name="category" label="Interest category" max={60} />
          <Select
            label="Cover image"
            name="cover"
            options={covers}
            initial="violet"
          />
        </div>
        <Text name="rules" label="Rules" max={1200} />
        {circle ? (
          <>
            <Field name="purpose" label="Purpose" max={300} />
            <Field name="audience" label="Intended audience" max={140} />
            <div className="pair">
              <Field name="size" type="number" label="Expected members" />
              <Field
                name="days"
                type="number"
                label="Duration in days (blank for permanent)"
                optional
              />
            </div>
            <p>
              Use usernames without @. A lead must accept the guidelines.
              Circles of 25 or more need a co-moderator.
            </p>
            <div className="pair">
              <Field name="lead" label="Proposed lead" />
              <Field name="deputy" label="Co-moderator" optional />
            </div>
            <Field
              name="program"
              label="Program ID (optional, if supplied by a manager)"
              optional
            />
            <Text name="reason" label="Why create this Circle?" max={400} />
          </>
        ) : (
          <Select
            label="Visibility"
            name="visibility"
            options={["public", "members", "private"]}
          />
        )}
      </Command>
    </details>
  );
}
function Review({ g }: { g: Row }) {
  const proposal = g.proposal;
  return (
    <>
      {proposal && (
        <details>
          <summary>Circle proposal</summary>
          <p>
            {proposal.purpose} · {proposal.audience}
          </p>
          <p>{proposal.reason}</p>
          <p>
            Expected size {proposal.expected_members} ·{" "}
            {proposal.days ? proposal.days + " days" : "Permanent"}
          </p>
          <p>
            Lead @{g.lead} · {g.accepted ? "Accepted" : "Awaiting acceptance"}{" "}
            {g.deputy && " · Deputy @" + g.deputy}
          </p>
        </details>
      )}
      {g.leader &&
        !g.accepted &&
        ["requested", "review"].includes(g.status) && (
          <Command
            op="accept_lead"
            label="Accept lead role"
            values={{ id: g.id }}
          >
            <Link href="/guidelines">Read community guidelines</Link>
            <label>
              <input required type="checkbox" name="accept" />I agree to uphold
              the community guidelines as Circle Lead.
            </label>
          </Command>
        )}
      {g.review && (
        <>
          {g.status === "requested" && (
            <Button op="review_circle" id={g.id} label="Start review" />
          )}
          {g.status === "review" && (
            <Command
              op="approve_circle"
              label="Approve Circle"
              values={{ id: g.id }}
            >
              <label>
                <input type="checkbox" required name="checked" />I checked for
                duplicates and overlap with other Circles.
              </label>
            </Command>
          )}
          {["requested", "review"].includes(g.status) && (
            <Button op="reject_circle" id={g.id} label="Reject proposal" />
          )}
          {g.status === "approved" && (
            <Button op="activate_circle" id={g.id} label="Activate Circle" />
          )}
          {g.status === "active" && (
            <Button op="pause_circle" id={g.id} label="Pause Circle" />
          )}
          {g.status === "paused" && (
            <Button op="resume_circle" id={g.id} label="Resume Circle" />
          )}
        </>
      )}
      {(g.leader || g.review) && ["active", "paused"].includes(g.status) && (
        <Button op="archive_circle" id={g.id} label="Archive Circle" />
      )}
    </>
  );
}
export default async function Groups({ searchParams }: Route) {
  const { access } = await member();
  const q = await searchParams;
  const list = await rows("spaces", q);
  const admin = access.mfa && access.capabilities.includes("group.manage");
  const g = q.id ? list[0] : null;
  const members =
    g?.membership === "joined" && g.status === "active"
      ? await rows("members", { id: g.id, page: q.roster })
      : [];
  return (
    <Shell
      section="groups"
      title={g?.name || "Groups & Circles"}
      subtitle="Find an interest group or start a focused private Circle."
    >
      <p className="notice">
        Private discussions are for members of that space. Authorized safety
        moderators may review reported content when required for safety
        investigations.
      </p>
      {q.id ? (
        <Link href="/groups">← All groups and Circles</Link>
      ) : (
        <>
          <div className="row tabs">
            <Link href="/groups?kind=group">Groups</Link>
            <Link href="/groups?kind=circle">Circles</Link>
            <Link href="/groups?mine=joined">My spaces</Link>
          </div>
          <Filter
            q={q}
            fields={["kind", "category", "visibility"]}
            placeholder="Find a group or Circle"
          />
          <Create />
          {admin && <Create circle={false} />}
        </>
      )}
      {!list.length && (
        <Empty>
          No spaces found. Try a different category or request a Circle.
        </Empty>
      )}
      <div className={g ? "stack" : "columns"}>
        {list.slice(0, batch).map((s) => (
          <Box key={s.id}>
            <Cover theme={s.cover} />
            <div className="row">
              <span className="chip">{s.category}</span>
              {s.recommended && <small>Shared interest</small>}
              <small>
                {s.kind} · {s.visibility} · {s.status}
              </small>
            </div>
            <h2>
              <Link href={"/groups?id=" + s.id}>{s.name}</Link>
            </h2>
            <p>{s.description}</p>
            <small>
              {s.count} members · Started {date(s.created_at)}{" "}
              {s.creator_name && " by @" + s.creator_name}
              {s.expires && " · Ends " + date(s.expires)}
            </small>
            <details>
              <summary>Community rules</summary>
              <p>{s.rules}</p>
            </details>
            {s.status === "active" &&
              (!s.expires || Date.parse(s.expires) > requestTime()) && (
                <div className="row">
                  {s.membership === "joined" ? (
                    <>
                      <Link className="btn" href={"/feed?space=" + s.id}>
                        Discussion
                      </Link>
                      {!(s.kind === "circle" && s.moderator) && (
                        <Button op="leave" id={s.id} label="Leave" />
                      )}
                    </>
                  ) : s.membership === "pending" ? (
                    <Button op="leave" id={s.id} label="Cancel join request" />
                  ) : (
                    s.membership !== "removed" && (
                      <Button
                        op="join"
                        id={s.id}
                        label={
                          s.visibility === "private"
                            ? "Request to join"
                            : "Join group"
                        }
                      />
                    )
                  )}
                </div>
              )}
            {s.kind === "circle" && <Review g={s} />}
            {!s.mine && s.status === "active" && (
              <Report kind="space" id={s.id} />
            )}
          </Box>
        ))}
      </div>
      {!g && <Pager list={list} q={q} />}
      {g && g.membership === "joined" && (
        <Box title="Members">
          <small>
            This list respects member profile privacy. Space moderators can see
            usernames to manage membership.
          </small>
          {members.slice(0, batch).map((m) => (
            <div key={m.handle} className="stack entry">
              <strong>
                @{m.handle} · {m.moderator ? "Moderator" : m.status}
              </strong>
              {g.moderator &&
                !m.mine &&
                (m.status === "pending" ? (
                  <div className="row">
                    <Button op="admit" id={m.id} label="Approve request" />
                    <Button op="decline_member" id={m.id} label="Decline" />
                  </div>
                ) : (
                  <>
                    {admin && g.kind === "group" && (
                      <Button
                        op="group_mod"
                        id={m.id}
                        label={
                          m.moderator ? "Revoke moderation" : "Make moderator"
                        }
                      />
                    )}
                    {!m.moderator && (
                      <details>
                        <summary>Remove member</summary>
                        <Command
                          op="remove_member"
                          values={{ id: m.id }}
                          label="Confirm removal"
                        >
                          <Field
                            name="reason"
                            label="Reason (at least 5 characters)"
                            max={300}
                          />
                        </Command>
                      </details>
                    )}
                  </>
                ))}
            </div>
          ))}
          <Pager list={members} q={q} keyName="roster" />
        </Box>
      )}
    </Shell>
  );
}
