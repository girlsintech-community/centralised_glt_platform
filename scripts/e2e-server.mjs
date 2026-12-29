import { localStack } from "./local-stack.mjs";
// Set these before importing Next. Never reuse the developer's running server,
// provider settings, hosted keys, or optional integrations for mutation tests.
Object.assign(process.env, localStack(), {
  APP_URL: "http://localhost:3100",
  TURNSTILE_SITE_KEY: "",
  GOOGLE_AUTH_ENABLED: "false",
  NODE_ENV: "production",
});
process.argv = [
  process.execPath,
  "next",
  "start",
  "--hostname",
  "localhost",
  "--port",
  "3100",
];
await import("next/dist/bin/next");
