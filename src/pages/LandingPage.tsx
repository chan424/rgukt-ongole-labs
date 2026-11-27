import { Alert, Box, Button, Card, CardContent, Chip, InputAdornment, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import QuizOutlinedIcon from '@mui/icons-material/QuizOutlined';
import WorkspacePremiumOutlinedIcon from '@mui/icons-material/WorkspacePremiumOutlined';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isFirebaseConfigured } from '../firebaseConfig';
import { useAuth } from '../lib/AuthContext';
import { watchPublicExams } from '../lib/api';
import { liveState, mixText } from '../lib/examStatus';
import { DEMO_EXAMS } from '../lib/demo';
import type { Exam, LiveState } from '../lib/types';
import { C, FONT_DISPLAY, FONT_MONO } from '../theme';
import { EmptyState, Gauge, StatusChip } from '../components/ui';

const ORDER: Record<LiveState, number> = { live: 0, scheduled: 1, closed: 2, draft: 3 };
const fmtDate = (ms: number) => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function HeroSpecimen() {
  return (
    <Box sx={{ position: 'relative', display: { xs: 'none', md: 'block' } }}>
      <Box sx={{ position: 'absolute', inset: '18px -14px -14px 18px', borderRadius: 5, bgcolor: C.accentTint, border: `1px solid ${C.hairline}` }} />
      <Card sx={{ position: 'relative', borderRadius: 5, overflow: 'hidden', boxShadow: '0 30px 60px -35px rgba(0,0,0,.16)' }}>
        <Box sx={{ bgcolor: C.code, color: C.codeText, fontFamily: FONT_MONO, fontSize: 12.5, lineHeight: '20px', p: 2.25, whiteSpace: 'pre' }}>
          <Box component="span" sx={{ color: '#8E8E93' }}>{'// Q3 · Factorial using a loop · 8 marks\n'}</Box>
          <Box component="span" sx={{ color: '#FF7AB2' }}>#include</Box>{' <stdio.h>\n\n'}
          <Box component="span" sx={{ color: '#5DD8FF' }}>int</Box>{' main() {\n    '}
          <Box component="span" sx={{ color: '#5DD8FF' }}>int</Box>{' n, i, f = 1;\n    scanf("%d", &n);\n    '}
          <Box component="span" sx={{ color: '#FF7AB2' }}>for</Box>{' (i = 1; i <= n; i++) f *= i;\n    printf("%d", f);\n}'}
        </Box>
        <CardContent sx={{ p: 2.5 }}>
          <Stack direction="row" spacing={2.5} alignItems="center">
            <Box sx={{ flex: 1 }}>
              <Stack direction="row" spacing={0.75} alignItems="center"><CheckCircleRoundedIcon sx={{ color: C.green, fontSize: 20 }} /><Typography sx={{ fontWeight: 700, color: C.green }}>Valid syntax</Typography></Stack>
              <Typography sx={{ fontSize: '0.8rem', color: C.inkSoft }}>Should compile and run</Typography>
              <Typography sx={{ mt: 1.25, fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.1em', color: C.inkMuted, textTransform: 'uppercase' }}>Marks obtained</Typography>
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '2rem', fontWeight: 600, lineHeight: 1 }}>7.5<Box component="span" sx={{ color: C.inkMuted, fontSize: '1.2rem' }}> / 8</Box></Typography>
            </Box>
            <Gauge value={12} label="AI-likelihood" invert size={118} />
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}

function ExamCard({ e, demo, onAttempt }: { e: Exam; demo: boolean; onAttempt: (e: Exam) => void }) {
  const st = liveState(e);
  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', transition: 'transform .18s, box-shadow .18s, border-color .18s',
      '&:hover': { transform: 'translateY(-2px)', borderColor: C.hairlineStrong, boxShadow: '0 18px 36px -28px rgba(0,0,0,.18)' } }}>
      <Box sx={{ height: 3, bgcolor: st === 'live' ? C.blue : st === 'scheduled' ? C.accent : C.hairlineStrong }} />
      <CardContent sx={{ p: 2.5, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <StatusChip state={st} />
          <Stack direction="row" spacing={0.75}>
            {demo && <Chip size="small" label="Demo" sx={{ bgcolor: C.slateTint, color: C.slate }} />}
            {e.section && <Chip size="small" label={e.section} variant="outlined" sx={{ borderColor: C.hairline, color: C.inkSoft }} />}
          </Stack>
        </Stack>
        <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: '1.45rem', lineHeight: 1.2 }}>{e.subject}</Typography>
        <Typography sx={{ color: C.inkSoft, fontWeight: 600, mt: 0.25 }}>{e.lab}</Typography>
        <Typography sx={{ fontSize: '0.85rem', color: C.inkMuted, mt: 0.5 }}>Created by <Box component="span" sx={{ color: C.ink, fontWeight: 600 }}>{e.createdByName || e.createdByEmail}</Box></Typography>

        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25, mt: 2, p: 1.5, borderRadius: 2, bgcolor: C.surfaceAlt, border: `1px solid ${C.hairline}` }}>
          <Stack direction="row" spacing={1} alignItems="center"><ScheduleRoundedIcon sx={{ fontSize: 18, color: C.accent }} /><Typography sx={{ fontSize: '0.85rem' }}><b>{e.durationMinutes}</b> min</Typography></Stack>
          <Stack direction="row" spacing={1} alignItems="center"><WorkspacePremiumOutlinedIcon sx={{ fontSize: 18, color: C.accent }} /><Typography sx={{ fontSize: '0.85rem' }}><b>{e.totalMarks}</b> marks</Typography></Stack>
          <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ gridColumn: '1 / -1' }}><QuizOutlinedIcon sx={{ fontSize: 18, color: C.accent, mt: '1px' }} /><Typography sx={{ fontSize: '0.85rem' }}>{mixText(e.mix)}</Typography></Stack>
        </Box>
        {(e.startAt || e.endAt) && (
          <Typography sx={{ fontSize: '0.78rem', color: C.inkSoft, mt: 1.25 }}>
            {e.startAt ? `Opens ${fmtDate(e.startAt)}` : ''}{e.startAt && e.endAt ? ' · ' : ''}{e.endAt ? `Closes ${fmtDate(e.endAt)}` : ''}
          </Typography>
        )}
        {e.manualUrl && (
          <Button size="small" href={e.manualUrl} target="_blank" rel="noopener noreferrer" startIcon={<MenuBookRoundedIcon />} sx={{ alignSelf: 'flex-start', mt: 1, px: 0.5, color: C.blue }}>Lab manual</Button>
        )}
        <Box sx={{ flex: 1 }} />
        <Button fullWidth variant={st === 'live' ? 'contained' : 'outlined'} disabled={st !== 'live'} endIcon={st === 'live' ? <ArrowForwardRoundedIcon /> : undefined} onClick={() => onAttempt(e)} sx={{ mt: 2.25, py: 1 }}>
          {st === 'live' ? 'Attempt exam' : st === 'scheduled' ? 'Not open yet' : 'Closed'}
        </Button>
      </CardContent>
    </Card>
  );
}

export default function LandingPage({ requireSignIn }: { requireSignIn: (after: () => void, reason?: string) => void }) {
  const nav = useNavigate();
  const { user } = useAuth();
  const [exams, setExams] = useState<Exam[] | null>(isFirebaseConfigured ? null : DEMO_EXAMS);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | LiveState>('all');
  const demo = !isFirebaseConfigured;

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return watchPublicExams(setExams, (e) => { setErr(e.message); setExams([]); });
  }, []);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (exams || [])
      .filter((e) => !term || [e.subject, e.lab, e.createdByName, e.createdByEmail, e.section].join(' ').toLowerCase().includes(term))
      .filter((e) => filter === 'all' || liveState(e) === filter)
      .sort((a, b) => ORDER[liveState(a)] - ORDER[liveState(b)] || (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
  }, [exams, q, filter]);

  const counts = useMemo(() => {
    const c = { live: 0, scheduled: 0, closed: 0, faculty: new Set<string>() };
    (exams || []).forEach((e) => { const s = liveState(e); if (s !== 'draft') c[s]++; c.faculty.add(e.createdBy); });
    return c;
  }, [exams]);

  const attempt = (e: Exam) => {
    if (demo || e.id.startsWith('demo-')) { nav(`/demo/${e.id}`); return; }
    if (user) nav(`/exam/${e.id}`);
    else requireSignIn(() => nav(`/exam/${e.id}`), `Sign in with your @rguktong.ac.in account to attempt ${e.subject} — ${e.lab}.`);
  };

  return (
    <Box>
      <Grid container spacing={{ xs: 3, md: 6 }} alignItems="center" sx={{ mb: { xs: 4, md: 7 } }}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Typography variant="overline" sx={{ color: C.accent }}>Department of Computer Science &amp; Engineering · RGUKT Ongole</Typography>
          <Typography variant="h1" sx={{ fontSize: { xs: '2.4rem', sm: '3.1rem', md: '3.7rem' }, lineHeight: 1.05, mt: 1, fontWeight: 700, letterSpacing: '-0.04em' }}>
            Lab exams &amp; viva,<br /><Box component="span" sx={{ background: `linear-gradient(90deg, ${C.blue} 0%, ${C.accent} 45%, ${C.purple} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>marked the moment</Box> you submit.
          </Typography>
          <Typography sx={{ fontSize: { xs: '1rem', md: '1.13rem' }, color: C.inkSoft, mt: 2.5, maxWidth: 600, lineHeight: 1.65 }}>
            MCQs, programs written in the browser, theory answers and recorded viva — each evaluated instantly. Programs are checked for syntax and run-readiness and
            for how likely they are AI-written; spoken viva answers are scored for correctness against the examiner's key points.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 3.5 }}>
            <Button size="large" variant="contained" href="#exams" endIcon={<ArrowForwardRoundedIcon />} sx={{ py: 1.3, px: 3 }}>Browse lab exams</Button>
            <Button size="large" variant="outlined" onClick={() => nav('/demo/demo-ds')} sx={{ py: 1.3, px: 3, bgcolor: '#fff' }}>Try a 3-minute demo exam</Button>
          </Stack>
          <Stack direction="row" spacing={{ xs: 3, md: 5 }} sx={{ mt: 4.5 }}>
            {[{ n: counts.live, l: 'Live now' }, { n: counts.scheduled, l: 'Scheduled' }, { n: counts.faculty.size, l: 'Faculty' }].map((s) => (
              <Box key={s.l}>
                <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '2.1rem', fontWeight: 600, lineHeight: 1 }}>{exams ? s.n : '·'}</Typography>
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: C.inkMuted, letterSpacing: '0.08em', textTransform: 'uppercase', mt: 0.5 }}>{s.l}</Typography>
              </Box>
            ))}
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}><HeroSpecimen /></Grid>
      </Grid>

      {demo && (
        <Alert severity="info" sx={{ mb: 3, bgcolor: C.slateTint, color: C.ink, '& .MuiAlert-icon': { color: C.slate } }}>
          <b>Preview mode.</b> These are sample exams. Once the site owner connects Firebase (SETUP.md), real lab exams published by faculty appear here automatically.
        </Alert>
      )}
      {err && <Alert severity="error" sx={{ mb: 3 }}>Could not load exams: {err}</Alert>}

      <Box id="exams" sx={{ scrollMarginTop: 24 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ md: 'flex-end' }} sx={{ mb: 2.5 }}>
          <Box>
            <Typography variant="overline" sx={{ color: C.accent }}>Open to view · sign in to attempt</Typography>
            <Typography variant="h3" sx={{ fontSize: { xs: '1.8rem', md: '2.2rem' } }}>Lab exams</Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ minWidth: { md: 560 } }}>
            <TextField placeholder="Search subject, lab, faculty or section" value={q} onChange={(e) => setQ(e.target.value)}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon sx={{ color: C.inkMuted }} /></InputAdornment> } }} />
            <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, v) => v && setFilter(v)} sx={{ bgcolor: '#fff', '& .MuiToggleButton-root': { textTransform: 'none', fontWeight: 700, px: 1.75, borderColor: C.hairlineStrong }, '& .Mui-selected': { bgcolor: `${C.blueTint} !important`, color: `${C.blue} !important` } }}>
              <ToggleButton value="all">All</ToggleButton>
              <ToggleButton value="live">Live</ToggleButton>
              <ToggleButton value="scheduled">Scheduled</ToggleButton>
              <ToggleButton value="closed">Closed</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>

        {!exams ? (
          <Grid container spacing={2.5}>{[0, 1, 2].map((i) => <Grid key={i} size={{ xs: 12, sm: 6, lg: 4 }}><Skeleton variant="rounded" height={300} sx={{ borderRadius: 3.5 }} /></Grid>)}</Grid>
        ) : rows.length ? (
          <Grid container spacing={2.5}>
            {rows.map((e) => <Grid key={e.id} size={{ xs: 12, sm: 6, lg: 4 }}><ExamCard e={e} demo={demo} onAttempt={attempt} /></Grid>)}
          </Grid>
        ) : (
          <EmptyState icon={<QuizOutlinedIcon />} title={q || filter !== 'all' ? 'No exams match your search' : 'No lab exams published yet'}
            body={q || filter !== 'all' ? 'Try a different subject, lab or faculty name.' : 'When faculty publish a lab exam it will appear here for everyone to see.'} />
        )}
      </Box>
    </Box>
  );
}
