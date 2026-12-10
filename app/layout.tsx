import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "INU 교과목 대시보드 · 2026-2학기",
  description: "인천대학교 2026학년도 2학기 종합강의시간표 분석 대시보드",
};

// 국문 Pretendard, 영문·숫자 Inter. 굵기는 400/700 두 가지만 사용한다.
// 빌드 시점에 외부 폰트를 내려받지 않도록 CDN 스타일시트로 불러온다(실패해도 시스템 글꼴로 대체).
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/inter@5/latin-400.css" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/inter@5/latin-700.css" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
