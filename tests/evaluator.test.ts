import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkSyntax, estimateAiLikelihood, evaluateAnswer, gradeCode, gradeMcq, gradeText, roundMarks } from '../src/lib/evaluator';

const ok = (code: string, lang: Parameters<typeof checkSyntax>[1]) => checkSyntax(code, lang);

describe('syntax checker (no compiler)', () => {
  it('accepts valid programs in all six languages', () => {
    expect(ok('#include <stdio.h>\nint main() {\n  int n, i, f = 1;\n  scanf("%d", &n);\n  for (i = 1; i <= n; i++)\n    f *= i;\n  printf("%d", f);\n  return 0;\n}', 'c').syntaxOk).toBe(true);
    expect(ok('#include <iostream>\nusing namespace std;\nint main() {\n  int n; cin >> n;\n  cout << n * 2\n       << endl;\n  return 0;\n}', 'cpp').syntaxOk).toBe(true);
    expect(ok('def fact(n):\n    if n == 0:\n        return 1\n    return n * fact(n - 1)\n\nprint(fact(int(input())))', 'python').syntaxOk).toBe(true);
    expect(ok('import java.util.Scanner;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    System.out.println(sc.nextInt() * 2);\n  }\n}', 'java').syntaxOk).toBe(true);
    expect(ok('const a = [1, 2, 3];\nlet s = 0;\nfor (const x of a) {\n  s += x;\n}\nconsole.log(s);', 'javascript').syntaxOk).toBe(true);
    expect(ok("SELECT dept, COUNT(*) FROM students WHERE year = 3 GROUP BY dept HAVING COUNT(*) > 5 ORDER BY dept;", 'sql').syntaxOk).toBe(true);
  });
  it('flags C errors with line numbers', () => {
    const r = ok('#include <stdio.h>\nint main() {\n  int a;\n  scanf("%d", a);\n  printf("%d", a)\n  return 0;\n', 'c');
    expect(r.syntaxOk).toBe(false);
    const msgs = r.issues.map((i) => `${i.line}:${i.message}`).join('\n');
    expect(msgs).toMatch(/4:scanf needs the address/);
    expect(msgs).toMatch(/5:Missing ';'/);
    expect(msgs).toMatch(/Unclosed brace/);
  });
  it('flags missing main, unterminated strings and mismatched brackets', () => {
    expect(ok('int add(int a, int b) { return a + b; }', 'c').issues.some((i) => /No main/.test(i.message))).toBe(true);
    expect(ok('int main() { printf("hi); return 0; }', 'c').issues.some((i) => /Unterminated string/.test(i.message))).toBe(true);
    expect(ok('int main() { int a[3] = {1, 2, 3); return 0; }', 'c').issues.some((i) => /Mismatched/.test(i.message))).toBe(true);
  });
  it('flags Python indentation / colon / py2 errors', () => {
    const r = ok('def f(n)\n    return n\nfor i in range(3):\nprint(i)\nif x = 3:\n    pass\nprint "x"', 'python');
    const m = r.issues.map((i) => i.message).join('\n');
    expect(m).toMatch(/Missing ':'/);
    expect(m).toMatch(/Expected an indented block/);
    expect(m).toMatch(/Assignment '='/);
    expect(m).toMatch(/print is a function/);
  });
  it('flags Java, C++, JS and SQL specific mistakes', () => {
    expect(ok('public class A { public static void main(String[] args) { system.out.println("x"); } }', 'java').syntaxOk).toBe(false);
    expect(ok('#include <iostream>\nint main() { cout << "x"; return 0; }', 'cpp').issues.some((i) => /namespace std/.test(i.message))).toBe(true);
    expect(ok('const x = 1;\nx = 2;\nconsole.log(x);', 'javascript').issues.some((i) => /declared const/.test(i.message))).toBe(true);
    expect(ok('SELECT name, FROM t;', 'sql').syntaxOk).toBe(false);
    expect(ok('INSERT INTO t (a, b) VALUES (1);', 'sql').issues.some((i) => /Column count/.test(i.message))).toBe(true);
    expect(ok('SELECT * FROM t WHERE COUNT(*) > 1;', 'sql').issues.some((i) => /HAVING/.test(i.message))).toBe(true);
  });
  it('ignores brackets and semicolons inside strings and comments', () => {
    expect(ok('#include <stdio.h>\n/* { ( [ */\nint main() {\n  // printf("x")\n  printf("{ ( ; ");\n  return 0;\n}', 'c').syntaxOk).toBe(true);
  });
});

describe('AI-likelihood estimator', () => {
  const human = 'int main() {\n int a, b, c;\n scanf("%d%d", &a, &b);\n c = a + b;\n printf("%d", c);\n return 0;\n}';
  const aiStyle = '# Function to compute the factorial\ndef factorial(n: int) -> int:\n    """Compute factorial.\n\n    Args:\n        n: number\n    Returns:\n        int\n    """\n    # Base case\n    if n == 0:\n        return 1\n    return n * factorial(n - 1)\n\n# Example usage\nif __name__ == "__main__":\n    print(factorial(5))';
  it('is low for hand-typed code and high for pasted, tutorial-style code', () => {
    const lo = estimateAiLikelihood(human, 'c', { typedChars: 110, keystrokes: 130, activeMs: 120000 });
    const hi = estimateAiLikelihood(aiStyle, 'python', { pastedChars: 330, pastes: 1 });
    expect(lo.aiLikelihood).toBeLessThan(20);
    expect(hi.aiLikelihood).toBeGreaterThan(75);
    expect(hi.aiReasons.join(' ')).toMatch(/pasted/);
  });
  it('stays within 1..99', () => {
    const r = estimateAiLikelihood(aiStyle, 'python', { pastedChars: 99999, maxBurst: 9999, tabSwitches: 10, typedChars: 99999, activeMs: 1000 });
    expect(r.aiLikelihood).toBeLessThanOrEqual(99);
  });
});

describe('graders', () => {
  it('MCQ', () => {
    expect(gradeMcq('b', 'B', 2)).toMatchObject({ correct: true, marks: 2 });
    expect(gradeMcq('A', 'B', 2)).toMatchObject({ correct: false, marks: 0 });
    expect(gradeMcq('', 'B', 2).marks).toBe(0);
  });
  it('code: full marks for correct logic + syntax, partial for errors, zero for starter code', () => {
    const rubric = 'reads n using scanf\nuses a loop to multiply\nprints the factorial with printf';
    const good = '#include <stdio.h>\nint main() {\n  int n, i, f = 1;\n  scanf("%d", &n);\n  for (i = 1; i <= n; i++) f = f * i;\n  printf("%d", f);\n  return 0;\n}';
    expect(gradeCode(good, 'c', rubric, 8).marks).toBe(8);
    const bad = good.replace('printf("%d", f);', 'printf("%d", f)');
    const g = gradeCode(bad, 'c', rubric, 8);
    expect(g.syntaxOk).toBe(false);
    expect(g.marks).toBeLessThan(8);
    expect(g.marks).toBeGreaterThan(3);
    expect(gradeCode('int main(){\n}\n', 'c', rubric, 8, {}, 'int main(){\n}\n').marks).toBe(0);
  });
  it('detects recursion for a "uses recursion" rubric', () => {
    const rec = 'def fact(n):\n    if n == 0:\n        return 1\n    return n * fact(n - 1)\nprint(fact(5))';
    expect(gradeCode(rec, 'python', 'uses recursion', 4).covered).toEqual(['uses recursion']);
    expect(gradeCode('n = 5\nf = 1\nfor i in range(1, n + 1):\n    f *= i\nprint(f)', 'python', 'uses recursion', 4).missed).toEqual(['uses recursion']);
  });
  it('theory / viva key-point coverage', () => {
    const kp = 'stack is LIFO\nqueue is FIFO\npush and pop happen at the top\nqueue inserts at rear and deletes at front';
    const full = evaluateAnswer('A stack is LIFO, push and pop happen at the top. A queue is FIFO: it inserts at the rear and deletes from the front.', kp);
    expect(full.correctness).toBeGreaterThanOrEqual(85);
    const half = evaluateAnswer('A stack is LIFO, items are pushed and popped at the top.', kp);
    expect(half.correctness).toBeGreaterThan(25);
    expect(half.correctness).toBeLessThan(75);
    expect(half.missed.length).toBeGreaterThan(0);
    expect(evaluateAnswer('', kp).correctness).toBe(0);
    expect(evaluateAnswer('I like cricket and movies very much.', kp).correctness).toBeLessThan(15);
    expect(gradeText('A stack is LIFO, push and pop happen at the top. A queue is FIFO and inserts at rear, deletes at front.', kp, '', 5).marks).toBeGreaterThanOrEqual(4);
  });
  it('rounds marks to 0.5 within the max', () => {
    expect(roundMarks(3.26, 5)).toBe(3.5);
    expect(roundMarks(7.2, 5)).toBe(5);
    expect(roundMarks(-1, 5)).toBe(0);
  });
});

describe('apps-script/Code.gs', () => {
  it('embeds the current evaluator core (run `npm run build:gs` after editing it)', () => {
    const gs = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');
    const core = readFileSync(new URL('../src/lib/evaluatorCore.js', import.meta.url), 'utf8').replace(/^export\s+/gm, '');
    expect(gs.includes(core)).toBe(true);
    expect(gs).toMatch(/identitytoolkit\.googleapis\.com\/v1\/accounts:lookup/);
    expect(gs).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/); // no API keys committed
  });
});
