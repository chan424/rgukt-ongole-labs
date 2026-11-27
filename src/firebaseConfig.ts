/**
 * Firebase web configuration + Apps Script backend URL.
 *
 * Fill these in ONE of two ways (see SETUP.md):
 *  1. Recommended: add VITE_FIREBASE_* and VITE_APPS_SCRIPT_URL as GitHub repository *variables*
 *     (Settings > Secrets and variables > Actions > Variables). The deploy workflow injects them.
 *  2. Or paste the values into the PASTED object below and push.
 *
 * The Firebase web config is NOT a secret - it is shipped to every browser by design.
 * Real protection comes from Firebase Auth + firestore.rules (server-side) and the Apps Script
 * backend, which verifies every caller's Firebase ID token. Never put the Gemini key or a
 * service-account key here; those live only in Apps Script > Project settings > Script properties.
 */
const PASTED = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
  appsScriptUrl: '',
};

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || PASTED.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || PASTED.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || PASTED.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || PASTED.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || PASTED.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || PASTED.appId,
};

/** Apps Script Web App URL (ends with /exec), deployed under dataongole@gmail.com. */
export const appsScriptUrl: string = (import.meta.env.VITE_APPS_SCRIPT_URL || PASTED.appsScriptUrl || '').trim();

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain);
export const isBackendConfigured = /^https:\/\/script\.google(usercontent)?\.com\//.test(appsScriptUrl);
