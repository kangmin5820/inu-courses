"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { TAG_PRESETS, fmtDate, type Notice, type NoticeLink } from "../lib/notices";

type Draft = {
  id: number | null; title: string; notice_date: string; tagMode: string; tagCustom: string; author: string;
  content: string; links: NoticeLink[]; headline: boolean; published: boolean;
};

const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10); // 한국 시간 기준 오늘
const blank = (): Draft => ({ id: null, title: "", notice_date: today(), tagMode: TAG_PRESETS[0], tagCustom: "", author: "", content: "", links: [], headline: false, published: true });
const CUSTOM = "__custom__";

async function api<T = unknown>(method: string, url: string, body?: unknown): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const res = await fetch(url, {
    method, credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

/* ───────── 로그인 ───────── */
function Login({ onDone, note }: { onDone: () => void; note?: string }) {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(note ?? null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    const r = await api("POST", "/api/admin/login", { id, password: pw });
    setBusy(false);
    if (r.ok) { setPw(""); onDone(); } else setErr(r.data.error ?? "로그인하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }

  return (
    <main className="adm-login">
      <div className="eyebrow">INU 교과목 대시보드</div>
      <h1>관리자 로그인</h1>
      <p>공지사항을 등록·수정·삭제하려면 관리자 아이디와 비밀번호가 필요해요.</p>
      <form onSubmit={submit}>
        <label>아이디
          <input type="text" autoComplete="username" autoFocus value={id} onChange={(e) => setId(e.target.value)} maxLength={100} />
        </label>
        <label>비밀번호
          <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} maxLength={200} />
        </label>
        {err && <div className="adm-err" role="alert">{err}</div>}
        <button className="cta" type="submit" disabled={busy || !pw || !id}>{busy ? "확인하는 중…" : "로그인"}</button>
      </form>
      <Link href="/" className="linkbtn">← 대시보드로 돌아가기</Link>
    </main>
  );
}

/* ───────── 공지 등록·수정 폼 ───────── */
function Editor({ draft, setDraft, onSave, onCancel, busy, error }: {
  draft: Draft; setDraft: (d: Draft) => void; onSave: () => void; onCancel: () => void; busy: boolean; error: string | null;
}) {
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v });
  const setLink = (i: number, patch: Partial<NoticeLink>) => set("links", draft.links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <form className="adm-form" onSubmit={(e) => { e.preventDefault(); onSave(); }}>
      <h2>{draft.id ? "공지 수정" : "새 공지 등록"}</h2>

      <label><span>제목 <b>*</b></span>
        <input value={draft.title} onChange={(e) => set("title", e.target.value)} maxLength={200} placeholder="예) 2026학년도 동계 계절학기 수강신청 안내" autoFocus />
      </label>

      <div className="adm-row3">
        <label><span>날짜 <b>*</b></span>
          <input type="date" value={draft.notice_date} onChange={(e) => set("notice_date", e.target.value)} />
        </label>
        <label><span>태그 <b>*</b></span>
          <select value={draft.tagMode} onChange={(e) => set("tagMode", e.target.value)}>
            {TAG_PRESETS.map((t) => <option key={t}>{t}</option>)}
            <option value={CUSTOM}>직접 입력…</option>
          </select>
        </label>
        <label>작성 부서
          <input value={draft.author} onChange={(e) => set("author", e.target.value)} maxLength={60} placeholder="예) 학사과" />
        </label>
      </div>
      {draft.tagMode === CUSTOM && (
        <label>태그 직접 입력
          <input value={draft.tagCustom} onChange={(e) => set("tagCustom", e.target.value)} maxLength={30} placeholder="30자 이내" />
        </label>
      )}

      <label><span>내용 <span className="adm-hint">(선택) 줄바꿈은 그대로 표시돼요. HTML은 사용할 수 없어요.</span></span>
        <textarea rows={6} value={draft.content} onChange={(e) => set("content", e.target.value)} maxLength={5000} />
      </label>

      <fieldset>
        <legend><span>링크 <span className="adm-hint">(선택, 최대 5개)</span></span></legend>
        {draft.links.map((l, i) => (
          <div key={i} className="adm-link">
            <input aria-label={`링크 ${i + 1} 이름`} value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} placeholder="버튼 이름 (예: 원문 보기)" maxLength={60} />
            <input aria-label={`링크 ${i + 1} 주소`} value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} placeholder="https://" inputMode="url" />
            <button type="button" className="ghost sm" onClick={() => set("links", draft.links.filter((_, j) => j !== i))}>삭제</button>
          </div>
        ))}
        <button type="button" className="ghost" disabled={draft.links.length >= 5} onClick={() => set("links", [...draft.links, { label: "원문 보기", url: "" }])}>+ 링크 추가</button>
      </fieldset>

      <div className="adm-checks">
        <label><input type="checkbox" checked={draft.headline} onChange={(e) => set("headline", e.target.checked)} /> 헤드라인으로 고정 <span className="adm-hint">목록 맨 위에 강조돼요</span></label>
        <label><input type="checkbox" checked={draft.published} onChange={(e) => set("published", e.target.checked)} /> 공개 <span className="adm-hint">끄면 사용자에게 보이지 않아요</span></label>
      </div>

      {error && <div className="adm-err" role="alert">{error}</div>}
      <div className="adm-actions">
        <button className="cta" type="submit" disabled={busy}>{busy ? "저장하는 중…" : draft.id ? "수정 저장" : "공지 등록"}</button>
        <button className="ghost" type="button" onClick={onCancel} disabled={busy}>취소</button>
      </div>
    </form>
  );
}

/* ───────── 관리 화면 ───────── */
export default function Admin() {
  const [session, setSession] = useState<"checking" | "out" | "in">("checking");
  const [loginNote, setLoginNote] = useState<string | undefined>();
  const [list, setList] = useState<Notice[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);

  const say = useCallback((m: string) => { setToast(m); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 4500); }, []);
  const expire = useCallback(() => { setLoginNote("로그인이 만료됐어요. 다시 로그인해 주세요."); setSession("out"); }, []);

  const load = useCallback(async () => {
    setListError(null);
    const r = await api<{ notices: Notice[] }>("GET", "/api/admin/notices");
    if (r.status === 401) return expire();
    if (!r.ok) return setListError(r.data.error ?? "공지를 불러오지 못했어요.");
    setList(r.data.notices);
  }, [expire]);

  useEffect(() => {
    api<{ admin: boolean }>("GET", "/api/admin/session").then((r) => setSession(r.data.admin ? "in" : "out")).catch(() => setSession("out"));
  }, []);
  useEffect(() => { if (session === "in") load(); }, [session, load]);

  async function logout() { await api("POST", "/api/admin/logout", {}); setLoginNote(undefined); setList(null); setDraft(null); setSession("out"); }

  function edit(n: Notice) {
    const preset = TAG_PRESETS.includes(n.tag);
    setFormError(null);
    setDraft({ id: n.id, title: n.title, notice_date: n.notice_date, tagMode: preset ? n.tag : CUSTOM, tagCustom: preset ? "" : n.tag, author: n.author ?? "", content: n.content ?? "", links: n.links, headline: n.headline, published: n.published });
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function save() {
    if (!draft) return;
    setBusy(true); setFormError(null);
    const body = {
      title: draft.title, notice_date: draft.notice_date, tag: draft.tagMode === CUSTOM ? draft.tagCustom : draft.tagMode,
      author: draft.author, content: draft.content, links: draft.links, headline: draft.headline, published: draft.published,
    };
    const r = draft.id ? await api("PATCH", `/api/admin/notices/${draft.id}`, body) : await api("POST", "/api/admin/notices", body);
    setBusy(false);
    if (r.status === 401) return expire();
    if (!r.ok) return setFormError(r.data.error ?? "저장하지 못했어요.");
    setDraft(null); say(draft.id ? "공지를 수정했어요." : "공지를 등록했어요."); load();
  }

  async function patch(n: Notice, change: Partial<Pick<Notice, "headline" | "published">>, msg: string) {
    const r = await api("PATCH", `/api/admin/notices/${n.id}`, change);
    if (r.status === 401) return expire();
    if (!r.ok) return say(r.data.error ?? "바꾸지 못했어요.");
    say(msg); load();
  }

  async function remove(n: Notice) {
    const r = await api("DELETE", `/api/admin/notices/${n.id}`);
    setConfirmId(null);
    if (r.status === 401) return expire();
    if (!r.ok) return say(r.data.error ?? "삭제하지 못했어요.");
    say("공지를 삭제했어요."); load();
  }

  if (session === "checking") return <main className="adm-login" aria-busy="true"><div className="skel" style={{ height: 180 }} /></main>;
  if (session === "out") return <Login note={loginNote} onDone={() => { setLoginNote(undefined); setSession("in"); }} />;

  return (
    <div className="ttp">
      <header className="topbar">
        <Link href="/" className="linkbtn">← 사이트로</Link>
        <div className="tt-title"><b>관리자 · 공지사항</b><span>로그인됨 · 8시간 뒤 자동 로그아웃</span></div>
        <button className="ghost" onClick={logout}>로그아웃</button>
      </header>

      <div className="tt-page adm-page">
        <div className="adm-bar">
          <div><h1>공지사항 관리</h1><p>{list ? `등록된 공지 ${list.length}건` : "불러오는 중"} · 사용자 화면에는 공개된 공지만 보여요.</p></div>
          {!draft && <button className="cta" onClick={() => { setFormError(null); setDraft(blank()); setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }}>+ 새 공지 등록</button>}
        </div>

        <div ref={formRef}>
          {draft && <Editor draft={draft} setDraft={setDraft} onSave={save} onCancel={() => setDraft(null)} busy={busy} error={formError} />}
        </div>

        {listError && (
          <div className="errbox"><h3>공지 목록을 불러오지 못했어요</h3><p>{listError}</p><button className="cta" onClick={load}>다시 불러오기</button></div>
        )}
        {!list && !listError && <div aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 64, marginTop: 10 }} />)}</div>}
        {list && list.length === 0 && (
          <div className="empty"><h3>등록된 공지가 없어요</h3><p>‘새 공지 등록’으로 첫 공지를 올려 보세요.</p></div>
        )}

        {list && list.length > 0 && (
          <ul className="adm-list">
            {list.map((n) => (
              <li key={n.id} className={n.headline ? "hl" : ""}>
                <div className="adm-main">
                  <div className="adm-badges">
                    {n.headline && <span className="b-hl">헤드라인</span>}
                    {!n.published && <span className="b-off">비공개</span>}
                    <span>{n.tag}</span>
                  </div>
                  <b>{n.title}</b>
                  <span className="sub2 num">{n.author ? `${n.author} · ` : ""}{fmtDate(n.notice_date)}{n.links.length ? ` · 링크 ${n.links.length}개` : ""}</span>
                </div>
                <div className="adm-ops">
                  {confirmId === n.id ? (
                    <>
                      <span className="adm-confirm">정말 삭제할까요? 되돌릴 수 없어요.</span>
                      <button className="cta sm adm-del" onClick={() => remove(n)}>삭제 확인</button>
                      <button className="ghost sm" onClick={() => setConfirmId(null)}>취소</button>
                    </>
                  ) : (
                    <>
                      <button className="ghost sm" onClick={() => patch(n, { headline: !n.headline }, n.headline ? "헤드라인을 해제했어요." : "헤드라인으로 지정했어요.")}>{n.headline ? "헤드라인 해제" : "헤드라인 지정"}</button>
                      <button className="ghost sm" onClick={() => patch(n, { published: !n.published }, n.published ? "비공개로 바꿨어요." : "공개로 바꿨어요.")}>{n.published ? "비공개로" : "공개로"}</button>
                      <button className="ghost sm" onClick={() => edit(n)}>수정</button>
                      <button className="ghost sm" onClick={() => setConfirmId(n.id)}>삭제</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {toast && <div className="toast" role="status"><span>{toast}</span></div>}
    </div>
  );
}
