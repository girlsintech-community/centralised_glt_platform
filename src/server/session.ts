import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { appOrigin } from "@/domain/auth";
export const origin = appOrigin(
  process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL,
);
export const url =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const key =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
export const cookieOptions = {
  httpOnly: true,
  secure: origin.startsWith("https:"),
  sameSite: "lax" as const,
  path: "/",
};
export const db = cache(async () => {
  const jar = await cookies();
  return createServerClient(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        for (const { name, value, options } of values) {
          try {
            jar.set(name, value, { ...options, ...cookieOptions });
          } catch {
            /* Server components rely on proxy for refresh. */
          }
        }
      },
    },
    global: { headers: { "x-request-id": crypto.randomUUID() } },
  });
});
type Access = {
  active: boolean;
  complete: boolean;
  capabilities: string[];
  mfa: boolean;
};
export const current = cache(async () => {
  if (!url || !key) return null;
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return null;
  const { data, error } = await client.rpc("my_access");
  if (error) throw new Error("Unable to check access");
  return { client, user, access: data as Access };
});
export async function member(complete = true) {
  const s = await current();
  if (!s) redirect("/login");
  if (!s.access.active) redirect("/account");
  if (complete && !s.access.complete) redirect("/onboarding");
  return s;
}
export async function staff() {
  const s = await member();
  if (!s.access.capabilities.includes("member.lookup")) redirect("/home");
  if (!s.access.mfa) redirect("/account");
  return s;
}
