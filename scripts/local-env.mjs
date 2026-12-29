import { writeFileSync } from "node:fs";
import { localStack } from "./local-stack.mjs";
const values = { APP_URL: "http://localhost:3000", ...localStack() };
writeFileSync(
  ".env.local",
  Object.entries(values)
    .map(([name, value]) => name + "=" + value + "\n")
    .join(""),
  { mode: 0o600, flag: "wx" },
);
