/**
 * Client for the Apps Script Web App (apps-script/Code.gs) deployed under dataongole@gmail.com.
 * Every call carries the caller's Firebase ID token; the script verifies it server-side before it
 * touches Drive, Gemini or Firestore. Requests use text/plain to avoid CORS pre-flight.
 */
import { appsScriptUrl, isBackendConfigured } from '../firebaseConfig';
import { auth } from './firebase';
import type { GradeResult } from './types';

export interface BackendStatus { ok: boolean; version?: string; gemini?: boolean; firestore?: boolean; drive?: boolean; error?: string }

export class BackendError extends Error {}

async function call<T>(action: string, payload: Record<string, unknown> = {}, timeoutMs = 60000): Promise<T> {
  if (!isBackendConfigured) throw new BackendError('Apps Script backend is not connected');
  const user = auth?.currentUser;
  const idToken = user ? await user.getIdToken() : '';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, idToken, ...payload }),
      redirect: 'follow',
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => null);
    if (!json) throw new BackendError(`Backend returned HTTP ${res.status}`);
    if (!json.ok) throw new BackendError(json.error || 'Backend error');
    return json.data as T;
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new BackendError('Backend timed out');
    throw e instanceof BackendError ? e : new BackendError((e as Error).message || 'Network error');
  } finally { clearTimeout(timer); }
}

let statusCache: Promise<BackendStatus> | null = null;
export function backendStatus(): Promise<BackendStatus> {
  if (!isBackendConfigured) return Promise.resolve({ ok: false, error: 'not configured' });
  if (!statusCache) statusCache = call<BackendStatus>('ping', {}, 20000).then((d) => ({ ...d, ok: true })).catch((e) => { statusCache = null; return { ok: false, error: (e as Error).message }; });
  return statusCache;
}

export function blobToBase64(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

export interface UploadResult { fileId: string; url: string; name: string }

export async function uploadManual(file: File, label: string): Promise<UploadResult> {
  if (file.size > 15 * 1024 * 1024) throw new BackendError('Lab manual must be 15 MB or smaller');
  return call<UploadResult>('uploadManual', { fileName: file.name, mimeType: file.type || 'application/octet-stream', base64: await blobToBase64(file), label }, 120000);
}

export async function uploadViva(examId: string, qId: string, audio: Blob): Promise<UploadResult> {
  if (audio.size > 20 * 1024 * 1024) throw new BackendError('Recording is too large');
  return call<UploadResult>('uploadViva', { examId, qId, mimeType: audio.type || 'audio/webm', base64: await blobToBase64(audio) }, 120000);
}

/** Server-side grading: the script reads the stored answer + protected key, grades, saves the result. */
export function gradeOnServer(examId: string, qId: string): Promise<GradeResult> {
  return call<GradeResult>('grade', { examId, qId }, 90000);
}

/** Exam admin: re-run server grading (AI) for one student's answer. */
export function regradeOnServer(examId: string, uid: string, qId: string): Promise<GradeResult> {
  return call<GradeResult>('regrade', { examId, uid, qId }, 90000);
}

/** Exam admin: stream a private viva recording from Drive (never public). Returns an object URL. */
export async function fetchVivaAudio(examId: string, uid: string, qId: string): Promise<string> {
  const r = await call<{ mimeType: string; base64: string }>('getAudio', { examId, uid, qId }, 90000);
  const bin = atob(r.base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: r.mimeType || 'audio/webm' }));
}
