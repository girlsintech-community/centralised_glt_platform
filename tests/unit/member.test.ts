import { describe, expect, it } from "vitest";
import {
  username,
  profileSchema,
  privacySchema,
  consent,
  canChange,
} from "../../src/domain/member";
describe("identity", () => {
  it("normalizes usernames", () =>
    expect(username.parse("Sample.S_17")).toBe("sample.s_17"));
  it.each([
    "ri",
    "x".repeat(31),
    "admin",
    "SUPPORT",
    "s.e.curity",
    "h3lp",
    "girls_leading_tech",
    "system",
    "glt.staff",
    "official",
    "shit",
    "<img>",
    "two words",
    "名字",
    "@user",
  ])("rejects %s", (value) =>
    expect(username.safeParse(value).success).toBe(false),
  );
  const valid = {
    username: "Sample",
    full_name: "Synthetic Member",
    display_name: "Sample",
    avatar: "heart",
    country: "India",
    state: "Karnataka",
    city: "Bengaluru",
    organization: "Example",
    education: "Graduate",
    member_type: "Student",
    bio: "Building apps",
    goals: ["Learn new skills"],
    interests: ["Mobile"],
  };
  it("does not accept roles from a profile payload", () =>
    expect(
      profileSchema.parse({ ...valid, roles: ["Admin"] }),
    ).not.toHaveProperty("roles"));
  it.each([
    { city: "" },
    { goals: [] },
    { interests: ["Unknown"] },
    { bio: "a".repeat(241) },
    { avatar: "https://example.com" },
  ])("rejects invalid profile %o", (d) =>
    expect(profileSchema.safeParse({ ...valid, ...d }).success).toBe(false),
  );
  it.each(["guidelines", "privacy", "eligibility"])("requires %s", (k) =>
    expect(
      consent.safeParse({
        guidelines: true,
        privacy: true,
        eligibility: true,
        [k]: false,
      }).success,
    ).toBe(false),
  );
  it.each(["phone", "email", "messages", "connections"] as const)(
    "denies public %s",
    (k) =>
      expect(privacySchema.shape[k].safeParse("public").success).toBe(false),
  );
  it("separates staff capabilities", () => {
    expect(canChange(["member.lookup"], "grant", "Verified Member")).toBe(
      false,
    );
    expect(
      canChange(
        ["member.lookup", "verification.change"],
        "grant",
        "Verified Member",
      ),
    ).toBe(true);
    expect(
      canChange(["member.lookup", "verification.change"], "grant", "Mentor"),
    ).toBe(false);
    expect(canChange(["status.change"], "status", "banned")).toBe(false);
  });
});
