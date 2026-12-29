// This script exclusively consumes the local CLI's output. Never print its keys.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const vars = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], { encoding: "utf8" }),
);
const key = vars.PUBLISHABLE_KEY || vars.ANON_KEY;
const secret = vars.SECRET_KEY || vars.SERVICE_ROLE_KEY;
if (
  !key ||
  !secret ||
  !["http://127.0.0.1:54321", "http://localhost:54321"].includes(vars.API_URL)
)
  throw new Error("Expected the local Supabase stack.");
writeFileSync(
  ".env.local",
  [
    "APP_URL=http://localhost:3000",
    "SUPABASE_URL=" + vars.API_URL,
    "SUPABASE_PUBLISHABLE_KEY=" + key,
    "SUPABASE_SECRET_KEY=" + secret,
    "",
  ].join("\n"),
  { mode: 0o600, flag: "wx" },
);
