import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "INU 교과목 대시보드 · 2026-2학기",
  description: "인천대학교 2026학년도 2학기 종합강의시간표 분석 대시보드",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
