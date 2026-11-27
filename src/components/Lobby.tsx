import { Alert, Box, Button, Card, CardContent, Divider, Stack, Typography } from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import type { ReactNode } from 'react';
import { liveState, mixText } from '../lib/examStatus';
import type { Exam } from '../lib/types';
import { C, FONT_DISPLAY } from '../theme';
import { StatusChip } from './ui';

export default function Lobby({ exam, onStart, busy, note, who }: { exam: Exam; onStart: () => void; busy?: boolean; note?: ReactNode; who: string }) {
  const st = liveState(exam);
  const rows: [string, ReactNode][] = [
    ['Lab', exam.lab], ['Section', exam.section || 'All sections'], ['Exam admin', exam.createdByName || exam.createdByEmail],
    ['Duration', `${exam.durationMinutes} minutes`], ['Questions', mixText(exam.mix)], ['Total marks', exam.totalMarks],
    ['Answers', exam.oneAttempt ? 'Each answer can be submitted once' : 'You may revise and resubmit answers until time runs out'],
  ];
  return (
    <Box sx={{ maxWidth: 860, mx: 'auto' }}>
      <Card sx={{ borderRadius: 5, overflow: 'hidden' }}>
        <Box sx={{ p: { xs: 3, md: 4.5 }, background: `linear-gradient(135deg, ${C.maroonDeep}, ${C.maroon})`, color: '#fff', position: 'relative' }}>
          <Box sx={{ position: 'absolute', right: -40, top: -40, width: 220, height: 220, borderRadius: '50%', border: '1px solid rgba(215,165,90,.35)' }} />
          <StatusChip state={st} />
          <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: { xs: '2rem', md: '2.6rem' }, fontWeight: 600, lineHeight: 1.1, mt: 1.5 }}>{exam.subject}</Typography>
          <Typography sx={{ opacity: 0.85, mt: 0.75 }}>{exam.lab} · {exam.section || 'All sections'}</Typography>
        </Box>
        <CardContent sx={{ p: { xs: 3, md: 4.5 } }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '160px 1fr' }, rowGap: 1.25, columnGap: 2 }}>
            {rows.map(([k, v]) => (
              <Box key={k} sx={{ display: 'contents' }}>
                <Typography sx={{ color: C.inkMuted, fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', pt: 0.2 }}>{k}</Typography>
                <Typography sx={{ fontWeight: 600 }}>{v}</Typography>
              </Box>
            ))}
          </Box>
          {exam.instructions && (
            <>
              <Divider sx={{ my: 3 }} />
              <Typography sx={{ fontWeight: 800, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: C.ochre, mb: 1 }}>Instructions from your examiner</Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>{exam.instructions}</Typography>
            </>
          )}
          {exam.manualUrl && <Button sx={{ mt: 2 }} variant="outlined" startIcon={<MenuBookRoundedIcon />} href={exam.manualUrl} target="_blank" rel="noopener noreferrer">Open lab manual{exam.manualName ? ` (${exam.manualName})` : ''}</Button>}
          <Alert icon={<ShieldOutlinedIcon />} severity="info" sx={{ mt: 3, bgcolor: C.paper, color: C.ink, border: `1px solid ${C.stone}`, '& .MuiAlert-icon': { color: C.maroon } }}>
            <b>Before you start:</b> the timer starts on the server the moment you click Start and keeps running even if you close the tab. The exam auto-submits when time is up.
            Tab switches, leaving full screen and pasted text are recorded for your exam admin. Viva questions need a microphone.
          </Alert>
          {note}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ mt: 3 }}>
            <Typography sx={{ color: C.inkSoft, fontSize: '0.9rem' }}>Signed in as <b>{who}</b></Typography>
            <Button size="large" variant="contained" startIcon={<PlayArrowRoundedIcon />} disabled={busy || st !== 'live' || !exam.questionCount} onClick={onStart} sx={{ px: 4, py: 1.25 }}>
              {st !== 'live' ? 'Exam is not open' : !exam.questionCount ? 'No questions yet' : busy ? 'Starting…' : 'Start exam'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
