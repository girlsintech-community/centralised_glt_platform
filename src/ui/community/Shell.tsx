import Link from "next/link";
import Image from "next/image";
import {
  Heart,
  House,
  Users,
  MessagesSquare,
  CalendarDays,
  Compass,
  Bell,
  Footprints,
  Settings,
  Shield,
  Flag,
  FolderKanban,
  UserRound,
} from "lucide-react";
import { member } from "@/server/session";
import { batch, type Query, type Row } from "@/server/community";
import { pageNumber, type Operation } from "@/domain/community";
import { Command } from "../CommunityForm";
import { Field } from "../Forms";
import type { ReactNode } from "react";

const links = [
  ["Home", "home", House],
  ["Connect", "connect", Users],
  ["Groups & Circles", "groups", Compass],
  ["Feed", "feed", MessagesSquare],
  ["Events", "events", CalendarDays],
  ["Team Finder", "teams", FolderKanban],
  ["My Journey", "journey", Footprints],
  ["Notifications", "notifications", Bell],
  ["My profile", "profile", UserRound],
  ["Privacy", "privacy", Shield],
  ["Account", "account", Settings],
] as const;
export async function Shell({
  section,
  title,
  subtitle,
  children,
  hero = false,
}: {
  section: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  hero?: boolean;
}) {
  const { access } = await member();
  return (
    <div className="community-bg">
      <div className="wrap community-grid">
        <aside aria-label="Community sections">
          <div className="side">
            {links.map(([label, path, Icon]) => (
              <Link
                key={path}
                data-shortcut={
                  ["connect", "events", "groups"].includes(path)
                    ? "true"
                    : undefined
                }
                href={"/" + path}
                aria-current={section === path ? "page" : undefined}
              >
                <Icon size={18} />
                {path === "groups" ? (
                  <span>
                    Groups<span className="long-label"> &amp; Circles</span>
                  </span>
                ) : (
                  label
                )}
              </Link>
            ))}
            {access.capabilities.includes("safety.review") && (
              <Link href="/safety">
                <Flag size={18} />
                Safety
              </Link>
            )}
          </div>
        </aside>
        <div className="stack hub">
          <div className={hero ? "welcome" : "page-heading"}>
            <div>
              <h1>{title}</h1>
              {subtitle && <p>{subtitle}</p>}
            </div>
            {hero && (
              <Image
                unoptimized
                src="/community.webp"
                width={215}
                height={159}
                alt=""
              />
            )}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
export function Box({
  title,
  children,
  href,
}: {
  title?: string;
  children: ReactNode;
  href?: string;
}) {
  return (
    <section className="box stack">
      {title && (
        <div className="row between">
          <h2>{title}</h2>
          {href && <Link href={href}>View all →</Link>}
        </div>
      )}
      {children}
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="empty">
      <Heart size={18} />
      {children}
    </p>
  );
}
export function Text({
  name,
  label,
  max = 1000,
  initial,
}: {
  name: string;
  label: string;
  max?: number;
  initial?: string;
}) {
  return (
    <label>
      {label}
      <textarea required name={name} maxLength={max} defaultValue={initial} />
    </label>
  );
}
export function Button({
  op,
  id,
  label,
  values,
}: {
  op: Operation;
  id?: string;
  label: string;
  values?: Record<string, string>;
}) {
  return (
    <Command
      op={op}
      label={label}
      values={{ ...(id ? { id } : {}), ...values }}
    />
  );
}
export function Report({
  kind,
  id,
  handle,
}: {
  kind: string;
  id?: string;
  handle?: string;
}) {
  return (
    <details className="quiet">
      <summary>Report {kind}</summary>
      <Command
        op="report"
        values={{ kind, ...(id ? { id } : {}), ...(handle ? { handle } : {}) }}
        label="Send report"
      >
        <Text
          name="reason"
          label="What happened? (at least 5 characters)"
          max={700}
        />
        <small>
          Authorized safety moderators may review reported content, including
          private Circle content, when needed for a safety investigation.
        </small>
      </Command>
    </details>
  );
}
export function Safety({ handle }: { handle: string }) {
  return (
    <details className="quiet">
      <summary>Safety options for @{handle}</summary>
      <div className="row">
        <Button
          op="restrict"
          label="Mute member"
          values={{ handle, kind: "mute" }}
        />
        <Button
          op="restrict"
          label="Block member"
          values={{ handle, kind: "block" }}
        />
      </div>
      <Report kind="member" handle={handle} />
    </details>
  );
}
export function Cover({ theme }: { theme: string }) {
  return (
    <div aria-hidden="true" className={"cover " + theme}>
      <Image unoptimized src="/sky.svg" fill alt="" />
    </div>
  );
}
export function Filter({
  q,
  fields,
  placeholder,
  keep = [],
}: {
  q: Query;
  fields: string[];
  placeholder: string;
  keep?: string[];
}) {
  return (
    <form className="box stack">
      {keep.map((k) =>
        q[k] ? <input type="hidden" key={k} name={k} value={q[k]} /> : null,
      )}
      <div className="row">
        <label className="flex-1">
          <span className="sr-only">Search</span>
          <input
            maxLength={80}
            name="q"
            placeholder={placeholder}
            defaultValue={q.q}
          />
        </label>
        <button className="btn">Search</button>
      </div>
      {fields.length > 0 && (
        <details open={fields.some((k) => !!q[k])}>
          <summary>Filters</summary>
          <div className="filter-grid">
            {fields.map((k) => (
              <Field
                key={k}
                label={
                  k === "stage"
                    ? "Career stage"
                    : k === "events"
                      ? "Event interests"
                      : k === "kind"
                        ? "Group or circle"
                        : k.charAt(0).toUpperCase() + k.slice(1)
                }
                name={k}
                initial={q[k]}
                optional
              />
            ))}
          </div>
          <button className="small-action mt-4">Apply filters</button>
        </details>
      )}
    </form>
  );
}
export function Pager({
  q,
  list,
  keyName = "page",
}: {
  q: Query;
  list: Row[];
  keyName?: string;
}) {
  const page = pageNumber(q[keyName]);
  function link(number: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(q))
      if (typeof value === "string") params.set(key, value);
    params.set(keyName, String(number));
    return "?" + params.toString();
  }
  return (
    <div className="row between">
      {page > 1 && <Link href={link(page - 1)}>← Previous</Link>}
      {list.length > batch && page < 1000 && (
        <Link href={link(page + 1)}>Next →</Link>
      )}
    </div>
  );
}
export function Tabs({
  labels,
  active,
}: {
  labels: Record<string, string>;
  active?: string;
}) {
  return (
    <div className="row tabs">
      {Object.entries(labels).map(([key, title]) => (
        <Link
          href={"?tab=" + key}
          key={key}
          aria-current={
            key === (active || Object.keys(labels)[0]) ? "page" : undefined
          }
        >
          {title}
        </Link>
      ))}
    </div>
  );
}
