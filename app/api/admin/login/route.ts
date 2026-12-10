import { NextResponse } from "next/server";
import { COOKIE, cookieOptions, createSessionToken, sameOriginJson, verifyAdmin } from "../../../../lib/admin-auth";
import { allow } from "../../../../lib/ratelimit";

const noStore = { "Cache-Control": "no-store" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  if (!sameOriginJson(req)) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400, headers: noStore });

  // 무차별 대입 방지: IP당 10분에 5번까지만 시도할 수 있다.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(`login:${ip}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "로그인 시도가 너무 많아요. 10분 뒤에 다시 시도해 주세요." }, { status: 429, headers: noStore });
  }

  let id = "", password = "";
  try { const b = await req.json(); id = String(b.id ?? ""); password = String(b.password ?? ""); } catch { /* 아래에서 실패 처리 */ }

  if (!verifyAdmin(id, password)) {
    await sleep(600); // 실패 응답을 늦춰 추측 속도를 더 떨어뜨린다
    return NextResponse.json({ error: "아이디 또는 비밀번호가 맞지 않아요." }, { status: 401, headers: noStore });
  }

  const res = NextResponse.json({ ok: true }, { headers: noStore });
  res.cookies.set(COOKIE, createSessionToken(), cookieOptions());
  return res;
}
