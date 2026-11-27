import * as XLSX from 'xlsx';

export const MCQ_HEADERS = ['Question', 'Option A', 'Option B', 'Option C', 'Option D', 'Correct Answer', 'Marks', 'Explanation'] as const;

export interface ParsedMcq {
  row: number;
  prompt: string;
  options: string[];
  correct: 'A' | 'B' | 'C' | 'D';
  marks: number;
  explanation: string;
}
export interface RowError { row: number; message: string }
export interface McqParseResult { items: ParsedMcq[]; errors: RowError[] }

const LETTERS = ['A', 'B', 'C', 'D'] as const;

function norm(h: string): string { return h.toLowerCase().replace(/[^a-z]/g, ''); }

const ALIASES: Record<string, string> = {
  question: 'Question', questions: 'Question', q: 'Question', prompt: 'Question',
  optiona: 'Option A', a: 'Option A', optionb: 'Option B', b: 'Option B', optionc: 'Option C', c: 'Option C', optiond: 'Option D', d: 'Option D',
  correctanswer: 'Correct Answer', answer: 'Correct Answer', correct: 'Correct Answer', key: 'Correct Answer', correctoption: 'Correct Answer',
  marks: 'Marks', mark: 'Marks', points: 'Marks', score: 'Marks',
  explanation: 'Explanation', reason: 'Explanation', notes: 'Explanation',
};

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v)).trim();

/** Validates spreadsheet rows (objects keyed by header) into MCQs. Row numbers are 1-based sheet rows. */
export function parseMcqRows(rows: Record<string, unknown>[]): McqParseResult {
  const items: ParsedMcq[] = [];
  const errors: RowError[] = [];
  rows.forEach((raw, idx) => {
    const row = idx + 2;
    const r: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) { const key = ALIASES[norm(k)]; if (key) r[key] = str(v); }
    if (!Object.values(r).some(Boolean)) return; // blank row
    const prompt = r['Question'] || '';
    const opts = [r['Option A'] || '', r['Option B'] || '', r['Option C'] || '', r['Option D'] || ''];
    // keep options up to the last non-empty one
    let last = -1; opts.forEach((o, i) => { if (o) last = i; });
    const options = opts.slice(0, last + 1);
    const rowErr = (message: string) => errors.push({ row, message });
    if (!prompt) return rowErr('Question is empty');
    if (prompt.length > 2000) return rowErr('Question is longer than 2000 characters');
    if (options.length < 2) return rowErr('At least Option A and Option B are required');
    if (options.some((o) => !o)) return rowErr('Options must be filled in order (no gaps between A-D)');
    const ansRaw = (r['Correct Answer'] || '').trim();
    let correct: ParsedMcq['correct'] | null = null;
    const m = /^(?:option\s*)?([abcd])[.)]?$/i.exec(ansRaw);
    if (m) correct = m[1].toUpperCase() as ParsedMcq['correct'];
    else if (ansRaw) { const i = options.findIndex((o) => o.toLowerCase() === ansRaw.toLowerCase()); if (i >= 0) correct = LETTERS[i]; }
    if (!ansRaw) return rowErr('Correct Answer is empty (use A, B, C or D)');
    if (!correct) return rowErr(`Correct Answer "${ansRaw}" is not A, B, C, D or the exact text of an option`);
    if (LETTERS.indexOf(correct) >= options.length) return rowErr(`Correct Answer is ${correct} but Option ${correct} is empty`);
    const marksRaw = r['Marks'];
    const marks = marksRaw === undefined || marksRaw === '' ? 1 : Number(marksRaw);
    if (!Number.isFinite(marks) || marks <= 0 || marks > 100) return rowErr(`Marks "${marksRaw}" must be a number between 0.5 and 100`);
    items.push({ row, prompt, options, correct, marks: Math.round(marks * 2) / 2, explanation: r['Explanation'] || '' });
  });
  return { items, errors };
}

export function parseMcqWorkbook(data: ArrayBuffer): McqParseResult {
  const wb = XLSX.read(data, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return { items: [], errors: [{ row: 1, message: 'The file has no sheets' }] };
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false });
  if (!rows.length) return { items: [], errors: [{ row: 1, message: 'No rows found under the header row' }] };
  const headers = Object.keys(rows[0]).map((h) => ALIASES[norm(h)]).filter(Boolean);
  if (!headers.includes('Question') || !headers.includes('Correct Answer')) {
    return { items: [], errors: [{ row: 1, message: `Header row must contain: ${MCQ_HEADERS.join(', ')}` }] };
  }
  return parseMcqRows(rows);
}

export function mcqTemplateWorkbook(): XLSX.WorkBook {
  const rows = [
    [...MCQ_HEADERS],
    ['Which header file is needed for printf() in C?', 'stdlib.h', 'stdio.h', 'string.h', 'math.h', 'B', 1, 'printf is declared in stdio.h'],
    ['What is the time complexity of binary search?', 'O(n)', 'O(n log n)', 'O(log n)', 'O(1)', 'C', 2, 'The search space halves every step'],
    ['Which data structure follows LIFO?', 'Queue', 'Stack', '', '', 'Stack', 1, 'Answer can be a letter or the exact option text; C/D are optional'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 52 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 15 }, { wch: 8 }, { wch: 44 }];
  const help = XLSX.utils.aoa_to_sheet([
    ['RGUKT Ongole Labs - MCQ upload format'],
    ['1. Keep the header row exactly as in the "MCQs" sheet.'],
    ['2. Option A and Option B are required; Option C and D are optional.'],
    ['3. Correct Answer: A, B, C or D (or the exact text of the correct option).'],
    ['4. Marks: per question, e.g. 1, 2 or 0.5. Blank = 1 mark.'],
    ['5. Explanation is optional and is only visible to the exam admin.'],
  ]);
  help['!cols'] = [{ wch: 80 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'MCQs');
  XLSX.utils.book_append_sheet(wb, help, 'How to fill');
  return wb;
}

export function downloadMcqTemplate(): void {
  XLSX.writeFile(mcqTemplateWorkbook(), 'RGUKT-Ongole-Labs-MCQ-Template.xlsx');
}
