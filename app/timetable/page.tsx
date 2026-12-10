import type { Metadata } from "next";
import Timetable from "../../components/Timetable";

export const metadata: Metadata = {
  title: "시간표 만들기 · INU 교과목 대시보드",
  description: "2026학년도 2학기 개설 강좌로 나만의 시간표를 만들고 PDF로 저장하세요.",
};

export default function Page() {
  return <Timetable />;
}
