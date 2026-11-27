import { Alert, Box, Chip, Divider, Stack, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import HourglassTopRoundedIcon from '@mui/icons-material/HourglassTopRounded';
import { C, FONT_DISPLAY, FONT_MONO } from '../theme';
import type { CodeAnalysis, GradeResult, QuestionType } from '../lib/types';
import { EngineBadge, Gauge } from './ui';

function MarksBig({ marks, max }: { marks: number | null; max: number }) {
  return (
    <Box>
      <Typography sx={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.inkMuted }}>Marks obtained</Typography>
      <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: '2.4rem', lineHeight: 1.05 }}>
        {marks === null ? '—' : marks}<Box component="span" sx={{ color: C.inkMuted, fontSize: '1.4rem' }}> / {max}</Box>
      </Typography>
    </Box>
  );
}

function Issues({ a }: { a: { issues?: CodeAnalysis['issues'] } }) {
  if (!a.issues?.length) return null;
  return (
    <Box sx={{ mt: 1.5, borderRadius: 2, overflow: 'hidden', border: `1px solid ${C.stone}` }}>
      {a.issues.slice(0, 12).map((x, i) => (
        <Stack key={i} direction="row" spacing={1.25} alignItems="flex-start" sx={{ px: 1.5, py: 0.9, bgcolor: i % 2 ? '#FBF9F5' : '#fff', borderTop: i ? `1px solid ${C.stone}` : 0 }}>
          {x.severity === 'error' ? <ErrorOutlineRoundedIcon sx={{ fontSize: 18, color: C.terracotta, mt: '1px' }} /> : <WarningAmberRoundedIcon sx={{ fontSize: 18, color: C.amber, mt: '1px' }} />}
          <Typography sx={{ fontFamily: FONT_MONO, fontSize: '0.78rem', color: C.inkMuted, minWidth: 54 }}>line {x.line}</Typography>
          <Typography sx={{ fontSize: '0.86rem' }}>{x.message}</Typography>
        </Stack>
      ))}
    </Box>
  );
}

function Points({ covered, missed }: { covered?: string[]; missed?: string[] }) {
  if (!covered?.length && !missed?.length) return null;
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mt: 2 }}>
      <Box sx={{ flex: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '0.8rem', color: C.green, mb: 0.75 }}>Key points covered ({covered?.length || 0})</Typography>
        <Stack spacing={0.5}>{(covered || []).map((p) => <Stack key={p} direction="row" spacing={0.75}><CheckCircleRoundedIcon sx={{ fontSize: 17, color: C.green, mt: '2px' }} /><Typography sx={{ fontSize: '0.86rem' }}>{p}</Typography></Stack>)}</Stack>
      </Box>
      <Box sx={{ flex: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '0.8rem', color: C.terracotta, mb: 0.75 }}>Missed ({missed?.length || 0})</Typography>
        <Stack spacing={0.5}>{(missed || []).map((p) => <Stack key={p} direction="row" spacing={0.75}><CancelRoundedIcon sx={{ fontSize: 17, color: C.terracotta, mt: '2px' }} /><Typography sx={{ fontSize: '0.86rem' }}>{p}</Typography></Stack>)}</Stack>
      </Box>
    </Stack>
  );
}

/**
 * Shows the instant feedback after a per-question submit. `result` is the authoritative grade (backend
 * or exam admin); `local` is the instant client analysis for code (syntax + AI-likelihood) used while a
 * grade is pending.
 */
export default function ResultPanel({ type, max, result, local, pending }: { type: QuestionType; max: number; result?: GradeResult; local?: CodeAnalysis | null; pending?: boolean }) {
  const marks = result ? (result.override ? result.override.marks : result.marks) : null;
  const a = result && result.type === 'code' ? result : local;
  const engine = result ? (result.override ? 'manual' : result.engine) : 'pending';
  return (
    <Box sx={{ mt: 2.5, p: { xs: 2, md: 2.5 }, borderRadius: 3, bgcolor: '#fff', border: `1px solid ${C.stone}`, borderLeft: `4px solid ${result ? (marks === max ? C.green : marks ? C.ochre : C.terracotta) : C.amber}`, animation: 'rise .35s ease-out', '@keyframes rise': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
        <Typography sx={{ fontWeight: 800, fontSize: '0.78rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: C.inkSoft }}>Result</Typography>
        <EngineBadge engine={engine} />
      </Stack>

      {type === 'code' && a && (
        <>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.inkMuted }}>1 · Syntax &amp; run-readiness</Typography>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                {a.syntaxOk ? <CheckCircleRoundedIcon sx={{ color: C.green }} /> : <ErrorOutlineRoundedIcon sx={{ color: C.terracotta }} />}
                <Typography sx={{ fontWeight: 700, color: a.syntaxOk ? C.green : C.terracotta }}>{a.syntaxOk ? 'Valid syntax' : 'Syntax issues found'}</Typography>
              </Stack>
              <Typography sx={{ fontSize: '0.86rem', color: C.inkSoft, mt: 0.25 }}>{a.verdict}</Typography>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Typography sx={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.inkMuted, mb: 0.5 }}>2 · AI-written likelihood</Typography>
              <Gauge value={a.aiLikelihood ?? 0} label="likely AI / pasted" invert />
            </Box>
            <Box sx={{ minWidth: 150 }}>
              <Typography sx={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.inkMuted }}>3</Typography>
              <MarksBig marks={marks} max={max} />
            </Box>
          </Stack>
          <Issues a={a} />
          {!!a.aiReasons?.length && (
            <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.5 }}>
              {a.aiReasons.map((r) => <Chip key={r} size="small" label={r} variant="outlined" sx={{ borderColor: C.stone, fontWeight: 500, height: 'auto', py: 0.4, '& .MuiChip-label': { whiteSpace: 'normal' } }} />)}
            </Stack>
          )}
        </>
      )}

      {type === 'mcq' && (
        <Stack direction="row" spacing={3} alignItems="center">
          <MarksBig marks={marks} max={max} />
          {result && (
            <Chip icon={result.correct ? <CheckCircleRoundedIcon /> : <CancelRoundedIcon />} label={result.correct ? 'Correct' : 'Incorrect'}
              sx={{ bgcolor: result.correct ? C.greenTint : C.terracottaTint, color: result.correct ? C.green : C.terracotta, '& .MuiChip-icon': { color: 'inherit' }, fontSize: '0.9rem', height: 32 }} />
          )}
        </Stack>
      )}

      {(type === 'theory' || type === 'viva') && (
        <Stack direction="row" spacing={3} alignItems="center">
          {result?.correctness !== undefined && <Gauge value={result.correctness} label={type === 'viva' ? 'correct' : 'match'} />}
          <MarksBig marks={marks} max={max} />
          {type === 'viva' && result?.correctness !== undefined && (
            <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.25rem' }}>{result.correctness}% correct</Typography>
          )}
        </Stack>
      )}

      {result && <Points covered={result.covered} missed={result.missed} />}
      {(result?.feedback || result?.override?.remark) && <Divider sx={{ my: 1.75 }} />}
      {result?.feedback && <Typography sx={{ fontSize: '0.9rem', color: C.inkSoft }}>{result.feedback}</Typography>}
      {result?.override?.remark && <Alert severity="info" sx={{ mt: 1.25 }}>Exam admin remark: {result.override.remark}</Alert>}
      {!result && pending && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: type === 'code' ? 2 : 0 }}>
          <HourglassTopRoundedIcon sx={{ color: C.amber, fontSize: 20 }} />
          <Typography sx={{ fontSize: '0.88rem', color: C.inkSoft }}>Your answer is saved. Marks will appear here automatically as soon as the exam admin's grading completes.</Typography>
        </Stack>
      )}
    </Box>
  );
}
