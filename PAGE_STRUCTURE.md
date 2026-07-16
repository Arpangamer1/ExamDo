# ExamDo — Full Page Element Spec

Every page listed with every element, button, input, and feature it must contain. Use this alongside MASTER_PROMPT.md and README.md when building. Stack: Vite + React + React Router + Supabase (DB + Storage) + 1 Netlify Function.

---

## 1. `/` — Landing Page

**Elements:**
- Top bar: logo/site name "ExamDo" (left), nothing else needed
- Hero section: big title (e.g. "ExamDo"), one-line tagline (e.g. "Simple online exams for your classroom")
- Two large bento cards, side-by-side (stack on mobile):
  - **Student card**: icon, "Student" label, short subtext ("Take exams, track your progress"), click → `/student/login`
  - **Teacher card**: icon, "Teacher" label, short subtext ("Create and manage exams"), click → `/teacher/login`
- Footer (optional): small text, no links needed for v1

**Features:** Pure entry fork, no data fetching, `react-router` `Link` components.

---

## 2. `/student/login`

**Elements:**
- Back arrow → `/`
- Heading: "Enter your name"
- Text input: student name
- Primary button: "Continue"
- Helper text below input: "New here? Your profile will be created automatically."

**Features:**
- On submit: query Supabase `students` table (`select * from students where name = ?`)
  - If found → store UID (e.g. in React context or sessionStorage) → navigate to `/student/panel`
  - If not found → `insert into students (name)` → Supabase returns generated UID → store it → navigate
- Basic validation: non-empty, trim whitespace

---

## 3. `/student/panel`

**Elements:**
- Header bar: student name (top-left), optional "Switch name" link (clears stored UID, back to login)
- Bento grid, 3 cards:
  1. **"Take an Exam"** (largest/primary card): input field for Exam Code + "Go" button
  2. **"My Results"** card: short label, click → `/student/results`
  3. **"My Progress"** card: short label, click → `/student/progress`

**Features:**
- Exam Code input: on submit, query `exams_public` view for matching `exam_code`
  - Not found → inline error "Exam not found"
  - Found and `exam_password` required → show password modal before navigating
  - Found and no password → navigate directly to `/student/exam/[examCode]`

---

## 4. `/student/exam/:examCode` — Password Gate (modal/step, same route)

**Elements:**
- Modal or full-screen step: "This exam is protected"
- Password input field
- Submit button
- Error message area (wrong password)

**Features:**
- Calls Supabase RPC `check_exam_password(exam_code, input_password)` — returns boolean, never exposes stored password to client
- On success: proceeds to load exam questions
- On failure: shows error, allows retry (no lockout needed for v1)

---

## 5. `/student/exam/:examCode` — Exam Attempt View

**Elements:**
- Header: exam title, progress indicator ("Question 3 of 10")
- Scrollable question list, each question shows:
  - Question number
  - Question text
  - Question image (if `question_image_path` set) — rendered via Supabase public URL
  - If MCQ: selectable option cards (with option images if attached)
  - If text type: textarea input
- Bottom bar: "Submit Exam" button (sticky/fixed)
- Confirmation dialog on submit: "Are you sure? You can't change answers after submitting." (softer wording if multiple attempts allowed)

**Features:**
- Loads all `questions` rows for this `exam_id`
- Checks `allow_multiple_attempts`:
  - If false and a submission already exists for this student+exam → redirect to `/student/exam/:examCode/already-attempted`
- Tracks answers in local React state as student progresses
- On submit: auto-grades MCQs client-side against `correct_answer`, inserts row into `submissions` with correct `attempt_number` (query max existing attempt_number for this student+exam, +1)
- Navigates to result page after submit

---

## 6. `/student/exam/:examCode/already-attempted`

**Elements:**
- Message: "You've already attempted this exam."
- Shows the score they got
- Button: "Back to Panel" → `/student/panel`

**Features:** Static display, fetches the existing submission's score to show.

---

## 7. `/student/exam/:examCode/result`

**Elements:**
- Score display: large text, e.g. "8 / 10"
- **Line chart** (Recharts): X-axis = attempt number, Y-axis = score — only rendered if `allow_multiple_attempts = true` and more than 1 attempt exists
- **Pie chart** (Recharts): correct vs incorrect split, for the just-submitted attempt
- Button: "Back to Panel" → `/student/panel`
- Button (if multiple attempts allowed): "Attempt Again" → back to `/student/exam/:examCode`

**Features:**
- Fetches all `submissions` for this student+exam to build the line chart
- Fetches per-question correctness (from stored `answers` jsonb vs `questions.correct_answer`) for the pie chart

---

## 8. `/student/results`

**Elements:**
- List/grid of all exams the student has attempted
- Each item: exam title, score (1st attempt), date, click → `/student/exam/:examCode/result`

**Features:** Query `submissions` joined with `exams` filtered by `student_uid`, `attempt_number = 1`.

---

## 9. `/student/progress`

**Elements:**
- Selector dropdown to pick an exam, or small-multiples of line charts (one per exam attempted)
- Overall stats card (optional): total exams attempted, average score

**Features:** Reuses chart components from result page, aggregated across exams for this student.

---

## 10. `/teacher/login`

**Elements:**
- Back arrow → `/`
- Heading: "Teacher Login"
- Step 1: Text input for teacher name → "Continue" button
- Step 2 (after step 1): Password input field → "Login" button
- Error message area (wrong password)

**Features:**
- Password sent via `fetch` POST to `/.netlify/functions/verify-teacher-password`
- On `{ success: true }` → store a session flag (e.g. sessionStorage `isTeacher = true`) → navigate to `/teacher/panel`
- On failure → show inline error

---

## 11. `/teacher/panel`

**Elements:**
- Header: teacher name (top-left)
- Bento grid, 2 cards:
  1. **"Create New Exam"** → `/teacher/create-exam`
  2. **"My Exams"** → list preview (exam title + quick attempted count) → click through to `/teacher/exam/:examCode/stats`

**Features:**
- Route guard: if `sessionStorage.isTeacher` isn't set, redirect to `/teacher/login`
- "My Exams" shows a mini-list (top 3-5 recent) with "View All" if more exist

---

## 12. `/teacher/create-exam`

**Elements:**
- Heading: "Create New Exam"
- Input: Exam title
- Toggle: "Password protect this exam?" → reveals password input if on
- Toggle: "Allow multiple attempts?"
- Question builder section:
  - "Add Question" button
  - Per question block:
    - Dropdown: question type (MCQ / Text)
    - Textarea: question text
    - Image upload: question image (optional) → uploads to Supabase Storage bucket `exam-images`
    - If MCQ: dynamic list of option inputs (add/remove options), each with optional image upload, radio button to mark correct answer
    - If Text: optional reference answer image upload
    - Marks input (default 1)
    - "Remove Question" button
- "Save Exam" button (bottom, sticky)

**Features:**
- Image uploads: `supabase.storage.from('exam-images').upload(path, file)` on file select, store returned path in local state
- On save: generate unique `exam_code` (random alphanumeric, check uniqueness against `exams` table), insert into `exams`, then bulk-insert into `questions`
- After save: success screen/modal showing generated Exam Code with "Copy" button, reminder to share it (+ password if set) with students

---

## 13. `/teacher/exam/:examCode/stats`

**Elements:**
- Heading: exam title + Exam Code displayed with copy button
- Summary bar: total students attempted / average score
- Data table, columns:
  - Student Name
  - Score (1st attempt only)
  - Status badge: "Attempted" (green) / "Not Attempted" (gray)
  - Total Attempts (number)
- Sortable column headers (at least by score)
- Optional: "Export as CSV" button

**Features:**
- Query: join `students` + `submissions` filtered to this `exam_id`, `attempt_number = 1` for score column, separate `count(*) group by student_uid` for total attempts

---

## Shared/Global Elements

- **Password modals** (student exam gate, teacher login step 2): consistent styling, reusable component
- **Image upload component**: reusable across question creation, handles Supabase Storage upload + preview + remove
- **Toast/notification system**: for save success, errors, copy-to-clipboard confirmations
- **Loading states**: skeleton loaders for panel cards and stats table while data fetches
- **Empty states**: "No exams yet" / "No attempts yet" placeholders where lists could be empty
- **Route guards**: teacher routes check `sessionStorage.isTeacher`; student routes check stored student UID exists, else redirect to respective login
