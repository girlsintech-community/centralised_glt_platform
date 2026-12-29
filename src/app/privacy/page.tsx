import { member } from "@/server/session";
import { Panel } from "@/ui/Panel";
import { Select, Action } from "@/ui/Forms";
import { audience, details, toggles } from "@/domain/member";
import { savePrivacy } from "@/server/actions";
import Link from "next/link";
export default async function Privacy() {
  const { client } = await member();
  const [{ data: p }, { data: l }] = await Promise.all([
    client.from("privacy_settings").select().single(),
    client.from("location_privacy_settings").select().single(),
  ]);
  if (!p || !l) throw Error();
  const prefs = { ...p, ...l };
  return (
    <Panel title="Privacy settings">
      <p>
        Your profile audience limits everything shown on it. Verified means
        community verified. Public means anyone with your link.
      </p>
      <Link href="/preview">Preview as another viewer</Link>
      <Action run={savePrivacy} submit="Save privacy settings">
        <div className="pair">
          <Select
            label="Profile visibility"
            name="profile"
            options={audience}
            initial={p.profile}
          />
          <Select
            label="College or organization"
            name="college"
            options={audience}
            initial={p.college}
          />
        </div>
        <div className="pair">
          <Select
            label="Location visibility"
            name="visibility"
            options={audience}
            initial={l.visibility}
          />
          <Select
            label="Location detail"
            name="detail"
            options={details}
            initial={l.detail}
          />
        </div>
        <h2>Contact & discovery preferences</h2>
        <p>
          Search requires a visible profile and your permission. Event
          companions also need your opt-in for each event. Email and phone stay
          private. Direct messaging, maps and portfolios are future features.
        </p>
        <div className="pair">
          {Object.entries({
            email: "Email",
            phone: "Phone",
            messages: "Direct messages",
            connections: "Connection requests",
          }).map(([key, label]) => (
            <Select
              key={key}
              label={label}
              name={key}
              options={audience.slice(0, 3)}
              initial={p[key]}
            />
          ))}
        </div>
        <div>
          {Object.entries(toggles).map(([key, label]) => (
            <label key={key}>
              <input name={key} type="checkbox" defaultChecked={prefs[key]} />
              {label}
            </label>
          ))}
        </div>
      </Action>
    </Panel>
  );
}
