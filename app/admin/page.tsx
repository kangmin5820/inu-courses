import type { Metadata } from "next";
import Admin from "../../components/Admin";

// 관리자 화면은 검색엔진에 노출하지 않는다.
export const metadata: Metadata = {
  title: "관리자 · INU 교과목 대시보드",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <Admin />;
}
