import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookieOptions, key, url, origin } from "@/server/session";
export async function proxy(req: NextRequest) {
  if (
    req.method !== "GET" &&
    req.method !== "HEAD" &&
    req.headers.get("origin") !== origin
  )
    return new NextResponse(null, { status: 403 });
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com ${process.env.NODE_ENV === "development" ? "'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: ${url ? new URL(url).origin : ""}; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const path = req.nextUrl.pathname;
  const forward = () =>
    path.startsWith("/@")
      ? NextResponse.rewrite(new URL("/u/" + path.slice(2), req.url), {
          request: { headers },
        })
      : NextResponse.next({ request: { headers } });
  let res = forward();
  if (
    url &&
    key &&
    req.cookies.getAll().some((c) => c.name.startsWith("sb-"))
  ) {
    const client = createServerClient(url, key, {
      cookieOptions,
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(values) {
          for (const { name, value } of values) req.cookies.set(name, value);
          headers.set("cookie", req.cookies.toString());
          res = forward();
          for (const { name, value, options } of values)
            res.cookies.set(name, value, { ...options, ...cookieOptions });
        },
      },
    });
    await client.auth.getUser();
  }
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|glt-.*png|community.webp|manifest.webmanifest|sw.js|offline.html).*)",
  ],
};
