"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchAllCourses } from "../lib/supabase";
import type { Course } from "../lib/types";
import { DAYS, hhmm, humanSlots, roomsOf, slotsOf, summarize, useTimetable, type Profile } from "../lib/timetable";

const TINTS = ["#d9e8e1", "#e6e6e1", "#cfdcd5", "#efefeb", "#c4d6cc", "#dcdcd6"]; // 단색 명도 차이 중심의 절제된 블록 색
const ROW = 44; // 1시간 높이(px)
const GRADES = ["1학년", "2학년", "3학년", "4학년", "기타"];
const TYPES = ["전공심화", "전공핵심", "전공기초", "기초교양", "핵심교양", "심화교양"];

/* ───────── 시간표 격자 ───────── */
function Grid({ picked, onRemove }: { picked: Course[]; onRemove?: (c: Course) => void }) {
  const all = picked.flatMap((c) => slotsOf(c));
  const startH = Math.min(9, ...all.map((s) => Math.floor(s.start / 60)));
  const endH = Math.max(18, ...all.map((s) => Math.ceil(s.end / 60)));
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
  const dayCount = all.some((s) => s.day === 6) ? 7 : all.some((s) => s.day === 5) ? 6 : 5;

  return (
    <div className="grid-tt" style={{ gridTemplateColumns: `44px repeat(${dayCount}, 1fr)` }}>
      <div />
      {DAYS.slice(0, dayCount).map((d) => <div key={d} className="gh">{d}</div>)}
      <div className="gtime">
        {hours.map((h) => <div key={h} style={{ height: ROW }}><span className="num">{h}</span></div>)}
      </div>
      {DAYS.slice(0, dayCount).map((d, di) => (
        <div key={d} className="gcol" style={{ height: hours.length * ROW }}>
          {hours.map((h) => <i key={h} style={{ top: (h - startH) * ROW }} />)}
          {picked.map((c, ci) =>
            slotsOf(c).filter((s) => s.day === di).map((s, k) => (
              <div key={`${c.seq}-${k}`} className="blk" title={`${c.course_name} · ${c.professor} · ${hhmm(s.start)}–${hhmm(s.end)}`}
                style={{ top: ((s.start - startH * 60) / 60) * ROW, height: ((s.end - s.start) / 60) * ROW - 1, background: TINTS[ci % TINTS.length] }}>
                <b>{c.course_name}</b>
                <span>{s.room}</span>
                {onRemove && <button aria-label={`${c.course_name} 빼기`} onClick={() => onRemove(c)}>×</button>}
              </div>
            ))
          )}
        </div>
      ))}
    </div>
  );
}

/* ───────── 한 장짜리 PDF 시트(화면 밖에서 렌더링 후 캡처) ───────── */
function Sheet({ picked, profile, forwardRef }: { picked: Course[]; profile: Profile; forwardRef: React.RefObject<HTMLDivElement | null> }) {
  const s = summarize(picked);
  const today = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
  const affiliation = [profile.college, profile.department].filter(Boolean).join(" ") || "미입력";
  return (
    <div className="sheet-pdf" ref={forwardRef} aria-hidden>
      <div className="sp-page">
        <div className="sp-head">
          <div><div className="sp-eyebrow">인천대학교 · 2026학년도 2학기</div><h1>{profile.name ? `${profile.name}의 시간표` : "나의 시간표"}</h1></div>
          <div className="sp-date">{today} 작성</div>
        </div>
        <table className="sp-profile"><tbody><tr>
          <th>이름</th><td>{profile.name || "미입력"}</td><th>소속</th><td>{affiliation}</td><th>학년</th><td>{profile.grade || "미입력"}</td>
        </tr></tbody></table>
        <div className="sp-kpis">
          <div><span>총 학점</span><b>{s.credits}</b></div>
          <div><span>신청 과목</span><b>{s.count}</b></div>
          <div><span>전공 학점</span><b>{s.major}</b></div>
          <div><span>교양 학점</span><b>{s.general}</b></div>
          <div><span>주당 수업시간</span><b>{s.weeklyHours}h</b></div>
          <div><span>공강 요일</span><b>{s.freeDays.length ? s.freeDays.join("·") : "없음"}</b></div>
        </div>
        <Grid picked={picked} />
      </div>
      <div className="sp-page">
        <div className="sp-head">
          <div><div className="sp-eyebrow">{profile.name || "나의 시간표"} · {affiliation} · {profile.grade || "학년 미입력"}</div><h1>수강 과목 목록</h1></div>
          <div className="sp-date">총 {s.credits}학점 · {s.count}과목</div>
        </div>
        <table className="sp-list">
          <thead><tr><th>No</th><th>학수번호</th><th>교과목명</th><th>이수구분</th><th>학점</th><th>담당교수</th><th>소속 학과</th><th>시간 · 강의실</th></tr></thead>
          <tbody>
            {picked.map((c, i) => (
              <tr key={c.seq}>
                <td>{i + 1}</td><td>{c.course_code}</td><td><b>{c.course_name}</b></td><td>{c.course_type}</td><td>{c.credits}</td>
                <td>{c.professor}</td><td>{c.department}</td><td>{humanSlots(c) || "시간표 없음"}{roomsOf(c) ? ` · ${roomsOf(c)}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="sp-foot">INU 교과목 대시보드에서 생성 · 이강민 · 실제 수강신청 전 학교 공식 시간표와 대조해 주세요.</div>
      </div>
    </div>
  );
}

/* ───────── 메인 ───────── */
export default function Timetable() {
  const [all, setAll] = useState<Course[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tt = useTimetable(all);
  const { picked, profile, setProfile, summary: sm } = tt;

  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [dept, setDept] = useState(""); // "college||department"
  const [limit, setLimit] = useState(30);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const [saving, setSaving] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => { setError(null); setAll(null); fetchAllCourses().then(setAll).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setLimit(30), [q, type, dept]);

  const say = useCallback((msg: string, undo?: () => void) => {
    setToast({ msg, undo });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 6000);
  }, []);

  const depts = useMemo(() => {
    const m = new Map<string, Set<string>>();
    (all ?? []).forEach((c) => m.set(c.college, (m.get(c.college) ?? new Set()).add(c.department)));
    return [...m].map(([college, set]) => ({ college, departments: [...set].sort((a, b) => a.localeCompare(b, "ko")) }))
      .sort((a, b) => a.college.localeCompare(b.college, "ko"));
  }, [all]);

  const list = useMemo(() => {
    const k = q.trim();
    return (all ?? []).filter((c) =>
      (!type || c.course_type === type) &&
      (!dept || `${c.college}||${c.department}` === dept) &&
      (!k || `${c.course_name}${c.professor}${c.course_code}${c.department}`.includes(k))
    ).sort((a, b) => a.course_name.localeCompare(b.course_name, "ko") || a.course_code.localeCompare(b.course_code));
  }, [all, q, type, dept]);

  const myDeptKey = profile.department ? `${profile.college}||${profile.department}` : "";

  function add(c: Course) {
    const r = tt.add(c);
    if (!r.ok && r.with) say(r.reason === "same" ? `‘${c.course_name}’은 이미 다른 분반을 담았어요. 먼저 빼고 담아 주세요.` : `‘${c.course_name}’은 ‘${r.with.course_name}’과 시간이 겹쳐서 담을 수 없어요.`);
    else say(`‘${c.course_name}’을 담았어요.`);
  }
  function remove(c: Course) {
    const before = tt.ids;
    tt.remove(c.seq);
    say(`‘${c.course_name}’을 뺐어요.`, () => tt.restore(before));
  }
  function clearAll() {
    const before = tt.ids;
    tt.clear();
    say("시간표를 비웠어요.", () => tt.restore(before));
  }

  async function savePdf() {
    if (!sheetRef.current || !picked.length) return;
    setSaving(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
      const m = 8, boxW = pw - m * 2, boxH = ph - m * 2;
      const pages = [...sheetRef.current.querySelectorAll<HTMLElement>(".sp-page")];
      for (let i = 0; i < pages.length; i++) {
        const canvas = await html2canvas(pages[i], { scale: 2, backgroundColor: "#ffffff", useCORS: true });
        if (i > 0) pdf.addPage();
        const fit = Math.min(boxW / canvas.width, boxH / canvas.height); // 한 쪽에 맞게 축소(확대는 하지 않음)
        if (i === 0 || canvas.height * (boxW / canvas.width) <= boxH) {
          const w = canvas.width * Math.min(fit, boxW / canvas.width), h = canvas.height * Math.min(fit, boxW / canvas.width);
          pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", m, m, w, h);
        } else {
          // 과목이 매우 많아 목록이 한 쪽을 넘으면 쪽 높이만큼 잘라 이어 붙인다
          const sliceH = Math.floor((boxH / boxW) * canvas.width);
          for (let y = 0, k = 0; y < canvas.height; y += sliceH, k++) {
            const h = Math.min(sliceH, canvas.height - y);
            const part = document.createElement("canvas");
            part.width = canvas.width; part.height = h;
            part.getContext("2d")!.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
            if (k > 0) pdf.addPage();
            pdf.addImage(part.toDataURL("image/jpeg", 0.95), "JPEG", m, m, boxW, (h / canvas.width) * boxW);
          }
        }
      }
      const who = (profile.name || profile.department || "시간표").replace(/[\\/:*?"<>|\s]/g, "_");
      pdf.save(`INU_시간표_2026-2_${who}.pdf`);
      say("PDF로 저장했어요. 다운로드 폴더를 확인해 보세요.");
    } catch (e) {
      say(`PDF를 만들지 못했어요. 잠시 후 다시 시도해 주세요. (${(e as Error).message})`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ttp">
      <header className="topbar">
        <Link href="/" className="linkbtn">← 대시보드로</Link>
        <div className="tt-title"><b>시간표 만들기</b><span>2026학년도 2학기</span></div>
        <button className="cta" disabled={!picked.length || saving} onClick={savePdf}>{saving ? "PDF 만드는 중…" : "PDF로 저장"}</button>
      </header>

      <div className="tt-page">
        {error && (
          <div className="errbox">
            <h3>강좌 데이터를 불러오지 못했어요</h3>
            <p>데이터베이스(Supabase)에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요. ({error})</p>
            <button className="cta" onClick={load}>다시 불러오기</button>
          </div>
        )}

        {/* 프로필: PDF 상단에 그대로 들어간다 */}
        <section className="tt-profile">
          <label>이름<input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="이강민" /></label>
          <label>소속 학과
            <select value={profile.department ? `${profile.college}||${profile.department}` : ""}
              onChange={(e) => { const [college = "", department = ""] = e.target.value.split("||"); setProfile({ ...profile, college, department }); }}>
              <option value="">선택 안 함</option>
              {depts.map((g) => <optgroup key={g.college} label={g.college}>{g.departments.map((d) => <option key={d} value={`${g.college}||${d}`}>{d}</option>)}</optgroup>)}
            </select>
          </label>
          <label>학년
            <select value={profile.grade} onChange={(e) => setProfile({ ...profile, grade: e.target.value })}>
              <option value="">선택 안 함</option>{GRADES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
        </section>

        <div className="tt-cols">
          {/* 왼쪽: 과목 찾기 */}
          <section className="tt-pick">
            <h2>과목 담기</h2>
            <input className="tt-search" aria-label="과목 검색" placeholder="교과목명, 교수, 학수번호로 검색" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="tt-filters">
              <select aria-label="이수구분" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">이수구분 전체</option>{TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
              <select aria-label="학과" value={dept} onChange={(e) => setDept(e.target.value)}>
                <option value="">학과 전체</option>
                {depts.map((g) => <optgroup key={g.college} label={g.college}>{g.departments.map((d) => <option key={d} value={`${g.college}||${d}`}>{d}</option>)}</optgroup>)}
              </select>
            </div>
            {myDeptKey && dept !== myDeptKey && <button className="chip" onClick={() => setDept(myDeptKey)}>내 학과({profile.department})만 보기</button>}
            <div className="tt-count num">{all ? `${list.length.toLocaleString()}개 강좌` : "불러오는 중"}</div>

            {!all && !error && <div aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 64, marginBottom: 8 }} />)}</div>}
            {all && list.length === 0 && (
              <div className="empty"><h3>조건에 맞는 강좌가 없어요</h3><p>검색어나 필터를 바꿔 보세요.</p>
                <button className="ghost" onClick={() => { setQ(""); setType(""); setDept(""); }}>조건 초기화</button></div>
            )}
            <ul className="tt-list">
              {list.slice(0, limit).map((c) => {
                const mine = tt.has(c.seq);
                const hit = !mine ? tt.conflictOf(c) : undefined;
                return (
                  <li key={c.seq} className={mine ? "picked" : ""}>
                    <div>
                      <b>{c.course_name}</b>
                      <span className="sub2">{c.course_type} · {c.credits}학점 · {c.professor}</span>
                      <span className="sub2">{c.department} · {c.course_code}</span>
                      <span className="sub2">{humanSlots(c) || "시간표 없음"}{roomsOf(c) ? ` · ${roomsOf(c)}` : ""}</span>
                      {hit && <span className="warn">{hit.reason === "same" ? "같은 과목의 다른 분반을 이미 담았어요" : `‘${hit.course.course_name}’과 시간이 겹쳐요`}</span>}
                    </div>
                    {mine
                      ? <button className="ghost sm" onClick={() => remove(c)}>빼기</button>
                      : <button className="cta sm" disabled={!!hit} onClick={() => add(c)}>담기</button>}
                  </li>
                );
              })}
            </ul>
            {all && list.length > limit && <button className="ghost" style={{ width: "100%" }} onClick={() => setLimit(limit + 30)}>더 보기 ({(list.length - limit).toLocaleString()}개 남음)</button>}
          </section>

          {/* 오른쪽: 시간표 + 요약 */}
          <section className="tt-main">
            <div className="tt-kpis">
              <div><span>총 학점</span><strong className="num">{sm.credits}</strong></div>
              <div><span>신청 과목</span><strong className="num">{sm.count}</strong></div>
              <div><span>전공 / 교양 학점</span><strong className="num">{sm.major} / {sm.general}</strong></div>
              <div><span>주당 수업시간</span><strong className="num">{sm.weeklyHours}h</strong></div>
            </div>

            {picked.length === 0 ? (
              <div className="empty tt-empty">
                <h3>아직 담은 과목이 없어요</h3>
                <p>왼쪽에서 과목을 찾아 ‘담기’를 누르면 시간표에 바로 그려져요. 시간이 겹치는 과목은 담기지 않도록 막아드려요.</p>
                <div className="chips">
                  {profile.department && <button className="ghost" onClick={() => setDept(myDeptKey)}>내 학과 과목 보기</button>}
                  <button className="ghost" onClick={() => setType("기초교양")}>기초교양 보기</button>
                  <button className="ghost" onClick={() => setType("전공핵심")}>전공핵심 보기</button>
                </div>
              </div>
            ) : (
              <>
                <Grid picked={picked} onRemove={remove} />
                <div className="tt-facts">
                  <div><span>공강 요일</span><b>{sm.freeDays.length ? sm.freeDays.join(" · ") : "없음"}</b></div>
                  <div><span>수업 시간대</span><b className="num">{sm.earliest !== null ? `${hhmm(sm.earliest)} – ${hhmm(sm.latest!)}` : "-"}</b></div>
                  <div><span>이수구분별 학점</span><b>{sm.byType.map((t) => `${t.name} ${t.credits}`).join(" · ") || "-"}</b></div>
                </div>
                {sm.unscheduled.length > 0 && (
                  <p className="tt-note">시간표가 정해지지 않은 과목: {sm.unscheduled.map((c) => c.course_name).join(", ")} (학점에는 포함돼요)</p>
                )}
                <div className="scroll">
                  <table className="tbl">
                    <thead><tr><th>과목</th><th>이수구분</th><th className="r">학점</th><th>담당교수</th><th>소속 학과</th><th>시간 · 강의실</th><th /></tr></thead>
                    <tbody>
                      {picked.map((c) => (
                        <tr key={c.seq}>
                          <td><b>{c.course_name}</b><span className="sub2 num">{c.course_code}</span></td>
                          <td>{c.course_type}</td><td className="r num">{c.credits}</td><td>{c.professor}</td><td>{c.department}</td>
                          <td><span className="sub2">{humanSlots(c) || "시간표 없음"}{roomsOf(c) ? ` · ${roomsOf(c)}` : ""}</span></td>
                          <td><button className="linkbtn" onClick={() => remove(c)}>빼기</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="tt-actions">
                  <button className="cta" disabled={saving} onClick={savePdf}>{saving ? "PDF 만드는 중…" : "PDF로 저장"}</button>
                  <button className="ghost" onClick={clearAll}>전체 비우기</button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {picked.length > 0 && <Sheet picked={picked} profile={profile} forwardRef={sheetRef} />}

      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && <button onClick={() => { toast.undo?.(); setToast(null); }}>되돌리기</button>}
        </div>
      )}
    </div>
  );
}
