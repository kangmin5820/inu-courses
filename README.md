# INU 교과목 대시보드

인천대학교 2026학년도 2학기 종합강의시간표(2,277강좌)를 분석하는 웹 서비스입니다.
Next.js · Supabase · Vercel · Gemini — 제작: 이강민

| | |
|---|---|
| 🔗 배포 주소 | https://inu-courses-one.vercel.app |
| 📦 소스 코드 | https://github.com/kangmin5820/inu-courses |
| 📄 **개발 문서** | [docs/개발문서.md](docs/개발문서.md) |

## 주요 기능
- **대시보드**: 대학·학과별 KPI와 인터랙티브 차트, 상세 강좌 표
- **AI 강의 분석**: Gemini 분석 보고서 + md 다운로드 (로딩 연출 포함)
- **챗봇(횃불이)**: 예상 질문 1~5위 자동 답변 + 범위 밖 질문 거절 가드레일
- **시간표 만들기** (`/timetable`): 충돌 차단·학점 요약·PDF 저장
- **공지사항**: 공개 목록 + 관리자(`/admin`) 등록·수정·삭제·헤드라인·링크 추가

## 시험용 관리자 계정 (과제 확인용)
`/admin` (또는 사이드 메뉴 맨 아래 연한 `admin` 글자) — 아이디 `1234` / 비밀번호 `1234`

## 로컬 실행
```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev
```
자세한 내용(DB 스키마, CSV 적재, 환경변수, 배포)은 [개발 문서](docs/개발문서.md)를 참고하세요.
