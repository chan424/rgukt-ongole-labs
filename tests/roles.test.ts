import { describe, expect, it } from 'vitest';
import { canAuthor, detectIdentity, isStudentEmail } from '../src/lib/roles';

describe('role detector', () => {
  it('recognises the two super admins', () => {
    expect(detectIdentity('ncs@rguktong.ac.in')?.role).toBe('superadmin');
    expect(detectIdentity('DataOngole@Gmail.com')?.role).toBe('superadmin');
  });
  it('parses student IDs for all four campuses', () => {
    const s = detectIdentity('o234747@rguktong.ac.in')!;
    expect(s).toMatchObject({ role: 'student', studentId: 'O234747', campusCode: 'O', campusName: 'Ongole', batchYear: 2023, batch: 'O23' });
    expect(detectIdentity('S221001@RGUKTONG.AC.IN')).toMatchObject({ role: 'student', studentId: 'S221001', campusName: 'Srikakulam', batchYear: 2022 });
    expect(detectIdentity('n210042@rguktong.ac.in')?.campusName).toBe('Nuzvid');
    expect(detectIdentity('r240001@rguktong.ac.in')?.batch).toBe('R24');
  });
  it('treats other campus mails as faculty', () => {
    expect(detectIdentity('hod.cse@rguktong.ac.in')?.role).toBe('faculty');
    expect(detectIdentity('ravi@rguktong.ac.in')?.role).toBe('faculty');
    expect(detectIdentity('o23@rguktong.ac.in')?.role).toBe('faculty'); // too short to be a student ID
    expect(detectIdentity('x234747@rguktong.ac.in')?.role).toBe('faculty');
  });
  it('rejects every other domain', () => {
    for (const e of ['someone@gmail.com', 'o234747@rguktong.ac.in.evil.com', 'o234747@rgukt.in', 'ncs@rguktong.ac.in.co', '', null, undefined]) {
      expect(detectIdentity(e as string)).toBeNull();
    }
  });
  it('helpers', () => {
    expect(isStudentEmail('o234747@rguktong.ac.in')).toBe(true);
    expect(isStudentEmail('ncs@rguktong.ac.in')).toBe(false);
    expect(canAuthor('faculty')).toBe(true);
    expect(canAuthor('student')).toBe(false);
  });
});
