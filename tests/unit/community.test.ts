import { describe, expect, it } from "vitest";
import { passwordAdvice, passwordSchema } from "../../src/domain/password";
import { createServerClient } from "@supabase/ssr";
import {
  registrationIssue,
  appOrigin,
  googleOptions,
} from "../../src/domain/auth";
import {
  pageNumber,
  parseCommand,
  safeLink,
  opSchema,
} from "../../src/domain/community";
describe("registration", () => {
  it("enforces the same password length as Supabase configuration", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(
      passwordSchema.safeParse("long passphrase with four words").success,
    ).toBe(true);
    expect(passwordAdvice("aaaaaa")).toMatch(/more characters/);
    expect(passwordAdvice("a".repeat(16))).toMatch(/repeating/);
  });
  it("normalizes a deployed origin with trailing slash", () =>
    expect(appOrigin("https://community.example.org/")).toBe(
      "https://community.example.org",
    ));
  it.each([
    "http://community.example.org",
    "https://community.example.org/other",
    "javascript:void(0)",
    "https://community.example.org/?next=x",
  ])("rejects unsafe configured origins %s", (value) =>
    expect(() => appOrigin(value)).toThrow(),
  );
  it("generates a Google PKCE challenge and binds its verifier to the server cookie", async () => {
    let verifierSaved = false;
    const provider = "https://auth.example.invalid";
    const site = "https://community.example.org";
    const client = createServerClient(provider, "placeholder", {
      cookieOptions: { httpOnly: true, secure: true, sameSite: "lax" },
      cookies: {
        getAll: () => [],
        setAll(items) {
          verifierSaved = items.some(
            ({ name, value, options }) =>
              name.includes("code-verifier") &&
              !!value &&
              !!options.httpOnly &&
              !!options.secure,
          );
        },
      },
    });
    const { data } = await client.auth.signInWithOAuth(googleOptions(site));
    const dest = new URL(data.url!);
    expect(dest.origin).toBe(provider);
    expect(dest.pathname).toBe("/auth/v1/authorize");
    expect(dest.searchParams.get("provider")).toBe("google");
    expect(dest.searchParams.get("redirect_to")).toBe(site + "/auth/callback");
    expect(dest.searchParams.get("code_challenge_method")?.toLowerCase()).toBe(
      "s256",
    );
    expect(dest.searchParams.has("code_challenge")).toBe(true);
    expect(verifierSaved).toBe(true);
  });
  it("keeps existing identities indistinguishable", () =>
    expect(registrationIssue("user_already_exists", 400)).toBeNull());
  it("handles throttling without credentials or raw provider errors", () => {
    expect(registrationIssue("over_email_send_rate_limit", 429)).toMatch(
      /wait/,
    );
    expect(registrationIssue("unexpected_error", 500)).not.toMatch(
      /unexpected_error/,
    );
  });
});
describe("community input", () => {
  it("rejects owner or admin commands outside the domain", () => {
    expect(opSchema.safeParse("grant").success).toBe(false);
    const post = parseCommand("post", {
      author: "other",
      role: "Admin",
      category: "Question",
      body: "Hello",
    });
    expect(post.data).toEqual({ category: "Question", body: "Hello" });
  });
  it.each([
    { body: "", category: "Question" },
    { body: "a".repeat(3001), category: "Resource" },
    { body: "foo", category: "Unsupported" },
    { body: "foo", category: "Project", space: "other" },
  ])("validates post %o", (value) =>
    expect(parseCommand("post", value).success).toBe(false),
  );
  it("rejects missing co-moderators for larger circles", () => {
    const proposal = {
      name: "Community",
      slug: "demo-circle",
      rules: "Give credit",
      description: "Learn together",
      category: "Design",
      cover: "blue",
      lead: "sample",
      deputy: "",
      purpose: "Learn",
      audience: "Students",
      reason: "New group",
      days: "",
      size: 25,
    };
    expect(parseCommand("circle", proposal).success).toBe(false);
    expect(parseCommand("circle", { ...proposal, size: 24 }).success).toBe(
      true,
    );
  });
  it.each([
    "javascript:void(0)",
    "http://example.com",
    "//example.org",
    "data:text/plain,foo",
  ])("disallows unsafe links", (v) => expect(safeLink(v)).toBeNull());
  it("bounds pagination", () => {
    expect(pageNumber("-9")).toBe(1);
    expect(pageNumber("9999999")).toBe(1000);
  });
  it("rejects private notes over the limit", () =>
    expect(
      parseCommand("apply", { id: crypto.randomUUID(), note: "x".repeat(701) })
        .success,
    ).toBe(false));
});
