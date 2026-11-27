/** Role detection from a sign-in email. Mirrors the checks in firestore.rules and apps-script/Code.gs. */
export type Role = 'superadmin' | 'faculty' | 'student';

export const CAMPUS_DOMAIN = 'rguktong.ac.in';
export const SUPER_ADMINS = ['ncs@rguktong.ac.in', 'dataongole@gmail.com'] as const;

/** Student IDs: o/s/n/r + 2-digit year + digits, e.g. o234747@rguktong.ac.in. */
export const STUDENT_RE = /^([osnr])(\d{2})(\d+)@rguktong\.ac\.in$/i;
const CAMPUS_RE = /^[a-z0-9._%+-]+@rguktong\.ac\.in$/i;

const CAMPUS_NAMES: Record<string, string> = { o: 'Ongole', s: 'Srikakulam', n: 'Nuzvid', r: 'RK Valley' };

export interface Identity {
  email: string;
  role: Role;
  /** Student ID in upper case, e.g. O234747 (students only). */
  studentId?: string;
  campusCode?: string;
  campusName?: string;
  /** Batch year, e.g. 2023 for o23xxxx (students only). */
  batchYear?: number;
  /** Batch code, e.g. O23. */
  batch?: string;
}

export function normaliseEmail(email: string | null | undefined): string {
  return (email || '').trim().toLowerCase();
}

export function isSuperAdmin(email: string | null | undefined): boolean {
  return (SUPER_ADMINS as readonly string[]).includes(normaliseEmail(email));
}

export function isStudentEmail(email: string | null | undefined): boolean {
  return STUDENT_RE.test(normaliseEmail(email));
}

export function isCampusEmail(email: string | null | undefined): boolean {
  return CAMPUS_RE.test(normaliseEmail(email));
}

/** Returns the identity for an allowed email, or null when the email must be rejected. */
export function detectIdentity(rawEmail: string | null | undefined): Identity | null {
  const email = normaliseEmail(rawEmail);
  if (!email) return null;
  if (isSuperAdmin(email)) return { email, role: 'superadmin' };
  const m = STUDENT_RE.exec(email);
  if (m) {
    const campusCode = m[1].toUpperCase();
    const yy = Number(m[2]);
    return {
      email,
      role: 'student',
      studentId: email.split('@')[0].toUpperCase(),
      campusCode,
      campusName: CAMPUS_NAMES[m[1].toLowerCase()],
      batchYear: 2000 + yy,
      batch: `${campusCode}${m[2]}`,
    };
  }
  if (isCampusEmail(email)) return { email, role: 'faculty' };
  return null;
}

export function roleLabel(role: Role): string {
  return role === 'superadmin' ? 'Super Admin' : role === 'faculty' ? 'Faculty' : 'Student';
}

/** Faculty and super admins can author exams. */
export function canAuthor(role: Role | undefined): boolean {
  return role === 'faculty' || role === 'superadmin';
}
