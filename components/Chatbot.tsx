"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import type { Course } from "../lib/types";
import { QUESTIONS, chatContext, localAnswer } from "../lib/chat";
import { fixBold } from "../lib/md";

type Msg = { role: "user" | "bot"; text: string; kind?: "note" | "refusal" | "error" };

const GREETING = (scope: string) =>
  `안녕하세요, INU 강의 도우미예요! 지금은 **${scope}** 데이터를 기준으로 답해요. 아래 예상 질문을 눌러 보거나, 궁금한 점을 직접 물어보세요.`;

/** 오른쪽 하단 마스코트 챗봇. 예상 질문 1~5위는 즉시 계산해 답하고, 그 외 질문은 공용 Gemini 엔드포인트(mode: "chat")로 보낸다. */
export default function Chatbot({ rows, scope }: { rows: Course[]; scope: string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSug, setShowSug] = useState(true);
  const [lastAsk, setLastAsk] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const prevScope = useRef(scope);

  // 처음 열 때 인사
  useEffect(() => {
    if (open && msgs.length === 0) setMsgs([{ role: "bot", text: GREETING(scope) }]);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // 대시보드에서 범위(대학/학과)가 바뀌면 알려 준다
  useEffect(() => {
    if (prevScope.current !== scope) {
      prevScope.current = scope;
      setMsgs((m) => (m.length ? [...m, { role: "bot", kind: "note", text: `범위가 **${scope}**(으)로 바뀌었어요. 이제부터 이 범위의 데이터로 답할게요.` }] : m));
      setShowSug(true);
    }
  }, [scope]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs, busy, showSug, open]);

  function pick(id: number, label: string) {
    if (busy) return;
    setMsgs((m) => [...m, { role: "user", text: label }, { role: "bot", text: localAnswer(id, rows, scope) }]);
    setShowSug(false);
  }

  async function ask(message: string) {
    const q = message.trim();
    if (!q || busy) return;
    const history = msgs.filter((m) => !m.kind).slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setText(""); setBusy(true); setShowSug(false); setLastAsk(q);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "chat", message: q, scope, history, context: chatContext(rows, scope, q) }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "답변을 받지 못했어요.");
      setMsgs((m) => [...m, { role: "bot", text: j.answer, kind: j.offTopic ? "refusal" : undefined }]);
      if (j.offTopic) setShowSug(true); // 범위 밖 질문이면 예상 질문 버튼을 다시 안내
    } catch (e) {
      setMsgs((m) => [...m, { role: "bot", kind: "error", text: `${(e as Error).message}` }]);
      setShowSug(true);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button className="bot-fab" onClick={() => setOpen(true)} aria-label="INU 강의 도우미 열기">
        <span className="bot-hint">궁금한 게 있나요?</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/mascot.jpg" alt="" width={84} height={82} />
      </button>
    );
  }

  return (
    <section className="bot" role="dialog" aria-label="INU 강의 도우미">
      <header className="bot-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/mascot.jpg" alt="" width={44} height={43} />
        <div><b>INU 강의 도우미</b><span>{scope} 데이터 기준</span></div>
        <button onClick={() => setOpen(false)} aria-label="닫기">✕</button>
      </header>

      <div className="bot-body" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`bm bm-${m.role}${m.kind ? ` ${m.kind}` : ""}`}>
            {m.kind === "error" && <b>답변을 가져오지 못했어요</b>}
            <ReactMarkdown>{fixBold(m.text)}</ReactMarkdown>
            {m.kind === "error" && lastAsk && <button className="linkbtn" onClick={() => ask(lastAsk)}>다시 시도</button>}
          </div>
        ))}
        {busy && <div className="bm bm-bot" aria-busy="true"><div className="skel skel-line" style={{ width: "80%" }} /><div className="skel skel-line s" /></div>}

        {showSug && !busy && (
          <div className="bot-sug">
            <div className="bot-sug-label">예상 질문 1~5위</div>
            {QUESTIONS.map((q) => (
              <button key={q.id} onClick={() => pick(q.id, q.text)}><i className="num">{q.id}</i><span>{q.text}</span></button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <footer className="bot-foot">
        {!showSug && !busy && <button className="linkbtn bot-again" onClick={() => setShowSug(true)}>예상 질문 1~5위 보기</button>}
        <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <input aria-label="질문 입력" placeholder={`${scope}에 대해 물어보세요`} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} disabled={busy} />
          <button className="cta" type="submit" disabled={busy || !text.trim()}>보내기</button>
        </form>
        <p>선택한 범위의 강좌 데이터만 근거로 답해요.</p>
      </footer>
    </section>
  );
}
