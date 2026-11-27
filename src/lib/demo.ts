// Sample content for the Demo / Preview mode. Runs fully in the browser - no Firebase, no real marks.
import type { AnswerKey, Exam, Question } from './types';

const base = {
  instructions: '', startAt: null, endAt: null, oneAttempt: true, shuffleMcq: false, manualUrl: '', manualName: '', createdBy: 'demo', createdByEmail: 'demo@rguktong.ac.in',
};

export const DEMO_EXAMS: Exam[] = [
  { ...base, id: 'demo-ds', subject: 'Data Structures', lab: 'DS Lab (C)', section: 'CSE-A · E2', durationMinutes: 15, status: 'published', createdByName: 'Demo Faculty', mix: { mcq: 2, code: 1, theory: 1, viva: 1 }, totalMarks: 20, questionCount: 5,
    instructions: 'This is a demo of the RGUKT Ongole Labs exam runner. Submit each question to see marks instantly. Nothing is saved.' },
  { ...base, id: 'demo-py', subject: 'Python Programming', lab: 'PP Lab', section: 'CSE-B · E1', durationMinutes: 45, status: 'published', startAt: Date.now() + 2 * 86400000, createdByName: 'Demo Faculty', mix: { mcq: 10, code: 3, theory: 0, viva: 1 }, totalMarks: 40, questionCount: 14 },
  { ...base, id: 'demo-dbms', subject: 'Database Management Systems', lab: 'DBMS Lab (SQL)', section: 'CSE-C · E3', durationMinutes: 60, status: 'closed', createdByName: 'Demo Faculty', mix: { mcq: 15, code: 4, theory: 2, viva: 2 }, totalMarks: 60, questionCount: 23 },
];

export const DEMO_QUESTIONS: Question[] = [
  { id: 'd1', type: 'mcq', order: 1, prompt: 'Which data structure follows the LIFO (Last In, First Out) principle?', marks: 2, options: ['Queue', 'Stack', 'Linked list', 'Binary tree'] },
  { id: 'd2', type: 'mcq', order: 2, prompt: 'What is the worst-case time complexity of binary search on a sorted array of n elements?', marks: 2, options: ['O(n)', 'O(n log n)', 'O(log n)', 'O(1)'] },
  { id: 'd3', type: 'code', order: 3, prompt: 'Write a C program that reads an integer n and prints its factorial using a loop.', marks: 8, language: 'c',
    starterCode: '#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n' },
  { id: 'd4', type: 'theory', order: 4, prompt: 'Explain the difference between a stack and a queue. Give one real-world use of each.', marks: 4 },
  { id: 'd5', type: 'viva', order: 5, prompt: 'Viva: What is a linked list, and why would you use it instead of an array?', marks: 4, maxSeconds: 90 },
];

export const DEMO_KEYS: Record<string, AnswerKey> = {
  d1: { id: 'd1', type: 'mcq', correct: 'B', explanation: 'A stack pushes and pops at the top.' },
  d2: { id: 'd2', type: 'mcq', correct: 'C' },
  d3: { id: 'd3', type: 'code', rubric: 'reads input n using scanf\nuses a loop to multiply\nprints the factorial with printf' },
  d4: { id: 'd4', type: 'theory', rubric: 'stack is LIFO\nqueue is FIFO\nstack push and pop at top\nqueue insert at rear and delete at front\nstack example undo or function calls\nqueue example printer or ticket line' },
  d5: { id: 'd5', type: 'viva', rubric: 'nodes connected by pointers\neach node stores data and next pointer\ndynamic size grows at run time\ninsertion and deletion are easy without shifting\nno random access unlike array' },
};
