import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { mcqTemplateWorkbook, parseMcqRows, parseMcqWorkbook } from '../src/lib/mcqExcel';

const row = (o: Record<string, unknown>) => ({ Question: 'Q?', 'Option A': 'a', 'Option B': 'b', 'Option C': 'c', 'Option D': 'd', 'Correct Answer': 'B', Marks: 2, Explanation: '', ...o });

describe('MCQ Excel parser', () => {
  it('parses valid rows, letters, "Option X" and option text answers', () => {
    const r = parseMcqRows([row({}), row({ 'Correct Answer': 'option c' }), row({ 'Correct Answer': 'd' }), row({ 'Correct Answer': 'a' })]);
    expect(r.errors).toEqual([]);
    expect(r.items.map((i) => i.correct)).toEqual(['B', 'C', 'D', 'A']);
    expect(r.items[0]).toMatchObject({ row: 2, prompt: 'Q?', options: ['a', 'b', 'c', 'd'], marks: 2 });
  });
  it('matches the answer by option text and allows 2-option questions', () => {
    const r = parseMcqRows([row({ 'Option C': '', 'Option D': '', 'Correct Answer': 'B' }), row({ 'Correct Answer': 'c' })]);
    expect(r.items[0].options).toEqual(['a', 'b']);
    const t = parseMcqRows([{ Question: 'LIFO?', 'Option A': 'Queue', 'Option B': 'Stack', 'Correct Answer': 'stack' }]);
    expect(t.items[0]).toMatchObject({ correct: 'B', marks: 1 });
  });
  it('reports row-level validation errors', () => {
    const r = parseMcqRows([
      row({ Question: '' }), row({ 'Option B': '' , 'Option C': '', 'Option D': '' }), row({ 'Option B': '' }), row({ 'Correct Answer': 'E' }),
      row({ 'Correct Answer': '' }), row({ Marks: 'abc' }), row({ Marks: -1 }), row({ 'Option C': '', 'Option D': '', 'Correct Answer': 'C' }),
      { Question: '', 'Option A': '', 'Correct Answer': '' },
    ]);
    expect(r.items).toEqual([]);
    expect(r.errors.map((e) => e.row)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(r.errors[3].message).toMatch(/not A, B, C, D/);
  });
  it('accepts header aliases (Answer, Mark, A/B/C/D)', () => {
    const r = parseMcqRows([{ question: 'x', a: '1', b: '2', answer: 'A', mark: '0.5' }]);
    expect(r.items[0]).toMatchObject({ correct: 'A', marks: 0.5 });
  });
  it('round-trips the downloadable template', () => {
    const buf = XLSX.write(mcqTemplateWorkbook(), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const r = parseMcqWorkbook(buf);
    expect(r.errors).toEqual([]);
    expect(r.items).toHaveLength(3);
    expect(r.items[2]).toMatchObject({ correct: 'B', options: ['Queue', 'Stack'] });
  });
  it('parses CSV and rejects a sheet without the header row', () => {
    const csv = 'Question,Option A,Option B,Correct Answer,Marks\n"2+2?",3,4,B,1\n';
    expect(parseMcqWorkbook(new TextEncoder().encode(csv).buffer as ArrayBuffer).items[0].correct).toBe('B');
    const bad = 'foo,bar\n1,2\n';
    expect(parseMcqWorkbook(new TextEncoder().encode(bad).buffer as ArrayBuffer).errors[0].message).toMatch(/Header row/);
  });
});
