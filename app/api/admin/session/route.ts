import { NextResponse } from "next/server";
import { isAdmin } from "../../../../lib/admin-auth";

/** 현재 브라우저가 관리자로 로그인된 상태인지만 알려 준다. */
export async function GET(req: Request) {
  return NextResponse.json({ admin: isAdmin(req) }, { headers: { "Cache-Control": "no-store" } });
}
