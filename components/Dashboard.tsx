"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend,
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
    <ResponsiveContainer width="100%" height={horizontal ? 280 : 240}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ left: horizontal ? 24 : 0, right: 12 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5dcc9" vertical={!horizontal} horizontal={horizontal ? false : true} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={96} tick={{ fontSize: 12 }} />
          </>
        ) : (
          <>
            <XAxis dataKey="name" tick={{ fontSize: 12 }} interval={0} />
            <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
          </>
        )}
        <Tooltip formatter={(v) => `${Number(v).toLocaleString()}${unit}`} cursor={{ fill: "rgba(31,111,92,.08)" }} />
        <Bar dataKey="value" fill={color} radius={4} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function Donut({ data }: { data: A.Slice[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={2}>
          {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
        </Pie>
        <Tooltip formatter={(v) => `${v}개`} />
        <Legend verticalAlign="bottom" iconType="circle" />
      </PieChart>
    </ResponsiveContainer>
  );
}

export default function Dashboard() {
  const [all, setAll] = useState<Course[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<Sel>({ college: null, department: null });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => {
    fetchAllCourses().then(setAll).catch((e) => setError(e.message));
  }, []);

  const rows = useMemo(() => {
    if (!all) return [];
    return all.filter((r) => (!sel.college || r.college === sel.college) && (!sel.department || r.department === sel.department));
  }, [all, sel]);

  const tree = useMemo(() => (all ? A.buildTree(all) : []), [all]);
  const filteredTree = useMemo(() => {
    const k = q.trim();
    if (!k) return tree;
    return tree
      .map((t) => t.college.includes(k) ? t : { ...t, departments: t.departments.filter((d) => d.name.includes(k)) })
      .filter((t) => t.college.includes(k) || t.departments.length);
  }, [tree, q]);

  const scope = sel.department ?? sel.college ?? "전체";
  const k = useMemo(() => A.kpis(rows), [rows]);

  const toggle = (c: string) => setOpen((s) => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n; });
  const deptTotal = tree.reduce((n, t) => n + t.departments.length, 0);

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <div className="logo">INU</div>
          <div><strong>교과목 탐색기</strong><span>2026학년도 2학기</span></div>
        </div>
        <input className="search" placeholder="대학 또는 학과 검색…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={`all${!sel.college ? " on" : ""}`} onClick={() => setSel({ college: null, department: null })}>
          전체 <b>{all?.length.toLocaleString() ?? "–"}</b>
        </button>
        <div className="tree">
          {filteredTree.map((t) => {
            const isOpen = open.has(t.college) || !!q.trim() || sel.college === t.college;
            return (
              <div key={t.college}>
                <button className={`col${sel.college === t.college && !sel.department ? " on" : ""}`}
                  onClick={() => { setSel({ college: t.college, department: null }); toggle(t.college); }}>
                  <span className="chev">{isOpen ? "▾" : "▸"}</span>{t.college}<b>{t.count}</b>
                </button>
                {isOpen && t.departments.map((d) => (
                  <button key={d.name} className={`dep${sel.department === d.name && sel.college === t.college ? " on" : ""}`}
                    onClick={() => setSel({ college: t.college, department: d.name })}>
                    {d.name}<b>{d.count}</b>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <div className="foot">전체 {tree.length}개 대학(원) · {deptTotal}개 학과(부)</div>
      </aside>

      <main className="main">
        <nav className="crumb">홈 › 대시보드 › <b>{scope}</b></nav>
        <header className="head">
          <div>
            <h1>인천대학교 교과목 대시보드</h1>
            <p>{scope} · {all ? `${k.total.toLocaleString()}개 강좌` : "불러오는 중…"}</p>
          </div>
          <button className="ai" disabled={!all} onClick={() => setAiOpen(true)}>✦ AI 강의 분석</button>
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
              <Card title="강좌 수 상위 대학(원)" sub="강좌 수 기준 내림차순 (최대 10개)" wide>
                <table className="tbl">
                  <thead><tr><th>대학(원)</th><th>강좌 수</th><th>수강인원 합계</th><th>평균 수강율(%)</th></tr></thead>
                  <tbody>
                    {A.collegeTable(rows).map((c) => (
                      <tr key={c.college}><td>{c.college}</td><td>{c.courses.toLocaleString()}</td><td>{c.enrolled.toLocaleString()}</td><td>{c.avgRate}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </div>
          </>
        )}
        <footer className="legal">INU 교과목 분석 대시보드 · 데이터: 2026학년도 2학기 종합강의시간표 ({all?.length.toLocaleString() ?? "–"}행, Supabase)</footer>
      </main>

      {aiOpen && all && (
        <div className="modal" onClick={() => setAiOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>✦ AI 강의 분석 <small>{scope}</small></h2>
            <ul>{A.insights(rows, scope).map((s, i) => <li key={i}>{s}</li>)}</ul>
            <button className="close" onClick={() => setAiOpen(false)}>닫기</button>
          </div>
        </div>
      )}
    </div>
  );
}
