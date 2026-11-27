import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { finishAttempt, getExam, getSubmission, listAnswers, listQuestions, pushTelemetry, saveAnswer, startAttempt, submissionId, watchResults, watchSubmission } from '../lib/api';
import { backendStatus, gradeOnServer, uploadViva } from '../lib/backend';
import { isBackendConfigured } from '../firebaseConfig';
import { serverOffset } from '../lib/serverTime';
import type { Answer, Exam, GradeResult, Question, Submission } from '../lib/types';
import ExamRunner from '../components/ExamRunner';
import Lobby from '../components/Lobby';
import Summary from '../components/Summary';
import { useNotify } from '../components/Notify';
import { C } from '../theme';

/** Deterministic per-student shuffle of MCQ positions. */
function shuffleMcqs(qs: Question[], seed: string): Question[] {
  let h = 2166136261;
  for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  const mcqs = qs.filter((q) => q.type === 'mcq');
  for (let i = mcqs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [mcqs[i], mcqs[j]] = [mcqs[j], mcqs[i]]; }
  let k = 0;
  return qs.map((q) => (q.type === 'mcq' ? mcqs[k++] : q));
}

export default function ExamPage({ requireSignIn }: { requireSignIn: (after: () => void, reason?: string) => void }) {
  const { id = '' } = useParams();
  const { user, identity, ready, displayName } = useAuth();
  const notify = useNotify();
  const [exam, setExam] = useState<Exam | null>(null);
  const [sub, setSub] = useState<Submission | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Map<string, Answer>>(new Map());
  const [results, setResults] = useState<Map<string, GradeResult>>(new Map());
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  const [instant, setInstant] = useState(false);
  const tel = useRef<Submission['telemetry'] | null>(null);

  useEffect(() => { void serverOffset().then(setOffset); void backendStatus().then((s) => setInstant(s.ok)); }, []);

  const loadAttempt = useCallback(async (e: Exam, s: Submission) => {
    const [qs, ans] = await Promise.all([listQuestions(e.id), listAnswers(s.id)]);
    setQuestions(e.shuffleMcq ? shuffleMcqs(qs, s.uid) : qs);
    setAnswers(ans);
    tel.current = s.telemetry;
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!user || !identity) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true); setErr('');
      try {
        const e = await getExam(id);
        if (!e) throw new Error('This exam does not exist or is not published.');
        const s = await getSubmission(id, user.uid);
        if (cancelled) return;
        setExam(e); setSub(s);
        if (s) await loadAttempt(e, s);
      } catch (e) {
        const m = (e as Error).message || '';
        setErr(/permission/i.test(m) ? 'This exam is not published or you do not have access to it.' : m);
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [id, user, identity, ready, loadAttempt]);

  const sid = user ? submissionId(id, user.uid) : '';
  useEffect(() => {
    if (!sub || !sid) return;
    const u1 = watchResults(sid, setResults);
    const u2 = watchSubmission(sid, (s) => { if (s) setSub(s); });
    return () => { u1(); u2(); };
  }, [sid, !!sub]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready || loading) return <Stack alignItems="center" sx={{ py: 10 }}><CircularProgress /></Stack>;

  if (!user || !identity) {
    return (
      <Box sx={{ maxWidth: 560, mx: 'auto', textAlign: 'center', py: 6 }}>
        <Typography variant="h4">Sign in to attempt this exam</Typography>
        <Typography sx={{ color: C.inkSoft, mt: 1.5 }}>Use your @rguktong.ac.in Google account.</Typography>
        <Button variant="contained" size="large" sx={{ mt: 3 }} onClick={() => requireSignIn(() => undefined)}>Sign in with Google</Button>
      </Box>
    );
  }
  if (err || !exam) return <Box sx={{ maxWidth: 640, mx: 'auto' }}><Alert severity="error">{err || 'Exam not found.'}</Alert><Button component={RouterLink} to="/" sx={{ mt: 2 }}>Back to lab exams</Button></Box>;

  const start = async () => {
    setBusy(true);
    try {
      const s = await startAttempt(exam, user.uid, identity, displayName);
      setSub(s);
      await loadAttempt(exam, s);
    } catch (e) {
      notify(/permission/i.test((e as Error).message) ? 'The exam is not open right now.' : (e as Error).message, 'error');
    } finally { setBusy(false); }
  };

  if (!sub) return <Lobby exam={exam} onStart={start} busy={busy} who={`${displayName} (${identity.studentId || identity.email})`} />;

  if (sub.status === 'submitted') return <Summary exam={exam} questions={questions} answers={answers} results={results} auto={sub.autoSubmitted} />;

  const startedAtMs = sub.startedAt?.toMillis() ?? Date.now();

  const onSubmitAnswer = async (q: Question, payload: Omit<Answer, 'submittedAt'>, audio: Blob | null) => {
    let a = payload;
    if (q.type === 'viva' && audio && isBackendConfigured) {
      try { const up = await uploadViva(exam.id, q.id, audio); a = { ...a, audioUrl: up.url, audioFileId: up.fileId }; }
      catch (e) { notify(`Recording upload failed (${(e as Error).message}). Your transcript is still submitted.`, 'warning'); }
    }
    await saveAnswer(sid, a);
    const next = new Map(answers); next.set(q.id, { ...a, submittedAt: null });
    setAnswers(next);
    if (tel.current) void pushTelemetry(sid, tel.current, Array.from(next.keys())).catch(() => undefined);
    if (instant) {
      try {
        const r = await gradeOnServer(exam.id, q.id);
        setResults((m) => new Map(m).set(q.id, r));
      } catch (e) {
        notify(`Answer saved. Instant grading is unavailable right now (${(e as Error).message}); your exam admin will grade it.`, 'warning');
      }
    }
  };

  return (
    <ExamRunner
      exam={exam} questions={questions} startedAtMs={startedAtMs} serverOffsetMs={offset}
      answers={answers} results={results} draftKey={`rol-draft-${sid}`} instant={instant}
      studentLabel={identity.studentId || identity.email}
      initialTelemetry={sub.telemetry}
      onTelemetry={(t, answered) => { tel.current = t; void pushTelemetry(sid, t, answered).catch(() => undefined); }}
      onSubmitAnswer={onSubmitAnswer}
      onFinish={async (auto) => { await finishAttempt(sid, auto); setSub({ ...sub, status: 'submitted', autoSubmitted: auto }); }}
    />
  );
}
