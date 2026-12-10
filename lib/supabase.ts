import { createClient } from "@supabase/supabase-js";
import type { Course } from "./types";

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
