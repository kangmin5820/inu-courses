import type { Course } from "./types";

export interface Kpi {
  total: number;
  enrolled: number;
  avgRate: number; // 강좌별 수강율(수강/정원)의 평균, %
  nativeRate: number; // 원어강의 비율, %
}

export interface Slice {
  name: string;
  value: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function kpis(rows: Course[]): Kpi {
  const total = rows.length;
  const rates = rows.filter((r) => r.capacity > 0).map((r) => (r.enrolled / r.capacity) * 100);
  return {
    total,
    enrolled: sum(rows.map((r) => r.enrolled)),
    avgRate: rates.length ? round1(sum(rates) / rates.length) : 0,
    nativeRate: total ? round1((rows.filter((r) => r.native_lang === "Y").length / total) * 100) : 0,
  };
}

function countBy(rows: Course[], key: (r: Course) => string): Slice[] {
  const m = new Map<string, number>();
  rows.forEach((r) => m.set(key(r), (m.get(key(r)) ?? 0) + 1));
  return [...m].map(([name, value]) => ({ name, value }));
}

export const byCourseType = (rows: Course[]) =>
  countBy(rows, (r) => r.course_type).sort((a, b) => b.value - a.value);

export function avgEnrolledByType(rows: Course[]): Slice[] {
  const m = new Map<string, number[]>();
  rows.forEach((r) => m.set(r.course_type, [...(m.get(r.course_type) ?? []), r.enrolled]));
  return [...m]
    .map(([name, xs]) => ({ name, value: round1(sum(xs) / xs.length) }))
    .sort((a, b) => b.value - a.value);
}

/** 수업방법: 원본 값을 6개 묶음으로 정리한다. */
export function methodGroup(m: string): string {
  if (m === "강의(이론)") return "강의(이론)";
  if (m === "이론실험실습") return "이론+실험실습";
  if (m.includes("실험실습") || m.includes("실기")) return "실험·실습·실기";
  if (m.includes("온라인") || /e-Learning|MOOC|OCU|사이버/.test(m)) return "온라인·혼합";
  return "기타";
}
export const byMethod = (rows: Course[]) =>
  countBy(rows, (r) => methodGroup(r.class_method)).sort((a, b) => b.value - a.value);

export const byCredits = (rows: Course[]) =>
  countBy(rows, (r) => (r.credits >= 1 && r.credits <= 3 ? `${r.credits}학점` : "기타"))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));

export function topProfessors(rows: Course[], n = 8): Slice[] {
  return countBy(rows, (r) => r.professor)
    .sort((a, b) => b.value - a.value)
    .slice(0, n);
}
export const professorCount = (rows: Course[]) => new Set(rows.map((r) => r.professor)).size;

const DAYS = ["월", "화", "수", "목", "금", "토", "일"];

/** time_text 예: "[15-119:수(10:30~11:45),목(10:30~11:45)]" → 요일·시작시각 추출 */
export function sessions(r: Course): { day: string; hour: number }[] {
  if (!r.time_text) return [];
  const out: { day: string; hour: number }[] = [];
  for (const m of r.time_text.matchAll(/([월화수목금토일])\((\d{2}):\d{2}~/g)) {
    out.push({ day: m[1], hour: Number(m[2]) });
  }
  return out;
}

export function byDay(rows: Course[]): Slice[] {
  const m = new Map<string, number>(DAYS.map((d) => [d, 0]));
  rows.forEach((r) => {
    new Set(sessions(r).map((s) => s.day)).forEach((d) => m.set(d, (m.get(d) ?? 0) + 1));
  });
  return DAYS.filter((d) => (m.get(d) ?? 0) > 0).map((d) => ({ name: d, value: m.get(d)! }));
}

export function byStartHour(rows: Course[]): Slice[] {
  const m = new Map<number, number>();
  rows.forEach((r) => {
    const s = sessions(r);
    if (s.length) m.set(s[0].hour, (m.get(s[0].hour) ?? 0) + 1);
  });
  return [...m]
    .sort((a, b) => a[0] - b[0])
    .map(([h, value]) => ({ name: h >= 18 ? `${h}시(야간)` : `${h}시`, value }));
}

export interface CollegeRow {
  college: string;
  courses: number;
  enrolled: number;
  avgRate: number;
}
export function collegeTable(rows: Course[], n = 10): CollegeRow[] {
  const m = new Map<string, Course[]>();
  rows.forEach((r) => m.set(r.college, [...(m.get(r.college) ?? []), r]));
  return [...m]
    .map(([college, rs]) => {
      const k = kpis(rs);
      return { college, courses: rs.length, enrolled: k.enrolled, avgRate: k.avgRate };
    })
    .sort((a, b) => b.courses - a.courses)
    .slice(0, n);
}

export interface Tree {
  college: string;
  count: number;
  departments: { name: string; count: number }[];
}

/** 예시 대시보드의 사이드 메뉴 순서. 목록에 없는 대학은 뒤에 붙는다. */
export const COLLEGE_ORDER = [
  "교양", "인문대학", "자연과학대학", "사회과학대학", "글로벌정경대학", "공과대학", "정보기술대학",
  "경영대학", "예술체육대학", "사범대학", "도시과학대학", "생명과학기술대학", "융합자유전공대학",
  "단과대구분없음(법학)", "단과대구분없음",
];
const latinFirst = (n: string) => (/^[A-Za-z]/.test(n) ? 0 : 1);
const orderOf = (c: string) => { const i = COLLEGE_ORDER.indexOf(c); return i < 0 ? 999 : i; };

export function buildTree(rows: Course[]): Tree[] {
  const m = new Map<string, Map<string, number>>();
  rows.forEach((r) => {
    const d = m.get(r.college) ?? new Map<string, number>();
    d.set(r.department, (d.get(r.department) ?? 0) + 1);
    m.set(r.college, d);
  });
  return [...m]
    .map(([college, d]) => ({
      college,
      count: sum([...d.values()]),
      departments: [...d].map(([name, count]) => ({ name, count })).sort((a, b) => latinFirst(a.name) - latinFirst(b.name) || a.name.localeCompare(b.name, "ko")),
    }))
    .sort((a, b) => orderOf(a.college) - orderOf(b.college) || a.college.localeCompare(b.college, "ko"));
}

export interface DeptRow { department: string; courses: number; enrolled: number; avgRate: number }
export function deptTable(rows: Course[]): DeptRow[] {
  const m = new Map<string, Course[]>();
  rows.forEach((r) => m.set(r.department, [...(m.get(r.department) ?? []), r]));
  return [...m]
    .map(([department, rs]) => { const k = kpis(rs); return { department, courses: rs.length, enrolled: k.enrolled, avgRate: k.avgRate }; })
    .sort((a, b) => b.courses - a.courses);
}

export const rateOf = (r: Course) => (r.capacity > 0 ? Math.round((r.enrolled / r.capacity) * 1000) / 10 : 0);

/** Gemini에 보낼 요약 통계(원본 행 전체가 아니라 집계값만 전달). */
export function statsForAI(rows: Course[], scope: string) {
  const k = kpis(rows);
  return {
    scope,
    kpi: k,
    courseType: byCourseType(rows),
    avgEnrolledByType: avgEnrolledByType(rows),
    method: byMethod(rows),
    credits: byCredits(rows),
    topProfessors: topProfessors(rows, 8),
    professorCount: professorCount(rows),
    byDay: byDay(rows),
    byStartHour: byStartHour(rows),
    colleges: collegeTable(rows, 15),
    departments: deptTable(rows).slice(0, 15),
    fullCourses: rows.filter((r) => r.capacity > 0 && r.enrolled >= r.capacity).length,
    lowCourses: rows.filter((r) => r.capacity > 0 && r.enrolled / r.capacity < 0.5).length,
    topEnrolled: [...rows].sort((a, b) => b.enrolled - a.enrolled).slice(0, 5)
      .map((r) => ({ name: r.course_name, professor: r.professor, enrolled: r.enrolled, capacity: r.capacity })),
  };
}

/** AI 강의 분석: 외부 API 없이, 현재 필터 결과에서 규칙 기반으로 핵심 통찰을 문장으로 만든다. */
export function insights(rows: Course[], scope: string): string[] {
  if (!rows.length) return ["분석할 강좌가 없습니다."];
  const k = kpis(rows);
  const out: string[] = [];
  const t = byCourseType(rows)[0];
  out.push(`${scope}에는 총 ${k.total.toLocaleString()}개 강좌가 개설되어 있고, 가장 많은 이수구분은 '${t.name}'(${t.value}개, ${Math.round((t.value / k.total) * 100)}%)입니다.`);
  const full = rows.filter((r) => r.capacity > 0 && r.enrolled >= r.capacity).length;
  const low = rows.filter((r) => r.capacity > 0 && r.enrolled / r.capacity < 0.5).length;
  out.push(`정원이 가득 찬 강좌는 ${full}개(${Math.round((full / k.total) * 100)}%), 수강율 50% 미만 강좌는 ${low}개입니다. 평균 수강율은 ${k.avgRate}%입니다.`);
  const days = byDay(rows).sort((a, b) => b.value - a.value);
  if (days.length) out.push(`요일별로는 ${days[0].name}요일(${days[0].value}개)에 강좌가 가장 많이 몰려 있고, ${days[days.length - 1].name}요일(${days[days.length - 1].value}개)이 가장 적습니다.`);
  const hours = byStartHour(rows).sort((a, b) => b.value - a.value);
  if (hours.length) out.push(`수업 시작 시각은 ${hours[0].name}에 가장 많습니다(${hours[0].value}개).`);
  const night = rows.filter((r) => sessions(r)[0]?.hour >= 18).length;
  if (night) out.push(`야간(18시 이후) 시작 강좌는 ${night}개입니다.`);
  out.push(`원어(외국어) 강의는 ${k.nativeRate}%이며, 담당 교수는 ${professorCount(rows)}명입니다.`);
  const big = [...rows].sort((a, b) => b.enrolled - a.enrolled)[0];
  out.push(`수강인원이 가장 많은 강좌는 '${big.course_name}'(${big.professor}, ${big.enrolled}명)입니다.`);
  return out;
}
