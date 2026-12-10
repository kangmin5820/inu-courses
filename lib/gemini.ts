/**
 * Gemini 호출 공용 모듈 (서버 전용).
 * 'AI 강의 분석'과 '챗봇'이 이 함수 하나를 함께 쓴다. API 키·모델은 환경변수에서 한 번만 읽는다.
 */
export class GeminiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export interface GeminiContent {
  role: "user" | "model";
  parts: { text: string }[];
}

export interface GenerateOptions {
  system: string; // 시스템 프롬프트(모드별로 분리)
  contents: GeminiContent[];
  temperature?: number;
  jsonSchema?: Record<string, unknown>; // 지정하면 JSON으로만 응답
}

/** 사용 순서: GEMINI_MODEL(기본 gemini-3.5-flash) → 경량 모델들. 한도(429)·과부하(503)일 때만 다음 모델로 넘어간다. */
const FALLBACKS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];

export async function generate(opts: GenerateOptions): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("서버에 GEMINI_API_KEY가 설정되어 있지 않습니다.", 500);
  const models = [...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash", ...FALLBACKS])];

  let limited = false;
  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: opts.contents,
        generationConfig: {
          temperature: opts.temperature ?? 0.4,
          ...(opts.jsonSchema ? { responseMimeType: "application/json", responseSchema: opts.jsonSchema } : {}),
        },
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.status === 429 || res.status === 503) { limited = true; continue; } // 다음 모델로
    if (!res.ok) throw new GeminiError(`Gemini 오류(${res.status}): ${data?.error?.message ?? "알 수 없는 오류"}`, 502);
    const text: string = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
    if (!text) throw new GeminiError("Gemini가 빈 응답을 반환했습니다.", 502);
    return { text, model };
  }
  throw new GeminiError(
    limited ? "AI 사용량 한도에 도달했어요(무료 등급은 하루 사용 횟수가 정해져 있어요). 잠시 후 다시 시도하거나 예상 질문 버튼을 눌러 주세요." : "AI 응답을 받지 못했어요.",
    limited ? 429 : 502
  );
}
