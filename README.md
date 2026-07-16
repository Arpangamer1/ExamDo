# ExamDo — Design & Structure README

## What this is
A free, single-teacher online exam platform. Teacher creates exams, students attempt them via a shared Exam Code (+ optional password), teacher reviews first-attempt scores and attempt counts.

## Stack
- Vite + React (SPA) → deployed on Netlify
- Supabase Postgres → structured data
- Supabase Storage → question/answer images
- 1 Netlify Function → teacher password verification (the only server-side logic)
- Tailwind CSS → styling
- Recharts → student progress charts
- React Router → routing

---

## Page Map & Navigation

```
/ (Landing Page)
│
├── /student/login
│     → enter name → creates/loads profile in Supabase → redirect to /student/panel
│
├── /student/panel
│     ├── card: "Take an Exam" → input Exam Code → /student/exam/[examCode]
│     ├── card: "My Results"   → /student/results
│     └── card: "My Progress"  → /student/progress
│
├── /student/exam/[examCode]
│     → if password-protected: modal prompt → verify via Supabase RPC → load questions
│     → if already attempted AND allow_multiple_attempts=false → "Already Attempted" screen
│     → submit → /student/exam/[examCode]/result
│
├── /student/exam/[examCode]/result
│     → current attempt score
│     → line chart: score per attempt (if multiple attempts allowed)
│     → pie chart: correct vs incorrect (latest attempt)
│
├── /teacher/login
│     → enter name → enter special password → verified via Netlify Function → /teacher/panel
│
├── /teacher/panel
│     ├── card: "Create New Exam" → /teacher/create-exam
│     └── card: "My Exams" → list → /teacher/exam/[examCode]/stats
│
├── /teacher/create-exam
│     → title, questions (MCQ/text + image upload to Supabase Storage), password toggle, multiple-attempts toggle
│     → on submit: generates Exam Code, shown to teacher to copy/share
│
└── /teacher/exam/[examCode]/stats
      → table: Student Name | Score (1st attempt) | Status | Total Attempts
```

---

## Landing Page
- Bento-style hero: big title, short tagline
- Two large cards side by side (or stacked on mobile): **Student** / **Teacher**
- Minimal nav, no clutter — this page is just a fork in the road

## Student Panel
- Greeting with student name
- 3 bento cards: Take an Exam, My Results, My Progress
- "Take an Exam" is the primary action — largest/most prominent card

## Teacher Panel
- Greeting with teacher name
- 2 bento cards: Create New Exam, My Exams
- "My Exams" shows each exam as a card with title + Exam Code + quick stats preview (e.g. "6/10 attempted")

## Exam Attempt Screen
- Scroll list of all questions (simplest to build first vs. one-at-a-time)
- MCQ: options as selectable cards, images inline if attached
- Text questions: simple textarea
- Progress indicator (e.g. "Question 3 of 10")

## Results & Progress (Student)
- Score prominently displayed (e.g. "8 / 10")
- Line chart: X = attempt number, Y = score — only shown if exam allows multiple attempts
- Pie chart: correct vs incorrect split for most recent attempt

## Stats Screen (Teacher)
- Clean data table, sortable by score
- Status badge: green "Attempted" / gray "Not Attempted"
- Attempt count shown as a small number/badge next to score

---

## Design Tokens (suggested starting point)
- Font: Inter or similar clean sans-serif
- Background: `#FAFAFA` (light)
- Card background: `#FFFFFF` with `shadow-sm` and `rounded-2xl`
- Accent color: pick one (e.g. indigo `#4F46E5` or teal `#0D9488`) — used only for primary buttons and active states
- Spacing: generous padding inside cards (`p-6` to `p-8`), consistent gap in bento grid (`gap-4` to `gap-6`)

---

## Why Supabase instead of Neon + Netlify Blobs
Since the app moved from Next.js to Vite + React (a pure static frontend, no server), a single service that provides both database AND file storage — reachable directly from the browser via a public anon key — is simpler than juggling two separate free tiers. Supabase gives:
- Postgres database (500MB free)
- File storage (1GB free)
- Row Level Security so the anon key can safely be public
- A JS SDK that works great in a Vite SPA with zero backend code

The **only** exception is the teacher's master password — that must never sit in frontend code or a `VITE_`-prefixed env var, since those are visible in the browser. That's why one small Netlify Function exists solely for that check.

---

## Notes for Future Scale
- Add email verification for students when opening up beyond one class
- Move teacher password to a per-teacher hashed password in Supabase (with proper auth) if supporting multiple teachers
- Add manual grading UI if text-answer questions need teacher review instead of pure auto-grade
- Consider Supabase Auth (built-in) if the app ever needs real user sessions instead of name-only login
