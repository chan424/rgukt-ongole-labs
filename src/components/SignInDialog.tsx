import { Alert, Box, Button, Dialog, DialogContent, Link, Stack, Typography } from '@mui/material';
import { useAuth } from '../lib/AuthContext';
import { isFirebaseConfigured } from '../firebaseConfig';
import { C, FONT_DISPLAY } from '../theme';
import { Logo } from './ui';

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function SignInDialog({ open, onClose, onSignedIn, reason }: { open: boolean; onClose: () => void; onSignedIn?: () => void; reason?: string }) {
  const { signIn, error, clearError } = useAuth();
  const go = async (hint: boolean) => { const ok = await signIn(hint); if (ok) { onClose(); onSignedIn?.(); } };
  return (
    <Dialog open={open} onClose={() => { clearError(); onClose(); }} maxWidth="xs" fullWidth>
      <Box sx={{ height: 5, background: `linear-gradient(90deg, ${C.blueDeep}, ${C.blue} 60%, ${C.accent})` }} />
      <DialogContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack alignItems="center" spacing={2} textAlign="center">
          <Logo size={48} withText={false} />
          <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.7rem', fontWeight: 600, lineHeight: 1.15 }}>Sign in to continue</Typography>
          <Typography sx={{ color: C.inkSoft, fontSize: '0.95rem' }}>{reason || 'Use your RGUKT Ongole Google account. Students: o/s/n/r ID mail (e.g. o234747@rguktong.ac.in). Faculty: your department mail.'}</Typography>
          {!isFirebaseConfigured && <Alert severity="info" sx={{ textAlign: 'left' }}>Sign-in turns on once the site owner connects Firebase (SETUP.md, step 1). Meanwhile, try the demo exam.</Alert>}
          {error && <Alert severity="error" sx={{ textAlign: 'left' }}>{error}</Alert>}
          <Button fullWidth size="large" variant="outlined" startIcon={<GoogleG />} onClick={() => go(true)} disabled={!isFirebaseConfigured}
            sx={{ py: 1.25, bgcolor: '#fff', color: C.ink, borderColor: C.hairlineStrong, fontSize: '1rem' }}>
            Continue with Google
          </Button>
          <Link component="button" underline="hover" onClick={() => go(false)} disabled={!isFirebaseConfigured} sx={{ fontSize: '0.8rem', color: C.inkMuted }}>
            Administrator? Use another Google account
          </Link>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
