import { Alert, Chip, Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { isBackendConfigured } from '../firebaseConfig';
import { backendStatus, type BackendStatus } from '../lib/backend';
import { C } from '../theme';

export default function BackendStatusCard() {
  const [s, setS] = useState<BackendStatus | null>(null);
  useEffect(() => { void backendStatus().then(setS); }, []);
  if (!isBackendConfigured) {
    return (
      <Alert severity="info" sx={{ bgcolor: C.amberTint, color: C.ink, '& .MuiAlert-icon': { color: C.amber } }}>
        <b>Built-in analyzer mode.</b> Students see an instant syntax &amp; AI-likelihood check on programs. For instant marks on every question, Drive uploads and Gemini AI grading,
        connect the Apps Script backend (SETUP.md, step 2). Until then, open <i>Results → Grade pending answers</i> to mark answers in one click.
      </Alert>
    );
  }
  if (!s) return null;
  return s.ok ? (
    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
      <Typography sx={{ fontSize: '0.82rem', color: C.inkSoft, fontWeight: 600 }}>Backend:</Typography>
      <Chip size="small" label="Apps Script connected" sx={{ bgcolor: C.greenTint, color: C.green }} />
      <Chip size="small" label={s.gemini ? 'Gemini AI grading' : 'Heuristic grading (no Gemini key)'} sx={{ bgcolor: s.gemini ? C.maroonTint : C.slateTint, color: s.gemini ? C.maroon : C.slate }} />
      <Chip size="small" label={s.firestore ? 'Firestore access OK' : 'Firestore access missing'} sx={{ bgcolor: s.firestore ? C.greenTint : C.terracottaTint, color: s.firestore ? C.green : C.terracotta }} />
    </Stack>
  ) : (
    <Alert severity="warning">The Apps Script backend is configured but not reachable ({s.error}). Answers are still saved; grade them from the Results page.</Alert>
  );
}
