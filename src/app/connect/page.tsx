import Link from "next/link";
import { avatars } from "@/domain/member";
import { batch, rows, type Route } from "@/server/community";
import {
  Shell,
  Box,
  Button,
  Filter,
  Empty,
  Pager,
  Tabs,
  Safety,
} from "@/ui/community/Shell";
import { Field } from "@/ui/Forms";
import { Command } from "@/ui/CommunityForm";
export default async function Connect({ searchParams }: Route) {
  const q = await searchParams;
  const section =
    q.tab === "connections"
      ? "connections"
      : q.tab === "restrictions"
        ? "restrictions"
        : "people";
  const [list, [prefs]] = await Promise.all([
    rows(section, q),
    rows("preferences"),
  ]);
  return (
    <Shell
      section="connect"
      title="Connect"
      subtitle="Discover people through shared interests and goals."
    >
      <Tabs
        labels={{
          people: "Discover",
          connections: "Requests & connections",
          restrictions: "Blocked & muted",
        }}
        active={q.tab}
      />
      {section === "people" && (
        <>
          {!prefs.searchable && (
            <p className="notice">
              You’re hidden from discovery. Choose a profile audience and enable
              search in <Link href="/privacy">Privacy</Link> to appear here.
            </p>
          )}
          <details>
            <summary>My matching preferences</summary>
            <Command op="match" label="Save matching preferences">
              <div className="pair">
                <Field
                  name="skills"
                  label="Skills, comma separated"
                  max={300}
                  initial={prefs.skills}
                  optional
                />
                <Field
                  name="stage"
                  label="Career stage"
                  initial={prefs.stage}
                  optional
                />
                <Field
                  name="languages"
                  label="Languages, comma separated"
                  max={200}
                  initial={prefs.languages}
                  optional
                />
                <Field
                  name="events"
                  label="Event interests, comma separated"
                  max={200}
                  initial={prefs.events}
                  optional
                />
              </div>
              <label>
                <input
                  type="checkbox"
                  name="details"
                  defaultChecked={prefs.details}
                />
                Allow my search audience to filter by these details, education,
                collaboration and mentorship preferences.
              </label>
              <Link href="/profile">
                Edit my interests and collaboration preferences
              </Link>
            </Command>
          </details>
          <Filter
            q={q}
            placeholder="Search by display name or username"
            fields={[
              "interests",
              "skills",
              "city",
              "state",
              "college",
              "education",
              "stage",
              "collaboration",
              "mentorship",
              "languages",
              "events",
            ]}
          />
        </>
      )}
      {!list.length && (
        <Empty>
          {section === "people"
            ? "No matches yet. Try fewer filters or check back as more members opt in."
            : "Nothing here yet."}
        </Empty>
      )}
      <div className="columns">
        {list.slice(0, batch).map((p) => (
          <Box key={p.id || p.handle}>
            {section === "people" ? (
              <>
                <div className="row">
                  <span className="profile-dot">{avatars[p.avatar]}</span>
                  <div>
                    <h2>{p.display_name}</h2>
                    <Link href={"/@" + p.handle}>@{p.handle}</Link>
                  </div>
                </div>
                <p>{p.bio}</p>
                <div className="row">
                  {p.interests.map((i) => (
                    <span className="chip" key={i}>
                      {i}
                    </span>
                  ))}
                </div>
                <p>
                  {[p.city, p.state, p.college, p.skills, p.stage]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {!!p.why.length && <small>{p.why.join(" · ")}</small>}
                {p.connected ? (
                  <Link href="?tab=connections">View connection</Link>
                ) : p.connectable ? (
                  <Button
                    op="connect"
                    label="Send request"
                    values={{ handle: p.handle }}
                  />
                ) : (
                  <small>Requests closed</small>
                )}
                <Safety handle={p.handle} />
              </>
            ) : section === "connections" ? (
              <>
                <h2>@{p.handle}</h2>
                <p>
                  {p.event || "Community"} ·{" "}
                  {p.status === "accepted"
                    ? "Connected"
                    : p.incoming
                      ? "Incoming request"
                      : "Request sent"}
                </p>
                <div className="row">
                  {p.incoming && p.status === "pending" && (
                    <Button op="accept_connection" id={p.id} label="Accept" />
                  )}
                  <Button
                    op="disconnect"
                    id={p.id}
                    label={
                      p.status === "accepted"
                        ? "Remove connection"
                        : p.incoming
                          ? "Reject"
                          : "Cancel request"
                    }
                  />
                </div>
                <Safety handle={p.handle} />
              </>
            ) : (
              <>
                <h2>@{p.handle}</h2>
                <Button
                  op="unrestrict"
                  id={p.id}
                  label={p.kind === "block" ? "Unblock" : "Unmute"}
                />
              </>
            )}
          </Box>
        ))}
      </div>
      <Pager q={q} list={list} />
    </Shell>
  );
}
