import Link from "next/link";
import { modes, contacts, statuses } from "@/domain/community";
import { rows, batch, date, type Route } from "@/server/community";
import {
  Shell,
  Box,
  Button,
  Text,
  Filter,
  Empty,
  Pager,
  Report,
  Tabs,
  Safety,
} from "@/ui/community/Shell";
import { Command } from "@/ui/CommunityForm";
import { Field, Select } from "@/ui/Forms";
function Create() {
  return (
    <details>
      <summary>Create a team request</summary>
      <Command op="team" label="Create team request">
        <Field name="title" label="Request title" max={120} />
        <Text name="description" label="Description" max={1400} />
        <Field name="project" label="Hackathon or project name" max={120} />
        <Field name="skills" label="Required skills" max={300} />
        <div className="pair">
          <Field name="size" label="Target team size" type="number" />
          <Field
            name="existing"
            label="Current size including you"
            type="number"
            initial="1"
          />
          <Select label="Format" name="mode" options={modes} />
          <Field
            label="Location preference (optional)"
            name="location"
            max={120}
            optional
          />
          <Field label="Deadline" name="deadline" type="date" />
          <Field name="experience" label="Experience level" max={90} />
          <Select
            label="Contact preference"
            name="contact"
            options={contacts}
            initial="Team request"
          />
        </div>
        <small>
          Your username is shown with this request. Keep contact details
          private.
        </small>
      </Command>
    </details>
  );
}
export default async function Teams({ searchParams }: Route) {
  const q = await searchParams;
  const list = await rows("teams", {
    ...q,
    tab: q.id ? undefined : q.tab || "open",
  });
  const owner = q.id && list[0]?.mine;
  const applications = owner
    ? await rows("applicants", { id: q.id, page: q.requests })
    : [];
  return (
    <Shell
      section="teams"
      title="Team Finder"
      subtitle="Meet your next hackathon or project teammates."
    >
      {q.id ? (
        <Link href="/teams">← All team requests</Link>
      ) : (
        <>
          <Tabs
            labels={{
              open: "Open teams",
              mine: "My teams",
              applied: "My applications",
            }}
            active={q.tab}
          />
          <Filter
            q={q}
            placeholder="Search projects or hackathons"
            fields={["skills", "mode", "location", "experience"]}
            keep={["tab"]}
          />
          <Create />
        </>
      )}
      {!list.length && (
        <Empty>
          No team requests yet. Start one with the skills you’re looking for.
        </Empty>
      )}
      {list.slice(0, batch).map((t) => (
        <Box key={t.id}>
          <div className="row">
            <span className="chip">{t.status}</span>
            <small>
              {t.mode} · {t.project} · @{t.handle}
            </small>
          </div>
          <h2>
            <Link href={"/teams?id=" + t.id}>{t.title}</Link>
          </h2>
          <p>{t.description}</p>
          <strong>{t.skills}</strong>
          <small>
            {t.count}/{t.size} members · {t.experience} ·{" "}
            {t.location || "Flexible location"} · Apply by {date(t.deadline)}
          </small>
          <p>Contact preference · {t.contact}</p>
          {t.roster && (
            <p>
              Accepted teammates ·{" "}
              {t.roster.map((u) => "@" + u).join(", ") || "None yet"}
            </p>
          )}
          {t.mine ? (
            <>
              <Link href={"/teams?id=" + t.id}>Review applicants →</Link>
              {t.status !== "archived" && (
                <Command
                  op="team_status"
                  label="Update status"
                  values={{ id: t.id }}
                >
                  <Select
                    name="status"
                    label="Team status"
                    options={statuses}
                    initial={t.status}
                  />
                </Command>
              )}
            </>
          ) : (
            <>
              {t.application ? (
                <div className="row">
                  Your application · {t.application}
                  {t.application === "pending" && (
                    <Button op="withdraw" id={t.id} label="Withdraw" />
                  )}
                </div>
              ) : (
                t.status === "open" && (
                  <details>
                    <summary>Apply to join</summary>
                    <Command
                      op="apply"
                      label="Send application"
                      values={{ id: t.id }}
                    >
                      <Text
                        name="note"
                        label="Private note to the team owner"
                        max={700}
                      />
                      <small>
                        Only the owner sees your note. Accepted teammates see
                        each other’s usernames.
                      </small>
                    </Command>
                  </details>
                )
              )}
              <Report kind="team" id={t.id} />
              <Safety handle={t.handle} />
            </>
          )}
        </Box>
      ))}
      <Pager q={q} list={list} />
      {owner && (
        <Box title="Applications">
          {!applications.length && <Empty>No applications yet.</Empty>}
          {applications.slice(0, batch).map((a) => (
            <div className="entry stack" key={a.id}>
              <strong>
                @{a.handle} · {a.status}
              </strong>
              <p>{a.note}</p>
              {a.status === "pending" && (
                <div className="row">
                  <Button
                    op="accept_applicant"
                    id={a.id}
                    label="Accept applicant"
                  />
                  <Button
                    op="reject_applicant"
                    id={a.id}
                    label="Reject applicant"
                  />
                </div>
              )}
            </div>
          ))}
          <Pager q={q} list={applications} keyName="requests" />
        </Box>
      )}
    </Shell>
  );
}
