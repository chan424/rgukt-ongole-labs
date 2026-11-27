import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Radio, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { LANGUAGES, TYPE_LABEL, type CodeLanguage, type EditableQuestion, type QuestionType } from '../lib/types';
import { C, FONT_DISPLAY } from '../theme';
import CodeEditor from './CodeEditor';

const LETTERS = ['A', 'B', 'C', 'D'];

export function blankQuestion(type: QuestionType, order: number): EditableQuestion {
  const base = { id: '', type, order, prompt: '', marks: type === 'mcq' ? 1 : type === 'code' ? 10 : 5 };
  if (type === 'mcq') return { ...base, options: ['', '', '', ''], key: { id: '', type, correct: 'A', explanation: '' } };
  if (type === 'code') return { ...base, language: 'c', starterCode: '', key: { id: '', type, rubric: '', modelAnswer: '' } };
  if (type === 'viva') return { ...base, maxSeconds: 120, key: { id: '', type, rubric: '', modelAnswer: '' } };
  return { ...base, key: { id: '', type, rubric: '', modelAnswer: '' } };
}

export function validateQuestion(q: EditableQuestion): string {
  if (!q.prompt.trim()) return 'Question text is required.';
  if (!(q.marks > 0 && q.marks <= 100)) return 'Marks must be between 0.5 and 100.';
  if (q.type === 'mcq') {
    const opts = (q.options || []).map((o) => o.trim());
    let last = -1; opts.forEach((o, i) => { if (o) last = i; });
    if (last < 1) return 'Give at least options A and B.';
    if (opts.slice(0, last + 1).some((o) => !o)) return 'Fill the options in order without gaps.';
    if (LETTERS.indexOf(q.key.correct || 'A') > last) return 'The correct answer must be one of the filled options.';
  }
  if ((q.type === 'theory' || q.type === 'viva') && !(q.key.rubric || '').trim() && !(q.key.modelAnswer || '').trim()) return 'Add expected key points or a model answer so answers can be evaluated.';
  if (q.type === 'viva' && !((q.maxSeconds || 0) >= 15 && (q.maxSeconds || 0) <= 600)) return 'Recording time must be 15–600 seconds.';
  return '';
}

export default function QuestionDialog({ open, initial, onClose, onSave }: { open: boolean; initial: EditableQuestion | null; onClose: () => void; onSave: (q: EditableQuestion) => Promise<void> }) {
  const [q, setQ] = useState<EditableQuestion | null>(initial);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setQ(initial ? JSON.parse(JSON.stringify(initial)) : null); setErr(''); }, [initial]);
  if (!q) return null;
  const set = (patch: Partial<EditableQuestion>) => setQ({ ...q, ...patch });
  const setKey = (patch: Partial<EditableQuestion['key']>) => setQ({ ...q, key: { ...q.key, ...patch } });
  const opts = q.options || [];

  const save = async () => {
    const m = validateQuestion(q);
    if (m) { setErr(m); return; }
    setBusy(true);
    try {
      const cleanOpts = opts.map((o) => o.trim());
      let last = -1; cleanOpts.forEach((o, i) => { if (o) last = i; });
      await onSave(q.type === 'mcq' ? { ...q, options: cleanOpts.slice(0, last + 1) } : q);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.5rem' }}>{q.id ? 'Edit' : 'Add'} {TYPE_LABEL[q.type]} question</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.25}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={q.type === 'viva' ? 'Viva question *' : 'Question *'} multiline minRows={q.type === 'mcq' ? 2 : 3} value={q.prompt} onChange={(e) => set({ prompt: e.target.value })} />
            <TextField label="Marks *" type="number" value={q.marks} onChange={(e) => set({ marks: Number(e.target.value) })} slotProps={{ htmlInput: { min: 0.5, max: 100, step: 0.5 } }} sx={{ maxWidth: { sm: 130 } }} />
          </Stack>

          {q.type === 'mcq' && (
            <Box>
              <Typography sx={{ fontWeight: 700, mb: 1 }}>Options <Box component="span" sx={{ color: C.inkMuted, fontWeight: 500, fontSize: '0.85rem' }}>— select the correct one</Box></Typography>
              <Stack spacing={1}>
                {LETTERS.map((L, i) => (
                  <Stack key={L} direction="row" spacing={1} alignItems="center">
                    <Tooltip title="Mark as correct answer"><Radio checked={q.key.correct === L} onChange={() => setKey({ correct: L })} sx={{ '&.Mui-checked': { color: C.green } }} /></Tooltip>
                    <TextField label={`Option ${L}${i < 2 ? ' *' : ''}`} value={opts[i] || ''} onChange={(e) => { const n = [...opts]; while (n.length < 4) n.push(''); n[i] = e.target.value; set({ options: n }); }}
                      sx={{ '& .MuiOutlinedInput-root': q.key.correct === L ? { bgcolor: C.greenTint } : {} }} />
                  </Stack>
                ))}
              </Stack>
              <TextField sx={{ mt: 2 }} label="Explanation (visible to exam admin only)" value={q.key.explanation || ''} onChange={(e) => setKey({ explanation: e.target.value })} />
            </Box>
          )}

          {q.type === 'code' && (
            <>
              <TextField select label="Language" value={q.language || 'c'} onChange={(e) => set({ language: e.target.value as CodeLanguage })} sx={{ maxWidth: 240 }}>
                {LANGUAGES.map((l) => <MenuItem key={l.value} value={l.value}>{l.label}</MenuItem>)}
              </TextField>
              <Box>
                <Typography sx={{ fontWeight: 700, mb: 1 }}>Starter code <Box component="span" sx={{ color: C.inkMuted, fontWeight: 500, fontSize: '0.85rem' }}>(optional — shown to students in the editor)</Box></Typography>
                <CodeEditor value={q.starterCode || ''} onChange={(v) => set({ starterCode: v })} language={LANGUAGES.find((l) => l.value === q.language)?.label || 'C'} minRows={6} />
              </Box>
              <TextField label="Expected logic / rubric (one step per line — private)" multiline minRows={4} value={q.key.rubric || ''} onChange={(e) => setKey({ rubric: e.target.value })}
                placeholder={'reads n using scanf\nuses a loop from 1 to n\nmultiplies into a result variable\nprints the factorial'}
                helperText="Not shown to students. Used by the analyzer / AI to award logic marks (syntax counts for 40%, logic for 60%)." />
              <TextField label="Reference solution (optional — private)" multiline minRows={3} value={q.key.modelAnswer || ''} onChange={(e) => setKey({ modelAnswer: e.target.value })} slotProps={{ input: { sx: { fontFamily: '"JetBrains Mono", monospace', fontSize: 13 } } }} />
            </>
          )}

          {(q.type === 'theory' || q.type === 'viva') && (
            <>
              {q.type === 'viva' && (
                <TextField label="Maximum recording time (seconds)" type="number" value={q.maxSeconds || 120} onChange={(e) => set({ maxSeconds: Math.round(Number(e.target.value)) })} slotProps={{ htmlInput: { min: 15, max: 600 } }} sx={{ maxWidth: 280 }} />
              )}
              <TextField label="Expected key points (one per line — private) *" multiline minRows={4} value={q.key.rubric || ''} onChange={(e) => setKey({ rubric: e.target.value })}
                placeholder={q.type === 'viva' ? 'nodes connected by pointers\neach node stores data and a next pointer\nsize can grow at run time' : 'stack is LIFO\nqueue is FIFO\nexample of each'}
                helperText={q.type === 'viva' ? "The student's spoken answer is scored as % correct against these points." : 'Marks are awarded for each key point the answer covers.'} />
              <TextField label="Model / reference answer (optional — private)" multiline minRows={3} value={q.key.modelAnswer || ''} onChange={(e) => setKey({ modelAnswer: e.target.value })} />
            </>
          )}
          {err && <Alert severity="error">{err}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save question'}</Button>
      </DialogActions>
    </Dialog>
  );
}

