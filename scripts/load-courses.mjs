// 종합강의시간표 CSV 를 Supabase 의 "교과목" 테이블에 적재한다. (같은 순번은 덮어쓰므로 여러 번 실행해도 안전합니다)
//
// 사용법 (Node 20.6+):
//   node --env-file=.env.local scripts/load-courses.mjs "/경로/종합강의시간표_26_2학기_수정.csv"
//
// 필요한 환경변수: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY  (secret 키는 RLS를 우회하므로 서버/로컬에서만 사용)
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const COLS = ["seq", "semester", "college", "department", "grade_level", "course_type", "course_area", "course_code",
  "course_name", "course_name_en", "professor", "affiliation", "classroom", "period_text", "time_text", "period_type",
  "credits", "hours", "theory", "practice", "capacity", "enrolled", "enrolled_male", "enrolled_female", "retake",
  "class_category", "class_method", "intensive", "grading", "native_lang"];
const INTS = new Set(["seq", "credits", "hours", "theory", "practice", "capacity", "enrolled", "enrolled_male", "enrolled_female", "retake"]);

/** 따옴표 안의 쉼표·줄바꿈을 처리하는 최소 CSV 파서 */
function parseCsv(text) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cur += c;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const file = process.argv[2];
if (!file) { console.error('사용법: node --env-file=.env.local scripts/load-courses.mjs "CSV 경로"'); process.exit(1); }
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) { console.error("NEXT_PUBLIC_SUPABASE_URL 과 SUPABASE_SECRET_KEY 환경변수가 필요합니다."); process.exit(1); }

const [header, ...body] = parseCsv(readFileSync(file, "utf8").replace(/^﻿/, ""));
if (header.length !== COLS.length) { console.error(`열 개수가 다릅니다: CSV ${header.length}개, 기대 ${COLS.length}개`); process.exit(1); }

const data = body.map((r) => Object.fromEntries(COLS.map((c, i) => {
  const v = r[i] ?? "";
  return [c, INTS.has(c) ? Number.parseInt(v, 10) : v === "" ? null : v];
})));
console.log(`CSV 데이터 행: ${data.length.toLocaleString()}행`);

const db = createClient(url, key, { auth: { persistSession: false } });
for (let i = 0; i < data.length; i += 500) {
  const { error } = await db.from("교과목").upsert(data.slice(i, i + 500), { onConflict: "seq" });
  if (error) { console.error("적재 실패:", error.message); process.exit(1); }
  console.log(`  ${Math.min(i + 500, data.length)} / ${data.length}`);
}

const { count, error } = await db.from("교과목").select("*", { count: "exact", head: true });
if (error) { console.error("행수 확인 실패:", error.message); process.exit(1); }
console.log(`DB 행수: ${count.toLocaleString()}행  →  ${count === data.length ? "✅ CSV 행수와 일치" : "❌ 불일치!"}`);
process.exit(count === data.length ? 0 : 2);
