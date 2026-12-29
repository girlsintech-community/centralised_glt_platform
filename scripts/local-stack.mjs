import { spawnSync } from "node:child_process";

// Keep CLI output and parse errors inside this boundary. Either can contain keys.
export function localStack() {
  const result = spawnSync("supabase", ["status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (result.status === 0) {
    try {
      const vars = JSON.parse(result.stdout);
      const key = vars.PUBLISHABLE_KEY || vars.ANON_KEY;
      const secret = vars.SECRET_KEY || vars.SERVICE_ROLE_KEY;
      if (
        [key, secret].every(
          (value) =>
            typeof value === "string" && /^[a-zA-Z0-9_.-]+$/.test(value),
        ) &&
        ["http://127.0.0.1:54321", "http://localhost:54321"].includes(
          vars.API_URL,
        )
      )
        return {
          SUPABASE_URL: vars.API_URL,
          SUPABASE_PUBLISHABLE_KEY: key,
          SUPABASE_SECRET_KEY: secret,
        };
    } catch {
      // Never display raw status output or JSON diagnostics.
    }
  }
  throw new Error(
    "Local Supabase status unavailable. Check the local stack before continuing.",
  );
}
