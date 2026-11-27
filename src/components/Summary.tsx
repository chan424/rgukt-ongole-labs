import { Alert, Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import { Link as RouterLink } from 'react-router-dom';
import { round2 } from '../lib/examStatus';
import { effectiveMarks } from '../lib/grading';
import { TYPE_LABEL, type Answer, type Exam, type GradeResult, type Question } from '../lib/types';
import { C, FONT_DISPLAY, TYPE_CHIP } from '../theme';
import ResultPanel from './ResultPanel';

export default function Summary({ exam, questions, answers, results, auto, demo }: { exam: Exam; questions: Question[]; answers: Map<string, Answer>; results: Map<string, GradeResult>; auto?: boolean; demo?: boolean }) {
  let got = 0, pending = 0;
  questions.forEach((q) => { const m = effectiveMarks(results.get(q.id)); if (m === null) { if (answers.has(q.id)) pending++; } else got += m; });
  const total = questions.reduce((s, q) => s + q.marks, 0);
  const pct = total ? Math.round((got / total) * 100) : 0;
  return (
    <Box sx={{ maxWidth: 960, mx: 'auto' }}>
      <Card sx={{ borderRadius: 5, mb: 3, overflow: 'hidden' }}>
        <Box sx={{ height: 5, background: `linear-gradient(90deg, ${C.blueDeep}, ${C.blue} 60%, ${C.accent})` }} />
        <CardContent sx={{ p: { xs: 3, md: 4.5 } }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }} justifyContent="space-between">
            <Box>
              <Stack direction="row" spacing={1} alignItems="center"><EmojiEventsOutlinedIcon sx={{ color: C.accent }} /><Typography variant="overline" sx={{ color: C.accent }}>{auto ? 'Time up · auto-submitted' : 'Exam submitted'}</Typography></Stack>
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: { xs: '2rem', md: '2.5rem' }, fontWeight: 600, lineHeight: 1.1 }}>{exam.subject}</Typography>
              <Typography sx={{ color: C.inkSoft }}>{exam.lab} · {exam.section || 'All sections'}</Typography>
            </Box>
            <Box sx={{ textAlign: { md: 'right' } }}>
              <Typography sx={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.inkMuted }}>Your score</Typography>
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '3.2rem', fontWeight: 600, lineHeight: 1 }}>{round2(got)}<Box component="span" sx={{ fontSize: '1.6rem', color: C.inkMuted }}> / {round2(total)}</Box></Typography>
              <Typography sx={{ color: C.inkSoft, fontWeight: 600 }}>{pct}%</Typography>
            </Box>
          </Stack>
          {pending > 0 && <Alert severity="info" sx={{ mt: 2.5 }}>{pending} answer{pending > 1 ? 's are' : ' is'} still being graded — this page updates automatically.</Alert>}
          {demo && <Alert severity="success" sx={{ mt: 2.5 }}>That was the demo. In a real exam your marks are saved and your exam admin sees them in their mark sheet.</Alert>}
          <Stack direction="row" spacing={1.5} sx={{ mt: 3 }}>
            <Button variant="contained" component={RouterLink} to="/">Back to lab exams</Button>
            {!demo && <Button variant="outlined" component={RouterLink} to="/me">My attempts</Button>}
          </Stack>
        </CardContent>
      </Card>
      <Stack spacing={2}>
        {questions.map((q, i) => (
          <Card key={q.id}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                <Chip size="small" label={`Q${i + 1}`} sx={{ bgcolor: C.canvas }} />
                <Chip size="small" label={TYPE_LABEL[q.type]} sx={{ bgcolor: TYPE_CHIP[q.type].bg, color: TYPE_CHIP[q.type].fg }} />
              </Stack>
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.15rem', whiteSpace: 'pre-wrap' }}>{q.prompt}</Typography>
              {answers.has(q.id)
                ? <ResultPanel type={q.type} max={q.marks} result={results.get(q.id)} local={answers.get(q.id)?.localAnalysis} pending={!results.has(q.id)} />
                : <Typography sx={{ mt: 1.5, color: C.red, fontWeight: 600 }}>Not answered · 0 / {q.marks}</Typography>}
            </CardContent>
          </Card>
        ))}
      </Stack>
    </Box>
  );
}
