import { NextResponse } from "next/server";
import { isAdmin, sameOriginJson } from "../../../../lib/admin-auth";
import { adminDb } from "../../../../lib/supabase-admin";
import { parseNotice } from "../../../../lib/notices";

const noStore = { "Cache-Control": "no-store" };
const deny = () => NextResponse.json({ error: "관리자 로그인이 필요해요." }, { status: 401, headers: noStore });
const fail = (msg: string, status = 500) => NextResponse.json({ error: msg }, { status, headers: noStore });

/** 관리자용 전체 목록(비공개 포함) */
export async function GET(req: Request) {
  if (!isAdmin(req)) return deny();
  const { data, error } = await adminDb().from("notices").select("*")
    .order("headline", { ascending: false }).order("notice_date", { ascending: false }).order("id", { ascending: false }).limit(300);
  if (error) return fail("공지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
  return NextResponse.json({ notices: data }, { headers: noStore });
}

/** 새 공지 등록 */
export async function POST(req: Request) {
  if (!isAdmin(req)) return deny();
  if (!sameOriginJson(req)) return fail("잘못된 요청입니다.", 400);
  const parsed = parseNotice(await req.json().catch(() => null));
  if (!parsed.ok) return fail(parsed.error, 400);
  const { data, error } = await adminDb().from("notices")
    .insert({ headline: false, published: true, links: [], ...parsed.value }).select().single();
  if (error) return fail("공지를 저장하지 못했어요. 입력한 내용을 확인해 주세요.");
  return NextResponse.json({ notice: data }, { status: 201, headers: noStore });
}
