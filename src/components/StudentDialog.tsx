import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { listAnswers, listResults, recomputeTotals, writeResult, forceSubmit, resetAttempt } from '../lib/api';
import { fetchVivaAudio, regradeOnServer } from '../lib/backend';
import { gradeLocally } from '../lib/grading';
import { TYPE_LABEL, type Answer, type AnswerKey, type Exam, type GradeResult, type Question, type Submission } from '../lib/types';
import { C, FONT_DISPLAY, FONT_MONO, TYPE_CHIP } from '../theme';
import ResultPanel from './ResultPanel';
import { useNotify } from './Notify';

export default function StudentDialog({ exam, sub, questions, keys, actor, backend, onClose }: {
  exam: Exam; sub: Submission | null; questions: Question[]; keys: Map<string, AnswerKey>; actor: string; backend: boolean; onClose: () => void;
}) {
  const notify = useNotify();
  const [answers, setAnswers] = useState<Map<string, Answer>>(new Map());
  const [results, setResults] = useState<Map<string, GradeResult>>(new Map());
  const [ovr, setOvr] = useState<Record<string, { marks: string; remark: string }>>({});
  const [busy, setBusy] = useState('');
  const [audio, setAudio] = useState<Record<string, string>>({});

  const load = async (s: Submission) => {
    const [a, r] = await Promise.all([listAnswers(s.id), listResults(s.id)]);
    setAnswers(a); setResults(r);
  };
  useEffect(() => { if (sub) void load(sub); else { setAnswers(new Map()); setResults(new Map()); setOvr({}); } }, [sub]);
  if (!sub) return null;

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try { await fn(); await load(sub); } catch (e) { notify((e as Error).message, 'error'); } finally { setBusy(''); }
  };

  const regrade = (q: Question, ai: boolean) => run(`g-${q.id}`, async () => {
    const a = answers.get(q.id); if (!a) return;
    if (ai) await regradeOnServer(exam.id, sub.uid, q.id);
    else { await writeResult(sub.id, gradeLocally(q, keys.get(q.id), a)); await recomputeTotals(sub.id, exam.totalMarks, actor); }
    notify('Re-graded');
  });

  const saveOverride = (q: Question) => run(`o-${q.id}`, async () => {
    const o = ovr[q.id]; const m = Number(o?.marks);
    if (!(m >= 0 && m <= q.marks)) throw new Error(`Marks must be between 0 and ${q.marks}`);
    const base = results.get(q.id) || { qId: q.id, type: q.type, marks: 0, maxMarks: q.marks, engine: 'manual' as const };
    await writeResult(sub.id, { ...base, override: { marks: m, remark: (o.remark || '').slice(0, 500), by: actor, at: Date.now() } });
    await recomputeTotals(sub.id, exam.totalMarks, actor);
    notify('Marks updated');
  });

  const t = sub.telemetry || { tabSwitches: 0, blurs: 0, pastes: 0, fullscreenExits: 0 };
  return (
    <Dialog open onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>
        <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.6rem', fontWeight: 600 }}>{sub.name || sub.studentId} <Box component="span" sx={{ fontFamily: FONT_MONO, fontSize: '1rem', color: C.inkMuted }}>{sub.studentId}</Box></Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
          <Chip size="small" label={sub.status === 'submitted' ? (sub.autoSubmitted ? 'Auto-submitted' : 'Submitted') : 'In progress'} sx={{ bgcolor: sub.status === 'submitted' ? C.greenTint : C.amberTint }} />
          <Chip size="small" label={`Score ${sub.totalScore ?? 0} / ${exam.totalMarks}`} sx={{ bgcolor: C.accentTint }} />
          <Chip size="small" label={`Tab switches ${t.tabSwitches}`} sx={{ bgcolor: t.tabSwitches > 2 ? C.redTint : C.canvas }} />
          <Chip size="small" label={`Window blurs ${t.blurs}`} sx={{ bgcolor: C.canvas }} />
          <Chip size="small" label={`Pastes ${t.pastes}`} sx={{ bgcolor: t.pastes > 2 ? C.redTint : C.canvas }} />
          <Chip size="small" label={`Full-screen exits ${t.fullscreenExits}`} sx={{ bgcolor: C.canvas }} />
          <Chip size="small" label={`Started ${sub.startedAt?.toDate().toLocaleString('en-IN') || '—'}`} sx={{ bgcolor: C.canvas }} />
          {sub.submittedAt && <Chip size="small" label={`Submitted ${sub.submittedAt.toDate().toLocaleString('en-IN')}`} sx={{ bgcolor: C.canvas }} />}
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          {questions.map((q, i) => {
            const a = answers.get(q.id); const r = results.get(q.id);
            return (
              <Box key={q.id} sx={{ p: 2, borderRadius: 3, border: `1px solid ${C.hairline}`, bgcolor: '#fff' }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                  <Chip size="small" label={`Q${i + 1} · ${TYPE_LABEL[q.type]}`} sx={{ bgcolor: TYPE_CHIP[q.type].bg, color: TYPE_CHIP[q.type].fg }} />
                  <Typography sx={{ fontSize: '0.85rem', color: C.inkMuted }}>{q.marks} marks</Typography>
                </Stack>
                <Typography sx={{ fontWeight: 600, whiteSpace: 'pre-wrap' }}>{q.prompt}</Typography>
                {!a ? <Typography sx={{ mt: 1, color: C.red }}>Not answered</Typography> : (
                  <>
                    <Divider sx={{ my: 1.5 }} />
                    {q.type === 'mcq' && <Typography>Selected: <b>{a.response}</b>{q.options && a.response ? ` — ${q.options['ABCD'.indexOf(a.response)] || ''}` : ''} · Key: <b style={{ color: C.green }}>{keys.get(q.id)?.correct}</b></Typography>}
                    {q.type === 'code' && <Box component="pre" sx={{ m: 0, p: 1.5, borderRadius: 2, bgcolor: C.code, color: C.codeText, fontFamily: FONT_MONO, fontSize: 12.5, overflow: 'auto', maxHeight: 360 }}>{a.response}</Box>}
                    {q.type === 'theory' && <Typography sx={{ whiteSpace: 'pre-wrap' }}>{a.response}</Typography>}
                    {q.type === 'viva' && (
                      <>
                        {audio[q.id] ? <Box component="audio" controls autoPlay src={audio[q.id]} sx={{ width: '100%', height: 36, mb: 1 }} />
                          : a.audioFileId && backend ? <Button size="small" disabled={!!busy} sx={{ mb: 1 }} onClick={() => run(`a-${q.id}`, async () => { const u = await fetchVivaAudio(exam.id, sub.uid, q.id); setAudio((m) => ({ ...m, [q.id]: u })); })}>▶ Play recording</Button>
                          : <Typography sx={{ fontSize: '0.8rem', color: C.inkMuted }}>No audio stored (Apps Script backend not connected at the time)</Typography>}
                        <Typography sx={{ whiteSpace: 'pre-wrap', fontStyle: 'italic' }}>"{a.transcript || a.response}"</Typography>
                        <Typography sx={{ fontSize: '0.8rem', color: C.inkMuted }}>{a.durationSec || 0}s spoken</Typography>
                      </>
                    )}
                    {a.telemetry && (q.type === 'code' || q.type === 'theory') && (
                      <Typography sx={{ fontSize: '0.78rem', color: C.inkMuted, mt: 1 }}>Editor telemetry: {a.telemetry.pastes} pastes · {a.telemetry.pastedChars} pasted chars · {a.telemetry.typedChars} typed chars · largest single insert {a.telemetry.maxBurst}</Typography>
                    )}
                    <ResultPanel type={q.type} max={q.marks} result={r} local={a.localAnalysis} pending={!r} />
                    <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} alignItems={{ md: 'center' }} sx={{ mt: 1.5 }}>
                      <TextField label="Override marks" type="number" sx={{ maxWidth: { md: 150 } }} value={ovr[q.id]?.marks ?? ''} onChange={(e) => setOvr({ ...ovr, [q.id]: { marks: e.target.value, remark: ovr[q.id]?.remark || '' } })} slotProps={{ htmlInput: { min: 0, max: q.marks, step: 0.5 } }} />
                      <TextField label="Remark (visible to student)" value={ovr[q.id]?.remark ?? ''} onChange={(e) => setOvr({ ...ovr, [q.id]: { marks: ovr[q.id]?.marks || '', remark: e.target.value } })} />
                      <Button variant="contained" disabled={!!busy || ovr[q.id]?.marks === undefined || ovr[q.id]?.marks === ''} onClick={() => saveOverride(q)} sx={{ flexShrink: 0 }}>Save marks</Button>
                      <Button variant="outlined" disabled={!!busy} onClick={() => regrade(q, false)} sx={{ flexShrink: 0 }}>Re-grade (built-in)</Button>
                      {backend && <Button variant="outlined" disabled={!!busy} onClick={() => regrade(q, true)} sx={{ flexShrink: 0 }}>Re-grade (AI)</Button>}
                    </Stack>
                  </>
                )}
              </Box>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1}>
          {sub.status !== 'submitted' && <Button onClick={() => run('fs', async () => { await forceSubmit(sub.id); notify('Attempt submitted'); })} disabled={!!busy}>Force submit</Button>}
          <Button color="error" disabled={!!busy} onClick={() => { if (confirm(`Reset ${sub.studentId}'s attempt? All their answers and marks for this exam are deleted and they can start again.`)) void run('reset', async () => { await resetAttempt(sub.id, actor); notify('Attempt reset'); onClose(); }); }}>Reset attempt</Button>
        </Stack>
        {busy && <Alert severity="info" sx={{ py: 0 }}>Working…</Alert>}
        <Button variant="contained" onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
