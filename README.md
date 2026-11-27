# RGUKT Ongole Labs

**CSE Lab Exam & Viva Conducting Platform for RGUKT Ongole** — MCQs, programs written in the browser, theory answers and recorded voice viva, each evaluated the moment a student submits.

**Live:** https://chan424.github.io/rgukt-ongole-labs/ · **Owner setup (≈15 min):** [SETUP.md](SETUP.md) · **Security model:** [SECURITY.md](SECURITY.md)

> Until Firebase is connected the site runs in **Preview mode**: the landing page shows sample exams and the
> [3-minute demo exam](https://chan424.github.io/rgukt-ongole-labs/#/demo/demo-ds) works fully in the browser.

---

## What it does

| Who | What they get |
| --- | --- |
| **Anyone (no login)** | Home page lists every published lab exam — subject, lab, faculty, section, duration, question mix, total marks and Live / Scheduled / Closed status — with search and filters. |
| **Students** (`o/s/n/r` + year + digits `@rguktong.ac.in`, e.g. `o234747@rguktong.ac.in`) | Sign in with Google, attempt a live exam with a server-anchored countdown (auto-submits at zero), submit each question and see marks instantly, review results under **My attempts**. Student ID, campus and batch are read from the email. |
| **Faculty** (every other `@rguktong.ac.in`, e.g. `hod.cse@…`) | First-login profile (name, lab handled, sections, designation, optional lab manual). Create lab exams and automatically become that exam's **Exam Admin**: add/edit questions, bulk-import MCQs from Excel, set marks per question, watch submissions live, review every answer, override marks with remarks, reset attempts, export Excel/PDF mark sheets. |
| **Super Admins** (`ncs@rguktong.ac.in`, `dataongole@gmail.com`) | Everything above for every exam, plus a department overview: all exams, all faculty profiles, all submissions, flagged attempts and the append-only audit log. |

### Four question types

- **MCQ** — manual entry or **Excel/CSV upload** (`Question, Option A–D, Correct Answer, Marks, Explanation`) with a one-click template, validation preview and row-level errors. Instant *Correct / Incorrect* and marks.
- **Programming** (C, C++, Python, Java, JavaScript, SQL — **no compiler**) — dark code editor with tab/indent handling. On *Submit & Evaluate* the student sees: **1.** syntax & run-readiness verdict with line-level issues, **2.** AI-written likelihood (0–100 % gauge with reasons, combining code-style markers + paste/typing telemetry), **3.** marks (40 % syntax, 60 % logic vs. the examiner's rubric).
- **Theory** — written answer scored against the examiner's key points; covered / missed points and feedback.
- **Viva** — question shown, student records with the microphone (`MediaRecorder`) while live speech-to-text (`SpeechRecognition`, en-IN) builds an editable transcript (typed fallback if the browser can't transcribe). Shows **% correct**, marks, key points covered / missed. Audio is saved privately to `dataongole@gmail.com`'s Drive.

### Anti-cheat & integrity

Server-timestamped start (`startedAt == request.time` in rules) + duration enforced by Firestore rules (answers after time + 2 min grace are rejected); the clock is corrected against the server's `Date` header; tab switches, window blurs, full-screen exits and pastes are recorded and can only increase; per-question paste/typing telemetry feeds the AI-likelihood score; one-attempt lock per answer; optional per-student MCQ shuffling; copy-blocking on question text; opening/closing time windows.

## Architecture

```
 Browser (React 18 + Vite 6 + MUI 6, GitHub Pages)
   │  Google sign-in (Firebase Auth)        │  every request carries the Firebase ID token
   ▼                                         ▼
 Cloud Firestore (Spark)              Apps Script Web App (runs as dataongole@gmail.com)
  exams/{id}            public meta     • verifies the ID token with Google (accounts:lookup)
  exams/{id}/questions  prompts only    • Drive: Lab Manuals/…, Viva Recordings/<exam>/<student>
  exams/{id}/answerKeys exam admin only • grades server-side: reads answer + protected key,
  submissions/{exam_uid} student          Gemini (key in Script Properties) or the same
   ├ answers/{q}         write-once       deterministic analyzer as the web app
   └ results/{q}         backend / exam admin only — students can never write marks
  faculty/, users/, audit/
```

- **Instant marks for every question type** need the Apps Script backend (answer keys never reach a student's browser). Without it the app runs in **Built-in analyzer mode**: programs still get an instant syntax + AI-likelihood check, and the exam admin awards all marks in one click (*Results → Grade pending answers*); marks then appear on the student's screen live.
- `src/lib/evaluatorCore.js` is the single source of truth for the deterministic analyzer; `npm run build:gs` embeds it into `apps-script/Code.gs`, and CI fails if they drift.

## Develop

```bash
npm install
cp .env.example .env.local      # optional: Firebase + Apps Script values
npm run dev                     # http://localhost:5173
npm test                        # unit tests (vitest)
npm run test:rules              # Firestore rules tests (needs firebase-tools + Java)
npx tsc -b --noEmit && npm run build
npm run build:gs                # regenerate apps-script/Code.gs after editing the evaluator/backend
```

Every push to `main` runs typecheck, unit tests, the Code.gs sync check and the Firestore rules tests, then publishes `dist/` to the `gh-pages` branch.

## Project layout

```
src/
  pages/        LandingPage, ExamPage (lobby → runner → summary), DemoExamPage, ProfilePage (onboarding),
                FacultyHome, ExamEditor, ExamAdminPage (mark sheet), MyAttemptsPage, SuperAdminPage
  components/   ExamRunner, CodeEditor, Recorder, ResultPanel, QuestionDialog, McqImportDialog, StudentDialog, …
  lib/          roles.ts · api.ts (Firestore) · backend.ts (Apps Script client) · evaluatorCore.js + evaluator.ts
                mcqExcel.ts · exporters.ts · grading.ts · AuthContext.tsx · demo.ts
apps-script/    backend.src.js (+ generated Code.gs) and appsscript.json — paste into script.google.com
firestore.rules · tests/ (vitest + rules tests) · .github/workflows/deploy.yml
```
