import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// 영문·숫자는 Inter, 국문은 Pretendard. 굵기는 400/700 두 가지만 사용한다.
const inter = Inter({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "INU 교과목 대시보드 · 2026-2학기",
  description: "인천대학교 2026학년도 2학기 종합강의시간표 분석 대시보드",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={inter.variable}>
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
