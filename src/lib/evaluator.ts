// Typed facade over the shared evaluation core (also embedded in apps-script/Code.gs).
import * as core from './evaluatorCore.js';
import type { CodeAnalysis, CodeLanguage, SyntaxIssue, Telemetry } from './types';

export interface SyntaxResult { syntaxOk: boolean; verdict: string; issues: SyntaxIssue[] }
export interface AiResult { aiLikelihood: number; aiReasons: string[] }
export interface TextGrade { correctness: number; covered: string[]; missed: string[]; feedback: string; marks: number; maxMarks: number }
export interface CodeGrade extends SyntaxResult, AiResult, TextGrade {}
export interface McqGrade { correct: boolean; marks: number; maxMarks: number; feedback: string }

const c = core as unknown as {
  checkSyntax(code: string, lang: string): SyntaxResult;
  estimateAiLikelihood(code: string, lang: string, t?: Partial<Telemetry>): AiResult;
  evaluateAnswer(answer: string, rubric?: string, model?: string): Omit<TextGrade, 'marks' | 'maxMarks'>;
  gradeCode(code: string, lang: string, rubric: string, max: number, t?: Partial<Telemetry>, starter?: string): CodeGrade;
  gradeMcq(sel: string, correct: string, max: number): McqGrade;
  gradeText(answer: string, rubric: string, model: string, max: number): TextGrade;
  splitKeyPoints(rubric: string, model?: string): string[];
  roundMarks(n: number, max: number): number;
};

export const checkSyntax = (code: string, lang: CodeLanguage) => c.checkSyntax(code, lang);
export const estimateAiLikelihood = (code: string, lang: CodeLanguage, t?: Partial<Telemetry>) => c.estimateAiLikelihood(code, lang, t);
export const evaluateAnswer = (answer: string, rubric = '', model = '') => c.evaluateAnswer(answer, rubric, model);
export const gradeCode = (code: string, lang: CodeLanguage, rubric: string, max: number, t?: Partial<Telemetry>, starter?: string) => c.gradeCode(code, lang, rubric, max, t, starter);
export const gradeMcq = (sel: string, correct: string, max: number) => c.gradeMcq(sel, correct, max);
export const gradeText = (answer: string, rubric: string, model: string, max: number) => c.gradeText(answer, rubric, model, max);
export const splitKeyPoints = (rubric: string, model = '') => c.splitKeyPoints(rubric, model);
export const roundMarks = (n: number, max: number) => c.roundMarks(n, max);

/** Client-side, non-authoritative code analysis shown instantly (no answer key needed). */
export function analyseCode(code: string, lang: CodeLanguage, t?: Partial<Telemetry>): CodeAnalysis {
  const s = checkSyntax(code, lang);
  const a = estimateAiLikelihood(code, lang, t);
  return { syntaxOk: s.syntaxOk, verdict: s.verdict, issues: s.issues, aiLikelihood: a.aiLikelihood, aiReasons: a.aiReasons };
}
