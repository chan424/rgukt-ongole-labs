import { Alert, Box, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import type { ExamInput } from '../lib/api';
import { C } from '../theme';
import ManualField from './ManualField';

export const emptyExam = (name: string): ExamInput => ({
  subject: '', lab: '', section: '', durationMinutes: 60, instructions: '', status: 'draft', startAt: null, endAt: null,
  oneAttempt: true, shuffleMcq: false, manualUrl: '', manualName: '', createdByName: name,
});

const toLocal = (ms: number | null) => {
  if (!ms) return '';
  const d = new Date(ms); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocal = (s: string) => (s ? new Date(s).getTime() : null);

export function validateExam(v: ExamInput): string {
  if (!v.subject.trim()) return 'Subject name is required.';
  if (!v.lab.trim()) return 'Lab name is required.';
  if (!Number.isInteger(v.durationMinutes) || v.durationMinutes < 1 || v.durationMinutes > 600) return 'Duration must be between 1 and 600 minutes.';
  if (v.startAt && v.endAt && v.endAt <= v.startAt) return 'The closing time must be after the opening time.';
  if (v.manualUrl && !/^https:\/\//.test(v.manualUrl)) return 'Lab manual link must start with https://';
  return '';
}

export default function ExamForm({ value, onChange, error }: { value: ExamInput; onChange: (v: ExamInput) => void; error?: string }) {
  const set = <K extends keyof ExamInput>(k: K, v: ExamInput[K]) => onChange({ ...value, [k]: v });
  return (
    <Stack spacing={2.25}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField label="Subject name *" value={value.subject} onChange={(e) => set('subject', e.target.value)} placeholder="e.g. Data Structures" />
        <TextField label="Lab name *" value={value.lab} onChange={(e) => set('lab', e.target.value)} placeholder="e.g. DS Lab – Cycle 2" />
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField label="Section" value={value.section} onChange={(e) => set('section', e.target.value)} placeholder="e.g. CSE-A (E2 Sem-1)" />
        <TextField label="Duration (minutes) *" type="number" value={value.durationMinutes} onChange={(e) => set('durationMinutes', Math.round(Number(e.target.value)))} slotProps={{ htmlInput: { min: 1, max: 600 } }} sx={{ maxWidth: { sm: 200 } }} />
        <TextField select label="Visibility" value={value.status} onChange={(e) => set('status', e.target.value as ExamInput['status'])} sx={{ maxWidth: { sm: 220 } }}>
          <MenuItem value="draft">Draft (only you)</MenuItem>
          <MenuItem value="published">Published (on home page)</MenuItem>
          <MenuItem value="closed">Closed</MenuItem>
        </TextField>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField label="Opens at (optional)" type="datetime-local" value={toLocal(value.startAt)} onChange={(e) => set('startAt', fromLocal(e.target.value))} slotProps={{ inputLabel: { shrink: true } }} helperText="Blank = opens as soon as published" />
        <TextField label="Closes at (optional)" type="datetime-local" value={toLocal(value.endAt)} onChange={(e) => set('endAt', fromLocal(e.target.value))} slotProps={{ inputLabel: { shrink: true } }} helperText="Blank = open until you close it" />
      </Stack>
      <TextField label="Instructions for students" multiline minRows={3} value={value.instructions} onChange={(e) => set('instructions', e.target.value)} placeholder="e.g. Answer all questions. Programs must be written in C. Use of mobile phones is not allowed." />
      <Box sx={{ p: 1.5, borderRadius: 2.5, border: `1px solid ${C.hairline}`, bgcolor: C.surfaceAlt }}>
        <FormControlLabel control={<Switch checked={value.oneAttempt} onChange={(e) => set('oneAttempt', e.target.checked)} />} label={<Box><Typography sx={{ fontWeight: 700 }}>One-attempt lock</Typography><Typography sx={{ fontSize: '0.82rem', color: C.inkSoft }}>Each answer can be submitted only once. Turn off for practice exams where students may revise answers.</Typography></Box>} sx={{ alignItems: 'flex-start', m: 0, '& .MuiSwitch-root': { mt: -0.5 } }} />
        <FormControlLabel control={<Switch checked={value.shuffleMcq} onChange={(e) => set('shuffleMcq', e.target.checked)} />} label={<Box><Typography sx={{ fontWeight: 700 }}>Shuffle MCQs</Typography><Typography sx={{ fontSize: '0.82rem', color: C.inkSoft }}>Each student sees the MCQs in a different order.</Typography></Box>} sx={{ alignItems: 'flex-start', m: 0, mt: 1.5, '& .MuiSwitch-root': { mt: -0.5 } }} />
      </Box>
      <ManualField url={value.manualUrl} name={value.manualName} label={`${value.subject} ${value.lab}`.trim() || 'exam'} onChange={(url, name) => onChange({ ...value, manualUrl: url, manualName: url ? name : '' })} />
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}
