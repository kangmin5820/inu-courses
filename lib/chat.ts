import type { Course } from "./types";
import * as A from "./analytics";
import { humanSlots, roomsOf } from "./timetable";

/** 예상 질문 1~5위. 클릭하면 현재 선택한 범위의 데이터로 즉시 계산해 답한다(AI 호출 없음). */
export const QUESTIONS = [
  { id: 1, text: "이 범위에는 강좌가 몇 개이고, 어떤 구성인가요?" },
  { id: 2, text: "수강 인기가 높은 강좌 TOP 5는 무엇인가요?" },
  { id: 3, text: "수강 여유가 있는(수강율이 낮은) 강좌는요?" },
  { id: 4, text: "어느 요일·시간대에 수업이 몰려 있나요?" },
  { id: 5, text: "야간·원어·온라인 강의는 얼마나 있나요?" },
] as const;

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);
const line = (c: Course, i: number) =>
  `${i + 1}. **${c.course_name}** (${c.professor}) — 수강 ${c.enrolled}/${c.capacity}명, ${A.rateOf(c)}%`;
// 정원이 너무 작은 강좌(소수 정원)는 비율이 왜곡되므로 순위에서 제외한다.
const ranked = (rows: Course[]) => rows.filter((r) => r.capacity >= 10);

export function localAnswer(id: number, rows: Course[], scope: string): string {
  if (!rows.length) return "현재 범위에는 강좌가 없어요.";
  const k = A.kpis(rows);

  if (id === 1) {
    const t = A.byCourseType(rows)[0];
    const c3 = rows.filter((r) => r.credits === 3).length;
    return [
      `**${scope}**에는 총 **${k.total.toLocaleString()}개** 강좌가 개설돼 있어요. 수강인원은 **${k.enrolled.toLocaleString()}명**, 평균 수강율은 **${k.avgRate}%**예요.`,
      `- 가장 많은 이수구분: ${t.name} (${t.value.toLocaleString()}개, ${pct(t.value, k.total)}%)`,
      `- 3학점 강좌가 ${c3.toLocaleString()}개 (${pct(c3, k.total)}%)로 가장 흔해요.`,
      `- 담당 교수는 ${A.professorCount(rows).toLocaleString()}명이에요.`,
    ].join("\n");
  }

  if (id === 2) {
    const top = [...ranked(rows)].sort((a, b) => A.rateOf(b) - A.rateOf(a) || b.enrolled - a.enrolled).slice(0, 5);
    const full = rows.filter((r) => r.capacity > 0 && r.enrolled >= r.capacity).length;
    if (!top.length) return "순위를 낼 만큼 정원이 큰 강좌가 이 범위에는 없어요.";
    return [
      `**${scope}**에서 정원 대비 수강이 가장 많은 강좌예요. (정원 10명 이상 기준)`,
      ...top.map(line),
      `정원을 채운 강좌는 ${full.toLocaleString()}개(${pct(full, k.total)}%)예요. 인기 강좌는 수강신청이 빨리 마감될 수 있어요.`,
    ].join("\n");
  }

  if (id === 3) {
    const low = [...ranked(rows)].sort((a, b) => A.rateOf(a) - A.rateOf(b) || a.enrolled - b.enrolled).slice(0, 5);
    const under = rows.filter((r) => r.capacity > 0 && r.enrolled / r.capacity < 0.5).length;
    if (!low.length) return "순위를 낼 만큼 정원이 큰 강좌가 이 범위에는 없어요.";
    return [
      `**${scope}**에서 수강 여유가 큰 강좌예요. (정원 10명 이상 기준)`,
      ...low.map(line),
      `수강율 50% 미만 강좌는 ${under.toLocaleString()}개(${pct(under, k.total)}%)예요. 개설이 유지될지는 학교 공지를 확인해 주세요.`,
    ].join("\n");
  }

  if (id === 4) {
    const days = A.byDay(rows).sort((a, b) => b.value - a.value);
    const hours = A.byStartHour(rows).sort((a, b) => b.value - a.value);
    if (!days.length) return "시간표가 정해진 강좌가 이 범위에는 없어요.";
    const week = days.filter((d) => d.name !== "토");
    const light = week[week.length - 1];
    return [
      `**${scope}**의 시간표 분포예요.`,
      `- 가장 몰린 요일: **${days[0].name}요일** (${days[0].value.toLocaleString()}개)`,
      `- 가장 한산한 평일: **${light.name}요일** (${light.value.toLocaleString()}개) — 공강을 만들기 좋아요.`,
      hours.length ? `- 가장 몰린 시작 시각: **${hours[0].name}** (${hours[0].value.toLocaleString()}개), 그다음 ${hours[1]?.name ?? "-"}` : "",
    ].filter(Boolean).join("\n");
  }

  // id === 5
  const night = rows.filter((r) => (A.sessions(r)[0]?.hour ?? 0) >= 18).length;
  const native = rows.filter((r) => r.native_lang === "Y").length;
  const online = rows.filter((r) => A.methodGroup(r.class_method) === "온라인·혼합").length;
  return [
    `**${scope}**의 강의 형태예요.`,
    `- 야간(18시 이후 시작): **${night.toLocaleString()}개** (${pct(night, k.total)}%)`,
    `- 원어강의(외국어 진행): **${native.toLocaleString()}개** (${pct(native, k.total)}%)`,
    `- 온라인·혼합 수업: **${online.toLocaleString()}개** (${pct(online, k.total)}%)`,
  ].join("\n");
}

const STOP = new Set(["강좌", "과목", "수업", "강의", "알려줘", "알려", "어떤", "무엇", "얼마나", "있나요", "있어요", "해줘", "주세요", "그리고", "에서", "대해", "관련", "정보", "교수", "교수님", "시간", "요일", "학점", "수강", "인원"]);

/** 질문에서 뽑은 키워드로 현재 범위 안의 강좌를 찾아 AI에게 근거로 넘긴다(과목명·교수명 질문 대응). */
function related(rows: Course[], message: string) {
  const tokens = [...new Set(message.split(/[\s,.?!·/()~'"‘’“”]+/).filter((t) => t.length >= 2 && !STOP.has(t)))];
  const variants = tokens.flatMap((t) => [t, t.length > 2 ? t.slice(0, -1) : "", t.length > 3 ? t.slice(0, -2) : ""]).filter((t) => t.length >= 2);
  if (!variants.length) return [];
  const hit = rows.filter((r) => variants.some((v) => r.course_name.includes(v) || r.professor.includes(v)));
  return hit.slice(0, 12).map(brief);
}

const brief = (c: Course) => ({
  name: c.course_name, professor: c.professor, type: c.course_type, credits: c.credits, dept: c.department,
  time: humanSlots(c) || "시간표 없음", room: roomsOf(c) || undefined, enrolled: c.enrolled, capacity: c.capacity, rate: A.rateOf(c),
});

/** 이수구분 × 학점 교차표. "3학점 전공핵심은 몇 개?" 같은 조합 질문에 답하기 위해 미리 센다. */
function typeByCredits(rows: Course[]) {
  const m: Record<string, Record<string, number>> = {};
  rows.forEach((r) => {
    const t = (m[r.course_type] ??= {});
    const k = `${r.credits}학점`;
    t[k] = (t[k] ?? 0) + 1;
  });
  return m;
}

/** AI 챗봇에 보낼 데이터: 집계 + 인기/여유 강좌 + 질문과 관련된 강좌. 범위 밖 데이터는 포함하지 않는다. */
export function chatContext(rows: Course[], scope: string, message: string) {
  const r = ranked(rows);
  return {
    ...A.statsForAI(rows, scope),
    popular: [...r].sort((a, b) => A.rateOf(b) - A.rateOf(a) || b.enrolled - a.enrolled).slice(0, 8).map(brief),
    roomy: [...r].sort((a, b) => A.rateOf(a) - A.rateOf(b)).slice(0, 8).map(brief),
    typeByCredits: typeByCredits(rows),
    nightCourses: rows.filter((c) => (A.sessions(c)[0]?.hour ?? 0) >= 18).length,
    nativeCourses: rows.filter((c) => c.native_lang === "Y").length,
    relatedCourses: related(rows, message),
  };
}
