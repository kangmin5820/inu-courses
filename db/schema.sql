create table public."교과목" (seq int primary key, semester text, college text, department text, grade_level text, course_type text, course_area text, course_code text, course_name text, course_name_en text, professor text, affiliation text, classroom text, period_text text, time_text text, period_type text, credits int, hours int, theory int, practice int, capacity int, enrolled int, enrolled_male int, enrolled_female int, retake int, class_category text, class_method text, intensive text, grading text, native_lang text);
alter table public."교과목" enable row level security;
create policy "교과목 읽기 허용" on public."교과목" for select to anon, authenticated using (true);
create policy "교과목 임시 적재" on public."교과목" for insert to anon with check (true);
