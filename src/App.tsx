import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { HashRouter, Link as RouterLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import type { Role } from './lib/roles';
import AppShell from './components/AppShell';
import SignInDialog from './components/SignInDialog';
import { NotifyProvider } from './components/Notify';
import LandingPage from './pages/LandingPage';
import ExamPage from './pages/ExamPage';
import DemoExamPage from './pages/DemoExamPage';
import MyAttemptsPage from './pages/MyAttemptsPage';

// Staff-only pages (and their Excel/PDF libraries) load on demand.
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const FacultyHome = lazy(() => import('./pages/FacultyHome'));
const ExamEditor = lazy(() => import('./pages/ExamEditor'));
const ExamAdminPage = lazy(() => import('./pages/ExamAdminPage'));
const SuperAdminPage = lazy(() => import('./pages/SuperAdminPage'));
const Spinner = () => <Stack alignItems="center" sx={{ py: 10 }}><CircularProgress /></Stack>;

function Guard({ roles, children, requireSignIn }: { roles: Role[]; children: ReactNode; requireSignIn: (after: () => void, reason?: string) => void }) {
  const { ready, identity } = useAuth();
  if (!ready) return <Stack alignItems="center" sx={{ py: 10 }}><CircularProgress /></Stack>;
  if (!identity) {
    return (
      <Box sx={{ maxWidth: 520, mx: 'auto', textAlign: 'center', py: 6 }}>
        <Typography variant="h4">Please sign in</Typography>
        <Typography sx={{ mt: 1.5, color: 'text.secondary' }}>This page needs your RGUKT Ongole Google account.</Typography>
        <Button variant="contained" size="large" sx={{ mt: 3 }} onClick={() => requireSignIn(() => undefined)}>Sign in with Google</Button>
      </Box>
    );
  }
  if (!roles.includes(identity.role)) {
    return <Box sx={{ maxWidth: 560, mx: 'auto' }}><Alert severity="warning">This page is only for {roles.join(' / ')} accounts.</Alert><Button component={RouterLink} to="/" sx={{ mt: 2 }}>Go to lab exams</Button></Box>;
  }
  return <>{children}</>;
}

function Routed() {
  const { identity, needsOnboarding, error, clearError } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [dlg, setDlg] = useState<{ reason?: string } | null>(null);
  const after = useRef<(() => void) | null>(null);
  const requireSignIn = useCallback((fn: () => void, reason?: string) => { after.current = fn; setDlg({ reason }); }, []);

  useEffect(() => {
    if (needsOnboarding && loc.pathname !== '/onboarding' && !loc.pathname.startsWith('/exam/') && !loc.pathname.startsWith('/demo/')) nav('/onboarding', { replace: true });
  }, [needsOnboarding, loc.pathname, nav]);
  useEffect(() => { if (error) setDlg((d) => d || {}); }, [error]);

  const staff: Role[] = ['faculty', 'superadmin'];
  return (
    <AppShell onSignIn={() => requireSignIn(() => { if (identity?.role !== 'student') nav('/faculty'); })}>
      <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/" element={<LandingPage requireSignIn={requireSignIn} />} />
        <Route path="/demo/:id" element={<DemoExamPage />} />
        <Route path="/exam/:id" element={<ExamPage requireSignIn={requireSignIn} />} />
        <Route path="/me" element={<Guard roles={['student', 'faculty', 'superadmin']} requireSignIn={requireSignIn}><MyAttemptsPage /></Guard>} />
        <Route path="/onboarding" element={<Guard roles={staff} requireSignIn={requireSignIn}><ProfilePage onboarding /></Guard>} />
        <Route path="/profile" element={<Guard roles={staff} requireSignIn={requireSignIn}><ProfilePage /></Guard>} />
        <Route path="/faculty" element={<Guard roles={staff} requireSignIn={requireSignIn}><FacultyHome /></Guard>} />
        <Route path="/faculty/exam/:id" element={<Guard roles={staff} requireSignIn={requireSignIn}><ExamEditor /></Guard>} />
        <Route path="/faculty/exam/:id/results" element={<Guard roles={staff} requireSignIn={requireSignIn}><ExamAdminPage /></Guard>} />
        <Route path="/admin" element={<Guard roles={['superadmin']} requireSignIn={requireSignIn}><SuperAdminPage /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <SignInDialog open={!!dlg} reason={dlg?.reason} onClose={() => { setDlg(null); clearError(); }} onSignedIn={() => { const f = after.current; after.current = null; f?.(); }} />
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NotifyProvider>
        <HashRouter>
          <Routed />
        </HashRouter>
      </NotifyProvider>
    </AuthProvider>
  );
}
