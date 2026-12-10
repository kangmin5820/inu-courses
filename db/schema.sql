-- INU 교과목 대시보드 · Supabase(PostgreSQL) 스키마
-- Supabase 대시보드 > SQL Editor 에 붙여 넣어 실행하세요. (운영 DB와 동일한 상태입니다)
--
-- 보안 원칙: 읽기는 공개(RLS 정책), 쓰기 정책은 아예 만들지 않는다.
--            쓰기는 서버(API 라우트)가 secret 키로만 수행한다. secret 키는 RLS를 우회하므로 서버 환경변수에만 둔다.

-- ───────────── 1) 교과목 (종합강의시간표 CSV 2,277행) ─────────────
create table public."교과목" (
  seq int primary key,            -- 순번
  semester text,                  -- 학기
  college text,                   -- 대학(원)
  department text,                -- 학과(부)
  grade_level text,               -- 학년
  course_type text,               -- 이수구분
  course_area text,               -- 이수영역
  course_code text,               -- 학수번호 (끝 3자리는 분반)
  course_name text,               -- 교과목명
  course_name_en text,            -- 교과목명(영문)
  professor text,                 -- 담당교수
  affiliation text,               -- 소속
  classroom text,                 -- 강의실
  period_text text,               -- 시간표(교시)
  time_text text,                 -- 시간표(시간)  예) [15-119:월(15:00~16:15)]
  period_type text,               -- 교시유형
  credits int,                    -- 학점
  hours int,                      -- 시수
  theory int,                     -- 이론
  practice int,                   -- 실습
  capacity int,                   -- 정원
  enrolled int,                   -- 수강
  enrolled_male int,              -- 수강(남)
  enrolled_female int,            -- 수강(여)
  retake int,                     -- 재수강
  class_category text,            -- 수업구분
  class_method text,              -- 수업유형
  intensive text,                 -- 집중이수제
  grading text,                   -- 성적평가
  native_lang text                -- 원어강의 (Y/N)
);
alter table public."교과목" enable row level security;
create policy "교과목 읽기 허용" on public."교과목" for select to anon, authenticated using (true);
-- 쓰기(insert/update/delete) 정책은 만들지 않는다 → 공개 키로는 쓸 수 없다.

-- ───────────── 2) 공지사항 (관리자가 /admin 에서 관리) ─────────────
create table public.notices (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 200),
  notice_date date not null,
  tag text not null default '일반' check (char_length(tag) between 1 and 30),
  author text check (char_length(author) <= 60),
  content text check (char_length(content) <= 5000),
  links jsonb not null default '[]'::jsonb,   -- [{ "label": "원문 보기", "url": "https://..." }]
  headline boolean not null default false,    -- 헤드라인 고정(목록 맨 위 강조)
  published boolean not null default true,    -- 공개 여부
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.notices enable row level security;
create policy "공개 공지 읽기" on public.notices for select to anon, authenticated using (published = true);
create index notices_order_idx on public.notices (headline desc, notice_date desc, id desc);
