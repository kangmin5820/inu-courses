import { createClient } from "@supabase/supabase-js";
import type { Course } from "./types";
import type { Notice } from "./notices";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

/** PostgREST는 한 번에 최대 1,000행만 돌려주므로 페이지를 나눠 전부 가져온다. */
export async function fetchAllCourses(): Promise<Course[]> {
  const size = 1000;
  const all: Course[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from("교과목")
      .select("*")
      .order("seq", { ascending: true })
      .range(from, from + size - 1);
    if (error) throw new Error(error.message);
    all.push(...((data ?? []) as Course[]));
    if (!data || data.length < size) break;
  }
  return all;
}

/** 공개 공지 목록. RLS 정책이 published = true 인 행만 돌려준다(헤드라인 → 최신순). */
export async function fetchNotices(): Promise<Notice[]> {
  const { data, error } = await supabase.from("notices").select("*")
    .order("headline", { ascending: false }).order("notice_date", { ascending: false }).order("id", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as Notice[];
}
