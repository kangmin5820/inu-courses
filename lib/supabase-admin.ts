/** 서버 전용 Supabase 클라이언트(secret 키). RLS를 우회하므로 반드시 관리자 인증을 통과한 API 안에서만 사용한다. */
import { createClient } from "@supabase/supabase-js";

export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("서버에 Supabase 관리자 키가 설정되어 있지 않습니다.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
