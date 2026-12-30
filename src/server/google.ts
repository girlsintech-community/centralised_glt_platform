import "server-only";
import { url, key } from "./session";
// Provider settings are enforced by Supabase during /authorize. A settings
// preflight can fail from a serverless region even when the provider works.
export function googleEnabled() {
  return !!url && !!key && process.env.GOOGLE_AUTH_ENABLED !== "false";
}
