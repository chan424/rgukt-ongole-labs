import { AppBar, Avatar, Box, Button, Container, Divider, IconButton, ListItemIcon, Menu, MenuItem, Stack, Toolbar, Typography, useMediaQuery } from '@mui/material';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import { useState, type ReactNode } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { roleLabel } from '../lib/roles';
import { C } from '../theme';
import { Logo } from './ui';

export default function AppShell({ children, onSignIn }: { children: ReactNode; onSignIn: () => void }) {
  const { identity, user, signOut, displayName } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const wide = useMediaQuery('(min-width: 760px)');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [mAnchor, setMAnchor] = useState<HTMLElement | null>(null);
  const inExam = /^\/(exam|demo)\//.test(loc.pathname);

  const links: { to: string; label: string }[] = [{ to: '/', label: 'Lab exams' }];
  if (identity?.role === 'student') links.push({ to: '/me', label: 'My attempts' });
  if (identity && identity.role !== 'student') links.push({ to: '/faculty', label: 'My exams' });
  if (identity?.role === 'superadmin') links.push({ to: '/admin', label: 'Super admin' });

  const active = (to: string) => (to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(to));

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" elevation={0} sx={{ bgcolor: C.paper, color: C.ink, borderBottom: `1px solid ${C.stone}` }}>
        <Box sx={{ height: 4, background: `linear-gradient(90deg, ${C.maroonDeep}, ${C.maroon} 60%, ${C.ochre})` }} />
        <Container maxWidth="xl">
          <Toolbar disableGutters sx={{ minHeight: 68, gap: 2 }}>
            <Box component={RouterLink} to="/" sx={{ textDecoration: 'none', color: 'inherit' }}><Logo size={wide ? 38 : 32} withText /></Box>
            <Box sx={{ flex: 1 }} />
            {!inExam && wide && links.map((l) => (
              <Button key={l.to} component={RouterLink} to={l.to} sx={{ color: active(l.to) ? C.maroon : C.inkSoft, fontWeight: 700, position: 'relative',
                '&::after': active(l.to) ? { content: '""', position: 'absolute', left: 16, right: 16, bottom: 2, height: 2, bgcolor: C.ochre, borderRadius: 2 } : {} }}>{l.label}</Button>
            ))}
            {!inExam && !wide && links.length > 1 && (
              <>
                <IconButton onClick={(e) => setMAnchor(e.currentTarget)} aria-label="Menu"><MenuRoundedIcon /></IconButton>
                <Menu anchorEl={mAnchor} open={!!mAnchor} onClose={() => setMAnchor(null)}>
                  {links.map((l) => <MenuItem key={l.to} onClick={() => { setMAnchor(null); nav(l.to); }}>{l.label}</MenuItem>)}
                </Menu>
              </>
            )}
            {user ? (
              <>
                <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account" sx={{ p: 0.25, border: `2px solid ${C.stone}` }}>
                  <Avatar src={user.photoURL || undefined} sx={{ width: 34, height: 34, bgcolor: C.maroon, fontSize: '0.9rem' }}>{(displayName || 'U')[0]}</Avatar>
                </IconButton>
                <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} transformOrigin={{ horizontal: 'right', vertical: 'top' }} anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}>
                  <Box sx={{ px: 2, py: 1.25, minWidth: 240 }}>
                    <Typography sx={{ fontWeight: 700 }}>{displayName}</Typography>
                    <Typography sx={{ fontSize: '0.8rem', color: C.inkSoft }}>{identity?.email}</Typography>
                    <Typography sx={{ fontSize: '0.72rem', mt: 0.5, color: C.ochre, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                      {identity ? roleLabel(identity.role) : ''}{identity?.batch ? ` · ${identity.batch} · ${identity.campusName}` : ''}
                    </Typography>
                  </Box>
                  <Divider />
                  {identity && identity.role !== 'student' && (
                    <MenuItem onClick={() => { setAnchor(null); nav('/profile'); }}><ListItemIcon><PersonOutlineRoundedIcon fontSize="small" /></ListItemIcon>My faculty profile</MenuItem>
                  )}
                  <MenuItem onClick={async () => { setAnchor(null); await signOut(); nav('/'); }}><ListItemIcon><LogoutRoundedIcon fontSize="small" /></ListItemIcon>Sign out</MenuItem>
                </Menu>
              </>
            ) : (
              <Button variant="contained" onClick={onSignIn}>Sign in</Button>
            )}
          </Toolbar>
        </Container>
      </AppBar>
      <Box component="main" sx={{ flex: 1, py: { xs: 3, md: 5 } }}>
        <Container maxWidth="xl">{children}</Container>
      </Box>
      {!inExam && (
        <Box component="footer" sx={{ borderTop: `1px solid ${C.stone}`, py: 3, mt: 4 }}>
          <Container maxWidth="xl">
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
              <Typography sx={{ fontSize: '0.82rem', color: C.inkMuted }}>RGUKT Ongole · Department of Computer Science &amp; Engineering</Typography>
              <Typography sx={{ fontSize: '0.82rem', color: C.inkMuted }}>Secured by Google sign-in · @rguktong.ac.in accounts only</Typography>
            </Stack>
          </Container>
        </Box>
      )}
    </Box>
  );
}
