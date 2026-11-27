import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { firebaseConfig, isFirebaseConfigured } from '../firebaseConfig';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { app, auth, db };

export function requireDb(): Firestore {
  if (!db) throw new Error('Firebase is not configured yet. See SETUP.md.');
  return db;
}
export function requireAuth(): Auth {
  if (!auth) throw new Error('Firebase is not configured yet. See SETUP.md.');
  return auth;
}

export function googleProvider(campusHint: boolean): GoogleAuthProvider {
  const p = new GoogleAuthProvider();
  p.setCustomParameters(campusHint ? { prompt: 'select_account', hd: 'rguktong.ac.in' } : { prompt: 'select_account' });
  return p;
}
