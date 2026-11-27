import { Alert, Box, Button, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import { useRef, useState } from 'react';
import { isBackendConfigured } from '../firebaseConfig';
import { uploadManual } from '../lib/backend';
import { C } from '../theme';

const ACCEPT = '.pdf,.doc,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';

/** Lab manual: upload to dataongole@gmail.com Drive via Apps Script, or paste an existing Drive/web link. */
export default function ManualField({ url, name, label, onChange }: { url: string; name: string; label: string; onChange: (url: string, name: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!/\.(pdf|docx?|txt)$/i.test(f.name)) { setErr('Upload a PDF, DOC/DOCX or TXT file.'); return; }
    setErr(''); setBusy(true);
    try { const r = await uploadManual(f, label); onChange(r.url, r.name || f.name); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <Box sx={{ p: 2, borderRadius: 2.5, border: `1px dashed ${C.hairlineStrong}`, bgcolor: C.surfaceAlt }}>
      <Typography sx={{ fontWeight: 700, mb: 0.5 }}>Lab manual <Box component="span" sx={{ color: C.inkMuted, fontWeight: 500 }}>(optional)</Box></Typography>
      <Typography sx={{ fontSize: '0.85rem', color: C.inkSoft, mb: 1.5 }}>
        {isBackendConfigured ? 'Upload a PDF / DOCX / TXT (saved to the department Drive, dataongole@gmail.com) or paste a link.' : 'Paste a Google Drive or web link. (File upload turns on when the Apps Script backend is connected.)'}
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        {isBackendConfigured && (
          <>
            <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => pick(e.target.files?.[0])} />
            <Button variant="outlined" startIcon={<UploadFileRoundedIcon />} onClick={() => input.current?.click()} disabled={busy} sx={{ flexShrink: 0, bgcolor: '#fff' }}>Upload file</Button>
          </>
        )}
        <TextField label="Manual link" placeholder="https://drive.google.com/…" value={url} onChange={(e) => onChange(e.target.value.trim(), name || 'Lab manual')} />
      </Stack>
      {busy && <LinearProgress sx={{ mt: 1.5 }} />}
      {name && url && <Typography sx={{ fontSize: '0.82rem', mt: 1 }}>Attached: <a href={url} target="_blank" rel="noopener noreferrer">{name}</a></Typography>}
      {err && <Alert severity="error" sx={{ mt: 1.5 }}>{err}</Alert>}
    </Box>
  );
}
