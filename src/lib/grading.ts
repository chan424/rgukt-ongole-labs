import { gradeCode, gradeMcq, gradeText } from './evaluator';
import type { Answer, AnswerKey, GradeResult, Question } from './types';

/** Built-in analyzer grade (used by the exam admin console and the demo; never trusted from students). */
export function gradeLocally(q: Question, key: AnswerKey | undefined, a: Answer): GradeResult {
  const max = Number(q.marks) || 0;
  if (q.type === 'mcq') {
    const g = gradeMcq(a.response, key?.correct || '', max);
    return { qId: q.id, type: 'mcq', marks: g.marks, maxMarks: max, correct: g.correct, feedback: g.feedback, engine: 'builtin' };
  }
  if (q.type === 'code') {
    const g = gradeCode(a.response, a.language || q.language || 'c', key?.rubric || '', max, a.telemetry, q.starterCode);
    return { qId: q.id, type: 'code', marks: g.marks, maxMarks: max, correctness: g.correctness, syntaxOk: g.syntaxOk, verdict: g.verdict, issues: g.issues,
      aiLikelihood: g.aiLikelihood, aiReasons: g.aiReasons, covered: g.covered, missed: g.missed, feedback: g.feedback, engine: 'builtin' };
  }
  const text = q.type === 'viva' ? (a.transcript || a.response) : a.response;
  const g = gradeText(text, key?.rubric || '', key?.modelAnswer || '', max);
  return { qId: q.id, type: q.type, marks: g.marks, maxMarks: max, correctness: g.correctness, covered: g.covered, missed: g.missed, feedback: g.feedback, engine: 'builtin' };
}

export function effectiveMarks(r: GradeResult | undefined): number | null {
  if (!r) return null;
  return r.override ? r.override.marks : r.marks;
}
