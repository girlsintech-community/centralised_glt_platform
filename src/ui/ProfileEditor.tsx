"use client";
import { useState, useRef } from "react";
import { checkUsername, saveProfile } from "@/server/actions";
import {
  username,
  goals,
  interests,
  avatars,
  types,
  collaboration,
  mentorship,
  type Profile,
} from "@/domain/member";
import { Field, Select, Action } from "./Forms";
import Link from "next/link";
function Choices({
  label,
  name,
  list,
  selected,
}: {
  label: string;
  name: string;
  list: readonly string[];
  selected?: string[];
}) {
  return (
    <fieldset>
      <legend>{label} · choose at least one</legend>
      <div className="chips">
        {list.map((item) => (
          <label key={item}>
            <input
              name={name}
              type="checkbox"
              value={item}
              defaultChecked={selected?.includes(item)}
            />
            {item}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function ProfileEditor({ p }: { p?: Profile }) {
  const [step, setStep] = useState(0);
  const [handle, setHandle] = useState(p?.username || "");
  const [hint, setHint] = useState("");
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const parts = [
    "About you",
    "Where you’re based",
    "Your interests",
    "Community agreements",
  ];
  async function check(value: string) {
    const name = username.safeParse(value);
    if (!name.success) {
      setHint("Choose a different username.");
      return false;
    }
    if (name.data === p?.username) {
      setHint("");
      return true;
    }
    const free = await checkUsername(name.data);
    setHint(free ? "Available" : "Choose a different username.");
    return free;
  }
  function move(index: number) {
    setStep(index);
    setError("");
    requestAnimationFrame(() => {
      box.current?.querySelector<HTMLElement>("h2")?.focus();
    });
  }
  async function advance() {
    const invalid = box.current?.querySelector<HTMLInputElement>(
      ":scope > form > section:not([hidden]) :invalid",
    );
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    if (step === 0 && !(await check(handle))) return;
    if (
      step === 2 &&
      ["goals", "interests"].some(
        (k) => !box.current?.querySelector("input[name=" + k + "]:checked"),
      )
    ) {
      setError("Pick at least one interest and one goal.");
      return;
    }
    move(step + 1);
  }
  const final = p || step === 3;
  return (
    <div
      ref={box}
      onKeyDown={(e) => {
        if (
          !final &&
          e.key === "Enter" &&
          e.target instanceof HTMLInputElement &&
          e.target.type === "text"
        ) {
          e.preventDefault();
          void advance();
        }
      }}
    >
      {!p && (
        <div className="stack mb-6">
          <small>Step {step + 1} of 4</small>
          <progress value={step + 1} max={4} />
          <h2 tabIndex={-1}>{parts[step]}</h2>
        </div>
      )}
      <Action
        run={saveProfile}
        submit={p ? "Save profile" : "Finish onboarding"}
        hideSubmit={!final}
      >
        <section className="stack" hidden={!p && step !== 0}>
          <div className="pair">
            <Field
              name="full_name"
              label="Full name (private)"
              initial={p?.full_name}
              max={100}
            />
            <Field
              name="display_name"
              label="Display name"
              initial={p?.display_name}
              max={64}
            />
          </div>
          <label>
            Username
            <input
              required
              minLength={3}
              maxLength={30}
              value={handle}
              name="username"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => {
                setHandle(e.target.value);
                setHint("");
              }}
              onBlur={(e) => void check(e.target.value)}
            />
            <small>
              3–30 letters, numbers, periods or underscores. Saved in lowercase.
            </small>
            <span
              role="status"
              className={hint === "Available" ? "success" : "error"}
            >
              {hint}
            </span>
          </label>
          {p && handle.toLowerCase() !== p.username && (
            <>
              <p>
                You can change your username once every 30 days. Your previous
                name will remain reserved and your old link will stop working.
              </p>
              <Field name="confirm" label="Confirm current username" max={30} />
            </>
          )}
          <fieldset>
            <legend>Choose an avatar</legend>
            <div className="chips">
              {Object.entries(avatars).map(([name, icon]) => (
                <label key={name}>
                  <input
                    type="radio"
                    name="avatar"
                    value={name}
                    defaultChecked={(p?.avatar || "heart") === name}
                  />
                  <span aria-label={name} role="img" className="text-2xl">
                    {icon}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {p && (
            <>
              <label>
                Profile photo (optional)
                <input
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                />
                <small>
                  PNG, JPEG or WebP, up to 2 MB. Replaces your avatar.
                </small>
              </label>
              {p.photo && (
                <label>
                  <input type="checkbox" name="remove" />
                  Remove current photo
                </label>
              )}
            </>
          )}
          <label>
            Short bio
            <textarea
              required
              name="bio"
              defaultValue={p?.bio}
              maxLength={240}
              placeholder="What are you curious about?"
            />
            <small>Up to 240 characters</small>
          </label>
        </section>
        <section className="stack" hidden={!p && step !== 1}>
          <p>Your location and organization start private.</p>
          <Field name="country" label="Country" initial={p?.country} />
          <div className="pair">
            <Field name="state" label="State or province" initial={p?.state} />
            <Field name="city" label="City" initial={p?.city} />
          </div>
          <Field
            name="organization"
            label="College, university or organization"
            initial={p?.organization}
            max={120}
          />
          <div className="pair">
            <Field
              name="education"
              label="Education level"
              initial={p?.education}
            />
            <Field
              name="course"
              label="Course or branch (optional)"
              initial={p?.course}
              max={100}
              optional
            />
          </div>
          <Select
            name="member_type"
            label="Member type"
            options={types}
            initial={p?.member_type}
          />
        </section>
        <section className="stack" hidden={!p && step !== 2}>
          <Choices
            name="interests"
            label="Interests"
            list={interests}
            selected={p?.interests}
          />
          <Choices
            name="goals"
            label="Goals"
            list={goals}
            selected={p?.goals}
          />
          {p && (
            <div className="pair">
              <Select
                label="Collaboration"
                name="collaboration"
                options={collaboration}
                initial={p.collaboration}
              />
              <Select
                label="Mentorship"
                name="mentorship"
                options={mentorship}
                initial={p.mentorship}
              />
            </div>
          )}
        </section>
        {!p && (
          <>
            <section className="stack" hidden={step !== 3}>
              <Link href="/guidelines" target="_blank">
                Read our guidelines and privacy notice (new tab)
              </Link>
              <label>
                <input name="guidelines" required type="checkbox" />I agree to
                follow the community guidelines.
              </label>
              <label>
                <input name="privacy" required type="checkbox" />I consent to
                the use of my information as described in the privacy notice.
              </label>
              <label>
                <input name="eligibility" required type="checkbox" />I identify
                as a woman and confirm my eligibility for Girls Leading Tech.
              </label>
            </section>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="flex gap-4">
              {step > 0 && (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => move(step - 1)}
                >
                  Back
                </button>
              )}
              {!final && (
                <button className="btn flex-1" type="button" onClick={advance}>
                  Continue
                </button>
              )}
            </div>
          </>
        )}
      </Action>
    </div>
  );
}
