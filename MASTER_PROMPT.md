# MASTER PROMPT — ExamDo (Online Exam Platform)

Use this as the single prompt to hand to your AI coding agent (Antigravity AI). It contains full product spec, architecture, and page-by-page requirements.

---

## 1. Project Overview

Build a full-stack web app called **ExamDo** — a lightweight online exam platform for a single teacher and their students (small class size, e.g. ~10 students, designed to scale later).

The teacher creates exams, optionally password-protects them, shares the exam ID + password with their students, and reviews results. Students log in with just their name, find exams by ID, attempt them, and see their own performance history.

**Core principle:** Zero-cost hosting. Everything must run on free tiers.

---

## 2. Tech Stack

- **Framework:** **Vite + React** (SPA, no server-side rendering)
- **Hosting:** Netlify (static site deploy)
- **Database:** **Supabase Postgres** — stores all structured data (students, exams, questions, submissions). Free tier: 500MB database, no credit card needed.
- **Image storage:** **Supabase Storage** — stores question images and answer images. Public or signed URLs, referenced by path in Postgres. Free tier: 1GB storage.
- **Backend logic needed:** **One Netlify Function** (`netlify/functions/verify-teacher-password.js`) — the ONLY server-side piece, used solely to check the teacher password against an env variable without ever exposing it to the browser bundle. Everything else talks directly from React to Supabase using the Supabase JS SDK.
- **Styling:** Tailwind CSS
- **Charts:** Recharts (student progress line chart + score breakdown pie chart)
- **Routing:** React Router

**Why this matters:** Vite produces a pure static frontend bundle. Any `import.meta.env.VITE_*` variable is visible in browser dev tools — fine for public config (like a Supabase anon key, which is designed to be public), but NEVER fine for the teacher password. That's why the teacher password check must go through the one Netlify Function, which runs server-side and can safely read a private (non-`VITE_`) env variable.

---

## 3. Design Direction

- **Style:** Bento grid layout mixed with minimalism. Clean cards, generous whitespace, soft shadows, rounded corners, no clutter.
- **Color palette:** Neutral base (white/off-white/dark slate) with one accent color used sparingly for CTAs and highlights.
- **Typography:** One clean sans-serif font (e.g. Inter), clear hierarchy.
- **Motion:** Subtle micro-interactions on hover/tap (card lift, button scale) — nothing heavy.

---

## 4. Auth Model (Important — Read Carefully)

Intentionally simple because this is for one teacher's real, known students — not public signup.

### Student Login
- Student enters their **name** only.
- App checks Supabase `students` table for an existing row with that name.
  - If found → load that student's UID → go to student panel.
  - If not found → insert new row (Supabase auto-generates UID via `gen_random_uuid()`) → go to student panel.
- No password required for students.

### Teacher Login
- Teacher enters their name, then is prompted for a **special password**.
- Password is submitted to the **Netlify Function** (`/.netlify/functions/verify-teacher-password`), which compares it server-side against a private env variable `TEACHER_PASSWORD`.
- Function returns a simple success/fail response. On success, frontend sets a local flag (e.g. in memory / sessionStorage) to unlock the teacher panel for this session.

### Exam-level protection (the real access control)
- Each exam gets a unique auto-generated **Exam Code** (short, e.g. 6-char alphanumeric).
- Teacher can optionally set an **exam password** when creating it, stored in Supabase.
- Teacher shares Exam Code (+ password, if set) with students offline.
- Password check for entering an exam should go through a Supabase RPC function (`check_exam_password`) so the raw password is never sent to the client — lower stakes than the teacher master password, but still shouldn't be readable directly.

---

## 5. Page Structure & Navigation Flow

```
Landing Page
 ├─→ Student Login → Student Panel
 │                     ├─→ Search Exam by Code
 │                     │     └─→ Enter Password (if protected) → Attempt Exam
 │                     │                                            └─→ Submit → Result + Progress Charts
 │                     └─→ My Profile (past exams, all attempts, charts)
 │
 └─→ Teacher Login → Verify Password (via Netlify Function) → Teacher Panel
                        ├─→ Create Exam (form: title, questions, images, password, multiple-attempts toggle)
                        ├─→ My Exams (list, each with unique Exam Code)
                        └─→ Exam Stats (per exam: student name, 1st-attempt score, status, total attempts)
```

### Landing Page
- Hero title + tagline
- Two large bento cards: "Student" and "Teacher" — each navigates to respective login

### Student Panel
- Header: student name + UID
- Bento grid: "Take an Exam" (search/enter Exam Code) card, "My Results" card, "My Progress" card

### Exam Attempt Page
- Distraction-free question view
- Supports: MCQ (with optional question image + optional answer/option images), text answers
- Submit button → auto-grades MCQs
- Respects `allow_multiple_attempts`: if false and student already has an attempt, show "Already Attempted" instead of the exam

### Student Result Page (per exam)
- Shows current attempt score
- **Line chart**: score across all attempts (X = attempt number, Y = score)
- **Pie chart**: correct vs incorrect breakdown for the most recent attempt

### Teacher Panel
- Header: teacher name
- Bento grid: "Create New Exam" card, "My Exams" list card
- "Create Exam" form generates unique Exam Code on save, shown to teacher to share

### Teacher Exam Stats Page (per exam)
- Table: Student Name | Score (1st attempt only) | Status (Attempted / Not Attempted) | Total Attempts
- Teacher only ever sees the first attempt's score, regardless of retries

---

## 6. Database Schema (Supabase Postgres)

```sql
create extension if not exists "pgcrypto";

create table students (
  uid uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamp default now()
);

create table exams (
  id uuid primary key default gen_random_uuid(),
  exam_code text unique not null,
  teacher_name text not null,
  title text not null,
  exam_password text, -- nullable, if null = no password required
  allow_multiple_attempts boolean default false,
  created_at timestamp default now()
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references exams(id) on delete cascade,
  question_type text not null, -- 'mcq' | 'text'
  question_text text,
  question_image_path text, -- Supabase Storage path, nullable
  options jsonb, -- for MCQ: [{ text, image_path }]
  correct_answer text, -- for MCQ: correct option index/value
  answer_image_path text, -- optional reference answer image
  marks int default 1,
  order_index int
);

create table submissions (
  id uuid primary key default gen_random_uuid(),
  student_uid uuid references students(uid),
  exam_id uuid references exams(id),
  attempt_number int not null default 1,
  score int,
  total_marks int,
  answers jsonb, -- { question_id: student_answer }
  submitted_at timestamp default now()
);
```

**Row Level Security (RLS):** Enable RLS on all tables. Suggested policies for v1 (single trusted classroom, not fully public):
- `students`: allow insert/select for anon key (needed for name-based login to work client-side)
- `exams`: allow select on all columns EXCEPT `exam_password` via a Postgres view (`exams_public`) that omits the password column; verify password via a Postgres function (`check_exam_password(exam_code, input_password) returns boolean`) callable via RPC, so the raw password is never sent to the client
- `questions`: allow select only (no client-side insert/update — only teacher panel writes, and even that can go through a Supabase RPC or be trusted at this small scale)
- `submissions`: allow insert (students submitting) and select filtered by `student_uid` or exam ownership

---

## 7. Supabase Storage Setup

- Create a public bucket named `exam-images`
- Question/answer images uploaded via `supabase.storage.from('exam-images').upload(...)`
- Store the returned `path` in `questions.question_image_path` / `answer_image_path`
- Render images via `supabase.storage.from('exam-images').getPublicUrl(path)`

---

## 8. Netlify Function — Teacher Password Verification

`netlify/functions/verify-teacher-password.js`:
- Accepts POST with `{ password }`
- Compares against `process.env.TEACHER_PASSWORD` (private, non-`VITE_` env var, set in Netlify dashboard)
- Returns `{ success: true }` or `{ success: false }`
- Frontend calls this via `fetch('/.netlify/functions/verify-teacher-password', { method: 'POST', body: JSON.stringify({ password }) })`

---

## 9. Environment Variables

**Public (safe to expose, prefixed `VITE_`, used directly in React):**
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

**Private (server-side only, used in Netlify Function, NOT prefixed `VITE_`):**
- `TEACHER_PASSWORD`

---

## 10. Key Business Logic Rules

1. Exam Code must be short, unique, human-shareable (e.g. `AB12CD`) — generate client-side or via Postgres function, check uniqueness before insert.
2. Teacher password check always goes through the Netlify Function — never compare it in the browser.
3. Exam password check goes through a Supabase RPC function so the stored password is never returned to the client directly.
4. Teacher's stats view: always `WHERE attempt_number = 1` for the score column; separately `COUNT(*) GROUP BY student_uid` for total attempts.
5. Student's own view: all attempts, unrestricted, feeding the line chart.
6. If `allow_multiple_attempts = false`, block re-entry into the exam once one submission exists for that student+exam.

---

## 11. Build Order (suggested)

1. Scaffold Vite + React + Tailwind + React Router
2. Set up Supabase project → run schema SQL → enable RLS + policies → create `exam-images` storage bucket
3. Add the one Netlify Function for teacher password verification
4. Landing page + student/teacher login flows
5. Teacher: create exam form + Supabase Storage image upload
6. Student: exam search + attempt flow + auto-grading
7. Student: results page with Recharts (line + pie)
8. Teacher: exam stats table
9. Polish bento-grid UI across all pages
10. Deploy to Netlify, set env vars, test end-to-end on live URL
