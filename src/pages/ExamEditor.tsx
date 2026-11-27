import { Alert, Box, Button, Card, CardContent, Chip, CircularProgress, IconButton, Menu, MenuItem, Stack, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import QuizOutlinedIcon from '@mui/icons-material/QuizOutlined';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { deleteQuestion, getExam, listEditableQuestions, saveQuestions, updateExam, type ExamInput } from '../lib/api';
import { liveState, mixText } from '../lib/examStatus';
import { LANGUAGES, TYPE_LABEL, type EditableQuestion, type Exam, type QuestionType } from '../lib/types';
import type { ParsedMcq } from '../lib/mcqExcel';
import ExamForm, { validateExam } from '../components/ExamForm';
import QuestionDialog, { blankQuestion } from '../components/QuestionDialog';
import McqImportDialog from '../components/McqImportDialog';
import { EmptyState, StatusChip } from '../components/ui';
import { useNotify } from '../components/Notify';
import { C, FONT_DISPLAY, FONT_MONO, TYPE_CHIP } from '../theme';

const TYPE_COLOR: Record<QuestionType, string> = { mcq: C.accent, code: C.ink, theory: C.amberDeep, viva: C.purple };

export default function ExamEditor() {
  const { id = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') === 'details' ? 'details' : 'questions';
  const { identity } = useAuth();
  const nav = useNavigate();
  const notify = useNotify();
  const [exam, setExam] = useState<Exam | null>(null);
  const [qs, setQs] = useState<EditableQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState<EditableQuestion | null>(null);
  const [addMenu, setAddMenu] = useState<HTMLElement | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState<ExamInput | null>(null);
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const e = await getExam(id);
      if (!e) throw new Error('Exam not found');
      setExam(e);
      const { id: _i, createdBy: _c, createdByEmail: _ce, mix: _m, totalMarks: _t, questionCount: _q, createdAt: _ca, updatedAt: _u, ...rest } = e;
      void _i; void _c; void _ce; void _m; void _t; void _q; void _ca; void _u;
      setForm(rest);
      setQs(await listEditableQuestions(id));
    } catch (e) {
      setErr(/permission/i.test((e as Error).message) ? 'Only the exam admin (creator) and super admins can edit this exam.' : (e as Error).message);
    } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <Stack alignItems="center" sx={{ py: 10 }}><CircularProgress /></Stack>;
  if (err || !exam || !form) return <Alert severity="error">{err || 'Exam not found'}</Alert>;

  const nextOrder = () => (qs.length ? Math.max(...qs.map((q) => q.order)) + 1 : 1);

  const saveQ = async (q: EditableQuestion) => {
    const all = q.id ? qs.map((x) => (x.id === q.id ? q : x)) : [...qs, q];
    await saveQuestions(exam.id, [q], all);
    setQs(all.slice().sort((a, b) => a.order - b.order));
    setEditing(null);
    notify('Question saved');
    void load();
  };

  const importMcqs = async (items: ParsedMcq[]) => {
    let order = nextOrder();
    const created: EditableQuestion[] = items.map((i) => ({ id: '', type: 'mcq', order: order++, prompt: i.prompt, marks: i.marks, options: i.options, key: { id: '', type: 'mcq', correct: i.correct, explanation: i.explanation } }));
    await saveQuestions(exam.id, created, [...qs, ...created]);
    notify(`${created.length} MCQs imported`);
    await load();
  };

  const remove = async (q: EditableQuestion) => {
    if (!confirm('Delete this question? Students who already answered it keep their answer, but it will no longer count.')) return;
    const rest = qs.filter((x) => x.id !== q.id);
    await deleteQuestion(exam.id, q.id, rest);
    setQs(rest); notify('Question deleted'); void load();
  };

  const move = async (i: number, dir: -1 | 1) => {
    const j = i + dir; if (j < 0 || j >= qs.length) return;
    const a = { ...qs[i], order: qs[j].order }, b = { ...qs[j], order: qs[i].order };
    const all = qs.map((x, k) => (k === i ? a : k === j ? b : x)).sort((x, y) => x.order - y.order);
    setQs(all);
    await saveQuestions(exam.id, [a, b], all);
  };

  const saveDetails = async () => {
    const msg = validateExam(form);
    if (msg) { setFormErr(msg); return; }
    setSaving(true); setFormErr('');
    try { await updateExam(exam.id, { ...form, subject: form.subject.trim(), lab: form.lab.trim() }); notify('Exam details saved'); await load(); }
    catch (e) { setFormErr((e as Error).message); } finally { setSaving(false); }
  };

  const publish = async (status: Exam['status']) => {
    if (status === 'published' && !qs.length) { notify('Add at least one question before publishing', 'warning'); return; }
    await updateExam(exam.id, { status }); notify(status === 'published' ? 'Published — visible on the home page' : 'Updated'); await load();
  };

  return (
    <Box>
      <Button component={RouterLink} to="/faculty" startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 1.5, color: C.inkSoft }}>My exams</Button>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2} sx={{ mb: 2.5 }}>
        <Box>
          <Stack direction="row" spacing={1} alignItems="center"><StatusChip state={liveState(exam)} /><Typography sx={{ color: C.inkMuted, fontWeight: 600, fontSize: '0.85rem' }}>Exam admin: {exam.createdByName}{exam.createdByEmail === identity?.email ? ' (you)' : ''}</Typography></Stack>
          <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: { xs: '1.9rem', md: '2.4rem' }, fontWeight: 600, lineHeight: 1.15, mt: 0.75 }}>{exam.subject}</Typography>
          <Typography sx={{ color: C.inkSoft }}>{exam.lab} · {exam.section || 'All sections'} · {exam.durationMinutes} min · {mixText(exam.mix)} · <b>{exam.totalMarks} marks</b></Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="flex-start">
          {exam.status !== 'published' ? <Button variant="contained" onClick={() => publish('published')}>Publish</Button> : <Button variant="outlined" onClick={() => publish('closed')}>Close exam</Button>}
          <Button variant="outlined" startIcon={<AssessmentOutlinedIcon />} onClick={() => nav(`/faculty/exam/${exam.id}/results`)}>Results</Button>
        </Stack>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setSp(v === 'details' ? { tab: 'details' } : {})} sx={{ mb: 2.5, borderBottom: `1px solid ${C.hairline}` }}>
        <Tab value="questions" label={`Questions (${qs.length})`} />
        <Tab value="details" label="Exam details" />
      </Tabs>

      {tab === 'details' ? (
        <Card><CardContent sx={{ p: { xs: 2, md: 3.5 } }}>
          <ExamForm value={form} onChange={setForm} error={formErr} />
          <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2.5 }}><Button variant="contained" size="large" onClick={saveDetails} disabled={saving}>{saving ? 'Saving…' : 'Save details'}</Button></Stack>
        </CardContent></Card>
      ) : (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={(e) => setAddMenu(e.currentTarget)}>Add question</Button>
            <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => setImportOpen(true)} sx={{ bgcolor: '#fff' }}>Import MCQs from Excel</Button>
          </Stack>
          <Alert severity="info" sx={{ mb: 2, bgcolor: '#fff', border: `1px solid ${C.hairline}`, color: C.inkSoft }}>
            Answer keys, rubrics and model answers are stored separately in a protected collection — students can never read them, even with browser developer tools.
          </Alert>
          {!qs.length ? (
            <EmptyState icon={<QuizOutlinedIcon />} title="No questions yet" body="Add MCQs, programming, theory or viva questions — or import a whole MCQ bank from Excel. Marks are set per question." />
          ) : (
            <Stack spacing={1.25}>
              {qs.map((q, i) => (
                <Card key={q.id}>
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Stack direction="row" spacing={2} alignItems="flex-start">
                      <Box sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: TYPE_COLOR[q.type], color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, flexShrink: 0 }}>{i + 1}</Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={0.75} sx={{ mb: 0.5 }} flexWrap="wrap" useFlexGap>
                          <Chip size="small" label={TYPE_LABEL[q.type]} sx={{ bgcolor: TYPE_CHIP[q.type].bg, color: TYPE_CHIP[q.type].fg }} />
                          <Chip size="small" label={`${q.marks} mark${q.marks === 1 ? '' : 's'}`} sx={{ bgcolor: C.accentTint, color: C.accentInk }} />
                          {q.type === 'code' && <Chip size="small" label={LANGUAGES.find((l) => l.value === q.language)?.label} sx={{ fontFamily: FONT_MONO, bgcolor: C.code, color: C.codeText }} />}
                          {q.type === 'viva' && <Chip size="small" label={`${q.maxSeconds || 120}s recording`} sx={{ bgcolor: C.redTint, color: C.red }} />}
                        </Stack>
                        <Typography sx={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{q.prompt}</Typography>
                        {q.type === 'mcq' && (
                          <Stack direction="row" spacing={1} sx={{ mt: 0.75 }} flexWrap="wrap" useFlexGap>
                            {(q.options || []).map((o, k) => <Typography key={k} sx={{ fontSize: '0.85rem', px: 1, py: 0.25, borderRadius: 1, bgcolor: q.key.correct === 'ABCD'[k] ? C.greenTint : 'transparent', color: q.key.correct === 'ABCD'[k] ? C.green : C.inkSoft, fontWeight: q.key.correct === 'ABCD'[k] ? 700 : 400 }}>{'ABCD'[k]}. {o}</Typography>)}
                          </Stack>
                        )}
                        {q.type !== 'mcq' && q.key.rubric && <Typography sx={{ fontSize: '0.82rem', color: C.inkMuted, mt: 0.75 }} noWrap>Key points: {q.key.rubric.split('\n').filter(Boolean).join(' · ')}</Typography>}
                      </Box>
                      <Stack direction="row">
                        <Tooltip title="Move up"><span><IconButton size="small" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUpwardRoundedIcon fontSize="small" /></IconButton></span></Tooltip>
                        <Tooltip title="Move down"><span><IconButton size="small" disabled={i === qs.length - 1} onClick={() => move(i, 1)}><ArrowDownwardRoundedIcon fontSize="small" /></IconButton></span></Tooltip>
                        <Tooltip title="Edit"><IconButton size="small" onClick={() => setEditing(q)}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton size="small" onClick={() => remove(q)} sx={{ color: C.red }}><DeleteOutlineRoundedIcon fontSize="small" /></IconButton></Tooltip>
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          )}
        </>
      )}

      <Menu anchorEl={addMenu} open={!!addMenu} onClose={() => setAddMenu(null)}>
        {(['mcq', 'code', 'theory', 'viva'] as QuestionType[]).map((t) => (
          <MenuItem key={t} onClick={() => { setAddMenu(null); setEditing(blankQuestion(t, nextOrder())); }}>
            <Box><Typography sx={{ fontWeight: 700 }}>{TYPE_LABEL[t]}</Typography><Typography sx={{ fontSize: '0.78rem', color: C.inkMuted }}>{{ mcq: 'Single correct answer, graded instantly', code: 'Write a program — syntax, AI-likelihood & logic check', theory: 'Written answer scored against key points', viva: 'Spoken answer recorded and scored for % correctness' }[t]}</Typography></Box>
          </MenuItem>
        ))}
      </Menu>
      <QuestionDialog open={!!editing} initial={editing} onClose={() => setEditing(null)} onSave={saveQ} />
      <McqImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImport={importMcqs} />
    </Box>
  );
}
