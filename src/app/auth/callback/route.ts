import { db, origin } from "@/server/session";
import { NextResponse } from "next/server";
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (
    process.env.GOOGLE_AUTH_ENABLED === "true" &&
    code &&
    !(await (await db()).auth.exchangeCodeForSession(code)).error
  )
    return NextResponse.redirect(origin + "/home");
  return NextResponse.redirect(origin + "/login?error=1");
}
