import { db, origin, key, url } from "@/server/session";
import { NextResponse } from "next/server";
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (
    key &&
    url &&
    code &&
    code.length <= 1024 &&
    !(await (await db()).auth.exchangeCodeForSession(code)).error
  )
    return NextResponse.redirect(origin + "/home");
  return NextResponse.redirect(origin + "/login?error=1");
}
