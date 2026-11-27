# Security model

The repository is public. That is safe because **no secret lives in it**:

| Item | Where it lives | Public? |
| --- | --- | --- |
| Firebase web config (`apiKey`, `projectId`, …) | GitHub repo variables / `src/firebaseConfig.ts` | Yes, by design — it only identifies the project |
| Firestore security rules | `firestore.rules` (published in Firebase) | Yes — enforced on Google's servers |
| Gemini API key, service-account key | Apps Script **Script properties** (dataongole@gmail.com) | **Never** in GitHub |
| Answer keys, rubrics, model answers | `exams/{id}/answerKeys/*` | Exam admin + super admins only |
| Viva recordings | Private files in dataongole@gmail.com Drive | Played back to exam admins through the backend only |

## Enforced on the server (Firestore rules — 79 automated tests in `tests/firestore.rules.test.mjs`)

- Only **Google** sign-in with a **verified** email. Super admins: `ncs@rguktong.ac.in`, `dataongole@gmail.com`. Students: `^[osnr]\d{2}\d+@rguktong.ac.in$`. Faculty: any other `@rguktong.ac.in`. Everything else is denied.
- Role in `users/{uid}` must match the email; nobody can promote themselves.
- Exams: public can read only `published`/`closed` exams. Only faculty create exams and `createdBy` must be themselves; only the creator (Exam Admin) and super admins edit, delete, add questions or read answer keys. Ownership cannot be transferred.
- Questions documents may not contain answer fields (`keys().hasOnly(...)`); students can read them only after starting an attempt.
- Submissions: id must be `{examId}_{uid}`; `startedAt` must equal the server time; the exam must be live; `examOwner` must equal the exam's creator. Students may only update telemetry (monotonic) and submit; they can never write `scores`, `totalScore` or any `results/*` document, and can never read another student's work.
- Answers are write-once (unless the exam admin turned off the one-attempt lock) and rejected after `startedAt + duration + 2 min` or after the exam's closing time.
- The audit log is append-only and its `actor` must be the signed-in user.

## Backend (Apps Script)

- Every request's Firebase ID token is verified by Google (`identitytoolkit … accounts:lookup`) — signature, expiry and project — before anything else runs; the role is re-derived from the verified email.
- Grading reads the stored answer and the protected key server-side and writes marks with a service account; the browser never sees keys.
- Student work is wrapped as untrusted data in AI prompts; AI scores are clamped and combined with deterministic checks.
- Uploads are type- and size-checked; viva uploads require an in-progress attempt for that exam.

## Owner checklist

- [ ] Publish the latest `firestore.rules` after every change to it.
- [ ] Keep the service-account JSON only in Script properties; delete the downloaded file afterwards.
- [ ] Review **Super admin → Audit log** and **Flagged attempts** after each exam.
