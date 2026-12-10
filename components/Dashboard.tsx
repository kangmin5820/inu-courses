"use client";

import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { fetchAllCourses } from "../lib/supabase";
import type { Course } from "../lib/types";
import * as A from "../lib/analytics";

const PALETTE = ["#1f6f5c", "#e8704f", "#d9a441", "#4a7fb5", "#8d6bb0", "#7a8b99"];
type Sel = { college: string | null; department: string | null };

function Card({ title, sub, children, wide }: { title: string; sub?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <section className={`card${wide ? " wide" : ""}`}>
      <h3>{title}</h3>
      {sub && <p className="sub">{sub}</p>}
      <div className="chart">{children}</div>
    </section>
  );
}

function BarBox({ data, color = PALETTE[0], horizontal = false, unit = "" }: { data: A.Slice[]; color?: string; horizontal?: boolean; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={horizontal ? 290 : 250}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 24 : 0, right: 12 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5dcc9" vertical={!horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12 }} />
          </>
        ) : (
          <>
            <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} />
            <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
          </>
        )}
        <Tooltip formatter={(v) => [`${Number(v).toLocaleString()}${unit}`, "값"]} cursor={{ fill: "rgba(31,111,92,.08)" }} />
        <Bar dataKey="value" fill={color} radius={4} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function Donut({ data }: { data: A.Slice[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  return (
    <ResponsiveContainer width="100%" height={270}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={2}>
          {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip formatter={(v, n) => [`${v}개 (${total ? Math.round((Number(v) / total) * 1000) / 10 : 0}%)`, String(n)]} />
        <Legend verticalAlign="bottom" iconType="circle" />
      </PieChart>
    </ResponsiveContainer>
  );
}

type SortKey = "course_name" | "professor" | "credits" | "capacity" | "enrolled" | "rate";
const PAGE = 15;

function DetailTable({ rows }: { rows: Course[] }) {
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
  const head = (k: SortKey, label: string) => (
    <th className="sortable" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : -1 }))}>
      {label}{sort.k === k ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
    </th>
  );

  return (
    <>
      <div className="toolbar">
        <input placeholder="교과목명 · 교수 · 학수번호 · 학과 검색…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span>{list.length.toLocaleString()}개 강좌</span>
      </div>
      <div className="scroll">
        <table className="tbl">
          <thead>
            <tr><th>학과(부)</th><th>이수구분</th><th>학수번호</th>{head("course_name", "교과목명")}{head("professor", "담당교수")}{head("credits", "학점")}<th>시간표</th>{head("capacity", "정원")}{head("enrolled", "수강")}{head("rate", "수강율")}</tr>
          </thead>
          <tbody>
            {list.slice(page * PAGE, page * PAGE + PAGE).map((r) => (
              <tr key={r.seq}>
                <td>{r.department}</td><td>{r.course_type}</td><td className="mono">{r.course_code}</td>
                <td><b>{r.course_name}</b></td><td>{r.professor}</td><td>{r.credits}</td>
                <td className="small">{r.period_text ?? "-"}</td><td>{r.capacity}</td><td>{r.enrolled}</td>
                <td><span className={`pill ${A.rateOf(r) >= 100 ? "hi" : A.rateOf(r) < 50 ? "lo" : ""}`}>{A.rateOf(r)}%</span></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={10} className="empty">검색 결과가 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>이전</button>
        <span>{page + 1} / {pages}</span>
        <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>다음</button>
      </div>
    </>
  );
}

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

export default function Dashboard() {
  const [all, setAll] = useState<Course[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<Sel>({ college: null, department: null });
  const [q, setQ] = useState("");
  const [ai, setAi] = useState<{ open: boolean; loading: boolean; md: string; error: string | null; scope: string; model: string }>({
    open: false, loading: false, md: "", error: null, scope: "", model: "",
  });

  useEffect(() => { fetchAllCourses().then(setAll).catch((e) => setError(e.message)); }, []);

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

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo" src="/inu.png" alt="인천대학교 로고" />
          <div><strong>인천대학교</strong><span>대학 및 학과(부) 탐색</span></div>
        </div>
        <input className="search" placeholder="대학 또는 학과 검색…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={`all${!sel.college ? " on" : ""}`} onClick={() => setSel({ college: null, department: null })}>
          전체 <b>ALL</b>
        </button>
        <div className="label">대학(원) 목록 ({tree.length})</div>
        <div className="tree">
          {shown.map((t) => (
            <div key={t.college}>
              <button className={`col${sel.college === t.college && !sel.department ? " on" : ""}`}
                onClick={() => setSel({ college: t.college, department: null })}>
                {t.college}<b>{t.departments.length}</b>
              </button>
              {t.departments.map((d) => (
                <button key={d.name} className={`dep${sel.department === d.name && sel.college === t.college ? " on" : ""}`}
                  onClick={() => setSel({ college: t.college, department: d.name })}>
                  {d.name}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="foot">전체 {tree.length}개 대학 · {deptTotal}개 학과(부)</div>
      </aside>

      <main className="main">
        <nav className="crumb" aria-label="Breadcrumb">
          <button onClick={() => setSel({ college: null, department: null })}>홈</button>
          <i>›</i>
          <button className={!sel.college ? "cur" : ""} onClick={() => setSel({ college: null, department: null })}>전체 대시보드</button>
          {sel.college && (<><i>›</i><button className={!sel.department ? "cur" : ""} onClick={() => setSel({ college: sel.college, department: null })}>{sel.college}</button></>)}
          {sel.department && (<><i>›</i><span className="cur">{sel.department}</span></>)}
        </nav>
        <header className="head">
          <div>
            <h1>인천대학교 교과목 대시보드</h1>
            <p>{scope} | {all ? `${k.total.toLocaleString()}개 강좌` : "불러오는 중…"}</p>
          </div>
          <button className="ai" disabled={!all || !rows.length} onClick={runAi}>✦ AI 강의 분석</button>
        </header>

        {error && <div className="err">데이터를 불러오지 못했습니다: {error}</div>}
        {!all && !error && <div className="loading">Supabase에서 교과목을 불러오는 중입니다…</div>}

        {all && (
          <>
            <div className="kpis">
              <div className="kpi"><span>총 강좌 수</span><strong>{k.total.toLocaleString()}개</strong></div>
              <div className="kpi"><span>총 수강인원</span><strong>{k.enrolled.toLocaleString()}명</strong></div>
              <div className="kpi"><span>평균 수강율</span><strong>{k.avgRate}%</strong></div>
              <div className="kpi"><span>원어강의 비율</span><strong>{k.nativeRate}%</strong></div>
            </div>

            <div className="grid">
              <Card title="이수구분별 강좌 수" sub="이수구분 기준 강좌 분포 (내림차순)"><BarBox data={A.byCourseType(rows)} unit="개" /></Card>
              <Card title="이수구분별 평균 수강인원" sub="이수구분별 강좌당 평균 수강인원 (내림차순)"><BarBox data={A.avgEnrolledByType(rows)} color={PALETTE[1]} unit="명" /></Card>
              <Card title="수업방법 유형 분포" sub="수업방법 기준 비율"><Donut data={A.byMethod(rows)} /></Card>
              <Card title="학점 구성 비율" sub="학점 구간별 강좌 수 비율"><Donut data={A.byCredits(rows)} /></Card>
              <Card title="담당 교수별 강좌 수 (TOP 8)" sub={`개설 강좌 수 상위 교수진 · 총 ${A.professorCount(rows)}명`}><BarBox data={A.topProfessors(rows)} horizontal color={PALETTE[3]} unit="개" /></Card>
              <Card title="요일별 강좌 분포" sub="시간표 기준 요일별 개설 강좌 수"><BarBox data={A.byDay(rows)} color={PALETTE[2]} unit="개" /></Card>
              <Card title="시간대별 강좌 분포" sub="수업 시작 시간 기준 (18시~ 야간)" wide><BarBox data={A.byStartHour(rows)} color={PALETTE[4]} unit="개" /></Card>

              <Card title={sel.college ? `${sel.college} 학과별 강좌 분석 요약` : "대학별 강좌 분석 요약"} sub="강좌 수 기준 내림차순" wide>
                <div className="scroll">
                  <table className="tbl">
                    <thead><tr><th>{sel.college ? "학과(부)" : "대학(원)"}</th><th>강좌 수</th><th>수강인원 합계</th><th>평균 수강율(%)</th></tr></thead>
                    <tbody>
                      {(sel.college
                        ? deptRows.map((d) => ({ n: d.department, c: d.courses, e: d.enrolled, r: d.avgRate }))
                        : A.collegeTable(rows, 15).map((c) => ({ n: c.college, c: c.courses, e: c.enrolled, r: c.avgRate }))
                      ).map((x) => (
                        <tr key={x.n}><td>{x.n}</td><td>{x.c.toLocaleString()}</td><td>{x.e.toLocaleString()}</td><td>{x.r}%</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card title="상세 강좌 정보" sub="검색 · 열 제목 클릭으로 정렬 · 현재 선택한 범위의 모든 강좌" wide>
                <DetailTable rows={rows} />
              </Card>
            </div>
          </>
        )}

        <footer className="legal">
          <div className="links">
            <a href="https://www.inu.ac.kr/inu/index.do?epTicket=LOG" target="_blank" rel="noreferrer">인천대학교</a>
            <a href="https://portal.inu.ac.kr:444/enview/" target="_blank" rel="noreferrer">포털 시스템</a>
          </div>
          <div>INU 교과목 분석 대시보드 · 2026학년도 2학기 종합강의시간표 ({all?.length.toLocaleString() ?? "–"}행, Supabase)</div>
          <div className="who">© 2026 이강민 · All rights reserved</div>
        </footer>
      </main>

      {ai.open && (
        <div className="modal" onClick={() => !ai.loading && setAi({ ...ai, open: false })}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>✦ AI 강의 분석 <small>{ai.scope}</small></h2>
              <button className="x" onClick={() => setAi({ ...ai, open: false })}>✕</button>
            </div>
            {ai.loading && <div className="loading">Gemini가 {ai.scope} 강의 현황을 분석하는 중입니다…</div>}
            {ai.error && <div className="err">{ai.error}</div>}
            {ai.md && <div className="md"><ReactMarkdown>{fixBold(ai.md)}</ReactMarkdown></div>}
            <div className="actions">
              {ai.md && <button className="dl" onClick={downloadMd}>⬇ md 파일 다운로드</button>}
              {ai.error && <button className="dl" onClick={runAi}>다시 시도</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
