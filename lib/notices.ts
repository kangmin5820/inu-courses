/** 공지사항 공용 타입과 입력 검증(서버·클라이언트 공용). */
export interface NoticeLink { label: string; url: string }

export interface Notice {
  id: number;
  title: string;
  notice_date: string; // YYYY-MM-DD
  tag: string;
  author: string | null;
  content: string | null;
  links: NoticeLink[];
  headline: boolean;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export const TAG_PRESETS = ["학사", "장학금", "일반/행사/모집", "수강신청", "취업", "시설", "기타"];

const ctrl = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g; // 줄바꿈·탭을 뺀 제어문자
const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(ctrl, "").trim().slice(0, max) : "");

/** http(s) 링크만 허용한다. javascript:, data: 같은 위험한 주소는 거부한다. */
export function safeUrl(u: unknown): string | null {
  if (typeof u !== "string") return null;
  try {
    const url = new URL(u.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch { return null; }
}

export type NoticeInput = {
  title: string; notice_date: string; tag: string; author: string | null; content: string | null;
  links: NoticeLink[]; headline: boolean; published: boolean;
};

/** 요청 본문을 검증·정리한다. 문제가 있으면 사용자에게 보여 줄 오류 문장을 돌려준다. */
export function parseNotice(body: unknown, partial = false): { ok: true; value: Partial<NoticeInput> } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "잘못된 요청입니다." };
  const b = body as Record<string, unknown>;
  const v: Partial<NoticeInput> = {};

  if (!partial || "title" in b) {
    const title = clean(b.title, 200);
    if (!title) return { ok: false, error: "제목을 입력해 주세요." };
    v.title = title;
  }
  if (!partial || "notice_date" in b) {
    const d = typeof b.notice_date === "string" ? b.notice_date : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d))) return { ok: false, error: "날짜를 올바르게 입력해 주세요." };
    v.notice_date = d;
  }
  if (!partial || "tag" in b) {
    const tag = clean(b.tag, 30);
    if (!tag) return { ok: false, error: "태그를 선택하거나 입력해 주세요." };
    v.tag = tag;
  }
  if ("author" in b) v.author = clean(b.author, 60) || null;
  if ("content" in b) {
    const c = typeof b.content === "string" ? b.content.replace(ctrl, "").trim() : "";
    if (c.length > 5000) return { ok: false, error: "내용은 5,000자 이내로 입력해 주세요." };
    v.content = c || null;
  }
  if ("links" in b) {
    const arr = Array.isArray(b.links) ? b.links : [];
    if (arr.length > 5) return { ok: false, error: "링크는 최대 5개까지 추가할 수 있어요." };
    const links: NoticeLink[] = [];
    for (const l of arr) {
      const raw = (l as { url?: unknown })?.url;
      if (typeof raw === "string" && raw.trim() === "") continue; // 빈 줄은 무시
      const url = safeUrl(raw);
      if (!url) return { ok: false, error: "링크는 http:// 또는 https:// 로 시작하는 주소만 쓸 수 있어요." };
      links.push({ label: clean((l as { label?: unknown })?.label, 60) || "원문 보기", url });
    }
    v.links = links;
  }
  if ("headline" in b) v.headline = b.headline === true;
  if ("published" in b) v.published = b.published === true;
  return { ok: true, value: v };
}

export const fmtDate = (d: string) => d.replaceAll("-", ".");
