import { z } from "zod";
import { username } from "./member";
export const categories = [
  "General",
  "Question",
  "Resource",
  "Opportunity",
  "Project",
  "Event",
  "Help Needed",
  "Team Formation",
] as const;
export const modes = ["online", "offline", "hybrid"] as const;
export const covers = ["violet", "rose", "blue"] as const;
export const statuses = [
  "open",
  "reviewing",
  "formed",
  "paused",
  "closed",
  "archived",
] as const;
export const intent = [
  "none",
  "interested",
  "attending",
  "companion",
  "open",
] as const;
export const contacts = ["Team request", "In-app connection"] as const;
export const publicSteps = [
  "Joined Girls Leading Tech",
  "Completed onboarding",
  "Published a project",
  "Volunteered",
  "Earned a badge",
  "Received recognition",
  "Successful referral",
  "Joined a team",
  "Team request created",
  "Resource shared",
  "Team formed",
  "Attended an event",
  "Joined a group",
  "Joined a Circle",
  "Registered for an event",
];
export const operations = [
  "match",
  "restrict",
  "unrestrict",
  "connect",
  "accept_connection",
  "disconnect",
  "group",
  "circle",
  "join",
  "leave",
  "admit",
  "decline_member",
  "remove_member",
  "group_mod",
  "accept_lead",
  "review_circle",
  "reject_circle",
  "approve_circle",
  "activate_circle",
  "archive_circle",
  "pause_circle",
  "resume_circle",
  "post",
  "comment",
  "react",
  "edit_post",
  "edit_comment",
  "delete_post",
  "delete_comment",
  "helpful",
  "event",
  "event_status",
  "attendance",
  "save_event",
  "register",
  "cancel_registration",
  "intent",
  "team",
  "apply",
  "withdraw",
  "accept_applicant",
  "reject_applicant",
  "team_status",
  "report",
  "resolve",
  "share",
  "preferences",
  "read",
] as const;
export type Operation = (typeof operations)[number];
export const opSchema = z.enum(operations);
const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
const optional = (max = 80) => text(max, 0).optional();
const uuid = z.uuid();
const id = z.object({ id: uuid });
const flag = z.preprocess((v) => v === "on" || v === "true", z.boolean());
const amount = (max: number, min = 1) =>
  z.coerce.number().int().min(min).max(max);
const listing = {
  title: text(120, 3),
  description: text(1400, 5),
  mode: z.enum(modes),
};
const space = z.object({
  name: text(90, 3),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,80}$/),
  description: text(1400, 5),
  category: text(60),
  cover: z.enum(covers),
  rules: text(1200, 5),
});
const schemas: Partial<Record<Operation, z.ZodType>> = {
  match: z.object({
    skills: optional(300),
    languages: optional(200),
    events: optional(200),
    stage: optional(),
    details: flag,
  }),
  restrict: z.object({ handle: username, kind: z.enum(["block", "mute"]) }),
  connect: z.object({ handle: username, event: uuid.optional() }),
  group: space.extend({ visibility: z.enum(["public", "members", "private"]) }),
  circle: space
    .extend({
      purpose: text(300),
      reason: text(400),
      audience: text(140),
      size: amount(5000, 2),
      days: z.union([z.literal(""), amount(730)]),
      lead: username,
      deputy: z.union([z.literal(""), username]),
      program: z.union([z.literal(""), uuid]).optional(),
    })
    .refine((v) => v.size < 25 || !!v.deputy, {
      message: "Add a co-moderator for 25 or more members.",
    }),
  remove_member: id.extend({ reason: text(300, 5) }),
  accept_lead: id.extend({ accept: flag }),
  approve_circle: id.extend({ checked: flag }),
  post: z.object({
    body: text(3000),
    category: z.enum(categories),
    space: uuid.optional(),
  }),
  comment: id.extend({ body: text(1000) }),
  edit_comment: id.extend({ body: text(1000) }),
  edit_post: id.extend({ body: text(3000) }),
  event: z
    .object({
      ...listing,
      organizer: text(100),
      type: text(60),
      category: text(60),
      starts: z.iso.datetime({ local: true }),
      deadline: z.iso.datetime({ local: true }),
      zone: text(80),
      venue: text(500),
      city: optional(),
      state: optional(),
      external: z.union([
        z.literal(""),
        z.url({ protocol: /^https$/ }).max(500),
      ]),
      cover: z.enum(covers),
      size: amount(100000),
      status: z.enum(["draft", "submitted"]),
      safety: text(400),
    })
    .refine(
      (v) =>
        v.deadline <= v.starts &&
        (v.mode === "online" || (!!v.city && !!v.state)),
      { message: "Check the registration deadline, city and state." },
    ),
  event_status: id.extend({
    status: z.enum([
      "submitted",
      "review",
      "approved",
      "published",
      "cancelled",
      "completed",
      "archived",
    ]),
    verified: flag,
  }),
  intent: id.extend({ intent: z.enum(intent) }),
  team: z
    .object({
      ...listing,
      project: text(120),
      skills: text(300),
      size: amount(100, 2),
      existing: amount(99),
      location: optional(120),
      deadline: z.iso.date(),
      experience: text(90),
      contact: z.enum(contacts),
    })
    .refine((v) => v.size > v.existing, {
      message: "Leave room for at least one new teammate.",
    }),
  team_status: id.extend({ status: z.enum(statuses) }),
  apply: id.extend({ note: text(700) }),
  report: z.object({
    kind: z.enum(["member", "post", "comment", "space", "team", "event"]),
    id: uuid.optional(),
    handle: username.optional(),
    reason: text(700, 5),
  }),
  resolve: id.extend({ decision: z.enum(["remove", "close"]) }),
  preferences: z.object({ enabled: flag, reminders: flag, discussions: flag }),
  read: z.object({}),
};
export function parseCommand(op: Operation, input: unknown) {
  return (schemas[op] ?? id).safeParse(input);
}
export function pageNumber(value?: string) {
  return Math.min(1000, Math.max(1, parseInt(value || "1", 10) || 1));
}
export function safeLink(s: string) {
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !u.username && !u.password
      ? u.href
      : null;
  } catch {
    return null;
  }
}
