import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import HistoryEduOutlinedIcon from '@mui/icons-material/HistoryEduOutlined';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { getExam, watchMySubmissions } from '../lib/api';
import type { Exam, Submission } from '../lib/types';
import { EmptyState, SectionTitle } from '../components/ui';
import { C, FONT_DISPLAY } from '../theme';

export default function MyAttemptsPage() {
  const { user, identity } = useAuth();
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const [exams, setExams] = useState<Record<string, Exam | null>>({});

  useEffect(() => { if (user) return watchMySubmissions(user.uid, setSubs); }, [user]);
  useEffect(() => {
    (subs || []).forEach((s) => {
      if (s.examId in exams) return;
      setExams((m) => ({ ...m, [s.examId]: null }));
      void getExam(s.examId).then((e) => setExams((m) => ({ ...m, [s.examId]: e }))).catch(() => undefined);
    });
  }, [subs]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = (subs || []).slice().sort((a, b) => (b.startedAt?.toMillis() || 0) - (a.startedAt?.toMillis() || 0));
  return (
    <Box sx={{ maxWidth: 980, mx: 'auto' }}>
      <SectionTitle eyebrow={`${identity?.studentId || ''} · ${identity?.batch || ''} ${identity?.campusName ? `· ${identity.campusName}` : ''}`} title="My attempts" sub="Every lab exam you've started, with your marks. Marks update live as your examiner grades." />
      {subs && !rows.length ? (
        <EmptyState icon={<HistoryEduOutlinedIcon />} title="No attempts yet" body="Open a live lab exam from the home page to begin." action={<Button variant="contained" component={RouterLink} to="/">Browse lab exams</Button>} />
      ) : (
        <Stack spacing={1.5}>
          {rows.map((s) => {
            const e = exams[s.examId];
            return (
              <Card key={s.id}>
                <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
                    <Box sx={{ flex: 1 }}>
                      <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.3rem', fontWeight: 600 }}>{e?.subject || 'Lab exam'} <Box component="span" sx={{ color: C.inkSoft, fontWeight: 500 }}>· {e?.lab || ''}</Box></Typography>
                      <Typography sx={{ fontSize: '0.85rem', color: C.inkSoft }}>Started {s.startedAt?.toDate().toLocaleString('en-IN')} {e ? `· by ${e.createdByName}` : ''}</Typography>
                    </Box>
                    <Chip label={s.status === 'submitted' ? 'Submitted' : 'In progress'} sx={{ bgcolor: s.status === 'submitted' ? C.greenTint : C.amberTint, color: s.status === 'submitted' ? C.green : C.amberInk }} />
                    <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.6rem', fontWeight: 600, minWidth: 110, textAlign: 'right' }}>{s.totalScore ?? '—'}<Box component="span" sx={{ fontSize: '1rem', color: C.inkMuted }}> / {e?.totalMarks ?? s.maxScore ?? '—'}</Box></Typography>
                    <Button variant={s.status === 'submitted' ? 'outlined' : 'contained'} component={RouterLink} to={`/exam/${s.examId}`}>{s.status === 'submitted' ? 'View' : 'Resume'}</Button>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}
    </Box>
  );
}
