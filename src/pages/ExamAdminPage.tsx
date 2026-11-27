import { Alert, Box, Button, Chip, CircularProgress, InputAdornment, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import TableViewRoundedIcon from '@mui/icons-material/TableViewRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { getExam, listAnswerKeys, listAnswers, listQuestions, listResults, recomputeTotals, watchExamSubmissions, writeResult } from '../lib/api';
import { gradeLocally } from '../lib/grading';
import { isBackendConfigured } from '../firebaseConfig';
import { buildMarkRows, exportExcel, exportPdf } from '../lib/exporters';
import { liveState, mixText, round2 } from '../lib/examStatus';
import type { AnswerKey, Exam, Question, Submission } from '../lib/types';
import StudentDialog from '../components/StudentDialog';
import { EmptyState, Stat, StatusChip } from '../components/ui';
import { useNotify } from '../components/Notify';
import { C, FONT_DISPLAY, FONT_MONO } from '../theme';

type SortKey = 'studentId' | 'score' | 'tab';

export default function ExamAdminPage() {
  const { id = '' } = useParams();
  const { user, identity } = useAuth();
  const notify = useNotify();
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [keys, setKeys] = useState<Map<string, AnswerKey>>(new Map());
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<Submission | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ k: SortKey; dir: 'asc' | 'desc' }>({ k: 'studentId', dir: 'asc' });

  useEffect(() => {
    if (!user || !identity) return;
    let unsub = () => undefined as void;
    (async () => {
      try {
        const e = await getExam(id);
        if (!e) throw new Error('Exam not found');
        setExam(e);
        const [qs, ks] = await Promise.all([listQuestions(id), listAnswerKeys(id)]);
        setQuestions(qs); setKeys(ks);
        unsub = watchExamSubmissions(id, user.uid, identity.role === 'superadmin', setSubs, (x) => setErr(x.message));
      } catch (x) {
        setErr(/permission/i.test((x as Error).message) ? 'Only this exam\'s admin (its creator) and the super admins can see its marks.' : (x as Error).message);
      }
    })();
    return () => unsub();
  }, [id, user, identity]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const r = (subs || []).filter((s) => !term || `${s.studentId} ${s.name} ${s.email}`.toLowerCase().includes(term));
    const val = (s: Submission) => (sort.k === 'score' ? s.totalScore ?? -1 : sort.k === 'tab' ? s.telemetry?.tabSwitches ?? 0 : s.studentId);
    return r.sort((a, b) => { const x = val(a), y = val(b); const c = x < y ? -1 : x > y ? 1 : 0; return sort.dir === 'asc' ? c : -c; });
  }, [subs, q, sort]);

  const stats = useMemo(() => {
    const s = subs || [];
    const done = s.filter((x) => x.status === 'submitted');
    const scores = s.map((x) => x.totalScore ?? 0);
    return {
      attempts: s.length, submitted: done.length, live: s.length - done.length,
      avg: scores.length ? round2(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
      top: scores.length ? Math.max(...scores) : 0,
      flagged: s.filter((x) => (x.telemetry?.tabSwitches ?? 0) > 2 || (x.telemetry?.pastes ?? 0) > 2).length,
    };
  }, [subs]);

  if (err) return <Box><Alert severity="error">{err}</Alert><Button component={RouterLink} to="/faculty" sx={{ mt: 2 }}>Back</Button></Box>;
  if (!exam || !subs) return <Stack alignItems="center" sx={{ py: 10 }}><CircularProgress /></Stack>;

  const gradePending = async () => {
    setProgress({ done: 0, total: subs.length });
    let graded = 0;
    for (let i = 0; i < subs.length; i++) {
      const s = subs[i];
      try {
        const [ans, res] = await Promise.all([listAnswers(s.id), listResults(s.id)]);
        let changed = false;
        for (const qq of questions) {
          const a = ans.get(qq.id);
          if (!a || res.has(qq.id)) continue;
          await writeResult(s.id, gradeLocally(qq, keys.get(qq.id), a));
          graded++; changed = true;
        }
        if (changed || s.totalScore === undefined) await recomputeTotals(s.id, exam.totalMarks, identity!.email);
      } catch (e) { notify(`${s.studentId}: ${(e as Error).message}`, 'error'); }
      setProgress({ done: i + 1, total: subs.length });
    }
    setProgress(null);
    notify(graded ? `Graded ${graded} pending answer${graded === 1 ? '' : 's'}` : 'Nothing pending — every answer already has marks');
  };

  const exportAll = async (kind: 'xlsx' | 'pdf') => {
    const ai = new Map<string, number>();
    const codeQs = questions.filter((x) => x.type === 'code').map((x) => x.id);
    if (codeQs.length) {
      for (const s of subs) {
        try {
          const r = await listResults(s.id);
          const v = codeQs.map((k) => r.get(k)?.aiLikelihood).filter((x): x is number => typeof x === 'number');
          if (v.length) ai.set(s.id, Math.round(v.reduce((a, b) => a + b, 0) / v.length));
        } catch { /* skip */ }
      }
    }
    const data = buildMarkRows(exam, questions, subs, ai);
    if (!data.length) { notify('No submissions to export yet', 'info'); return; }
    if (kind === 'xlsx') exportExcel(exam, data); else exportPdf(exam, data);
  };

  const head = (k: SortKey, label: string) => (
    <TableSortLabel active={sort.k === k} direction={sort.k === k ? sort.dir : 'asc'} onClick={() => setSort({ k, dir: sort.k === k && sort.dir === 'asc' ? 'desc' : 'asc' })}>{label}</TableSortLabel>
  );

  return (
    <Box>
      <Button component={RouterLink} to="/faculty" startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 1.5, color: C.inkSoft }}>My exams</Button>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Stack direction="row" spacing={1} alignItems="center"><StatusChip state={liveState(exam)} /><Typography variant="overline" sx={{ color: C.ochre }}>Results &amp; mark sheet</Typography></Stack>
          <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: { xs: '1.9rem', md: '2.4rem' }, fontWeight: 600, lineHeight: 1.15 }}>{exam.subject}</Typography>
          <Typography sx={{ color: C.inkSoft }}>{exam.lab} · {exam.section || 'All sections'} · {mixText(exam.mix)} · {exam.totalMarks} marks</Typography>
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
          <Button variant="contained" startIcon={<AutoFixHighRoundedIcon />} onClick={gradePending} disabled={!!progress}>Grade pending answers</Button>
          <Button variant="outlined" startIcon={<TableViewRoundedIcon />} onClick={() => exportAll('xlsx')} sx={{ bgcolor: '#fff' }}>Excel</Button>
          <Button variant="outlined" startIcon={<PictureAsPdfRoundedIcon />} onClick={() => exportAll('pdf')} sx={{ bgcolor: '#fff' }}>PDF</Button>
        </Stack>
      </Stack>
      {progress && <Box sx={{ mb: 2 }}><Typography sx={{ fontSize: '0.85rem', mb: 0.5 }}>Grading {progress.done} / {progress.total} students…</Typography><LinearProgress variant="determinate" value={(progress.done / Math.max(1, progress.total)) * 100} /></Box>}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, md: 2 }}><Stat label="Attempts" value={stats.attempts} /></Grid>
        <Grid size={{ xs: 6, md: 2 }}><Stat label="Submitted" value={stats.submitted} accent={C.green} /></Grid>
        <Grid size={{ xs: 6, md: 2 }}><Stat label="In progress" value={stats.live} accent={C.amber} /></Grid>
        <Grid size={{ xs: 6, md: 2 }}><Stat label="Average" value={stats.avg} hint={`of ${exam.totalMarks}`} accent={C.ochre} /></Grid>
        <Grid size={{ xs: 6, md: 2 }}><Stat label="Highest" value={stats.top} accent={C.slate} /></Grid>
        <Grid size={{ xs: 6, md: 2 }}><Stat label="Flagged" value={stats.flagged} hint=">2 tab switches / pastes" accent={C.terracotta} /></Grid>
      </Grid>

      {!isBackendConfigured && (
        <Alert severity="info" sx={{ mb: 2 }}>Built-in analyzer mode: click <b>Grade pending answers</b> after (or during) the exam to award marks — students see them instantly on their screen.</Alert>
      )}

      {!subs.length ? (
        <EmptyState icon={<GroupsOutlinedIcon />} title="No attempts yet" body="Once students start this exam, their progress and marks appear here live." />
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <Box sx={{ p: 1.5, borderBottom: `1px solid ${C.stone}` }}>
            <TextField placeholder="Search student ID or name" value={q} onChange={(e) => setQ(e.target.value)} sx={{ maxWidth: 360 }}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon sx={{ color: C.inkMuted }} /></InputAdornment> } }} />
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{head('studentId', 'Student')}</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Answered</TableCell>
                  <TableCell align="right">{head('score', 'Marks')}</TableCell>
                  <TableCell align="right">%</TableCell>
                  <TableCell align="right">{head('tab', 'Tab switches')}</TableCell>
                  <TableCell align="right">Pastes</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((s) => {
                  const pct = exam.totalMarks ? Math.round(((s.totalScore ?? 0) / exam.totalMarks) * 100) : 0;
                  const flag = (s.telemetry?.tabSwitches ?? 0) > 2 || (s.telemetry?.pastes ?? 0) > 2;
                  return (
                    <TableRow key={s.id} hover sx={{ cursor: 'pointer' }} onClick={() => setOpen(s)}>
                      <TableCell><Typography sx={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: '0.85rem' }}>{s.studentId}</Typography><Typography sx={{ fontSize: '0.8rem', color: C.inkSoft }}>{s.name}</Typography></TableCell>
                      <TableCell><Chip size="small" label={s.status === 'submitted' ? (s.autoSubmitted ? 'Auto-submitted' : 'Submitted') : 'In progress'} sx={{ bgcolor: s.status === 'submitted' ? C.greenTint : C.amberTint, color: s.status === 'submitted' ? C.green : '#8A5A12' }} /></TableCell>
                      <TableCell>{s.answered?.length ?? 0} / {questions.length}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{s.totalScore ?? '—'} <Box component="span" sx={{ color: C.inkMuted, fontWeight: 500 }}>/ {exam.totalMarks}</Box></TableCell>
                      <TableCell align="right">{s.totalScore === undefined ? '—' : `${pct}%`}</TableCell>
                      <TableCell align="right" sx={{ color: flag ? C.terracotta : undefined, fontWeight: flag ? 800 : 400 }}>{s.telemetry?.tabSwitches ?? 0}</TableCell>
                      <TableCell align="right">{s.telemetry?.pastes ?? 0}</TableCell>
                      <TableCell align="right"><Button size="small">Review</Button></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
      <StudentDialog exam={exam} sub={open} questions={questions} keys={keys} actor={identity?.email || ''} backend={isBackendConfigured} onClose={() => setOpen(null)} />
    </Box>
  );
}
