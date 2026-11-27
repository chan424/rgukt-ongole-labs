import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, Paper, Radio, RadioGroup,
  Stack, TextField, Tooltip, Typography, useMediaQuery,
} from '@mui/material';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import FlagRoundedIcon from '@mui/icons-material/FlagRounded';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { C, FONT_DISPLAY, FONT_MONO, TYPE_CHIP } from '../theme';
import { LANGUAGES, TYPE_LABEL, emptyTelemetry, type Answer, type CodeLanguage, type Exam, type GradeResult, type Question, type Submission, type Telemetry } from '../lib/types';
import { fmtClock, remainingMs, round2 } from '../lib/examStatus';
import { analyseCode } from '../lib/evaluator';
import { effectiveMarks } from '../lib/grading';
import CodeEditor from './CodeEditor';
import Recorder, { type Recording } from './Recorder';
import ResultPanel from './ResultPanel';

export interface RunnerProps {
  exam: Exam;
  questions: Question[];
  startedAtMs: number;
  serverOffsetMs: number;
  answers: Map<string, Answer>;
  results: Map<string, GradeResult>;
  draftKey: string;
  studentLabel: string;
  /** true when instant server-side grading is available (AI backend or demo). */
  instant: boolean;
  onSubmitAnswer: (q: Question, a: Omit<Answer, 'submittedAt'>, audio: Blob | null) => Promise<void>;
  onFinish: (auto: boolean) => Promise<void>;
  onTelemetry: (t: Submission['telemetry'], answered: string[]) => void;
  initialTelemetry: Submission['telemetry'];
}

interface Draft { response: string; language?: CodeLanguage; rec?: Recording }

const LETTERS = ['A', 'B', 'C', 'D'];

export default function ExamRunner(p: RunnerProps) {
  const { exam, questions, answers, results } = p;
  const wide = useMediaQuery('(min-width: 1000px)');
  const [idx, setIdx] = useState(0);
  const [now, setNow] = useState(Date.now() + p.serverOffsetMs);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [warn, setWarn] = useState('');
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => {
    try { return JSON.parse(localStorage.getItem(p.draftKey) || '{}'); } catch { return {}; }
  });
  const tel = useRef<Record<string, Telemetry>>({});
  const subTel = useRef({ ...p.initialTelemetry });
  const finished = useRef(false);

  const q = questions[idx];
  const telRef = useMemo(() => {
    if (!q) return { current: emptyTelemetry() };
    if (!tel.current[q.id]) tel.current[q.id] = emptyTelemetry();
    return { get current() { return tel.current[q.id]; }, set current(v) { tel.current[q.id] = v; } } as React.MutableRefObject<Telemetry>;
  }, [q]);

  // Persist drafts (text only) so a refresh never loses work.
  useEffect(() => {
    const t = setTimeout(() => {
      const slim: Record<string, Draft> = {};
      Object.entries(drafts).forEach(([k, v]) => { slim[k] = { response: v.response, language: v.language, rec: v.rec ? { blob: null, transcript: v.rec.transcript, durationSec: v.rec.durationSec } : undefined }; });
      try { localStorage.setItem(p.draftKey, JSON.stringify(slim)); } catch { /* quota */ }
    }, 400);
    return () => clearTimeout(t);
  }, [drafts, p.draftKey]);

  const remaining = remainingMs(p.startedAtMs, exam.durationMinutes, now, exam.endAt);

  const finish = useCallback(async (auto: boolean) => {
    if (finished.current) return;
    finished.current = true;
    try { await p.onFinish(auto); localStorage.removeItem(p.draftKey); } catch (e) { finished.current = false; setErr((e as Error).message); }
  }, [p]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + p.serverOffsetMs), 500);
    return () => clearInterval(t);
  }, [p.serverOffsetMs]);
  useEffect(() => { if (remaining <= 0) void finish(true); }, [remaining, finish]);

  // Anti-cheat telemetry (recorded for the exam admin; never blocks the student).
  const flush = useRef<number | null>(null);
  const answeredIds = useMemo(() => Array.from(answers.keys()), [answers]);
  const answeredRef = useRef(answeredIds);
  answeredRef.current = answeredIds;
  const bump = useCallback((k: keyof Submission['telemetry'], msg?: string) => {
    subTel.current = { ...subTel.current, [k]: subTel.current[k] + 1 };
    if (msg) setWarn(msg);
    if (flush.current) clearTimeout(flush.current);
    flush.current = window.setTimeout(() => p.onTelemetry(subTel.current, answeredRef.current), 1500);
  }, [p]);
  useEffect(() => {
    const vis = () => { if (document.visibilityState === 'hidden') { bump('tabSwitches', 'You left the exam tab. Tab switches are recorded and shown to your exam admin.'); Object.values(tel.current).forEach((t) => { t.tabSwitches++; }); } };
    const blur = () => bump('blurs');
    const paste = () => bump('pastes');
    const fs = () => { if (!document.fullscreenElement) bump('fullscreenExits'); };
    const unload = (e: BeforeUnloadEvent) => { if (!finished.current) { e.preventDefault(); } };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('blur', blur);
    document.addEventListener('paste', paste, true);
    document.addEventListener('fullscreenchange', fs);
    window.addEventListener('beforeunload', unload);
    return () => {
      document.removeEventListener('visibilitychange', vis); window.removeEventListener('blur', blur);
      document.removeEventListener('paste', paste, true); document.removeEventListener('fullscreenchange', fs); window.removeEventListener('beforeunload', unload);
    };
  }, [bump]);

  const scored = useMemo(() => {
    let got = 0, max = 0, graded = 0;
    questions.forEach((qq) => { const m = effectiveMarks(results.get(qq.id)); if (m !== null) { got += m; max += qq.marks; graded++; } });
    return { got: round2(got), max: round2(max), graded };
  }, [questions, results]);

  if (!q) return <Alert severity="info">This exam has no questions yet.</Alert>;

  const ans = answers.get(q.id);
  const res = results.get(q.id);
  const locked = !!ans && exam.oneAttempt;
  const d: Draft = drafts[q.id] || { response: ans?.response ?? q.starterCode ?? '', language: (ans?.language || q.language || 'c') as CodeLanguage, rec: ans ? { blob: null, transcript: ans.transcript || '', durationSec: ans.durationSec || 0 } : undefined };
  const setDraft = (patch: Partial<Draft>) => setDrafts((all) => ({ ...all, [q.id]: { ...d, ...patch } }));

  const submit = async () => {
    setErr('');
    const lang = (d.language || q.language || 'c') as CodeLanguage;
    const t = { ...telRef.current };
    let payload: Omit<Answer, 'submittedAt'> = { qId: q.id, type: q.type, response: d.response || '' };
    if (q.type === 'mcq' && !d.response) { setErr('Select an option first.'); return; }
    if ((q.type === 'theory' || q.type === 'code') && !d.response.trim()) { setErr('Write your answer first.'); return; }
    if (q.type === 'code') payload = { ...payload, language: lang, telemetry: t, localAnalysis: analyseCode(d.response, lang, t) };
    if (q.type === 'theory') payload = { ...payload, telemetry: t };
    if (q.type === 'viva') {
      const transcript = (d.rec?.transcript || '').trim();
      if (!transcript) { setErr('Record your answer (or type what you said) before submitting.'); return; }
      payload = { ...payload, response: transcript, transcript, durationSec: d.rec?.durationSec || 0 };
    }
    setBusy(q.id);
    try {
      await p.onSubmitAnswer(q, payload, q.type === 'viva' ? d.rec?.blob || null : null);
    } catch (e) {
      setErr((e as Error).message || 'Could not save the answer');
    } finally { setBusy(null); }
  };

  const timeLow = remaining < 5 * 60_000;
  const nav = (
    <Stack spacing={0.75}>
      {questions.map((qq, i) => {
        const a = answers.has(qq.id); const r = results.get(qq.id); const m = effectiveMarks(r);
        const active = i === idx;
        return (
          <Box key={qq.id} component="button" onClick={() => setIdx(i)}
            sx={{
              all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.25, px: 1.25, py: 1, borderRadius: 2,
              border: `1px solid ${active ? C.blue : C.hairline}`, bgcolor: active ? C.blueTint : '#fff', transition: 'all .15s',
              '&:hover': { borderColor: C.blue }, '&:focus-visible': { outline: `2px solid ${C.accent}` },
            }}>
            <Box sx={{ width: 28, height: 28, borderRadius: 1.5, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '0.8rem', flexShrink: 0,
              bgcolor: r ? C.green : a ? C.amber : C.canvas, color: r || a ? '#fff' : C.inkSoft, border: r || a ? 0 : `1px solid ${C.hairlineStrong}` }}>{i + 1}</Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, lineHeight: 1.2 }}>{TYPE_LABEL[qq.type]}</Typography>
              <Typography sx={{ fontSize: '0.72rem', color: C.inkMuted }}>{m !== null ? `${m} / ${qq.marks}` : a ? 'Submitted' : `${qq.marks} mark${qq.marks === 1 ? '' : 's'}`}</Typography>
            </Box>
          </Box>
        );
      })}
    </Stack>
  );

  return (
    <Box>
      <Paper variant="outlined" sx={{ position: 'sticky', top: 0, zIndex: 10, px: { xs: 1.5, md: 2.5 }, py: 1.25, mb: 2.5, borderRadius: 3, bgcolor: 'rgba(255,255,255,.94)', backdropFilter: 'blur(6px)' }}>
        <Stack direction="row" alignItems="center" spacing={2} justifyContent="space-between" flexWrap="wrap" useFlexGap>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: '1.2rem', lineHeight: 1.2 }} noWrap>{exam.subject}</Typography>
            <Typography sx={{ fontSize: '0.78rem', color: C.inkSoft }} noWrap>{exam.lab} · {exam.section || 'All sections'} · {p.studentLabel}</Typography>
          </Box>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Tooltip title="Marks from graded questions so far">
              <Chip label={`Score ${scored.got} / ${scored.max || 0}`} sx={{ bgcolor: C.accentTint, color: C.accentInk, fontVariantNumeric: 'tabular-nums' }} />
            </Tooltip>
            <Chip icon={<TimerOutlinedIcon />} label={fmtClock(remaining)}
              sx={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: '0.95rem', height: 34, px: 0.5, bgcolor: timeLow ? C.red : C.ink, color: '#fff', '& .MuiChip-icon': { color: '#fff' },
                ...(remaining < 60_000 ? { animation: 'blink 1s steps(2) infinite', '@keyframes blink': { '50%': { opacity: 0.55 } } } : {}) }} />
            {wide && document.fullscreenEnabled && !document.fullscreenElement && (
              <Tooltip title="Full screen (recommended)"><Button size="small" variant="outlined" onClick={() => document.documentElement.requestFullscreen().catch(() => undefined)}><FullscreenRoundedIcon /></Button></Tooltip>
            )}
            <Button variant="contained" startIcon={<FlagRoundedIcon />} onClick={() => setConfirm(true)}>Finish exam</Button>
          </Stack>
        </Stack>
        <LinearProgress variant="determinate" value={(answers.size / questions.length) * 100} sx={{ mt: 1.25, height: 4, borderRadius: 2, bgcolor: C.hairline, '& .MuiLinearProgress-bar': { bgcolor: C.blue } }} />
      </Paper>

      {warn && <Alert severity="warning" onClose={() => setWarn('')} sx={{ mb: 2 }}>{warn}</Alert>}
      {!p.instant && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Programming answers get an instant syntax and AI-likelihood check. Marks appear on each question as soon as your exam admin's grading runs.
        </Alert>
      )}

      <Stack direction={wide ? 'row' : 'column'} spacing={2.5} alignItems="flex-start">
        {wide ? (
          <Box sx={{ width: 220, flexShrink: 0, position: 'sticky', top: 110 }}>
            <Typography sx={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.inkMuted, mb: 1 }}>Questions · {answers.size}/{questions.length} answered</Typography>
            {nav}
          </Box>
        ) : (
          <Stack direction="row" spacing={0.75} sx={{ overflowX: 'auto', width: '100%', pb: 0.5 }}>
            {questions.map((qq, i) => (
              <Chip key={qq.id} label={i + 1} onClick={() => setIdx(i)} sx={{ fontWeight: 800, bgcolor: results.has(qq.id) ? C.green : answers.has(qq.id) ? C.amber : i === idx ? C.blue : '#fff', color: results.has(qq.id) || answers.has(qq.id) || i === idx ? '#fff' : C.ink, border: `1px solid ${C.hairline}` }} />
            ))}
          </Stack>
        )}

        <Paper variant="outlined" sx={{ flex: 1, width: '100%', p: { xs: 2, md: 3.5 }, borderRadius: 4, minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.75 }}>
            <Chip size="small" label={`Question ${idx + 1} of ${questions.length}`} sx={{ bgcolor: C.canvas }} />
            <Chip size="small" label={TYPE_LABEL[q.type]} sx={{ bgcolor: TYPE_CHIP[q.type].bg, color: TYPE_CHIP[q.type].fg }} />
            <Chip size="small" label={`${q.marks} mark${q.marks === 1 ? '' : 's'}`} sx={{ bgcolor: C.accentTint, color: C.accentInk }} />
            {q.type === 'code' && <Chip size="small" label={LANGUAGES.find((l) => l.value === (q.language || 'c'))?.label} sx={{ fontFamily: FONT_MONO, bgcolor: C.code, color: C.codeText }} />}
          </Stack>
          <Typography onCopy={(e) => e.preventDefault()} sx={{ fontFamily: FONT_DISPLAY, fontSize: { xs: '1.2rem', md: '1.4rem' }, lineHeight: 1.45, whiteSpace: 'pre-wrap', mb: 2.5, userSelect: 'none' }}>
            {q.prompt}
          </Typography>

          {q.type === 'mcq' && (
            <RadioGroup value={d.response} onChange={(e) => !locked && setDraft({ response: e.target.value })}>
              <Stack spacing={1}>
                {(q.options || []).map((o, i) => {
                  const L = LETTERS[i]; const sel = d.response === L;
                  const show = res && sel;
                  return (
                    <FormControlLabel key={L} value={L} disabled={locked}
                      control={<Radio sx={{ '&.Mui-checked': { color: C.blue } }} />}
                      label={<Typography sx={{ fontSize: '0.98rem' }}><Box component="span" sx={{ fontWeight: 800, mr: 1, color: C.inkMuted }}>{L}.</Box>{o}</Typography>}
                      sx={{ m: 0, px: 1.25, py: 0.5, borderRadius: 2, border: `1.5px solid ${show ? (res!.correct ? C.green : C.red) : sel ? C.blue : C.hairline}`, bgcolor: show ? (res!.correct ? C.greenTint : C.redTint) : sel ? C.blueTint : '#fff', transition: 'all .15s', '& .MuiFormControlLabel-label.Mui-disabled': { color: C.ink } }} />
                  );
                })}
              </Stack>
            </RadioGroup>
          )}

          {q.type === 'code' && (
            <CodeEditor value={d.response} onChange={(v) => !locked && setDraft({ response: v })} language={LANGUAGES.find((l) => l.value === (q.language || 'c'))?.label || 'C'} telemetry={telRef} readOnly={locked} />
          )}

          {q.type === 'theory' && (
            <TextField multiline minRows={8} placeholder="Write your answer here…" value={d.response} disabled={locked}
              onChange={(e) => setDraft({ response: e.target.value })}
              onPaste={(e) => { telRef.current.pastes++; telRef.current.pastedChars += e.clipboardData.getData('text').length; }}
              helperText={`${d.response.trim().split(/\s+/).filter(Boolean).length} words`} />
          )}

          {q.type === 'viva' && (
            <Recorder maxSeconds={q.maxSeconds || 120} disabled={locked} value={d.rec || { blob: null, transcript: '', durationSec: 0 }} onChange={(r) => setDraft({ rec: r, response: r.transcript })} />
          )}

          {err && <Alert severity="error" sx={{ mt: 2 }}>{err}</Alert>}

          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 2.5 }}>
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" disabled={idx === 0} onClick={() => setIdx(idx - 1)} startIcon={<ChevronLeftRoundedIcon />}>Previous</Button>
              <Button variant="outlined" disabled={idx === questions.length - 1} onClick={() => setIdx(idx + 1)} endIcon={<ChevronRightRoundedIcon />}>Next</Button>
            </Stack>
            {!locked && (
              <Button variant="contained" size="large" endIcon={<SendRoundedIcon />} disabled={busy === q.id} onClick={submit}>
                {busy === q.id ? (q.type === 'viva' ? 'Uploading & analysing…' : 'Evaluating…') : ans ? 'Resubmit answer' : q.type === 'code' ? 'Submit & Evaluate' : q.type === 'viva' ? 'Submit Viva Answer' : 'Submit Answer'}
              </Button>
            )}
          </Stack>
          {busy === q.id && <LinearProgress sx={{ mt: 2, borderRadius: 2 }} />}

          {ans && <ResultPanel type={q.type} max={q.marks} result={res} local={ans.localAnalysis} pending={!res} />}
        </Paper>
      </Stack>

      <Dialog open={confirm} onClose={() => setConfirm(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontFamily: FONT_DISPLAY }}>Finish the exam?</DialogTitle>
        <DialogContent>
          <Typography>You have answered <b>{answers.size}</b> of <b>{questions.length}</b> questions.</Typography>
          {answers.size < questions.length && <Alert severity="warning" sx={{ mt: 1.5 }}>Unanswered questions will get 0 marks. You cannot return after finishing.</Alert>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirm(false)}>Keep working</Button>
          <Button variant="contained" onClick={() => { setConfirm(false); void finish(false); }}>Finish &amp; submit</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
