import "server-only";
import { url, key } from "./session";
// A Supabase dashboard switch is authoritative. No Google client secret in Next.
export async function googleEnabled() {
  if (!url || !key || process.env.GOOGLE_AUTH_ENABLED === "false") return false;
  try {
    const response = await fetch(new URL("/auth/v1/settings", url), {
      headers: { apikey: key },
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
      redirect: "error",
    });
    return response.ok && (await response.json()).external?.google === true;
  } catch {
    return false;
  }
}
