import { NextResponse } from "next/server";
import { COOKIE, cookieOptions, sameOriginJson } from "../../../../lib/admin-auth";

export async function POST(req: Request) {
  if (!sameOriginJson(req)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(COOKIE, "", cookieOptions(0));
  return res;
}
