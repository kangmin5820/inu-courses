"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import {
  Bar, BarChart, Cell, LabelList, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { fetchAllCourses } from "../lib/supabase";
import type { Course } from "../lib/types";
import * as A from "../lib/analytics";
import { useTimetable } from "../lib/timetable";

const ACCENT = "#0e5a43";
const INK = "#111111";
const MUTE = "#5a5a5a";
const SOFT = "#b8b8b2";
const LINE = "#e2e2de";
const SHADES = [ACCENT, INK, "#6b6b66", SOFT, "#d6d6d1"]; // 도넛: 포인트 1 + 단색 명도 차이

type Sel = { college: string | null; department: string | null };
const fmt = (v: unknown) => Number(v).toLocaleString();

/* ───────── 차트 ───────── */
const tip = {
  contentStyle: { border: `1px solid ${INK}`, borderRadius: 0, boxShadow: "none", background: "#fff", fontSize: 13, padding: "8px 12px" },
  cursor: { fill: "rgba(17,17,17,.05)" },
  separator: " ",
};

/** 가장 큰 값만 포인트 컬러, 나머지는 옅은 회색. 값은 막대 끝에 직접 표기한다. */
function BarH({ data, unit = "" }: { data: A.Slice[]; unit?: string }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <ResponsiveContainer width="100%" height={data.length * 38 + 12}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 56, top: 0, bottom: 0 }} barCategoryGap={8}>
        <XAxis type="number" hide domain={[0, "dataMax"]} />
        <YAxis type="category" dataKey="name" width={112} tickLine={false} axisLine={false} tick={{ fontSize: 13, fill: INK }} interval={0} />
        <Tooltip {...tip} formatter={(v) => [`${fmt(v)}${unit}`, ""]} />
        <Bar dataKey="value" barSize={18} isAnimationActive={false}>
          {data.map((d, i) => <Cell key={i} fill={d.value === max ? ACCENT : SOFT} />)}
          <LabelList dataKey="value" position="right" formatter={(v: unknown) => `${fmt(v)}${unit}`} style={{ fontSize: 13, fill: INK, fontWeight: 700 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function BarV({ data, unit = "" }: { data: A.Slice[]; unit?: string }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data} margin={{ top: 24, right: 8, left: 8, bottom: 0 }}>
        <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: LINE }} tick={{ fontSize: 13, fill: INK }} interval={0} />
        <YAxis hide domain={[0, "dataMax"]} />
        <Tooltip {...tip} formatter={(v) => [`${fmt(v)}${unit}`, ""]} />
        <Bar dataKey="value" maxBarSize={44} isAnimationActive={false}>
          {data.map((d, i) => <Cell key={i} fill={d.value === max ? ACCENT : SOFT} />)}
          <LabelList dataKey="value" position="top" formatter={(v: unknown) => fmt(v)} style={{ fontSize: 13, fill: INK, fontWeight: 700 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** 시간 흐름: 선 그래프. 최댓값 지점만 포인트 컬러로 표시한다. */
function Trend({ data }: { data: A.Slice[] }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 28, right: 24, left: 24, bottom: 0 }}>
        <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: LINE }} tick={{ fontSize: 12, fill: INK }} interval={0} />
        <YAxis hide domain={[0, "dataMax"]} />
        <Tooltip {...tip} formatter={(v) => [`${fmt(v)}개`, ""]} cursor={{ stroke: INK, strokeWidth: 1 }} />
        <Line type="linear" dataKey="value" stroke={INK} strokeWidth={2} isAnimationActive={false}
          dot={(p: { cx?: number; cy?: number; payload?: A.Slice; index?: number }) => (
            <circle key={p.index} cx={p.cx} cy={p.cy} r={p.payload?.value === max ? 6 : 3.5} fill={p.payload?.value === max ? ACCENT : INK} />
          )}>
          <LabelList dataKey="value" position="top" offset={12} formatter={(v: unknown) => fmt(v)} style={{ fontSize: 12, fill: INK, fontWeight: 700 }} />
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}

/** 비중(4개 이하): 도넛 + 오른쪽에 값을 직접 표기 */
function Share({ data }: { data: A.Slice[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const sorted = [...data].sort((a, b) => b.value - a.value);
  return (
    <div className="donut-row">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie data={sorted} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={0} stroke="#f7f7f5" strokeWidth={2} isAnimationActive={false}>
            {sorted.map((_, i) => <Cell key={i} fill={SHADES[i % SHADES.length]} />)}
          </Pie>
          <Tooltip {...tip} formatter={(v, n) => [`${fmt(v)}개`, String(n)]} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="dlist">
        {sorted.map((d, i) => (
          <li key={d.name}>
            <i style={{ background: SHADES[i % SHADES.length] }} />
            <span>{d.name}</span>
            <b className="num">{fmt(d.value)}개</b>
            <em className="num">{total ? Math.round((d.value / total) * 1000) / 10 : 0}%</em>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Cell2({ title, sub, children, wide }: { title: string; sub?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <section className={`cell${wide ? " wide" : ""}`}>
      <h3>{title}</h3>
      {sub && <p>{sub}</p>}
      {children}
    </section>
  );
}

function Section({ no, id, title, children }: { no: string; id: string; title: string; children: React.ReactNode }) {
  return (
    <section className="sec" id={id}>
      <div className="sec-head"><span className="num">{no}</span><h2>{title}</h2></div>
      {children}
    </section>
  );
}

/* ───────── 상세 강좌 표 ───────── */
type SortKey = "course_name" | "professor" | "credits" | "capacity" | "enrolled" | "rate";
const PAGE = 15;

type TT = ReturnType<typeof useTimetable>;
function DetailTable({ rows, tt }: { rows: Course[]; tt: TT }) {
  const [note, setNote] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "enrolled", dir: -1 });
  const [page, setPage] = useState(0);

  const list = useMemo(() => {
    const k = q.trim();
    const f = k ? rows.filter((r) => `${r.course_name}${r.professor}${r.course_code}${r.department}`.includes(k)) : rows;
    const val = (r: Course) => (sort.k === "rate" ? A.rateOf(r) : r[sort.k]);
    return [...f].sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === "string" ? x.localeCompare(y as string, "ko") : (x as number) - (y as number)) * sort.dir;
    });
  }, [rows, q, sort]);

  useEffect(() => setPage(0), [rows, q]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const th = (k: SortKey, label: string, right = false) => (
    <th className={`sortable${right ? " r" : ""}`} onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : -1 }))}>
      {label}{sort.k === k ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
    </th>
  );

  return (
    <>
      {note && <p className="tt-note" role="status" style={{ margin: "0 0 10px" }}>{note} <Link href="/timetable" className="linkbtn">시간표 보기</Link></p>}
      <div className="toolbar">
        <input aria-label="강좌 검색" placeholder="교과목명, 담당교수, 학수번호, 학과로 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="num">{list.length.toLocaleString()}개 강좌</span>
      </div>
      {list.length === 0 ? (
        <div className="empty">
          <h3>일치하는 강좌가 없어요</h3>
          <p>‘{q}’에 해당하는 강좌를 찾지 못했어요. 철자를 확인하거나 검색어를 지우고 다시 살펴보세요.</p>
          <button className="ghost" onClick={() => setQ("")}>검색어 지우기</button>
        </div>
      ) : (
        <div className="scroll">
          <table className="tbl">
            <thead>
              <tr>
                <th>학과(부)</th><th>이수구분</th>{th("course_name", "교과목명")}{th("professor", "담당교수")}
                {th("credits", "학점", true)}<th>시간표</th>{th("capacity", "정원", true)}{th("enrolled", "수강", true)}{th("rate", "수강율", true)}<th>시간표</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(page * PAGE, page * PAGE + PAGE).map((r) => {
                const rate = A.rateOf(r);
                return (
                  <tr key={r.seq}>
                    <td>{r.department}</td>
                    <td>{r.course_type}</td>
                    <td><b>{r.course_name}</b><span className="sub2 num">{r.course_code}</span></td>
                    <td>{r.professor}</td>
                    <td className="r num">{r.credits}</td>
                    <td><span className="sub2" style={{ maxWidth: 200 }}>{r.period_text ?? "시간표 없음"}</span></td>
                    <td className="r num">{r.capacity}</td>
                    <td className="r num">{r.enrolled}</td>
                    <td className={`r num${rate >= 100 ? " hi" : ""}`}>{rate}%<div className="bar"><i style={{ width: `${Math.min(rate, 100)}%` }} /></div></td>
                    <td>
                      {tt.has(r.seq)
                        ? <button className="linkbtn" onClick={() => { tt.remove(r.seq); setNote(null); }}>담음 · 빼기</button>
                        : <button className="linkbtn" onClick={() => { const x = tt.add(r); setNote(x.ok ? `‘${r.course_name}’을 내 시간표에 담았어요.` : (x.reason === "same" ? `‘${r.course_name}’은 이미 다른 분반을 담았어요.` : `‘${r.course_name}’은 ‘${x.with?.course_name}’과 시간이 겹쳐서 담을 수 없어요.`)); }}>담기</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="pager">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>이전</button>
        <span className="num">{page + 1} / {pages}</span>
        <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>다음</button>
      </div>
    </>
  );
}

/* ───────── AI 분석 보고서(md) ───────── */
/**
 * CommonMark는 "**강조**한글", "수강률 ** 87.8%**"처럼 ** 주변 공백·글자 조합에서 강조를 인식하지 못한다.
 * 줄 단위로 ** 기호 개수가 짝수일 때만 강조 구간을 다시 조립해 화면 표시용으로 보정한다(다운로드 파일은 원문 유지).
 */
const isWord = (c?: string) => !!c && /[가-힣A-Za-z0-9]/.test(c);
function fixBold(md: string): string {
  return md
    .split("\n")
    .map((line) => {
      const parts = line.split("**");
      if (parts.length < 3 || parts.length % 2 === 0) return line;
      let out = parts[0];
      for (let i = 1; i < parts.length; i += 2) {
        const before = out.slice(-1);
        const after = parts[i + 1]?.[0];
        out += `${isWord(before) ? " " : ""}**${parts[i].trim()}**${isWord(after) ? " " : ""}${parts[i + 1] ?? ""}`;
      }
      return out;
    })
    .join("\n");
}

function buildReportMd(scope: string, ai: string, model: string, rows: Course[]) {
  const k = A.kpis(rows);
  const stamp = new Date().toLocaleString("ko-KR");
  const table = (hdr: string[], body: (string | number)[][]) =>
    `| ${hdr.join(" | ")} |\n| ${hdr.map(() => "---").join(" | ")} |\n${body.map((r) => `| ${r.join(" | ")} |`).join("\n")}`;
  return `${ai.trim()}

---

## 부록. 집계 통계

- 분석 범위: ${scope} (2026학년도 2학기)
- 총 강좌 수 ${k.total.toLocaleString()}개 / 총 수강인원 ${k.enrolled.toLocaleString()}명 / 평균 수강율 ${k.avgRate}% / 원어강의 ${k.nativeRate}%

${table(["이수구분", "강좌 수"], A.byCourseType(rows).map((s) => [s.name, s.value]))}

${table(["대학(원)", "강좌 수", "수강인원", "평균 수강율"], A.collegeTable(rows).map((c) => [c.college, c.courses, c.enrolled, `${c.avgRate}%`]))}

_생성: ${stamp} · 모델: ${model} · 데이터: Supabase 교과목 테이블_
`;
}

/* ───────── 메인 ───────── */
export default function Dashboard() {
  const [all, setAll] = useState<Course[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<Sel>({ college: null, department: null });
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState(false);
  const [ai, setAi] = useState<{ open: boolean; loading: boolean; md: string; error: string | null; scope: string; model: string }>({
    open: false, loading: false, md: "", error: null, scope: "", model: "",
  });

  const tt = useTimetable(all);
  const load = useCallback(() => {
    setError(null); setAll(null);
    fetchAllCourses().then(setAll).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(
    () => (all ?? []).filter((r) => (!sel.college || r.college === sel.college) && (!sel.department || r.department === sel.department)),
    [all, sel]
  );
  const tree = useMemo(() => (all ? A.buildTree(all) : []), [all]);
  const shown = useMemo(() => {
    const k = q.trim();
    if (!k) return tree;
    return tree
      .map((t) => (t.college.includes(k) ? t : { ...t, departments: t.departments.filter((d) => d.name.includes(k)) }))
      .filter((t) => t.college.includes(k) || t.departments.length);
  }, [tree, q]);

  const scope = sel.department ?? sel.college ?? "전체";
  const k = useMemo(() => A.kpis(rows), [rows]);
  const deptTotal = tree.reduce((n, t) => n + t.departments.length, 0);
  const deptRows = useMemo(() => A.deptTable(rows), [rows]);
  const choose = (s: Sel) => { setSel(s); setMenu(false); };

  async function runAi() {
    setAi({ open: true, loading: true, md: "", error: null, scope, model: "" });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stats: A.statsForAI(rows, scope) }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "분석에 실패했습니다.");
      setAi({ open: true, loading: false, md: buildReportMd(scope, j.markdown, j.model, rows), error: null, scope, model: j.model });
    } catch (e) {
      setAi((s) => ({ ...s, loading: false, error: (e as Error).message }));
    }
  }
  function downloadMd() {
    const blob = new Blob([ai.md], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `INU_강의분석_${ai.scope.replace(/[\\/:*?"<>|\s]/g, "_")}_2026-2.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const summaryRows = sel.college
    ? deptRows.map((d) => ({ n: d.department, c: d.courses, e: d.enrolled, r: d.avgRate }))
    : A.collegeTable(rows, 15).map((c) => ({ n: c.college, c: c.courses, e: c.enrolled, r: c.avgRate }));
  const maxC = Math.max(...summaryRows.map((x) => x.c), 1);

  return (
    <div className="shell">
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <aside className={`side${menu ? " open" : ""}`}>
        <div className="side-head">
          <div className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo" src="/inu.png" alt="인천대학교 로고" />
            <div><strong>인천대학교</strong><span>대학 및 학과(부) 탐색</span></div>
          </div>
          <input className="search" aria-label="대학 또는 학과 검색" placeholder="대학 또는 학과 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className={`all${!sel.college ? " on" : ""}`} onClick={() => choose({ college: null, department: null })}>
          <b>전체</b><span className="num" style={{ fontSize: 12, color: MUTE }}>ALL</span>
        </button>
        <div className="label">대학(원) 목록 ({tree.length})</div>
        <div className="tree">
          {all && shown.length === 0 && <div className="label">‘{q}’에 해당하는 대학·학과가 없어요.</div>}
          {shown.map((t) => (
            <div key={t.college}>
              <button className={`col${sel.college === t.college && !sel.department ? " on" : ""}`} onClick={() => choose({ college: t.college, department: null })}>
                {t.college}<b className="num">{t.departments.length}</b>
              </button>
              {t.departments.map((d) => (
                <button key={d.name} className={`dep${sel.department === d.name && sel.college === t.college ? " on" : ""}`} onClick={() => choose({ college: t.college, department: d.name })}>
                  {d.name}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="side-foot num">전체 {tree.length}개 대학 · {deptTotal}개 학과(부)</div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setMenu(true)}>대학·학과 선택</button>
          <nav className="topnav" aria-label="섹션 이동">
            <a href="#summary">요약</a><a href="#structure">구성</a><a href="#detail">상세 강좌</a><Link href="/timetable">시간표 만들기{tt.picked.length ? ` (${tt.picked.length})` : ""}</Link>
          </nav>
          <button className="cta" disabled={!all || !rows.length} onClick={runAi}>AI 강의 분석</button>
        </header>

        <div className="page">
          <nav className="crumb" aria-label="Breadcrumb">
            <button onClick={() => choose({ college: null, department: null })}>홈</button>
            <i>/</i>
            <button className={!sel.college ? "cur" : ""} onClick={() => choose({ college: null, department: null })}>전체 대시보드</button>
            {sel.college && (<><i>/</i><button className={!sel.department ? "cur" : ""} onClick={() => choose({ college: sel.college, department: null })}>{sel.college}</button></>)}
            {sel.department && (<><i>/</i><span className="cur">{sel.department}</span></>)}
          </nav>

          <div className="hero">
            <div className="eyebrow">2026학년도 2학기 · 종합강의시간표</div>
            <h1>인천대학교<br />교과목 대시보드</h1>
            <p>{scope}{all ? ` · ${k.total.toLocaleString()}개 강좌` : " · 불러오는 중"}. 왼쪽에서 대학이나 학과를 고르면 모든 수치가 그 범위로 바뀝니다.</p>
          </div>

          {error && (
            <div className="errbox">
              <h3>교과목 데이터를 불러오지 못했어요</h3>
              <p>데이터베이스(Supabase)에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요. ({error})</p>
              <button className="cta" onClick={load}>다시 불러오기</button>
            </div>
          )}

          {!all && !error && (
            <div aria-busy="true" aria-label="불러오는 중">
              <div className="skel-row"><div className="skel" /><div className="skel" /><div className="skel" /><div className="skel" /></div>
              <div className="skel skel-chart" />
            </div>
          )}

          {all && (
            <>
              <Section no="01" id="summary" title="요약">
                <div className="kpis">
                  <div className="kpi"><span>총 강좌 수</span><strong>{k.total.toLocaleString()}개</strong></div>
                  <div className="kpi"><span>총 수강인원</span><strong>{k.enrolled.toLocaleString()}명</strong></div>
                  <div className="kpi"><span>평균 수강율</span><strong>{k.avgRate}%</strong><small>강좌별 수강/정원의 평균</small></div>
                  <div className="kpi"><span>원어강의 비율</span><strong>{k.nativeRate}%</strong></div>
                </div>
              </Section>

              <Section no="02" id="structure" title="교과목 구성">
                <div className="cells">
                  <Cell2 title="이수구분별 강좌 수" sub="강좌가 많은 순서"><BarH data={A.byCourseType(rows)} unit="개" /></Cell2>
                  <Cell2 title="이수구분별 평균 수강인원" sub="강좌 하나당 평균, 많은 순서"><BarH data={A.avgEnrolledByType(rows)} unit="명" /></Cell2>
                  <Cell2 title="수업방법 유형 분포" sub="수업방법별 강좌 수"><BarH data={A.byMethod(rows)} unit="개" /></Cell2>
                  <Cell2 title="학점 구성 비율" sub="학점별 강좌 수와 비중"><Share data={A.byCredits(rows)} /></Cell2>
                </div>
              </Section>

              <Section no="03" id="schedule" title="교수와 시간표">
                <div className="cells">
                  <Cell2 title="담당 교수별 강좌 수 TOP 8" sub={`개설 강좌가 많은 교수진 · 전체 ${A.professorCount(rows)}명`}><BarH data={A.topProfessors(rows)} unit="개" /></Cell2>
                  <Cell2 title="요일별 강좌 분포" sub="시간표에 잡힌 요일 기준"><BarV data={A.byDay(rows)} unit="개" /></Cell2>
                  <Cell2 title="수업 시간대별 강좌 분포" sub="수업 시작 시각 기준 · 18시 이후는 야간" wide><Trend data={A.byStartHour(rows)} /></Cell2>
                </div>
              </Section>

              <Section no="04" id="summary-table" title={sel.college ? `${sel.college} 학과별 강좌 분석 요약` : "대학별 강좌 분석 요약"}>
                <div className="scroll">
                  <table className="tbl">
                    <thead><tr><th>{sel.college ? "학과(부)" : "대학(원)"}</th><th>강좌 수</th><th className="r">수강인원 합계</th><th className="r">평균 수강율</th></tr></thead>
                    <tbody>
                      {summaryRows.map((x) => (
                        <tr key={x.n}>
                          <td><b>{x.n}</b></td>
                          <td style={{ minWidth: 220 }}><span className="num">{x.c.toLocaleString()}</span><div className="bar"><i style={{ width: `${(x.c / maxC) * 100}%` }} /></div></td>
                          <td className="r num">{x.e.toLocaleString()}</td>
                          <td className="r num">{x.r}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>

              <Section no="05" id="detail" title="상세 강좌 정보">
                <DetailTable rows={rows} tt={tt} />
              </Section>
            </>
          )}

          <footer className="legal">
            <div>INU 교과목 분석 대시보드<br />2026학년도 2학기 종합강의시간표 · {all ? `${all.length.toLocaleString()}행` : "–"} · Supabase</div>
            <div className="links">
              <a href="https://www.inu.ac.kr/inu/index.do?epTicket=LOG" target="_blank" rel="noreferrer">인천대학교</a>
              <a href="https://portal.inu.ac.kr:444/enview/" target="_blank" rel="noreferrer">포털 시스템</a>
            </div>
            <div className="who">© 2026 이강민 · All rights reserved</div>
          </footer>
        </div>
      </main>

      {ai.open && (
        <div className="drawer-bg" onClick={() => !ai.loading && setAi({ ...ai, open: false })}>
          <div className="drawer" role="dialog" aria-label="AI 강의 분석" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div><div className="eyebrow">AI 강의 분석 · Gemini</div><h2>{ai.scope} 강의 현황</h2></div>
              <button className="ghost" onClick={() => setAi({ ...ai, open: false })}>닫기</button>
            </div>
            {ai.loading && (
              <div aria-busy="true">
                <p className="status-line">{ai.scope} 범위의 강의 현황을 분석하고 있어요. 보통 20~30초 걸립니다.</p>
                <div className="skel skel-line" /><div className="skel skel-line s" /><div className="skel skel-line" /><div className="skel skel-line" /><div className="skel skel-line s" />
              </div>
            )}
            {ai.error && (
              <div className="errbox">
                <h3>분석을 완료하지 못했어요</h3>
                <p>{ai.error}</p>
                <button className="cta" onClick={runAi}>다시 분석하기</button>
              </div>
            )}
            {ai.md && <div className="md"><ReactMarkdown>{fixBold(ai.md)}</ReactMarkdown></div>}
            {ai.md && (
              <div className="drawer-actions">
                <button className="cta" onClick={downloadMd}>분석 결과 md 다운로드</button>
                <button className="ghost" onClick={runAi}>다시 분석</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
