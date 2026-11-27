import { Alert, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { saveFacultyProfile } from '../lib/api';
import type { FacultyProfile } from '../lib/types';
import ManualField from '../components/ManualField';
import { useNotify } from '../components/Notify';
import { C, FONT_DISPLAY } from '../theme';

export default function ProfilePage({ onboarding }: { onboarding?: boolean }) {
  const { user, identity, profile, refreshProfile } = useAuth();
  const nav = useNavigate();
  const notify = useNotify();
  const [p, setP] = useState<FacultyProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!user || !identity) return;
    setP(profile || { uid: user.uid, email: identity.email, name: user.displayName || '', labs: '', sections: '', designation: '', manualUrl: '', manualName: '', onboarded: false });
  }, [user, identity, profile]);

  if (!p) return null;
  const set = (k: keyof FacultyProfile, v: string) => setP({ ...p, [k]: v });

  const save = async () => {
    if (!p.name.trim()) { setErr('Please enter your full name.'); return; }
    if (!p.labs.trim()) { setErr('Please enter the lab(s) you handle.'); return; }
    if (p.manualUrl && !/^https:\/\//.test(p.manualUrl)) { setErr('The manual link must start with https://'); return; }
    setBusy(true); setErr('');
    try {
      await saveFacultyProfile({ ...p, name: p.name.trim(), labs: p.labs.trim(), sections: p.sections.trim(), designation: p.designation.trim(), onboarded: true }, !profile);
      await refreshProfile();
      notify('Profile saved');
      nav('/faculty');
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Box sx={{ maxWidth: 760, mx: 'auto' }}>
      <Card sx={{ borderRadius: 5, overflow: 'hidden' }}>
        <Box sx={{ height: 5, background: `linear-gradient(90deg, ${C.maroonDeep}, ${C.maroon} 60%, ${C.ochre})` }} />
        <CardContent sx={{ p: { xs: 3, md: 4.5 } }}>
          <Typography variant="overline" sx={{ color: C.ochre }}>{onboarding ? 'Welcome · one-time setup' : 'Faculty profile'}</Typography>
          <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: { xs: '1.9rem', md: '2.3rem' }, fontWeight: 600, lineHeight: 1.15 }}>
            {onboarding ? 'Tell students who is conducting their lab' : 'Your faculty profile'}
          </Typography>
          <Typography sx={{ color: C.inkSoft, mt: 1, mb: 3 }}>
            Your name appears as "Created by" on every lab exam you publish. You can change these details any time from the account menu.
          </Typography>
          <Stack spacing={2.25}>
            <TextField label="Email" value={p.email} disabled helperText="From your Google sign-in" />
            <TextField label="Full name *" value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Dr. N. Chandra Sekhar" />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label="Lab(s) handled *" value={p.labs} onChange={(e) => set('labs', e.target.value)} placeholder="e.g. Data Structures Lab, OOP Lab" />
              <TextField label="Section name(s)" value={p.sections} onChange={(e) => set('sections', e.target.value)} placeholder="e.g. CSE-A, CSE-B (E2)" />
            </Stack>
            <TextField label="Designation (optional)" value={p.designation} onChange={(e) => set('designation', e.target.value)} placeholder="e.g. Assistant Professor" />
            <ManualField url={p.manualUrl} name={p.manualName} label={p.name || p.email} onChange={(url, name) => setP({ ...p, manualUrl: url, manualName: url ? name : '' })} />
            {err && <Alert severity="error">{err}</Alert>}
            <Stack direction="row" justifyContent="flex-end" spacing={1.5}>
              {!onboarding && <Button onClick={() => nav(-1)}>Cancel</Button>}
              <Button variant="contained" size="large" onClick={save} disabled={busy}>{busy ? 'Saving…' : onboarding ? 'Save & continue' : 'Save profile'}</Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
