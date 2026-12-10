import { NextResponse } from "next/server";
import { GeminiError, generate, type GeminiContent } from "../../../lib/gemini";
import { ANALYSIS_SYSTEM, CHAT_SCHEMA, CHAT_SYSTEM, analysisPrompt, chatPrompt } from "../../../lib/prompts";
import { allow } from "../../../lib/ratelimit";

export const maxDuration = 60;

/**
 * Gemini 공용 엔드포인트. body.mode 로 역할을 구분한다.
 *  - "analysis"(기본): 집계 통계 → 강의 현황 분석 보고서(마크다운)
 *  - "chat": 현재 선택 범위의 데이터만 근거로 한 챗봇 답변(가드레일 적용)
 * Gemini 호출·API 키는 lib/gemini.ts 한 곳에서만 다룬다.
 */
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const mode = body.mode === "chat" ? "chat" : "analysis";

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(`${mode}:${ip}`, mode === "chat" ? 20 : 6, 60_000)) {
    return NextResponse.json({ error: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });
  }

  try {
    if (mode === "analysis") {
      const stats = body.stats;
      if (!stats) return NextResponse.json({ error: "통계 데이터가 없습니다." }, { status: 400 });
      const { text, model } = await generate({
        system: ANALYSIS_SYSTEM,
        contents: [{ role: "user", parts: [{ text: analysisPrompt(stats) }] }],
        temperature: 0.4,
      });
      return NextResponse.json({ markdown: text, model });
    }

    /* ───────── chat ───────── */
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const scope = typeof body.scope === "string" ? body.scope.slice(0, 60) : "전체";
    const context = body.context;
    if (!message || message.length > 300) {
      return NextResponse.json({ error: "질문은 1~300자로 입력해 주세요." }, { status: 400 });
    }
    if (!context || JSON.stringify(context).length > 30_000) {
      return NextResponse.json({ error: "데이터가 없거나 너무 큽니다." }, { status: 400 });
    }
    const history: GeminiContent[] = (Array.isArray(body.history) ? body.history : [])
      .slice(-6)
      .filter((h): h is { role: string; text: string } => !!h && typeof h.text === "string" && (h.role === "user" || h.role === "bot"))
      .map((h) => ({ role: h.role === "user" ? "user" : "model", parts: [{ text: h.text.slice(0, 800) }] }));

    const { text, model } = await generate({
      system: CHAT_SYSTEM,
      contents: [...history, { role: "user", parts: [{ text: chatPrompt(scope, context, message) }] }],
      temperature: 0.2,
      jsonSchema: CHAT_SCHEMA,
    });

    let answer = text, offTopic = false;
    try {
      const j = JSON.parse(text);
      answer = typeof j.answer === "string" ? j.answer : text;
      offTopic = j.offTopic === true;
    } catch { /* JSON이 아니면 원문을 그대로 답으로 쓴다 */ }
    return NextResponse.json({ answer, offTopic, model });
  } catch (e) {
    if (e instanceof GeminiError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "알 수 없는 오류가 발생했습니다." }, { status: 500 });
  }
}
