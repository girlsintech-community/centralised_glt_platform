import "server-only";
import { cache } from "react";
export const requestTime = cache(() => Date.now());
export function localTime(starts: string, zone: string) {
  const time = new Date(starts);
  try {
    return (
      time.toLocaleString("en-GB", {
        timeZone: zone,
        dateStyle: "medium",
        timeStyle: "short",
      }) +
      " (" +
      zone +
      ")"
    );
  } catch {
    return time.toUTCString();
  }
}
import { member } from "./session";
import { z } from "zod";
import { pageNumber } from "@/domain/community";
export type Query = Record<string, string | undefined>;
export type Route = { searchParams: Promise<Query> };
export const batch = 10;
export type Row = {
  id: string;
  kind: string;
  status: string;
  name: string;
  created_at: string;
  handle: string;
  display_name: string;
  avatar: "heart" | "star" | "planet" | "flower";
  bio: string;
  city: string;
  state: string;
  college: string;
  interests: string[];
  skills: string;
  languages: string;
  events: string;
  stage: string;
  why: string[];
  connectable: boolean;
  connected: boolean;
  incoming: boolean;
  event: string;
  details: boolean;
  searchable: boolean;
  companions: boolean;
  enabled: boolean;
  reminders: boolean;
  discussions: boolean;
  mentorship: string;
  collaboration: string;
  title: string;
  description: string;
  cover: string;
  category: string;
  visibility: string;
  creator_name: string;
  count: number;
  recommended: boolean;
  mine: boolean;
  moderator: boolean;
  membership: string;
  lead: string;
  deputy: string;
  leader: boolean;
  accepted: boolean;
  review: boolean;
  expires: string;
  proposal?: {
    purpose: string;
    audience: string;
    days: number;
    reason: string;
    expected_members: number;
  };
  rules: string;
  body: string;
  photo?: string;
  comments: number;
  reacted: boolean;
  helpful: boolean;
  starts: string;
  zone: string;
  event_type: string;
  mode: string;
  venue: string;
  external_url: string;
  deadline: string;
  capacity: number;
  organizer: string;
  safety: string;
  verified: boolean;
  manage: boolean;
  registered: boolean;
  saved: boolean;
  attended: boolean;
  intent: string;
  location: string;
  experience: string;
  size: number;
  project: string;
  contact: string;
  roster?: string[];
  note: string;
  application: string;
  reason: string;
  shared: boolean;
  contributions: number;
  activities: number;
  impact: number;
  read: boolean;
  target: string;
  space?: string;
};
export const date = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export async function rows(
  section:
    | "people"
    | "preferences"
    | "connections"
    | "restrictions"
    | "spaces"
    | "members"
    | "feed"
    | "comments"
    | "events"
    | "companions"
    | "attendance"
    | "teams"
    | "applicants"
    | "journey"
    | "summary"
    | "pulse"
    | "notifications"
    | "reports",
  query: Query = {},
  limit = batch + 1,
): Promise<Row[]> {
  const { client } = await member();
  const f: Record<string, string | number> = {
    limit,
    offset: (pageNumber(query.page) - 1) * batch,
  };
  for (const k of [
    "id",
    "space",
    "q",
    "category",
    "mode",
    "tab",
    "city",
    "state",
    "kind",
    "mine",
    "discover",
    "visibility",
    "skills",
    "location",
    "experience",
    "interests",
    "college",
    "education",
    "stage",
    "languages",
    "events",
    "collaboration",
    "mentorship",
  ]) {
    const v = query[k];
    if (typeof v === "string" && v.trim()) {
      if (["id", "space"].includes(k) && !z.uuid().safeParse(v).success)
        return [];
      f[k] = v.trim().slice(0, 80);
    }
  }
  const { data, error } = await client.rpc("community", { section, f });
  if (error?.code === "42501") return [];
  if (error) throw new Error("Community information unavailable");
  return data ?? [];
}
