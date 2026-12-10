"use client";

import { useEffect, useRef, useState } from "react";

// 3초마다 번갈아 말하고, 계속 반복한다.
const LINES = ["조금만 기다려주세요 교수님", "교수님 진심으로 존경합니다"];
const STEP_MS = 3000;

/**
 * AI 강의 분석을 기다리는 동안 보여 주는 연출.
 *  - 가로 막대가 차오른다: 실제 소요 시간을 알 수 없으므로 처음엔 빠르게, 92%부터는 천천히 오르고
 *    응답이 도착하면(finish) 100%까지 채운 뒤 onFinish 를 호출한다.
 *  - 횃불이는 기다리는 내내 계속 움직이고, 말풍선 문구가 3초마다 바뀐다.
 */
export default function AnalysisLoader({ scope, finish, onFinish }: { scope: string; finish: boolean; onFinish: () => void }) {
  const [p, setP] = useState(0);
  const [sec, setSec] = useState(0);
  const finishing = useRef(false);

  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      setSec(s);
      if (!finishing.current) setP(Math.min(92, 92 * (1 - Math.exp(-s / 14))));
    }, 100);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!finish) return;
    finishing.current = true;
    setP(100);
    const id = setTimeout(onFinish, 700); // 막대가 끝까지 차는 모습을 잠깐 보여 준 뒤 결과로 전환
    return () => clearTimeout(id);
  }, [finish, onFinish]);

  const line = LINES[Math.floor((finish ? 0 : sec) / (STEP_MS / 1000)) % LINES.length];

  return (
    <div className="loader" aria-busy="true" role="status" aria-label={`${scope} 강의 현황을 분석하는 중, ${Math.round(p)}%`}>
      <div className="loader-stage">
        <div className="speech" key={line}>{finish ? "다 됐어요, 교수님!" : line}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="hop" src="/mascot.png" alt="" width={102} height={154} />
      </div>
      <div className="meter">
        <div className="meter-top"><span>{scope} 강의 현황 분석 중</span><b className="num">{Math.round(p)}%</b></div>
        <div className="meter-track"><div className="meter-fill" style={{ width: `${p}%`, transitionDuration: finish ? "0.5s" : "0.3s" }} /></div>
        <p>보통 20~30초 걸려요. 창을 닫지 말고 기다려 주세요.</p>
      </div>
    </div>
  );
}
