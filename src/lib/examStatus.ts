import type { Exam, LiveState, QuestionMix } from './types';

export function liveState(e: Pick<Exam, 'status' | 'startAt' | 'endAt'>, now = Date.now()): LiveState {
  if (e.status === 'draft') return 'draft';
  if (e.status === 'closed') return 'closed';
  if (e.startAt && now < e.startAt) return 'scheduled';
  if (e.endAt && now > e.endAt) return 'closed';
  return 'live';
}

export const STATE_LABEL: Record<LiveState, string> = { live: 'Live', scheduled: 'Scheduled', closed: 'Closed', draft: 'Draft' };

export function mixText(m: QuestionMix): string {
  const parts: string[] = [];
  if (m.mcq) parts.push(`${m.mcq} MCQ`);
  if (m.code) parts.push(`${m.code} Code`);
  if (m.theory) parts.push(`${m.theory} Theory`);
  if (m.viva) parts.push(`${m.viva} Viva`);
  return parts.join(' · ') || 'No questions yet';
}

/** Remaining ms of an attempt anchored to the server startedAt. */
export function remainingMs(startedAtMs: number, durationMinutes: number, now: number, endAt: number | null = null): number {
  let end = startedAtMs + durationMinutes * 60_000;
  if (endAt && endAt < end) end = endAt;
  return Math.max(0, end - now);
}

export function fmtClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}

export function round2(n: number): number { return Math.round(n * 100) / 100; }
