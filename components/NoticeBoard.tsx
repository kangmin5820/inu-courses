"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchNotices } from "../lib/supabase";
import { fmtDate, safeUrl, type Notice } from "../lib/notices";

const FIRST = 6;

/** 일반 사용자에게 보이는 공지사항 목록(읽기 전용). 헤드라인이 맨 위, 그다음 최신순. */
export default function NoticeBoard() {
  const [list, setList] = useState<Notice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [all, setAll] = useState(false);

  const load = useCallback(() => { setError(null); setList(null); fetchNotices().then(setList).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => { load(); }, [load]);

  if (error) {
    return (
      <div className="errbox">
        <h3>공지사항을 불러오지 못했어요</h3>
        <p>잠시 후 다시 시도해 주세요. ({error})</p>
        <button className="ghost" onClick={load}>다시 불러오기</button>
      </div>
    );
  }
  if (!list) {
    return <div aria-busy="true" aria-label="공지사항 불러오는 중">{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 52, marginTop: 10 }} />)}</div>;
  }
  if (list.length === 0) {
    return <div className="empty"><h3>아직 등록된 공지사항이 없어요</h3><p>새 공지가 올라오면 이곳에 표시돼요.</p></div>;
  }

  const shown = all ? list : list.slice(0, FIRST);
  return (
    <>
      <ul className="nt-list">
        {shown.map((n) => {
          const isOpen = open === n.id;
          return (
            <li key={n.id} className={n.headline ? "nt-head" : ""}>
              <button className="nt-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : n.id)}>
                <span className="nt-tag">{n.headline ? "헤드라인" : n.tag}</span>
                <span className="nt-title">{n.headline && <em>{n.tag}</em>}{n.title}</span>
                <span className="nt-meta num">{n.author ? `${n.author} · ` : ""}{fmtDate(n.notice_date)}</span>
              </button>
              {isOpen && (
                <div className="nt-body">
                  {n.content && <p>{n.content}</p>}
                  {n.links.length > 0 && (
                    <div className="nt-links">
                      {n.links.map((l, i) => safeUrl(l.url) && (
                        <a key={i} href={safeUrl(l.url)!} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>
                      ))}
                    </div>
                  )}
                  {!n.content && n.links.length === 0 && <p className="nt-none">자세한 내용은 담당 부서에 문의해 주세요.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {list.length > FIRST && (
        <button className="ghost nt-more" onClick={() => setAll(!all)}>{all ? "접기" : `공지 더 보기 (${list.length - FIRST}건)`}</button>
      )}
    </>
  );
}
