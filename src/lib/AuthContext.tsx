import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut as fbSignOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import { detectIdentity, type Identity } from './roles';
import type { FacultyProfile } from './types';

interface AuthState {
  ready: boolean;
  user: User | null;
  identity: Identity | null;
  profile: FacultyProfile | null;
  needsOnboarding: boolean;
  error: string;
  signIn: (campusHint?: boolean) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
  displayName: string;
}

const Ctx = createContext<AuthState | null>(null);

export const REJECTED_MSG = 'Please sign in with your RGUKT Ongole Google account (@rguktong.ac.in). Other accounts are not allowed.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!auth);
  const [user, setUser] = useState<User | null>(null);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [profile, setProfile] = useState<FacultyProfile | null>(null);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async (u: User, id: Identity) => {
    if (!db || id.role === 'student') { setProfile(null); return; }
    const snap = await getDoc(doc(db, 'faculty', u.uid));
    setProfile(snap.exists() ? ({ uid: u.uid, ...(snap.data() as Omit<FacultyProfile, 'uid'>) }) : null);
  }, []);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async (u) => {
      if (!u) { setUser(null); setIdentity(null); setProfile(null); setReady(true); return; }
      const id = detectIdentity(u.email);
      if (!id || !u.emailVerified) {
        setError(REJECTED_MSG);
        await fbSignOut(auth!);
        return;
      }
      setUser(u); setIdentity(id);
      try {
        if (db) {
          const ref = doc(db, 'users', u.uid);
          const prev = await getDoc(ref);
          const base: Record<string, unknown> = { uid: u.uid, email: id.email, role: id.role, name: (u.displayName || '').slice(0, 120), photoURL: (u.photoURL || '').slice(0, 500), lastLoginAt: serverTimestamp() };
          if (id.studentId) { base.studentId = id.studentId; base.batch = id.batch; }
          if (!prev.exists()) base.createdAt = serverTimestamp();
          await setDoc(ref, base, { merge: true });
        }
        await loadProfile(u, id);
      } catch (e) {
        console.warn('Profile sync failed', e);
      }
      setReady(true);
    });
  }, [loadProfile]);

  const signIn = useCallback(async (campusHint = true) => {
    if (!auth) { setError('Sign-in is not available until Firebase is configured (see SETUP.md).'); return false; }
    setError('');
    try {
      await signInWithPopup(auth, googleProvider(campusHint));
      return true;
    } catch (e) {
      const code = (e as { code?: string }).code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider(campusHint));
        return false;
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return false;
      if (code === 'auth/unauthorized-domain') setError(`This website's domain (${location.hostname}) is not yet authorised in Firebase Authentication > Settings > Authorized domains.`);
      else setError((e as Error).message || 'Sign-in failed');
      return false;
    }
  }, []);

  const signOut = useCallback(async () => { if (auth) await fbSignOut(auth); }, []);
  const refreshProfile = useCallback(async () => { if (user && identity) await loadProfile(user, identity); }, [user, identity, loadProfile]);

  const value = useMemo<AuthState>(() => ({
    ready, user, identity, profile, error,
    needsOnboarding: !!identity && identity.role !== 'student' && !profile?.onboarded,
    signIn, signOut, refreshProfile, clearError: () => setError(''),
    displayName: profile?.name || user?.displayName || identity?.studentId || identity?.email || '',
  }), [ready, user, identity, profile, error, signIn, signOut, refreshProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
