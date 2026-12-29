import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

describe("public source guard", () => {
  let cwd: string;
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, stdio: "pipe", encoding: "utf8" });
  const check = () =>
    spawnSync(process.execPath, [resolve("scripts/check-public.mjs")], {
      cwd,
      encoding: "utf8",
    });
  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), "glt-source-check-"));
    git("init", "-q");
    for (const file of [
      ".gitignore",
      ".env.example",
      ".env.local.example",
      ".env.test.example",
    ])
      copyFileSync(file, join(cwd, file));
  });
  afterEach(() => rmSync(cwd, { recursive: true, force: true }));
  it("allows all templates, schema and policy tests while protecting operations", () => {
    const privatePaths = [
      ".env",
      ".env.local",
      ".env.test",
      "nested/.env.example",
      ".env.production.local",
      "db.sql",
      "key.pem",
      "auth.log",
      "analytics/data.csv",
      "backups/db.dump",
      "screenshots/profile.png",
      "uploads/file.pdf",
      "private/investigation.md",
      "playwright/.auth/member.json",
      ".next/server/preview-props.json",
    ];
    const publicPaths = [
      ".env.example",
      ".env.local.example",
      ".env.test.example",
      "supabase/migrations/init.sql",
      "supabase/tests/database/policies.sql",
      "public/glt-192.png",
    ];
    expect(
      git("check-ignore", "--no-index", ...privatePaths, ...publicPaths)
        .trim()
        .split("\n"),
    ).toEqual(privatePaths);
    git("add", ".");
    expect(check().status).toBe(0);
  });
  it("rejects files added with force", () => {
    writeFileSync(join(cwd, "export.sql"), "-- synthetic test");
    git("add", "-f", "export.sql");
    expect(check().status).toBe(1);
  });
  it("rejects an unreviewed staged template even after the worktree is restored", () => {
    const file = ".env.local.example";
    const marker = "unreviewed-fixture-only";
    writeFileSync(join(cwd, file), marker);
    expect(check().status).toBe(1);
    git("add", file);
    copyFileSync(file, join(cwd, file));
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).not.toContain(marker);
  });
});
