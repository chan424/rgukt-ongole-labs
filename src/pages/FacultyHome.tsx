import { Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Menu, MenuItem, Stack, Switch, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { createExam, deleteExam, updateExam, watchMyExams, type ExamInput } from '../lib/api';
import { liveState, mixText } from '../lib/examStatus';
import type { Exam } from '../lib/types';
import ExamForm, { emptyExam, validateExam } from '../components/ExamForm';
import BackendStatusCard from '../components/BackendStatusCard';
import { EmptyState, SectionTitle, Stat, StatusChip } from '../components/ui';
import { useNotify } from '../components/Notify';
import { C, FONT_DISPLAY } from '../theme';

export default function FacultyHome() {
  const { user, identity, profile, displayName } = useAuth();
  const nav = useNavigate();
  const notify = useNotify();
  const superAdmin = identity?.role === 'superadmin';
  const [all, setAll] = useState(false);
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ExamInput>(emptyExam(displayName));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<{ el: HTMLElement; e: Exam } | null>(null);
  const [del, setDel] = useState<Exam | null>(null);

  useEffect(() => {
    if (!user) return;
    return watchMyExams(user.uid, superAdmin && all, setExams, (e) => { notify(e.message, 'error'); setExams([]); });
  }, [user, superAdmin, all, notify]);

  const rows = useMemo(() => (exams || []).slice().sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0)), [exams]);
  const stats = useMemo(() => ({
    total: rows.length, live: rows.filter((e) => liveState(e) === 'live').length, drafts: rows.filter((e) => e.status === 'draft').length,
    questions: rows.reduce((s, e) => s + (e.questionCount || 0), 0),
  }), [rows]);

  const create = async () => {
    const v = { ...form, subject: form.subject.trim(), lab: form.lab.trim(), section: form.section.trim(), createdByName: profile?.name || displayName };
    const msg = validateExam(v);
    if (msg) { setErr(msg); return; }
    setBusy(true);
    try {
      const id = await createExam(v, { uid: user!.uid, email: identity!.email });
      setOpen(false); notify('Lab exam created — you are its exam admin. Add questions next.');
      nav(`/faculty/exam/${id}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const setStatus = async (e: Exam, status: Exam['status']) => {
    try { await updateExam(e.id, { status }); notify(status === 'published' ? 'Published — now visible on the home page' : status === 'closed' ? 'Exam closed' : 'Moved to drafts'); }
    catch (x) { notify((x as Error).message, 'error'); }
  };

  return (
    <Box>
      <SectionTitle eyebrow={superAdmin ? 'Super admin · exam admin' : 'Exam admin'} title={`Welcome, ${profile?.name || displayName}`}
        sub="Create lab exams, add MCQs, programming, theory and viva questions, and see every student's marks the moment they submit."
        action={<Button variant="contained" size="large" startIcon={<AddRoundedIcon />} onClick={() => { setForm(emptyExam(displayName)); setErr(''); setOpen(true); }}>Create lab exam</Button>} />

      <Box sx={{ mb: 3 }}><BackendStatusCard /></Box>

      <Grid container spacing={2} sx={{ mb: 3.5 }}>
        <Grid size={{ xs: 6, md: 3 }}><Stat label="Lab exams" value={stats.total} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><Stat label="Live now" value={stats.live} accent={C.green} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><Stat label="Drafts" value={stats.drafts} accent={C.slate} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><Stat label="Questions" value={stats.questions} accent={C.ochre} /></Grid>
      </Grid>

      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
        <Typography variant="h5">{superAdmin && all ? 'All lab exams' : 'My lab exams'}</Typography>
        {superAdmin && <FormControlLabel control={<Switch checked={all} onChange={(e) => setAll(e.target.checked)} />} label="Show every faculty's exams" />}
      </Stack>

      {exams && !rows.length ? (
        <EmptyState icon={<ScienceOutlinedIcon />} title="No lab exams yet" body="Create your first lab exam. You become its exam admin automatically — only you and the super admins can edit it or see its marks."
          action={<Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => { setForm(emptyExam(displayName)); setOpen(true); }}>Create lab exam</Button>} />
      ) : (
        <Stack spacing={1.5}>
          {rows.map((e) => {
            const mine = e.createdBy === user?.uid;
            return (
              <Card key={e.id}>
                <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                        <StatusChip state={liveState(e)} />
                        {e.section && <Typography sx={{ fontSize: '0.8rem', color: C.inkMuted, fontWeight: 600 }}>{e.section}</Typography>}
                        {!mine && <Typography sx={{ fontSize: '0.8rem', color: C.ochre, fontWeight: 700 }}>· by {e.createdByName}</Typography>}
                      </Stack>
                      <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: '1.3rem' }} noWrap>{e.subject} <Box component="span" sx={{ color: C.inkSoft, fontWeight: 500 }}>· {e.lab}</Box></Typography>
                      <Typography sx={{ fontSize: '0.85rem', color: C.inkSoft }}>{e.durationMinutes} min · {mixText(e.mix)} · {e.totalMarks} marks</Typography>
                    </Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Button variant="outlined" startIcon={<EditNoteRoundedIcon />} onClick={() => nav(`/faculty/exam/${e.id}`)}>Questions</Button>
                      <Button variant="contained" startIcon={<AssessmentOutlinedIcon />} onClick={() => nav(`/faculty/exam/${e.id}/results`)}>Results</Button>
                      <IconButton onClick={(ev) => setMenu({ el: ev.currentTarget, e })} aria-label="More"><MoreVertRoundedIcon /></IconButton>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}

      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {menu && menu.e.status !== 'published' && <MenuItem onClick={() => { void setStatus(menu.e, 'published'); setMenu(null); }}>Publish to home page</MenuItem>}
        {menu && menu.e.status === 'published' && <MenuItem onClick={() => { void setStatus(menu.e, 'closed'); setMenu(null); }}>Close exam</MenuItem>}
        {menu && menu.e.status !== 'draft' && <MenuItem onClick={() => { void setStatus(menu.e, 'draft'); setMenu(null); }}>Move to drafts (hide)</MenuItem>}
        {menu && <MenuItem onClick={() => { nav(`/faculty/exam/${menu.e.id}?tab=details`); setMenu(null); }}>Edit details</MenuItem>}
        {menu && <MenuItem sx={{ color: C.terracotta }} onClick={() => { setDel(menu.e); setMenu(null); }}>Delete exam…</MenuItem>}
      </Menu>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.6rem' }}>Create a lab exam</DialogTitle>
        <DialogContent dividers><ExamForm value={form} onChange={setForm} error={err} /></DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={create} disabled={busy}>{busy ? 'Creating…' : 'Create & add questions'}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!del} onClose={() => setDel(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete this exam?</DialogTitle>
        <DialogContent><Typography>"{del?.subject} · {del?.lab}" and all its questions will be deleted. Students' past submissions stay in the database for the record.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDel(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={async () => { try { await deleteExam(del!.id, identity!.email); notify('Exam deleted'); } catch (e) { notify((e as Error).message, 'error'); } setDel(null); }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
