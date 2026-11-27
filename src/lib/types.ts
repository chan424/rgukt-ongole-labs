import type { Timestamp } from 'firebase/firestore';

export type QuestionType = 'mcq' | 'code' | 'theory' | 'viva';
export type CodeLanguage = 'c' | 'cpp' | 'python' | 'java' | 'javascript' | 'sql';
export type ExamStatus = 'draft' | 'published' | 'closed';
export type LiveState = 'live' | 'scheduled' | 'closed' | 'draft';

export const LANGUAGES: { value: CodeLanguage; label: string }[] = [
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'sql', label: 'SQL' },
];

export const TYPE_LABEL: Record<QuestionType, string> = { mcq: 'MCQ', code: 'Programming', theory: 'Theory', viva: 'Viva' };

export interface QuestionMix { mcq: number; code: number; theory: number; viva: number }

/** exams/{examId} - public metadata (readable without login once published). */
export interface Exam {
  id: string;
  subject: string;
  lab: string;
  section: string;
  durationMinutes: number;
  instructions: string;
  status: ExamStatus;
  /** Optional window. ms since epoch or null. */
  startAt: number | null;
  endAt: number | null;
  oneAttempt: boolean;
  shuffleMcq: boolean;
  manualUrl: string;
  manualName: string;
  createdBy: string;
  createdByEmail: string;
  createdByName: string;
  mix: QuestionMix;
  totalMarks: number;
  questionCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

/** exams/{examId}/questions/{qId} - what a student sees. NEVER contains answers or rubrics. */
export interface Question {
  id: string;
  type: QuestionType;
  order: number;
  prompt: string;
  marks: number;
  options?: string[];
  language?: CodeLanguage;
  starterCode?: string;
  maxSeconds?: number;
}

/** exams/{examId}/answerKeys/{qId} - exam admin + super admins only. */
export interface AnswerKey {
  id: string;
  type: QuestionType;
  /** MCQ: 'A' | 'B' | 'C' | 'D' */
  correct?: string;
  explanation?: string;
  /** Code: expected logic / rubric notes. Theory & viva: expected key points (one per line). */
  rubric?: string;
  modelAnswer?: string;
}

/** Question + key, used in the editor. */
export interface EditableQuestion extends Question { key: AnswerKey }

export interface Telemetry {
  tabSwitches: number;
  blurs: number;
  pastes: number;
  pastedChars: number;
  typedChars: number;
  keystrokes: number;
  /** ms spent on the question (editor focus) */
  activeMs: number;
  /** longest burst of chars inserted in one input event */
  maxBurst: number;
}

export const emptyTelemetry = (): Telemetry => ({ tabSwitches: 0, blurs: 0, pastes: 0, pastedChars: 0, typedChars: 0, keystrokes: 0, activeMs: 0, maxBurst: 0 });

/** submissions/{examId}_{uid}/answers/{qId} - written once by the student. */
export interface Answer {
  qId: string;
  type: QuestionType;
  response: string;
  language?: CodeLanguage;
  transcript?: string;
  audioUrl?: string;
  audioFileId?: string;
  durationSec?: number;
  telemetry?: Telemetry;
  /** Non-authoritative, client-computed analysis (syntax / AI-likelihood) shown in Built-in mode. */
  localAnalysis?: CodeAnalysis | null;
  submittedAt?: Timestamp | null;
}

export interface SyntaxIssue { line: number; message: string; severity: 'error' | 'warning' }

export interface CodeAnalysis {
  syntaxOk: boolean;
  verdict: string;
  issues: SyntaxIssue[];
  aiLikelihood: number;
  aiReasons: string[];
}

export type Engine = 'ai' | 'builtin' | 'manual';

/** submissions/{sid}/results/{qId} - written only by the backend or the exam admin. */
export interface GradeResult {
  qId: string;
  type: QuestionType;
  marks: number;
  maxMarks: number;
  correct?: boolean;
  /** Viva/theory: 0-100 correctness */
  correctness?: number;
  syntaxOk?: boolean;
  verdict?: string;
  issues?: SyntaxIssue[];
  aiLikelihood?: number;
  aiReasons?: string[];
  covered?: string[];
  missed?: string[];
  feedback?: string;
  engine: Engine;
  override?: { marks: number; remark: string; by: string; at: number } | null;
  gradedAt?: number;
}

/** submissions/{examId}_{uid} */
export interface Submission {
  id: string;
  examId: string;
  examOwner: string;
  uid: string;
  email: string;
  studentId: string;
  name: string;
  status: 'in_progress' | 'submitted';
  startedAt: Timestamp | null;
  submittedAt?: Timestamp | null;
  autoSubmitted?: boolean;
  telemetry: { tabSwitches: number; blurs: number; pastes: number; fullscreenExits: number };
  /** qId -> marks (written by backend / exam admin only) */
  scores?: Record<string, number>;
  totalScore?: number;
  maxScore?: number;
  answered?: string[];
}

export interface FacultyProfile {
  uid: string;
  email: string;
  name: string;
  labs: string;
  sections: string;
  designation: string;
  manualUrl: string;
  manualName: string;
  onboarded: boolean;
}

export interface UserDoc {
  uid: string;
  email: string;
  role: 'student' | 'faculty' | 'superadmin';
  name: string;
  studentId?: string;
  batch?: string;
}
