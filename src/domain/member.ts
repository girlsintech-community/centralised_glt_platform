import { z } from "zod";

export const goals = [
  "Find friends and community",
  "Find hackathon teammates",
  "Find project collaborators",
  "Find event companions",
  "Learn new skills",
  "Find a mentor",
  "Mentor others",
  "Discover events",
  "Showcase projects",
  "Find opportunities",
  "Volunteer",
  "Speak, judge or appear on podcasts",
] as const;
export const interests = [
  "Web development",
  "AI & ML",
  "Design",
  "Data science",
  "Cybersecurity",
  "Mobile",
  "Open source",
  "Cloud",
  "Robotics",
  "Product",
  "Leadership",
  "Entrepreneurship",
] as const;
export const types = [
  "Student",
  "Professional",
  "Career changer",
  "Founder",
  "Other",
] as const;
export const avatars = { heart: "💗", star: "🌟", flower: "🌸", planet: "🪐" };
export const collaboration = [
  "Undecided",
  "Projects",
  "Hackathons",
  "Both",
  "Unavailable",
] as const;
export const mentorship = [
  "Undecided",
  "Seeking",
  "Offering",
  "Both",
  "Unavailable",
] as const;
export const checklist = [
  "Join interests",
  "Complete profile",
  "Introduce yourself",
  "Discover an event",
  "Find a group or Circle",
  "Select collaboration preferences",
];
export const roles = [
  "Verified Member",
  "Circle Lead",
  "Circle Co-Moderator",
  "Community Moderator",
  "Event Manager",
  "Program Manager",
  "Volunteer Coordinator",
  "Recruiter",
  "Mentor",
  "Speaker/Judge",
  "Analyst",
  "Support Staff",
] as const;
export const audience = ["private", "verified", "members", "public"] as const;
export const details = [
  "hidden",
  "city_state",
  "city",
  "state",
  "country",
] as const;
const blocked =
  /(admin|support|security|help|girlsleadingtech|system|moderator|official|superuser|root|staff|glt|fuck|shit|bitch|nigg|slut|cunt|whore|nazi|rape)/;
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._]{3,30}$/)
  .refine(
    (n) =>
      !blocked.test(
        n
          .replace(/[._]/g, "")
          .replace(/[013457]/g, (d) => "oieast"["013457".indexOf(d)]),
      ),
  );
const required = (max = 80) => z.string().trim().min(1).max(max);
export const profileSchema = z.object({
  full_name: required(100),
  username,
  display_name: required(64),
  avatar: z.enum(["heart", "star", "flower", "planet"]),
  country: required(),
  state: required(),
  city: required(),
  organization: required(120),
  education: required(),
  course: z.string().trim().max(100).default(""),
  member_type: z.enum(types),
  bio: required(240),
  goals: z.array(z.enum(goals)).min(1).max(goals.length),
  interests: z.array(z.enum(interests)).min(1).max(interests.length),
  collaboration: z.enum(collaboration).default("Undecided"),
  mentorship: z.enum(mentorship).default("Undecided"),
  confirm: z.string().max(30).optional(),
});
export type Profile = z.infer<typeof profileSchema> & { photo?: string };
export const consent = z.object({
  privacy: z.literal(true),
  eligibility: z.literal(true),
  guidelines: z.literal(true),
});
const restricted = z.enum(["private", "verified", "members"]);
export const toggles = {
  searchable: "Community search",
  community_map: "Aggregated city map",
  recommendations: "Location recommendations",
  companions: "Event companions",
  recruiters: "Recruiter discovery",
  portfolio: "Public portfolio",
};
export const privacySchema = z.object({
  profile: z.enum(audience),
  college: z.enum(audience),
  email: restricted,
  phone: restricted,
  messages: restricted,
  connections: restricted,
  detail: z.enum(details),
  visibility: z.enum(audience),
  searchable: z.boolean(),
  community_map: z.boolean(),
  recommendations: z.boolean(),
  companions: z.boolean(),
  recruiters: z.boolean(),
  portfolio: z.boolean(),
});
export const change = z.object({
  handle: username,
  op: z.enum(["status", "grant", "revoke"]),
  val: z.union([z.enum(roles), z.enum(["active", "suspended", "banned"])]),
  scope: z.uuid().nullable(),
  why: required(300).min(5),
});
export function canChange(caps: string[], op: string, val: string) {
  return (
    caps.includes("member.lookup") &&
    caps.includes(
      op === "status"
        ? "status.change"
        : val === "Verified Member"
          ? "verification.change"
          : "role.assign",
    )
  );
}
