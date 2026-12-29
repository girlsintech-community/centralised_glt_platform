import { execFileSync } from "node:child_process";
import { readFileSync, lstatSync } from "node:fs";

// Only fixed, public placeholders are permitted, even in comments and extra fields.
// Inspect both working files and staged blobs so a clean worktree cannot hide a
// credential that was staged earlier. Never include file content in diagnostics.
const templates = {
  ".env.example": [
    "https://community.example.org",
    "https://your-project.supabase.co",
    "",
  ],
  ".env.local.example": [
    "http://localhost:3000",
    "http://127.0.0.1:54321",
    "local-",
  ],
  ".env.test.example": [
    "http://localhost:3100",
    "http://127.0.0.1:54321",
    "test-",
  ],
};
function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}
function check() {
  const forbidden = git("ls-files", "-ci", "--exclude-from=.gitignore", "-z")
    .split("\0")
    .filter(Boolean);
  if (forbidden.length) {
    console.error(
      "Tracked files match private or generated paths. Inspect git ls-files -ci --exclude-from=.gitignore locally.",
    );
    process.exitCode = 1;
  }
  const staged = new Set(
    git("diff", "--cached", "--name-only", "-z").split("\0"),
  );
  for (const [file, [origin, url, scope]] of Object.entries(templates)) {
    const expected = [
      "APP_URL=" + origin,
      "SUPABASE_URL=" + url,
      "SUPABASE_PUBLISHABLE_KEY=replace-with-" + scope + "publishable-key",
      "SUPABASE_SECRET_KEY=" + scope + "server-only-placeholder",
      "TURNSTILE_SITE_KEY=",
      scope ? "GOOGLE_AUTH_ENABLED=false" : "GOOGLE_AUTH_ENABLED=auto",
      "",
    ].join("\n");
    const safe = (data) => data.replaceAll("\r\n", "\n") === expected;
    if (
      !lstatSync(file).isFile() ||
      !safe(readFileSync(file, "utf8")) ||
      (staged.has(file) && !safe(git("show", ":" + file)))
    ) {
      console.error(
        "Restore the reviewed placeholders in " +
          file +
          " and its staged copy.",
      );
      process.exitCode = 1;
    }
  }
}
try {
  check();
} catch {
  console.error("Public source check could not read the index or templates.");
  process.exitCode = 1;
}
