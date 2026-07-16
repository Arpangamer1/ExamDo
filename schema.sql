-- Enable pgcrypto extension for UUIDs
create extension if not exists "pgcrypto";

-- Drop existing views/tables if they exist (for clean migration)
drop view if exists exams_public cascade;
drop table if exists submissions cascade;
drop table if exists questions cascade;
drop table if exists exams cascade;
drop table if exists students cascade;

-- 1. Students Table
create table students (
  uid uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamp default now()
);

-- 2. Exams Table
create table exams (
  id uuid primary key default gen_random_uuid(),
  exam_code text unique not null,
  teacher_name text not null,
  title text not null,
  exam_password text, -- nullable, if null = no password required
  allow_multiple_attempts boolean default false,
  created_at timestamp default now()
);

-- 3. Questions Table
create table questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references exams(id) on delete cascade,
  question_type text not null, -- 'mcq' | 'text'
  question_text text,
  question_image_path text, -- Supabase Storage path, nullable
  options jsonb, -- for MCQ: [{ text: "text", image_path: "path" }]
  correct_answer text, -- for MCQ: correct option index/value
  answer_image_path text, -- optional reference answer image
  marks int default 1,
  order_index int
);

-- 4. Submissions Table
create table submissions (
  id uuid primary key default gen_random_uuid(),
  student_uid uuid references students(uid) on delete cascade,
  exam_id uuid references exams(id) on delete cascade,
  attempt_number int not null default 1,
  score int,
  total_marks int,
  answers jsonb, -- { question_id: student_answer }
  submitted_at timestamp default now()
);

-- RLS (Row Level Security) Configuration

-- Enable RLS on all tables
alter table students enable row level security;
alter table exams enable row level security;
alter table questions enable row level security;
alter table submissions enable row level security;

-- Policies for students
create policy "Allow student CRUD" on students for all using (true) with check (true);

-- Policies for exams
-- We want to expose the exams details to public but HIDE the exam_password column from select queries.
-- We can create a policy that allows anyone to read exams, but to keep the password hidden,
-- we'll rely on the exams_public view, which does not select the exam_password column.
create policy "Allow select exams" on exams for select using (true);
create policy "Allow write exams" on exams for insert with check (true);
create policy "Allow update exams" on exams for update using (true);
create policy "Allow delete exams" on exams for delete using (true);

-- Create a public view of exams that EXCLUDES the password column
create or replace view exams_public as
select id, exam_code, teacher_name, title, allow_multiple_attempts, (exam_password is not null) as is_protected, created_at
from exams;

-- Grant access to public view
grant select on exams_public to anon, authenticated;

-- RPC function to verify exam password safely without sending it to client
create or replace function check_exam_password(p_exam_code text, p_password text)
returns boolean
security definer
language plpgsql
as $$
begin
  return exists (
    select 1 from exams
    where exam_code = p_exam_code
      and (exam_password is null or exam_password = p_password)
  );
end;
$$;

-- Policies for questions
create policy "Allow question CRUD" on questions for all using (true) with check (true);

-- Policies for submissions
create policy "Allow submission CRUD" on submissions for all using (true) with check (true);


-- Storage Bucket and Policies Setup
-- Note: Run these to set up the 'exam-images' storage bucket if storage schema exists
insert into storage.buckets (id, name, public)
values ('exam-images', 'exam-images', true)
on conflict (id) do nothing;

-- Storage object policies
create policy "Allow public read access to exam images"
  on storage.objects for select
  using (bucket_id = 'exam-images');

create policy "Allow public upload access to exam images"
  on storage.objects for insert
  with check (bucket_id = 'exam-images');

create policy "Allow public delete access to exam images"
  on storage.objects for delete
  using (bucket_id = 'exam-images');
