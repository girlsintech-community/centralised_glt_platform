import Link from "next/link";
import { covers, modes, intent, safeLink } from "@/domain/community";
import {
  localTime,
  requestTime,
  rows,
  batch,
  date,
  type Row,
  type Route,
} from "@/server/community";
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
  Tabs,
  Safety,
} from "@/ui/community/Shell";
import { Command } from "@/ui/CommunityForm";
import { Field, Select } from "@/ui/Forms";
import { member } from "@/server/session";
function Create() {
  return (
    <details>
      <summary>Submit an event</summary>
      <Command op="event" label="Save event">
        <Field name="title" label="Event title" max={120} />
        <Text name="description" label="Description" max={1400} />
        <div className="pair">
          <Field name="organizer" label="Organizer" max={100} />
          <Field name="type" label="Event type" max={60} />
          <Field name="category" label="Category" max={60} />
          <Select
            name="cover"
            label="Cover image"
            options={covers}
            initial="blue"
          />
          <Field
            name="starts"
            label="Start date and time"
            type="datetime-local"
          />
          <Field
            name="deadline"
            label="Registration deadline"
            type="datetime-local"
          />
          <Field name="zone" label="Time zone (IANA name)" initial="UTC" />
          <Select name="mode" label="Format" options={modes} />
          <Field name="city" label="City (required in person)" optional />
          <Field name="state" label="State (required in person)" optional />
        </div>
        <Field
          name="venue"
          label="Venue or online link (registrants only)"
          max={500}
        />
        <Field
          name="external"
          label="Optional HTTPS registration link"
          max={500}
          optional
        />
        <Field name="size" label="Capacity" type="number" />
        <Text
          name="safety"
          label="Safety information and organizer contact process"
          max={400}
        />
        <small>
          Use organizational information only. Do not include personal email
          addresses, phone numbers or private addresses.
        </small>
        <Select
          name="status"
          label="Save as draft or submit for approval"
          options={["draft", "submitted"]}
          initial="submitted"
        />
      </Command>
    </details>
  );
}
function Status({ e, admin }: { e: Row; admin: boolean }) {
  const advance: Record<string, string> = {
    submitted: "review",
    review: "approved",
    approved: "published",
    published: "completed",
    completed: "archived",
    cancelled: "archived",
  };
  if (e.mine && e.status === "draft")
    return (
      <Button
        op="event_status"
        id={e.id}
        label="Submit for review"
        values={{ status: "submitted" }}
      />
    );
  if (!admin || !advance[e.status]) return null;
  const next = advance[e.status];
  return (
    <details>
      <summary>Review event</summary>
      <p>{e.venue}</p>
      <Command
        op="event_status"
        label={"Move to " + next}
        values={{ id: e.id, status: next }}
      >
        {next === "approved" ? (
          <label>
            <input name="verified" type="checkbox" />
            Organizer independently verified
          </label>
        ) : null}
      </Command>
      {!["completed", "cancelled"].includes(e.status) && (
        <Button
          op="event_status"
          id={e.id}
          values={{ status: "cancelled" }}
          label="Cancel event"
        />
      )}
    </details>
  );
}
function EventBox({ e, admin }: { e: Row; admin: boolean }) {
  const external = e.external_url && safeLink(e.external_url);
  const upcoming =
    e.status === "published" && Date.parse(e.starts) > requestTime();
  return (
    <Box>
      <Cover theme={e.cover} />
      <div className="row">
        <span className="chip">{e.mode}</span>
        <small>
          {e.event_type} · {e.category} · {e.status}
        </small>
      </div>
      <h2>
        <Link href={"/events?id=" + e.id}>{e.title}</Link>
      </h2>
      <strong>{localTime(e.starts, e.zone)}</strong>
      <p>{e.description}</p>
      <p>
        {e.organizer} ·{" "}
        {e.verified ? "Verified organizer" : "Unverified organizer"}
      </p>
      {e.city && (
        <p>
          {e.city}, {e.state}
        </p>
      )}
      <small>
        {e.count} / {e.capacity} registered · Closes {date(e.deadline)} UTC
      </small>
      {upcoming && (
        <div className="row">
          <Button
            op="save_event"
            id={e.id}
            label={e.saved ? "Unsave event" : "Save event"}
          />
          {e.registered ? (
            <Button
              op="cancel_registration"
              id={e.id}
              label="Cancel registration"
            />
          ) : Date.parse(e.deadline) > requestTime() && e.count < e.capacity ? (
            <Button
              op="register"
              id={e.id}
              label={external ? "Track my registration" : "Register"}
            />
          ) : (
            <small>Registration closed</small>
          )}
          {external && (
            <a href={external} rel="noreferrer" target="_blank">
              Register with organizer ↗
            </a>
          )}
        </div>
      )}
      {external && (
        <small>
          Tracking here does not reserve a place with the external organizer.
        </small>
      )}
      {e.registered && (
        <p className="notice">
          Registered ·{" "}
          {safeLink(e.venue) ? (
            <a href={safeLink(e.venue)!} rel="noreferrer" target="_blank">
              Open venue link ↗
            </a>
          ) : (
            e.venue
          )}
        </p>
      )}
      <details>
        <summary>Event safety</summary>
        <p>{e.safety}</p>
      </details>
      {upcoming && (
        <Link href={"/events?id=" + e.id}>Find event companions →</Link>
      )}
      {e.status === "published" && !e.mine && <Report kind="event" id={e.id} />}
      <Status e={e} admin={admin} />
    </Box>
  );
}
export default async function Events({ searchParams }: Route) {
  const { access } = await member();
  const q = await searchParams;
  const admin = access.mfa && access.capabilities.includes("event.publish");
  const [list, assigned] = await Promise.all([
    rows("events", q),
    !admin && access.mfa && !q.id
      ? rows("events", { tab: "assigned" }, 1)
      : Promise.resolve([]),
  ]);
  const e = q.id ? list[0] : null;
  const others = e
    ? await rows("companions", { id: e.id, page: q.companionPage })
    : [];
  const attendees =
    e?.manage && Date.parse(e.starts) <= requestTime()
      ? await rows("attendance", { id: e.id, page: q.attendeePage })
      : [];
  return (
    <Shell
      section="events"
      title="Events"
      subtitle="Learn together and find someone to go with."
    >
      {q.id ? (
        <Link href="/events">← All events</Link>
      ) : (
        <>
          <Tabs
            labels={{
              upcoming: "Upcoming",
              saved: "Saved",
              registered: "Registered",
              mine: "My submissions",
              ...(assigned.length ? { assigned: "Assigned events" } : {}),
              ...(admin ? { review: "Review", all: "Manage" } : {}),
            }}
            active={q.tab}
          />
          <Filter
            q={q}
            placeholder="Search by title, organizer or type"
            fields={["category", "mode", "city"]}
            keep={["tab"]}
          />
          <Create />
        </>
      )}
      {!list.length && (
        <Empty>
          No events here yet. Browse upcoming events or submit one for review.
        </Empty>
      )}
      <div className={e ? "stack" : "columns"}>
        {list.slice(0, batch).map((ev) => (
          <EventBox key={ev.id} e={ev} admin={admin} />
        ))}
      </div>
      {!e && <Pager q={q} list={list} />}
      {e &&
        e.status === "published" &&
        Date.parse(e.starts) > requestTime() && (
          <Box title="Event companions">
            <p>
              Interested and attending are private. To meet attendees, allow
              member profile visibility, search, connection requests and event
              companions in <Link href="/privacy">Privacy</Link>. Only people
              who opt in for this event see your handle and choice.
            </p>
            <Command
              op="intent"
              label="Update event preference"
              values={{ id: e.id }}
            >
              <label>
                For this event
                <select name="intent" defaultValue={e.intent || "none"}>
                  {intent.map((i, k) => (
                    <option key={i} value={i}>
                      {
                        [
                          "No preference",
                          "Interested",
                          "Attending",
                          "Looking for a companion",
                          "Open to connecting with attendees",
                        ][k]
                      }
                    </option>
                  ))}
                </select>
              </label>
            </Command>
            {!others.length && <Empty>No visible companions yet.</Empty>}
            {others.slice(0, batch).map((p) => (
              <div className="entry stack" key={p.handle}>
                <strong>
                  @{p.handle} ·{" "}
                  {p.intent === "open"
                    ? "Open to connecting"
                    : "Looking for a companion"}
                </strong>
                {p.connected ? (
                  <Link href="/connect?tab=connections">View request</Link>
                ) : (
                  <Button
                    op="connect"
                    label="Request to connect"
                    values={{ event: e.id, handle: p.handle }}
                  />
                )}
                <Safety handle={p.handle} />
              </div>
            ))}
            <Pager q={q} list={others} keyName="companionPage" />
          </Box>
        )}
      {e && attendees.length > 0 && (
        <Box title="Confirm attendance">
          {attendees.slice(0, batch).map((a) => (
            <div className="row" key={a.id}>
              @{a.handle}{" "}
              {a.attended ? (
                "Attended"
              ) : (
                <Button op="attendance" id={a.id} label="Confirm attendance" />
              )}
            </div>
          ))}
          <Pager q={q} list={attendees} keyName="attendeePage" />
        </Box>
      )}
    </Shell>
  );
}
