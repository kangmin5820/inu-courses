import { NextResponse } from "next/server";
import { isAdmin, sameOrigin, sameOriginJson } from "../../../../../lib/admin-auth";
import { adminDb } from "../../../../../lib/supabase-admin";
import { parseNotice } from "../../../../../lib/notices";

const noStore = { "Cache-Control": "no-store" };
const deny = () => NextResponse.json({ error: "관리자 로그인이 필요해요." }, { status: 401, headers: noStore });
const fail = (msg: string, status = 500) => NextResponse.json({ error: msg }, { status, headers: noStore });

type Ctx = { params: Promise<{ id: string }> };
const idOf = async (ctx: Ctx) => { const n = Number((await ctx.params).id); return Number.isInteger(n) && n > 0 ? n : null; };

/** 공지 수정(부분 수정 가능: 헤드라인·공개 토글 등) */
export async function PATCH(req: Request, ctx: Ctx) {
  if (!isAdmin(req)) return deny();
  if (!sameOriginJson(req)) return fail("잘못된 요청입니다.", 400);
  const id = await idOf(ctx);
  if (!id) return fail("잘못된 공지 번호입니다.", 400);
  const parsed = parseNotice(await req.json().catch(() => null), true);
  if (!parsed.ok) return fail(parsed.error, 400);
  if (Object.keys(parsed.value).length === 0) return fail("바꿀 내용이 없어요.", 400);
  const { data, error } = await adminDb().from("notices").update({ ...parsed.value, updated_at: new Date().toISOString() }).eq("id", id).select().maybeSingle();
  if (error) return fail("공지를 수정하지 못했어요.");
  if (!data) return fail("이미 삭제되었거나 없는 공지예요.", 404);
  return NextResponse.json({ notice: data }, { headers: noStore });
}

/** 공지 삭제(되돌릴 수 없음 — 화면에서 확인 단계를 거친다) */
export async function DELETE(req: Request, ctx: Ctx) {
  if (!isAdmin(req)) return deny();
  if (!sameOrigin(req)) return fail("잘못된 요청입니다.", 400);
  const id = await idOf(ctx);
  if (!id) return fail("잘못된 공지 번호입니다.", 400);
  const { error, count } = await adminDb().from("notices").delete({ count: "exact" }).eq("id", id);
  if (error) return fail("공지를 삭제하지 못했어요.");
  if (!count) return fail("이미 삭제되었거나 없는 공지예요.", 404);
  return NextResponse.json({ ok: true }, { headers: noStore });
}
