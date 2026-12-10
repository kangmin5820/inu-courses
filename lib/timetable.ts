"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Course } from "./types";

export const DAYS = ["월", "화", "수", "목", "금", "토", "일"] as const;
const KEY = "inu-timetable-2026-2";

export interface Slot { day: number; start: number; end: number; room: string } // start/end: 자정부터의 분
export interface Profile { name: string; college: string; department: string; grade: string }

const GROUP = /\[([^\]:]+):([^\]]+)\]/g;
const DAY = /([월화수목금토일])((?:\(\d{2}:\d{2}~\d{2}:\d{2}\))+)/g;
const RANGE = /\((\d{2}):(\d{2})~(\d{2}):(\d{2})\)/g;
const cache = new WeakMap<Course, Slot[]>();

/**
 * time_text 예) "[15-119:월(15:00~16:15)] [15-503:목(15:00~16:15)]"
 *             "[15-503:화(14:00~14:50)(15:00~15:50)(16:00~16:50)]"
 * 같은 요일에서 쉬는 시간(20분 이하)만 떨어진 구간은 한 블록으로 합친다.
 */
export function slotsOf(c: Course): Slot[] {
  const hit = cache.get(c);
  if (hit) return hit;
  const out: Slot[] = [];
  if (c.time_text) {
    for (const g of c.time_text.matchAll(GROUP)) {
      const room = g[1].trim();
      for (const d of g[2].matchAll(DAY)) {
        const day = DAYS.indexOf(d[1] as (typeof DAYS)[number]);
        const parts = [...d[2].matchAll(RANGE)].map((m) => ({ s: +m[1] * 60 + +m[2], e: +m[3] * 60 + +m[4] }));
        parts.sort((a, b) => a.s - b.s);
        let cur: { s: number; e: number } | null = null;
        for (const p of parts) {
          if (cur && p.s - cur.e <= 20) cur.e = Math.max(cur.e, p.e);
          else { if (cur) out.push({ day, start: cur.s, end: cur.e, room }); cur = { ...p }; }
        }
        if (cur) out.push({ day, start: cur.s, end: cur.e, room });
      }
    }
  }
  cache.set(c, out);
  return out;
}

/** 학수번호 끝 3자리는 분반 번호다. 앞부분이 같으면 같은 과목의 다른 분반. */
export const sameSubject = (a: Course, b: Course) =>
  a.course_code.length > 3 && a.course_code.slice(0, -3) === b.course_code.slice(0, -3);

export const overlaps = (a: Course, b: Course) =>
  slotsOf(a).some((x) => slotsOf(b).some((y) => x.day === y.day && x.start < y.end && y.start < x.end));

export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const humanSlots = (c: Course) =>
  slotsOf(c).map((s) => `${DAYS[s.day]} ${hhmm(s.start)}–${hhmm(s.end)}`).join(" · ");
export const roomsOf = (c: Course) => [...new Set(slotsOf(c).map((s) => s.room))].join(", ");

export const isMajor = (t: string) => t.startsWith("전공");

export interface Summary {
  count: number;
  credits: number;
  major: number;
  general: number;
  byType: { name: string; credits: number }[];
  weeklyHours: number;
  days: { name: string; count: number }[];
  freeDays: string[];
  earliest: number | null;
  latest: number | null;
  unscheduled: Course[];
}

export function summarize(picked: Course[]): Summary {
  const byType = new Map<string, number>();
  const dayCount = new Map<number, number>();
  let mins = 0, earliest: number | null = null, latest: number | null = null;
  picked.forEach((c) => {
    byType.set(c.course_type, (byType.get(c.course_type) ?? 0) + c.credits);
    slotsOf(c).forEach((s) => {
      mins += s.end - s.start;
      dayCount.set(s.day, (dayCount.get(s.day) ?? 0) + 1);
      earliest = earliest === null ? s.start : Math.min(earliest, s.start);
      latest = latest === null ? s.end : Math.max(latest, s.end);
    });
  });
  const credits = picked.reduce((n, c) => n + c.credits, 0);
  const major = picked.filter((c) => isMajor(c.course_type)).reduce((n, c) => n + c.credits, 0);
  return {
    count: picked.length,
    credits,
    major,
    general: credits - major,
    byType: [...byType].map(([name, c]) => ({ name, credits: c })).sort((a, b) => b.credits - a.credits),
    weeklyHours: Math.round((mins / 60) * 10) / 10,
    days: DAYS.slice(0, 6).map((name, i) => ({ name, count: dayCount.get(i) ?? 0 })),
    freeDays: DAYS.slice(0, 5).filter((_, i) => !dayCount.get(i)),
    earliest, latest,
    unscheduled: picked.filter((c) => slotsOf(c).length === 0),
  };
}

const EMPTY: Profile = { name: "", college: "", department: "", grade: "" };

/** 담은 과목과 프로필을 브라우저(localStorage)에 저장한다. 대시보드와 시간표 페이지가 같은 값을 쓴다. */
export function useTimetable(courses: Course[] | null) {
  const [ids, setIds] = useState<number[]>([]);
  const [profile, setProfile] = useState<Profile>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (s) { setIds(Array.isArray(s.ids) ? s.ids : []); setProfile({ ...EMPTY, ...(s.profile ?? {}) }); }
    } catch { /* 저장값이 깨져 있으면 새로 시작 */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify({ ids, profile })); }, [ids, profile, ready]);

  const byId = useMemo(() => new Map((courses ?? []).map((c) => [c.seq, c])), [courses]);
  const picked = useMemo(() => ids.map((i) => byId.get(i)).filter((c): c is Course => !!c), [ids, byId]);
  const has = useCallback((seq: number) => ids.includes(seq), [ids]);
  const conflictOf = useCallback((c: Course): { course: Course; reason: "time" | "same" } | undefined => {
    for (const p of picked) {
      if (p.seq === c.seq) continue;
      if (sameSubject(c, p)) return { course: p, reason: "same" };
      if (overlaps(c, p)) return { course: p, reason: "time" };
    }
  }, [picked]);

  const add = useCallback((c: Course): { ok: boolean; with?: Course; reason?: "time" | "same" } => {
    if (ids.includes(c.seq)) return { ok: true };
    const x = conflictOf(c);
    if (x) return { ok: false, with: x.course, reason: x.reason };
    setIds((a) => [...a, c.seq]);
    return { ok: true };
  }, [ids, conflictOf]);
  const remove = useCallback((seq: number) => setIds((a) => a.filter((i) => i !== seq)), []);
  const clear = useCallback(() => setIds([]), []);
  const restore = useCallback((list: number[]) => setIds(list), []);

  return { ids, picked, profile, setProfile, ready, has, conflictOf, add, remove, clear, restore, summary: useMemo(() => summarize(picked), [picked]) };
}
