import { Alert, Box, Button, Chip, Paper, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { listAllSubmissionsForAnalytics, listAudit, listFaculty, watchMyExams, type AuditRow } from '../lib/api';
import { liveState, mixText } from '../lib/examStatus';
import type { Exam, FacultyProfile, Submission } from '../lib/types';
import BackendStatusCard from '../components/BackendStatusCard';
import { SectionTitle, Stat, StatusChip } from '../components/ui';
import { C, FONT_MONO } from '../theme';

export default function SuperAdminPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState(0);
  const [exams, setExams] = useState<Exam[]>([]);
  const [faculty, setFaculty] = useState<FacultyProfile[]>([]);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [audit, setAudit] = useState<AuditRow[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => { if (user) return watchMyExams(user.uid, true, setExams, (e) => setErr(e.message)); }, [user]);
  useEffect(() => {
    void listFaculty().then(setFaculty).catch((e) => setErr(e.message));
    void listAllSubmissionsForAnalytics().then(setSubs).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => { if (tab === 3 && !audit) void listAudit().then(setAudit).catch((e) => setErr(e.message)); }, [tab, audit]);

  const perExam = useMemo(() => {
    const m = new Map<string, { n: number; done: number; sum: number }>();
    subs.forEach((s) => { const x = m.get(s.examId) || { n: 0, done: 0, sum: 0 }; x.n++; if (s.status === 'submitted') x.done++; x.sum += s.totalScore ?? 0; m.set(s.examId, x); });
    return m;
  }, [subs]);
  const students = useMemo(() => new Set(subs.map((s) => s.uid)).size, [subs]);
  const flagged = subs.filter((s) => (s.telemetry?.tabSwitches ?? 0) > 2 || (s.telemetry?.pastes ?? 0) > 2).length;

  return (
    <Box>
      <SectionTitle eyebrow="Super admin · ncs@rguktong.ac.in · dataongole@gmail.com" title="Department overview" sub="Every exam, every faculty profile, every submission and the full audit log." />
      <Box sx={{ mb: 3 }}><BackendStatusCard /></Box>
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, md: 2.4 }}><Stat label="Lab exams" value={exams.length} /></Grid>
        <Grid size={{ xs: 6, md: 2.4 }}><Stat label="Live now" value={exams.filter((e) => liveState(e) === 'live').length} accent={C.green} /></Grid>
        <Grid size={{ xs: 6, md: 2.4 }}><Stat label="Faculty" value={faculty.length} accent={C.ochre} /></Grid>
        <Grid size={{ xs: 6, md: 2.4 }}><Stat label="Students" value={students} hint={`${subs.length} attempts`} accent={C.slate} /></Grid>
        <Grid size={{ xs: 12, md: 2.4 }}><Stat label="Flagged attempts" value={flagged} hint=">2 tab switches / pastes" accent={C.terracotta} /></Grid>
      </Grid>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: `1px solid ${C.stone}` }}>
        <Tab label={`All exams (${exams.length})`} /><Tab label={`Faculty (${faculty.length})`} /><Tab label={`Submissions (${subs.length})`} /><Tab label="Audit log" />
      </Tabs>
      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <TableContainer sx={{ maxHeight: 640 }}>
          {tab === 0 && (
            <Table size="small" stickyHeader>
              <TableHead><TableRow><TableCell>Exam</TableCell><TableCell>Exam admin</TableCell><TableCell>Status</TableCell><TableCell>Questions</TableCell><TableCell align="right">Attempts</TableCell><TableCell align="right">Avg</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {exams.map((e) => { const s = perExam.get(e.id); return (
                  <TableRow key={e.id} hover>
                    <TableCell><Typography sx={{ fontWeight: 700 }}>{e.subject}</Typography><Typography sx={{ fontSize: '0.8rem', color: C.inkSoft }}>{e.lab} · {e.section}</Typography></TableCell>
                    <TableCell>{e.createdByName}<Typography sx={{ fontSize: '0.78rem', color: C.inkMuted }}>{e.createdByEmail}</Typography></TableCell>
                    <TableCell><StatusChip state={liveState(e)} /></TableCell>
                    <TableCell sx={{ fontSize: '0.82rem' }}>{mixText(e.mix)} · {e.totalMarks} marks</TableCell>
                    <TableCell align="right">{s?.n ?? 0}</TableCell>
                    <TableCell align="right">{s?.n ? Math.round((s.sum / s.n) * 10) / 10 : '—'}</TableCell>
                    <TableCell align="right"><Stack direction="row" spacing={1} justifyContent="flex-end"><Button size="small" onClick={() => nav(`/faculty/exam/${e.id}`)}>Questions</Button><Button size="small" variant="outlined" onClick={() => nav(`/faculty/exam/${e.id}/results`)}>Results</Button></Stack></TableCell>
                  </TableRow>); })}
              </TableBody>
            </Table>
          )}
          {tab === 1 && (
            <Table size="small" stickyHeader>
              <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Designation</TableCell><TableCell>Labs</TableCell><TableCell>Sections</TableCell><TableCell>Manual</TableCell><TableCell align="right">Exams</TableCell></TableRow></TableHead>
              <TableBody>
                {faculty.map((f) => (
                  <TableRow key={f.uid} hover>
                    <TableCell sx={{ fontWeight: 700 }}>{f.name}</TableCell><TableCell>{f.email}</TableCell><TableCell>{f.designation}</TableCell><TableCell>{f.labs}</TableCell><TableCell>{f.sections}</TableCell>
                    <TableCell>{f.manualUrl ? <a href={f.manualUrl} target="_blank" rel="noopener noreferrer">{f.manualName || 'Open'}</a> : '—'}</TableCell>
                    <TableCell align="right">{exams.filter((e) => e.createdBy === f.uid).length}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {tab === 2 && (
            <Table size="small" stickyHeader>
              <TableHead><TableRow><TableCell>Student</TableCell><TableCell>Exam</TableCell><TableCell>Status</TableCell><TableCell align="right">Marks</TableCell><TableCell align="right">Tab switches</TableCell><TableCell align="right">Pastes</TableCell><TableCell>Started</TableCell></TableRow></TableHead>
              <TableBody>
                {subs.slice().sort((a, b) => (b.startedAt?.toMillis() || 0) - (a.startedAt?.toMillis() || 0)).map((s) => { const e = exams.find((x) => x.id === s.examId); return (
                  <TableRow key={s.id} hover sx={{ cursor: 'pointer' }} onClick={() => nav(`/faculty/exam/${s.examId}/results`)}>
                    <TableCell><Typography sx={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: '0.85rem' }}>{s.studentId}</Typography><Typography sx={{ fontSize: '0.78rem', color: C.inkSoft }}>{s.name}</Typography></TableCell>
                    <TableCell>{e ? `${e.subject} · ${e.lab}` : s.examId}</TableCell>
                    <TableCell><Chip size="small" label={s.status === 'submitted' ? 'Submitted' : 'In progress'} sx={{ bgcolor: s.status === 'submitted' ? C.greenTint : C.amberTint }} /></TableCell>
                    <TableCell align="right">{s.totalScore ?? '—'}{e ? ` / ${e.totalMarks}` : ''}</TableCell>
                    <TableCell align="right">{s.telemetry?.tabSwitches ?? 0}</TableCell>
                    <TableCell align="right">{s.telemetry?.pastes ?? 0}</TableCell>
                    <TableCell sx={{ fontSize: '0.8rem' }}>{s.startedAt?.toDate().toLocaleString('en-IN')}</TableCell>
                  </TableRow>); })}
              </TableBody>
            </Table>
          )}
          {tab === 3 && (
            <Table size="small" stickyHeader>
              <TableHead><TableRow><TableCell>When</TableCell><TableCell>Who</TableCell><TableCell>Action</TableCell><TableCell>Target</TableCell><TableCell>Detail</TableCell></TableRow></TableHead>
              <TableBody>
                {(audit || []).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell sx={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>{a.at?.toDate().toLocaleString('en-IN')}</TableCell>
                    <TableCell>{a.actor}</TableCell>
                    <TableCell><Chip size="small" label={a.action} sx={{ fontFamily: FONT_MONO, bgcolor: C.paper }} /></TableCell>
                    <TableCell sx={{ fontFamily: FONT_MONO, fontSize: '0.78rem' }}>{a.target}</TableCell>
                    <TableCell sx={{ fontSize: '0.82rem' }}>{a.detail}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      </Paper>
    </Box>
  );
}
