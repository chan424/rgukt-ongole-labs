import {
  collection, doc, getDoc, getDocs, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch, addDoc, limit,
  type Unsubscribe,
} from 'firebase/firestore';
import { requireDb } from './firebase';
import type { Identity } from './roles';
import type { Answer, AnswerKey, EditableQuestion, Exam, FacultyProfile, GradeResult, Question, QuestionMix, Submission } from './types';
import { round2 } from './examStatus';

const db = () => requireDb();
const asExam = (id: string, d: Record<string, unknown>): Exam => ({ id, ...(d as Omit<Exam, 'id'>) });

/* ------------------------------ exams ------------------------------ */

export function watchPublicExams(cb: (rows: Exam[]) => void, onErr: (e: Error) => void): Unsubscribe {
  const q = query(collection(db(), 'exams'), where('status', 'in', ['published', 'closed']));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => asExam(d.id, d.data()))), onErr);
}

export function watchMyExams(uid: string, all: boolean, cb: (rows: Exam[]) => void, onErr: (e: Error) => void): Unsubscribe {
  const q = all ? collection(db(), 'exams') : query(collection(db(), 'exams'), where('createdBy', '==', uid));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => asExam(d.id, d.data()))), onErr);
}

export async function getExam(id: string): Promise<Exam | null> {
  const s = await getDoc(doc(db(), 'exams', id));
  return s.exists() ? asExam(s.id, s.data()) : null;
}

export type ExamInput = Omit<Exam, 'id' | 'createdBy' | 'createdByEmail' | 'mix' | 'totalMarks' | 'questionCount' | 'createdAt' | 'updatedAt'>;

export async function createExam(input: ExamInput, owner: { uid: string; email: string }): Promise<string> {
  const ref = doc(collection(db(), 'exams'));
  await setDoc(ref, {
    ...input, createdBy: owner.uid, createdByEmail: owner.email,
    mix: { mcq: 0, code: 0, theory: 0, viva: 0 }, totalMarks: 0, questionCount: 0,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  await audit(owner.email, 'exam.create', `exams/${ref.id}`, `${input.subject} / ${input.lab}`);
  return ref.id;
}

export async function updateExam(id: string, patch: Partial<ExamInput>): Promise<void> {
  await updateDoc(doc(db(), 'exams', id), { ...patch, updatedAt: serverTimestamp() });
}

export async function deleteExam(id: string, actor: string): Promise<void> {
  const qs = await getDocs(collection(db(), 'exams', id, 'questions'));
  const ks = await getDocs(collection(db(), 'exams', id, 'answerKeys'));
  const b = writeBatch(db());
  qs.docs.forEach((d) => b.delete(d.ref));
  ks.docs.forEach((d) => b.delete(d.ref));
  b.delete(doc(db(), 'exams', id));
  await b.commit();
  await audit(actor, 'exam.delete', `exams/${id}`, '');
}

/* ---------------------------- questions ---------------------------- */

export async function listQuestions(examId: string): Promise<Question[]> {
  const s = await getDocs(query(collection(db(), 'exams', examId, 'questions'), orderBy('order')));
  return s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Question, 'id'>) }));
}

export async function listEditableQuestions(examId: string): Promise<EditableQuestion[]> {
  const [qs, ks] = await Promise.all([listQuestions(examId), getDocs(collection(db(), 'exams', examId, 'answerKeys'))]);
  const keys = new Map(ks.docs.map((d) => [d.id, { id: d.id, ...(d.data() as Omit<AnswerKey, 'id'>) }]));
  return qs.map((q) => ({ ...q, key: keys.get(q.id) || { id: q.id, type: q.type } }));
}

export async function listAnswerKeys(examId: string): Promise<Map<string, AnswerKey>> {
  const ks = await getDocs(collection(db(), 'exams', examId, 'answerKeys'));
  return new Map(ks.docs.map((d) => [d.id, { id: d.id, ...(d.data() as Omit<AnswerKey, 'id'>) }]));
}

function splitQuestion(q: EditableQuestion): { pub: Record<string, unknown>; key: Record<string, unknown> } {
  const pub: Record<string, unknown> = { type: q.type, order: q.order, prompt: q.prompt.trim(), marks: Number(q.marks) };
  const key: Record<string, unknown> = { type: q.type };
  if (q.type === 'mcq') { pub.options = (q.options || []).map((o) => o.trim()); key.correct = q.key.correct || 'A'; key.explanation = q.key.explanation || ''; }
  if (q.type === 'code') { pub.language = q.language || 'c'; pub.starterCode = q.starterCode || ''; key.rubric = q.key.rubric || ''; key.modelAnswer = q.key.modelAnswer || ''; }
  if (q.type === 'theory') { key.rubric = q.key.rubric || ''; key.modelAnswer = q.key.modelAnswer || ''; }
  if (q.type === 'viva') { pub.maxSeconds = Number(q.maxSeconds || 120); key.rubric = q.key.rubric || ''; key.modelAnswer = q.key.modelAnswer || ''; }
  return { pub, key };
}

export function summarise(qs: Pick<Question, 'type' | 'marks'>[]): { mix: QuestionMix; totalMarks: number; questionCount: number } {
  const mix: QuestionMix = { mcq: 0, code: 0, theory: 0, viva: 0 };
  let total = 0;
  qs.forEach((q) => { mix[q.type]++; total += Number(q.marks) || 0; });
  return { mix, totalMarks: round2(total), questionCount: qs.length };
}

/** Saves questions (public prompt + private key) and refreshes the exam's public totals. */
export async function saveQuestions(examId: string, changed: EditableQuestion[], all: EditableQuestion[]): Promise<void> {
  for (let i = 0; i < changed.length; i += 200) {
    const b = writeBatch(db());
    changed.slice(i, i + 200).forEach((q) => {
      const id = q.id || doc(collection(db(), 'exams', examId, 'questions')).id;
      q.id = id;
      const { pub, key } = splitQuestion(q);
      b.set(doc(db(), 'exams', examId, 'questions', id), pub);
      b.set(doc(db(), 'exams', examId, 'answerKeys', id), key);
    });
    await b.commit();
  }
  await updateDoc(doc(db(), 'exams', examId), { ...summarise(all), updatedAt: serverTimestamp() });
}

export async function deleteQuestion(examId: string, qId: string, remaining: EditableQuestion[]): Promise<void> {
  const b = writeBatch(db());
  b.delete(doc(db(), 'exams', examId, 'questions', qId));
  b.delete(doc(db(), 'exams', examId, 'answerKeys', qId));
  b.update(doc(db(), 'exams', examId), { ...summarise(remaining), updatedAt: serverTimestamp() });
  await b.commit();
}

/* ---------------------------- attempts ----------------------------- */

export const submissionId = (examId: string, uid: string) => `${examId}_${uid}`;
const asSub = (id: string, d: Record<string, unknown>): Submission => ({ id, ...(d as Omit<Submission, 'id'>) });

export async function getSubmission(examId: string, uid: string): Promise<Submission | null> {
  const s = await getDoc(doc(db(), 'submissions', submissionId(examId, uid)));
  return s.exists() ? asSub(s.id, s.data()) : null;
}

export async function startAttempt(exam: Exam, uid: string, id: Identity, name: string): Promise<Submission> {
  const existing = await getSubmission(exam.id, uid);
  if (existing) return existing;
  const sid = submissionId(exam.id, uid);
  await setDoc(doc(db(), 'submissions', sid), {
    examId: exam.id, examOwner: exam.createdBy, uid, email: id.email, studentId: id.studentId || id.email.split('@')[0].toUpperCase(),
    name: name.slice(0, 120), status: 'in_progress', startedAt: serverTimestamp(),
    telemetry: { tabSwitches: 0, blurs: 0, pastes: 0, fullscreenExits: 0 }, answered: [],
  });
  await audit(id.email, 'attempt.start', `exams/${exam.id}`, '');
  return (await getSubmission(exam.id, uid))!;
}

export function watchSubmission(sid: string, cb: (s: Submission | null) => void): Unsubscribe {
  return onSnapshot(doc(db(), 'submissions', sid), (s) => cb(s.exists() ? asSub(s.id, s.data()) : null), () => cb(null));
}

export function watchResults(sid: string, cb: (m: Map<string, GradeResult>) => void): Unsubscribe {
  return onSnapshot(collection(db(), 'submissions', sid, 'results'), (s) => cb(new Map(s.docs.map((d) => [d.id, d.data() as GradeResult]))), () => undefined);
}

export async function listAnswers(sid: string): Promise<Map<string, Answer>> {
  const s = await getDocs(collection(db(), 'submissions', sid, 'answers'));
  return new Map(s.docs.map((d) => [d.id, d.data() as Answer]));
}

export async function listResults(sid: string): Promise<Map<string, GradeResult>> {
  const s = await getDocs(collection(db(), 'submissions', sid, 'results'));
  return new Map(s.docs.map((d) => [d.id, d.data() as GradeResult]));
}

function clean<T extends object>(o: T): T {
  const out: Record<string, unknown> = {};
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined) out[k] = v; });
  return out as T;
}

export async function saveAnswer(sid: string, a: Omit<Answer, 'submittedAt'>): Promise<void> {
  await setDoc(doc(db(), 'submissions', sid, 'answers', a.qId), clean({ ...a, submittedAt: serverTimestamp() }));
}

export async function pushTelemetry(sid: string, telemetry: Submission['telemetry'], answered: string[]): Promise<void> {
  await updateDoc(doc(db(), 'submissions', sid), { telemetry, answered });
}

export async function finishAttempt(sid: string, auto: boolean): Promise<void> {
  await updateDoc(doc(db(), 'submissions', sid), { status: 'submitted', submittedAt: serverTimestamp(), autoSubmitted: auto });
}

export function watchMySubmissions(uid: string, cb: (rows: Submission[]) => void): Unsubscribe {
  return onSnapshot(query(collection(db(), 'submissions'), where('uid', '==', uid)), (s) => cb(s.docs.map((d) => asSub(d.id, d.data()))), () => cb([]));
}

/* --------------------------- exam admin ---------------------------- */

export function watchExamSubmissions(examId: string, ownerUid: string, superAdmin: boolean, cb: (rows: Submission[]) => void, onErr: (e: Error) => void): Unsubscribe {
  const base = collection(db(), 'submissions');
  const q = superAdmin ? query(base, where('examId', '==', examId)) : query(base, where('examId', '==', examId), where('examOwner', '==', ownerUid));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => asSub(d.id, d.data()))), onErr);
}

export async function writeResult(sid: string, r: GradeResult): Promise<void> {
  await setDoc(doc(db(), 'submissions', sid, 'results', r.qId), clean({ ...r, gradedAt: Date.now() }));
}

/** Recomputes the submission totals from its results (exam admin / super admin). */
export async function recomputeTotals(sid: string, maxScore: number, reviewer: string): Promise<void> {
  const res = await listResults(sid);
  const scores: Record<string, number> = {};
  let total = 0;
  res.forEach((r, q) => { const m = r.override ? r.override.marks : r.marks; scores[q] = m; total += m; });
  await updateDoc(doc(db(), 'submissions', sid), { scores, totalScore: round2(total), maxScore, gradedAt: Date.now(), reviewedBy: reviewer });
}

export async function forceSubmit(sid: string): Promise<void> {
  await updateDoc(doc(db(), 'submissions', sid), { status: 'submitted', submittedAt: serverTimestamp() });
}

export async function resetAttempt(sid: string, actor: string): Promise<void> {
  const [a, r] = await Promise.all([getDocs(collection(db(), 'submissions', sid, 'answers')), getDocs(collection(db(), 'submissions', sid, 'results'))]);
  const b = writeBatch(db());
  a.docs.forEach((d) => b.delete(d.ref));
  r.docs.forEach((d) => b.delete(d.ref));
  b.delete(doc(db(), 'submissions', sid));
  await b.commit();
  await audit(actor, 'attempt.reset', `submissions/${sid}`, '');
}

export async function listAllSubmissionsForAnalytics(): Promise<Submission[]> {
  const s = await getDocs(query(collection(db(), 'submissions'), limit(2000)));
  return s.docs.map((d) => asSub(d.id, d.data()));
}

/* ----------------------------- faculty ----------------------------- */

export async function saveFacultyProfile(p: FacultyProfile, isNew: boolean): Promise<void> {
  await setDoc(doc(db(), 'faculty', p.uid), { ...p, updatedAt: serverTimestamp(), ...(isNew ? { createdAt: serverTimestamp() } : {}) }, { merge: true });
  await audit(p.email, isNew ? 'profile.create' : 'profile.update', `faculty/${p.uid}`, p.labs);
}

export async function listFaculty(): Promise<FacultyProfile[]> {
  const s = await getDocs(collection(db(), 'faculty'));
  return s.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<FacultyProfile, 'uid'>) }));
}

/* ------------------------------ audit ------------------------------ */

export async function audit(actor: string, action: string, target: string, detail: string): Promise<void> {
  try {
    await addDoc(collection(db(), 'audit'), { actor, action: action.slice(0, 80), target: target.slice(0, 200), detail: detail.slice(0, 1000), at: serverTimestamp() });
  } catch (e) { console.warn('audit failed', e); }
}

export interface AuditRow { id: string; actor: string; action: string; target: string; detail: string; at: { toDate(): Date } | null }

export async function listAudit(max = 500): Promise<AuditRow[]> {
  const s = await getDocs(query(collection(db(), 'audit'), orderBy('at', 'desc'), limit(max)));
  return s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditRow, 'id'>) }));
}
