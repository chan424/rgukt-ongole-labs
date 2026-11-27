// Firestore security-rules tests. Needs the Firestore emulator:
//   npx firebase-tools emulators:exec --only firestore "node tests/firestore.rules.test.mjs"
// (or start the emulator yourself on FIRESTORE_EMULATOR_HOST, default 127.0.0.1:8086).
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8086').split(':');
const env = await initializeTestEnvironment({
  projectId: 'demo-rgukt-ongole-labs',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host, port: Number(port) },
});

const G = (email, extra = {}) => ({ email, email_verified: true, firebase: { sign_in_provider: 'google.com' }, ...extra });
const ctx = (uid, tok) => env.authenticatedContext(uid, tok).firestore();
const anon = env.unauthenticatedContext().firestore();

const exam = (over = {}) => ({
  subject: 'Data Structures', lab: 'DS Lab', section: 'CSE-A', durationMinutes: 60, instructions: '', status: 'published',
  startAt: null, endAt: null, oneAttempt: true, shuffleMcq: false, manualUrl: '', manualName: '',
  createdBy: 'fac1', createdByEmail: 'ravi.cse@rguktong.ac.in', createdByName: 'Ravi', mix: { mcq: 1, code: 1, theory: 0, viva: 0 },
  totalMarks: 12, questionCount: 2, createdAt: Timestamp.now(), updatedAt: Timestamp.now(), ...over,
});
const tel0 = { tabSwitches: 0, blurs: 0, pastes: 0, fullscreenExits: 0 };

await env.clearFirestore();
await env.withSecurityRulesDisabled(async (c) => {
  const db = c.firestore();
  await setDoc(doc(db, 'exams/E1'), exam());
  await setDoc(doc(db, 'exams/E1/questions/q1'), { type: 'mcq', order: 1, prompt: 'Pick B', marks: 2, options: ['a', 'b'] });
  await setDoc(doc(db, 'exams/E1/answerKeys/q1'), { type: 'mcq', correct: 'B' });
  await setDoc(doc(db, 'exams/DRAFT'), exam({ status: 'draft' }));
  await setDoc(doc(db, 'exams/FUTURE'), exam({ startAt: Date.now() + 86400000 }));
  await setDoc(doc(db, 'exams/PRACTICE'), exam({ oneAttempt: false }));
  await setDoc(doc(db, 'exams/PRACTICE/questions/q1'), { type: 'theory', order: 1, prompt: 'Explain', marks: 5 });
  await setDoc(doc(db, 'exams/E2'), exam({ createdBy: 'fac2', createdByEmail: 'hod.cse@rguktong.ac.in' }));
  await setDoc(doc(db, 'submissions/E1_other'), { examId: 'E1', examOwner: 'fac1', uid: 'other', email: 's221111@rguktong.ac.in', studentId: 'S221111', name: 'X', status: 'in_progress', startedAt: Timestamp.now(), telemetry: tel0, answered: [] });
  await setDoc(doc(db, 'submissions/E1_late'), { examId: 'E1', examOwner: 'fac1', uid: 'late', email: 'n231111@rguktong.ac.in', studentId: 'N231111', name: 'L', status: 'in_progress', startedAt: Timestamp.fromMillis(Date.now() - 3 * 3600_000), telemetry: tel0, answered: [] });
});

let pass = 0, fail = 0;
async function t(name, p) { try { await p; pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '-', String(e.message).split('\n')[0]); } }

const stu = ctx('stu', G('O234747@rguktong.ac.in'));
const stu2 = ctx('other', G('s221111@rguktong.ac.in'));
const late = ctx('late', G('n231111@rguktong.ac.in'));
const fac1 = ctx('fac1', G('ravi.cse@rguktong.ac.in'));
const fac2 = ctx('fac2', G('hod.cse@rguktong.ac.in'));
const ncs = ctx('ncs', G('ncs@rguktong.ac.in'));
const data = ctx('data', G('dataongole@gmail.com'));
const gmail = ctx('g', G('someone@gmail.com'));
const unverified = ctx('u', { email: 'o221234@rguktong.ac.in', email_verified: false, firebase: { sign_in_provider: 'google.com' } });
const pwd = ctx('p', { email: 'o221235@rguktong.ac.in', email_verified: true, firebase: { sign_in_provider: 'password' } });

console.log('Public landing page');
await t('signed-out visitor reads a published exam', assertSucceeds(getDoc(doc(anon, 'exams/E1'))));
await t('signed-out visitor lists published/closed exams', assertSucceeds(getDocs(query(collection(anon, 'exams'), where('status', 'in', ['published', 'closed'])))));
await t('signed-out visitor cannot read a draft', assertFails(getDoc(doc(anon, 'exams/DRAFT'))));
await t('signed-out visitor cannot list all exams', assertFails(getDocs(collection(anon, 'exams'))));
await t('signed-out visitor cannot read questions', assertFails(getDoc(doc(anon, 'exams/E1/questions/q1'))));

console.log('Domain & role enforcement');
await t('student creates own user profile', assertSucceeds(setDoc(doc(stu, 'users/stu'), { uid: 'stu', email: 'o234747@rguktong.ac.in', role: 'student', name: 'Student', studentId: 'O234747', batch: 'O23' })));
await t('student cannot claim faculty role', assertFails(setDoc(doc(stu, 'users/stu'), { uid: 'stu', email: 'o234747@rguktong.ac.in', role: 'faculty', name: 'S' })));
await t('faculty cannot claim superadmin', assertFails(setDoc(doc(fac1, 'users/fac1'), { uid: 'fac1', email: 'ravi.cse@rguktong.ac.in', role: 'superadmin', name: 'R' })));
await t('dataongole@gmail.com is superadmin', assertSucceeds(setDoc(doc(data, 'users/data'), { uid: 'data', email: 'dataongole@gmail.com', role: 'superadmin', name: 'Data' })));
await t('ncs@ is superadmin (not faculty)', assertSucceeds(setDoc(doc(ncs, 'users/ncs'), { uid: 'ncs', email: 'ncs@rguktong.ac.in', role: 'superadmin', name: 'NCS' })));
await t('other gmail.com rejected', assertFails(setDoc(doc(gmail, 'users/g'), { uid: 'g', email: 'someone@gmail.com', role: 'faculty', name: 'G' })));
await t('unverified email rejected', assertFails(setDoc(doc(unverified, 'users/u'), { uid: 'u', email: 'o221234@rguktong.ac.in', role: 'student', name: 'U' })));
await t('password provider rejected', assertFails(setDoc(doc(pwd, 'users/p'), { uid: 'p', email: 'o221235@rguktong.ac.in', role: 'student', name: 'P' })));
await t('gmail cannot read faculty profiles', assertFails(getDocs(collection(gmail, 'faculty'))));

console.log('Faculty onboarding');
const prof = { uid: 'fac1', email: 'ravi.cse@rguktong.ac.in', name: 'Ravi Kumar', labs: 'DS Lab', sections: 'CSE-A', designation: 'Asst. Prof', manualUrl: '', manualName: '', onboarded: true };
await t('faculty saves own profile', assertSucceeds(setDoc(doc(fac1, 'faculty/fac1'), prof)));
await t('faculty cannot write another profile', assertFails(setDoc(doc(fac2, 'faculty/fac1'), { ...prof, email: 'hod.cse@rguktong.ac.in' })));
await t('student cannot create faculty profile', assertFails(setDoc(doc(stu, 'faculty/stu'), { ...prof, uid: 'stu', email: 'o234747@rguktong.ac.in' })));

console.log('Exam ownership');
const mine = exam({ status: 'draft' });
await t('faculty creates exam as owner', assertSucceeds(setDoc(doc(fac1, 'exams/NEW'), mine)));
await t('faculty cannot create exam for someone else', assertFails(setDoc(doc(fac2, 'exams/NEW2'), mine)));
await t('student cannot create exam', assertFails(setDoc(doc(stu, 'exams/S1'), { ...mine, createdBy: 'stu', createdByEmail: 'o234747@rguktong.ac.in' })));
await t('owner reads own draft', assertSucceeds(getDoc(doc(fac1, 'exams/NEW'))));
await t('owner lists own exams', assertSucceeds(getDocs(query(collection(fac1, 'exams'), where('createdBy', '==', 'fac1')))));
await t('other faculty cannot read draft', assertFails(getDoc(doc(fac2, 'exams/NEW'))));
await t('owner publishes', assertSucceeds(updateDoc(doc(fac1, 'exams/NEW'), { status: 'published' })));
await t('other faculty cannot edit exam', assertFails(updateDoc(doc(fac2, 'exams/E1'), { subject: 'Hacked' })));
await t('owner cannot transfer ownership', assertFails(updateDoc(doc(fac1, 'exams/E1'), { createdBy: 'fac2' })));
await t('superadmin edits any exam', assertSucceeds(updateDoc(doc(ncs, 'exams/E2'), { instructions: 'Reviewed' })));
await t('superadmin lists every exam incl. drafts', assertSucceeds(getDocs(collection(data, 'exams'))));
await t('owner adds a question', assertSucceeds(setDoc(doc(fac1, 'exams/E1/questions/q2'), { type: 'code', order: 2, prompt: 'Write fact', marks: 10, language: 'c', starterCode: '' })));
await t('question doc cannot carry an answer key', assertFails(setDoc(doc(fac1, 'exams/E1/questions/q3'), { type: 'mcq', order: 3, prompt: 'x', marks: 1, options: ['a', 'b'], correct: 'A' })));
await t('other faculty cannot add questions', assertFails(setDoc(doc(fac2, 'exams/E1/questions/q9'), { type: 'theory', order: 9, prompt: 'x', marks: 1 })));
await t('owner writes answer key', assertSucceeds(setDoc(doc(fac1, 'exams/E1/answerKeys/q2'), { type: 'code', rubric: 'loop' })));
await t('other faculty cannot read answer keys', assertFails(getDoc(doc(fac2, 'exams/E1/answerKeys/q1'))));
await t('superadmin reads answer keys', assertSucceeds(getDoc(doc(data, 'exams/E1/answerKeys/q1'))));

console.log('Student attempt');
const start = (examId, uid, emailAddr, over = {}) => ({ examId, examOwner: 'fac1', uid, email: emailAddr, studentId: 'O234747', name: 'Student', status: 'in_progress', startedAt: serverTimestamp(), telemetry: tel0, answered: [], ...over });
await t('student cannot read questions before starting', assertFails(getDoc(doc(stu, 'exams/E1/questions/q1'))));
await t('student cannot start a draft exam', assertFails(setDoc(doc(stu, 'submissions/DRAFT_stu'), start('DRAFT', 'stu', 'o234747@rguktong.ac.in'))));
await t('student cannot start a scheduled exam early', assertFails(setDoc(doc(stu, 'submissions/FUTURE_stu'), start('FUTURE', 'stu', 'o234747@rguktong.ac.in'))));
await t('student cannot fake examOwner', assertFails(setDoc(doc(stu, 'submissions/E1_stu'), start('E1', 'stu', 'o234747@rguktong.ac.in', { examOwner: 'stu' }))));
await t('student cannot pre-fill marks', assertFails(setDoc(doc(stu, 'submissions/E1_stu'), start('E1', 'stu', 'o234747@rguktong.ac.in', { totalScore: 100 }))));
await t('student cannot backdate startedAt', assertFails(setDoc(doc(stu, 'submissions/E1_stu'), start('E1', 'stu', 'o234747@rguktong.ac.in', { startedAt: Timestamp.fromMillis(Date.now() + 3600_000) }))));
await t('student cannot start for another uid', assertFails(setDoc(doc(stu, 'submissions/E1_other2'), start('E1', 'other2', 'o234747@rguktong.ac.in'))));
await t('student starts a live exam', assertSucceeds(setDoc(doc(stu, 'submissions/E1_stu'), start('E1', 'stu', 'o234747@rguktong.ac.in'))));
await t('student reads questions after starting', assertSucceeds(getDocs(collection(stu, 'exams/E1/questions'))));
await t('student can NEVER read answer keys', assertFails(getDoc(doc(stu, 'exams/E1/answerKeys/q1'))));
await t('student can NEVER list answer keys', assertFails(getDocs(collection(stu, 'exams/E1/answerKeys'))));
await t('student submits an answer', assertSucceeds(setDoc(doc(stu, 'submissions/E1_stu/answers/q1'), { qId: 'q1', type: 'mcq', response: 'B', submittedAt: serverTimestamp() })));
await t('one-attempt lock: cannot change a submitted answer', assertFails(setDoc(doc(stu, 'submissions/E1_stu/answers/q1'), { qId: 'q1', type: 'mcq', response: 'A', submittedAt: serverTimestamp() })));
await t('answer for a non-existent question rejected', assertFails(setDoc(doc(stu, 'submissions/E1_stu/answers/zz'), { qId: 'zz', type: 'mcq', response: 'B', submittedAt: serverTimestamp() })));
await t('student cannot write own result/marks', assertFails(setDoc(doc(stu, 'submissions/E1_stu/results/q1'), { marks: 2 })));
await t('student cannot set totalScore', assertFails(updateDoc(doc(stu, 'submissions/E1_stu'), { totalScore: 99 })));
await t('student cannot reset tab-switch counter', assertFails(updateDoc(doc(stu, 'submissions/E1_stu'), { telemetry: { ...tel0, tabSwitches: -1 } })));
await t('student records telemetry', assertSucceeds(updateDoc(doc(stu, 'submissions/E1_stu'), { telemetry: { ...tel0, tabSwitches: 2 }, answered: ['q1'] })));
await t('student cannot read another student submission', assertFails(getDoc(doc(stu, 'submissions/E1_other'))));
await t('student cannot read another student answers', assertFails(getDocs(collection(stu, 'submissions/E1_other/answers'))));
await t('student cannot list submissions of the exam', assertFails(getDocs(query(collection(stu, 'submissions'), where('examId', '==', 'E1')))));
await t('late student (timer expired) cannot answer', assertFails(setDoc(doc(late, 'submissions/E1_late/answers/q1'), { qId: 'q1', type: 'mcq', response: 'B', submittedAt: serverTimestamp() })));
await t('student final-submits', assertSucceeds(updateDoc(doc(stu, 'submissions/E1_stu'), { status: 'submitted', submittedAt: serverTimestamp() })));
await t('student cannot reopen after submit', assertFails(updateDoc(doc(stu, 'submissions/E1_stu'), { status: 'in_progress' })));
await t('no answers after final submit', assertFails(setDoc(doc(stu, 'submissions/E1_stu/answers/q2'), { qId: 'q2', type: 'code', response: 'int main(){}', submittedAt: serverTimestamp() })));
await t('student reads own submission', assertSucceeds(getDoc(doc(stu, 'submissions/E1_stu'))));
await t('student cannot delete own submission', assertFails(deleteDoc(doc(stu, 'submissions/E1_stu'))));
await t('practice exam: student can revise answer', (async () => {
  await assertSucceeds(setDoc(doc(stu, 'submissions/PRACTICE_stu'), start('PRACTICE', 'stu', 'o234747@rguktong.ac.in')));
  await assertSucceeds(setDoc(doc(stu, 'submissions/PRACTICE_stu/answers/q1'), { qId: 'q1', type: 'theory', response: 'v1', submittedAt: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(stu, 'submissions/PRACTICE_stu/answers/q1'), { qId: 'q1', type: 'theory', response: 'v2', submittedAt: serverTimestamp() }));
})());

console.log('Exam admin marks access');
await t('exam owner lists its submissions', assertSucceeds(getDocs(query(collection(fac1, 'submissions'), where('examId', '==', 'E1'), where('examOwner', '==', 'fac1')))));
await t('exam owner reads a student answer', assertSucceeds(getDoc(doc(fac1, 'submissions/E1_stu/answers/q1'))));
await t('exam owner writes a grade', assertSucceeds(setDoc(doc(fac1, 'submissions/E1_stu/results/q1'), { qId: 'q1', type: 'mcq', marks: 2, maxMarks: 2, engine: 'builtin' })));
await t('exam owner overrides totals', assertSucceeds(updateDoc(doc(fac1, 'submissions/E1_stu'), { scores: { q1: 2 }, totalScore: 2, maxScore: 12 })));
await t('exam owner cannot alter student identity', assertFails(updateDoc(doc(fac1, 'submissions/E1_stu'), { email: 'x@rguktong.ac.in' })));
await t('other faculty cannot list E1 submissions', assertFails(getDocs(query(collection(fac2, 'submissions'), where('examId', '==', 'E1'), where('examOwner', '==', 'fac1')))));
await t('other faculty cannot read a submission', assertFails(getDoc(doc(fac2, 'submissions/E1_stu'))));
await t('other faculty cannot write grades', assertFails(setDoc(doc(fac2, 'submissions/E1_stu/results/q1'), { marks: 0 })));
await t('superadmin lists all submissions of an exam', assertSucceeds(getDocs(query(collection(ncs, 'submissions'), where('examId', '==', 'E1')))));
await t('superadmin reads any results', assertSucceeds(getDocs(collection(data, 'submissions/E1_stu/results'))));
await t('student reads own results', assertSucceeds(getDoc(doc(stu, 'submissions/E1_stu/results/q1'))));
await t('exam owner resets an attempt', assertSucceeds(deleteDoc(doc(fac1, 'submissions/E1_other'))));

console.log('Audit log');
await t('user appends audit entry', assertSucceeds(setDoc(doc(fac1, 'audit/a1'), { actor: 'ravi.cse@rguktong.ac.in', action: 'exam.create', target: 'exams/NEW', detail: '', at: serverTimestamp() })));
await t('cannot forge audit actor', assertFails(setDoc(doc(fac1, 'audit/a2'), { actor: 'ncs@rguktong.ac.in', action: 'x', target: '', detail: '', at: serverTimestamp() })));
await t('faculty cannot read audit', assertFails(getDocs(collection(fac1, 'audit'))));
await t('superadmin reads audit', assertSucceeds(getDocs(collection(data, 'audit'))));
await t('audit is append-only', assertFails(updateDoc(doc(ncs, 'audit/a1'), { detail: 'edited' })));

console.log(`\n${pass} passed, ${fail} failed`);
await env.cleanup();
process.exit(fail ? 1 : 0);
