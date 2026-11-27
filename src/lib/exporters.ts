import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Exam, Question, Submission } from './types';

export interface MarkRow { [k: string]: string | number }

export function buildMarkRows(exam: Exam, questions: Question[], subs: Submission[], ai: Map<string, number>): MarkRow[] {
  return subs
    .slice()
    .sort((a, b) => a.studentId.localeCompare(b.studentId))
    .map((s) => {
      const row: MarkRow = { 'Student ID': s.studentId, Name: s.name, Email: s.email, Status: s.status === 'submitted' ? (s.autoSubmitted ? 'Auto-submitted' : 'Submitted') : 'In progress' };
      questions.forEach((q, i) => { const m = s.scores?.[q.id]; row[`Q${i + 1} (${q.marks})`] = m === undefined ? '' : m; });
      row['Total'] = s.totalScore ?? 0;
      row['Out of'] = exam.totalMarks;
      row['%'] = exam.totalMarks ? Math.round(((s.totalScore ?? 0) / exam.totalMarks) * 1000) / 10 : 0;
      row['Tab switches'] = s.telemetry?.tabSwitches ?? 0;
      row['Pastes'] = s.telemetry?.pastes ?? 0;
      const a = ai.get(s.id);
      row['Avg AI-likelihood %'] = a === undefined ? '' : a;
      row['Started'] = s.startedAt ? s.startedAt.toDate().toLocaleString('en-IN') : '';
      row['Submitted'] = s.submittedAt ? s.submittedAt.toDate().toLocaleString('en-IN') : '';
      return row;
    });
}

const fileBase = (e: Exam) => `${e.subject}-${e.lab}-${e.section || 'all'}-marks`.replace(/[^\w-]+/g, '_');

export function exportExcel(exam: Exam, rows: MarkRow[]): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = Object.keys(rows[0] || { a: 1 }).map((k) => ({ wch: Math.max(10, Math.min(36, k.length + 4)) }));
  const meta = XLSX.utils.aoa_to_sheet([
    ['RGUKT Ongole Labs - Mark sheet'], ['Subject', exam.subject], ['Lab', exam.lab], ['Section', exam.section], ['Exam admin', `${exam.createdByName} <${exam.createdByEmail}>`],
    ['Duration (min)', exam.durationMinutes], ['Total marks', exam.totalMarks], ['Exported', new Date().toLocaleString('en-IN')],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Marks');
  XLSX.utils.book_append_sheet(wb, meta, 'Exam');
  XLSX.writeFile(wb, `${fileBase(exam)}.xlsx`);
}

export function exportPdf(exam: Exam, rows: MarkRow[]): void {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  pdf.setFont('times', 'bold'); pdf.setFontSize(16); pdf.setTextColor(122, 31, 43);
  pdf.text('RGUKT Ongole Labs - Mark sheet', 40, 42);
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(60, 55, 50);
  pdf.text(`${exam.subject} · ${exam.lab} · Section ${exam.section || '-'} · ${exam.durationMinutes} min · Total ${exam.totalMarks} · Exam admin: ${exam.createdByName}`, 40, 60);
  pdf.text(`Exported ${new Date().toLocaleString('en-IN')}`, 40, 74);
  const cols = Object.keys(rows[0] || {}).filter((k) => !['Email', 'Started'].includes(k));
  autoTable(pdf, {
    startY: 88,
    head: [cols],
    body: rows.map((r) => cols.map((c) => String(r[c] ?? ''))),
    styles: { fontSize: 7.5, cellPadding: 3, lineColor: [229, 223, 211], lineWidth: 0.5 },
    headStyles: { fillColor: [122, 31, 43], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 248, 244] },
    margin: { left: 40, right: 40 },
  });
  pdf.save(`${fileBase(exam)}.pdf`);
}
