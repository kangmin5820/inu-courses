import { NextResponse } from "next/server";

export const maxDuration = 60;

/** 클라이언트가 보낸 집계 통계를 Gemini에 전달해 강의 현황 분석(마크다운)을 받아온다. 키는 서버에서만 사용한다. */
export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "서버에 GEMINI_API_KEY가 설정되어 있지 않습니다." }, { status: 500 });
  }
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";

  let stats: unknown;
  try {
    stats = (await req.json()).stats;
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  if (!stats) return NextResponse.json({ error: "통계 데이터가 없습니다." }, { status: 400 });

  const prompt = `당신은 대학 교육과정 데이터 분석가입니다. 아래는 인천대학교 2026학년도 2학기 종합강의시간표에서 "${(stats as { scope?: string }).scope}" 범위를 집계한 JSON입니다.
이 데이터만 근거로 한국어 마크다운 보고서를 작성하세요. 없는 수치를 지어내지 마세요.
지표 정의: avgRate=강좌별 수강율(수강인원/정원)의 평균(%), nativeRate=원어강의(외국어로 진행되는 강의) 비율(%, 원격수업과 무관), enrolled=수강인원, byStartHour=수업 시작 시각별 강좌 수. 본문에는 JSON 필드명(영문 키)을 그대로 쓰지 말고 자연스러운 한국어로 풀어 쓰세요.

보고서 구성(제목은 아래 문구 그대로 쓰고, 괄호 안 설명은 제목에 옮기지 말 것):
# (범위) 강의 현황 분석
## 1. 한눈에 보기   ← 핵심 수치 3~4줄
## 2. 이수구분·수업방법·학점 구성
## 3. 수강 현황   ← 수강율, 정원 충족/미달 강좌
## 4. 시간표 특징   ← 요일·시간대
## 5. 담당 교수 및 학과별 특징
## 6. 시사점과 개선 제안   ← 3개 이내, 근거 포함

JSON:
${JSON.stringify(stats)}`;

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4 } }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    return NextResponse.json({ error: `Gemini 오류(${res.status}): ${data?.error?.message ?? "알 수 없는 오류"}` }, { status: 502 });
  }
  const text: string = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) return NextResponse.json({ error: "Gemini가 빈 응답을 반환했습니다." }, { status: 502 });
  return NextResponse.json({ markdown: text, model });
}
