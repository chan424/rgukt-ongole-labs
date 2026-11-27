/*
 * RGUKT Ongole Labs - deterministic evaluation core (no compiler, no network).
 *
 * SINGLE SOURCE OF TRUTH: this file is used by the web app (src/lib/evaluator.ts) AND is copied
 * verbatim into apps-script/Code.gs by `npm run build:gs` as the heuristic fallback used when no
 * Gemini key is set. Keep it plain ES2019 JavaScript (Apps Script V8 compatible, no imports).
 */

/* ----------------------------- helpers ----------------------------- */

export function clampNum(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

/** Round to the nearest 0.5 mark, never above max. */
export function roundMarks(n, max) {
  var r = Math.round(Number(n || 0) * 2) / 2;
  return clampNum(r, 0, Number(max || 0));
}

var BLOCK_KW = ['if', 'elif', 'else', 'for', 'while', 'def', 'class', 'try', 'except', 'finally', 'with'];

/**
 * Removes comments and the contents of string/char literals while keeping line structure, so the
 * bracket and statement checks never trip over text inside quotes. Reports unterminated literals.
 */
export function scrubSource(code, lang) {
  var out = '';
  var issues = [];
  var i = 0, line = 1, n = code.length;
  var hashComment = lang === 'python';
  var dashComment = lang === 'sql';
  while (i < n) {
    var c = code[i], d = code[i + 1];
    if (c === '\n') { out += c; line++; i++; continue; }
    if (hashComment && c === '#') { while (i < n && code[i] !== '\n') i++; continue; }
    if (dashComment && c === '-' && d === '-') { while (i < n && code[i] !== '\n') i++; continue; }
    if (!hashComment && c === '/' && d === '/' && lang !== 'sql') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*' && lang !== 'python') {
      var startLine = line; i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) { if (code[i] === '\n') { out += '\n'; line++; } i++; }
      if (i >= n) issues.push({ line: startLine, message: 'Unterminated /* comment */', severity: 'error' });
      i += 2; continue;
    }
    if (lang === 'python' && (code.substr(i, 3) === '"""' || code.substr(i, 3) === "'''")) {
      var q3 = code.substr(i, 3), l3 = line; i += 3; out += '""';
      while (i < n && code.substr(i, 3) !== q3) { if (code[i] === '\n') { out += '\n'; line++; } i++; }
      if (i >= n) issues.push({ line: l3, message: 'Unterminated triple-quoted string', severity: 'error' });
      i += 3; continue;
    }
    if (c === '"' || c === "'" || (c === '`' && lang === 'javascript')) {
      var q = c, l0 = line; i++;
      var closed = false;
      while (i < n) {
        var ch = code[i];
        if (ch === '\\' && lang !== 'sql') { i += 2; continue; }
        if (ch === q) { if (lang === 'sql' && code[i + 1] === q) { i += 2; continue; } closed = true; i++; break; }
        if (ch === '\n') { if (q === '`') { out += '\n'; line++; i++; continue; } break; }
        i++;
      }
      if (!closed) issues.push({ line: l0, message: 'Unterminated ' + (q === "'" && (lang === 'c' || lang === 'cpp' || lang === 'java') ? 'character literal' : 'string') + ' (missing closing ' + q + ')', severity: 'error' });
      out += q === "'" && (lang === 'c' || lang === 'cpp' || lang === 'java') ? "'x'" : '""';
      continue;
    }
    out += c; i++;
  }
  return { text: out, issues: issues };
}

function checkBrackets(text) {
  var pairs = { ')': '(', ']': '[', '}': '{' };
  var names = { '(': 'parenthesis (', '[': 'bracket [', '{': 'brace {' };
  var stack = [], issues = [], line = 1;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (c === '\n') { line++; continue; }
    if (c === '(' || c === '[' || c === '{') stack.push({ c: c, line: line });
    else if (c === ')' || c === ']' || c === '}') {
      var top = stack[stack.length - 1];
      if (!top) issues.push({ line: line, message: "Unexpected '" + c + "' with no matching opening " + names[pairs[c]].split(' ')[0], severity: 'error' });
      else if (top.c !== pairs[c]) { issues.push({ line: line, message: "Mismatched '" + c + "' - expected a closing match for '" + top.c + "' opened on line " + top.line, severity: 'error' }); stack.pop(); }
      else stack.pop();
    }
  }
  for (var k = 0; k < stack.length; k++) issues.push({ line: stack[k].line, message: 'Unclosed ' + names[stack[k].c] + ' - add the matching closing symbol', severity: 'error' });
  return issues;
}

function lines(text) { return text.split('\n'); }

/* -------------------------- C / C++ / Java -------------------------- */

var C_CONTROL = /^(if|else|for|while|do|switch|case|default|try|catch|finally|struct|class|union|enum|namespace|public|private|protected|template|typedef\s+struct)\b/;

function needsSemicolon(trimmed, nextTrimmed) {
  if (!trimmed) return false;
  if (/^#/.test(trimmed)) return false; // preprocessor
  if (/[;{},:]$/.test(trimmed)) return false;
  if (/^(\}|\{)/.test(trimmed) && trimmed.length === 1) return false;
  var ctl = trimmed.replace(/^\}\s*/, '');
  if (/^(else|do|try|finally)$/.test(ctl)) return false;
  if (C_CONTROL.test(ctl) && /\)\s*$|^(else|do|try|finally|default)\b/.test(ctl)) return false;
  if (/^(public|private|protected)\s*:$/.test(trimmed)) return false;
  if (/^@\w+/.test(trimmed)) return false; // Java annotation
  // function / method / class signature followed by an opening brace on the next line
  if (nextTrimmed && /^\{/.test(nextTrimmed)) return false;
  // expression continues on the next line
  if (/[=+\-*/%&|^<>!?(\[,.]$/.test(trimmed) || /^(\.|\+|-|\*|\/|&&|\|\||\?|:|<<|>>)/.test(nextTrimmed || '')) return false;
  if (/^(else|do)$/.test(trimmed)) return false;
  // statement-like ending: identifier, number, ), ], quote, ++/--
  return /([\w\)\]"'']|\+\+|--)$/.test(trimmed);
}

function checkCFamily(code, scrubbed, lang) {
  var issues = [];
  var src = scrubbed;
  var ls = lines(src);
  for (var i = 0; i < ls.length; i++) {
    var t = ls[i].trim();
    var nextT = '';
    for (var j = i + 1; j < ls.length; j++) { if (ls[j].trim()) { nextT = ls[j].trim(); break; } }
    if (needsSemicolon(t, nextT)) issues.push({ line: i + 1, message: "Missing ';' at end of statement", severity: 'error' });
    if (/^(if|while|for|switch)\b(?!\s*\()/.test(t)) issues.push({ line: i + 1, message: "'" + t.split(/\s/)[0] + "' condition must be inside parentheses", severity: 'error' });
    if (/^(if|while)\s*\(.*[^=!<>]=[^=].*\)\s*\{?$/.test(t) && !/==|<=|>=|!=/.test(t.replace(/\(.*?=.*?\)/, '')) && /\(\s*\w+\s*=\s*[\w'"]+\s*\)/.test(t)) issues.push({ line: i + 1, message: "Assignment '=' used inside a condition - did you mean '=='?", severity: 'warning' });
    if (/\bfor\s*\(([^;]*);?([^;]*)\)/.test(t) && (t.match(/;/g) || []).length < 2 && !/:/.test(t)) issues.push({ line: i + 1, message: "for(...) needs two ';' separators: for (init; condition; update)", severity: 'error' });
  }
  if (lang === 'c' || lang === 'cpp') {
    if (!/\bmain\s*\(/.test(src)) issues.push({ line: 1, message: 'No main() function - the program cannot run on its own', severity: 'error' });
    if (/\b(printf|scanf|puts|gets|getchar)\s*\(/.test(src) && !/#\s*include\s*<(stdio\.h|cstdio|bits\/stdc\+\+\.h)>/.test(code)) issues.push({ line: 1, message: 'Uses printf/scanf but #include <stdio.h> is missing', severity: lang === 'c' ? 'warning' : 'error' });
    if (/\b(malloc|calloc|free|exit|atoi)\s*\(/.test(src) && !/#\s*include\s*<(stdlib\.h|cstdlib|bits\/stdc\+\+\.h)>/.test(code)) issues.push({ line: 1, message: 'Uses malloc/free/exit but #include <stdlib.h> is missing', severity: 'warning' });
    if (/\b(strlen|strcpy|strcmp|strcat)\s*\(/.test(src) && !/#\s*include\s*<(string\.h|cstring|bits\/stdc\+\+\.h)>/.test(code)) issues.push({ line: 1, message: 'Uses string functions but #include <string.h> is missing', severity: 'warning' });
    var scanLines = lines(code);
    for (var s = 0; s < scanLines.length; s++) {
      var sm = /scanf\s*\(\s*"([^"]*)"\s*,\s*([^)]*)\)/.exec(scanLines[s]);
      if (sm && /%d|%f|%c|%lf|%ld/.test(sm[1]) && /^\s*[a-zA-Z_]\w*\s*$/.test(sm[2].split(',')[0])) issues.push({ line: s + 1, message: "scanf needs the address of the variable - use '&" + sm[2].split(',')[0].trim() + "'", severity: 'error' });
      if (/\bPrintf\s*\(|\bprint\s*\(/.test(scanLines[s]) && !/\b\w+\.print\s*\(/.test(scanLines[s])) issues.push({ line: s + 1, message: "Unknown function - did you mean 'printf'?", severity: 'error' });
      if (/\bgets\s*\(/.test(scanLines[s])) issues.push({ line: s + 1, message: "gets() is unsafe and removed in C11 - use fgets()", severity: 'warning' });
    }
  }
  if (lang === 'cpp') {
    if (/\b(cout|cin|endl|string|vector)\b/.test(src) && !/using\s+namespace\s+std\s*;/.test(code) && !/std::(cout|cin|endl|string|vector)/.test(code)) issues.push({ line: 1, message: "cout/cin used without 'using namespace std;' or the std:: prefix", severity: 'error' });
    if (/\b(cout|cin)\b/.test(src) && !/#\s*include\s*<(iostream|bits\/stdc\+\+\.h)>/.test(code)) issues.push({ line: 1, message: 'Uses cout/cin but #include <iostream> is missing', severity: 'error' });
    if (/\bvoid\s+main\s*\(/.test(src)) issues.push({ line: 1, message: "'void main()' is not valid C++ - use 'int main()'", severity: 'error' });
    if (/cout\s*>>|cin\s*<</.test(src)) issues.push({ line: 1, message: "Wrong stream operator - use 'cout <<' and 'cin >>'", severity: 'error' });
  }
  if (lang === 'java') {
    if (!/\bclass\s+[A-Za-z_]\w*/.test(src)) issues.push({ line: 1, message: 'No class declaration - Java code must be inside a class', severity: 'error' });
    if (!/public\s+static\s+void\s+main\s*\(\s*(final\s+)?String\s*(\[\s*\]\s*\w+|\w+\s*\[\s*\]|\.\.\.\s*\w+)\s*\)/.test(src) && !/static\s+void\s+main\s*\(/.test(src)) issues.push({ line: 1, message: 'No public static void main(String[] args) - the program has no entry point', severity: 'warning' });
    var jl = lines(code);
    for (var x = 0; x < jl.length; x++) {
      if (/\bsystem\.out\.|System\.Out\.|System\.out\.(Println|PrintLn|print_ln)/.test(jl[x])) issues.push({ line: x + 1, message: "Java is case-sensitive - use 'System.out.println'", severity: 'error' });
      if (/(^|[^.\w])string\s+\w+\s*[=;]/.test(jl[x])) issues.push({ line: x + 1, message: "'string' should be 'String' (capital S)", severity: 'error' });
      if (/\bScanner\b/.test(jl[x]) && !/import\s+java\.util\.(Scanner|\*)\s*;/.test(code)) { issues.push({ line: x + 1, message: 'Scanner used without import java.util.Scanner;', severity: 'error' }); break; }
    }
  }
  return issues;
}

/* ------------------------------ Python ------------------------------ */

function checkPython(code, scrubbed) {
  var issues = [];
  var ls = lines(scrubbed);
  var stack = [0];
  var expectIndent = false, headerLine = 0;
  var depth = 0; // open brackets carry statements across lines
  var usesTabs = false, usesSpaces = false;
  for (var i = 0; i < ls.length; i++) {
    var raw = ls[i];
    var t = raw.trim();
    if (!t) continue;
    var indentStr = /^[ \t]*/.exec(raw)[0];
    if (/\t/.test(indentStr)) usesTabs = true;
    if (/ /.test(indentStr)) usesSpaces = true;
    var indent = indentStr.replace(/\t/g, '    ').length;
    if (depth === 0) {
      if (expectIndent) {
        if (indent <= stack[stack.length - 1]) issues.push({ line: i + 1, message: 'Expected an indented block after line ' + headerLine, severity: 'error' });
        else stack.push(indent);
        expectIndent = false;
      } else if (indent > stack[stack.length - 1]) {
        issues.push({ line: i + 1, message: 'Unexpected indent', severity: 'error' });
        stack.push(indent);
      } else {
        while (stack.length > 1 && indent < stack[stack.length - 1]) stack.pop();
        if (indent !== stack[stack.length - 1]) issues.push({ line: i + 1, message: 'Unindent does not match any outer indentation level', severity: 'error' });
      }
      var kw = /^(\w+)/.exec(t);
      var isHeader = kw && BLOCK_KW.indexOf(kw[1]) >= 0 && !/^(else|try|finally)\w/.test(t);
      if (kw && /^(async)$/.test(kw[1])) isHeader = true;
      if (isHeader) {
        var oneLine = /:\s*\S/.test(t.replace(/\[.*?\]|\{.*?\}|\(.*?\)|lambda[^:]*:/g, ''));
        if (!/:\s*$/.test(t) && !oneLine) issues.push({ line: i + 1, message: "Missing ':' at the end of the '" + kw[1] + "' line", severity: 'error' });
        else if (/:\s*$/.test(t)) { expectIndent = true; headerLine = i + 1; }
      }
      if (/^else\s+if\b/.test(t)) issues.push({ line: i + 1, message: "Python uses 'elif', not 'else if'", severity: 'error' });
      if (/^(if|elif|while)\b[^=!<>]*[^=!<>]=[^=]/.test(t) && !/:=/.test(t)) issues.push({ line: i + 1, message: "Assignment '=' in a condition - use '==' to compare", severity: 'error' });
      if (/^print\s+[^(=\s]/.test(t)) issues.push({ line: i + 1, message: "print is a function in Python 3 - use print(...)", severity: 'error' });
      if (/\w\+\+|\w--\s*$/.test(t)) issues.push({ line: i + 1, message: "Python has no ++/-- operators - use += 1", severity: 'error' });
      if (/;\s*$/.test(t)) issues.push({ line: i + 1, message: "Semicolons are not needed at the end of Python lines", severity: 'warning' });
      if (/\{\s*$/.test(t) && /^(if|for|while|def)\b/.test(t)) issues.push({ line: i + 1, message: "Python uses ':' and indentation instead of '{'", severity: 'error' });
      if (/^(true|false|null)\b|[=(,]\s*(true|false|null)\b/.test(t)) issues.push({ line: i + 1, message: "Use True / False / None (capitalised) in Python", severity: 'warning' });
      if (/^def\b/.test(t) && !/^def\s+[A-Za-z_]\w*\s*\(/.test(t)) issues.push({ line: i + 1, message: "def needs parentheses: def name(params):", severity: 'error' });
    }
    for (var k = 0; k < t.length; k++) { var ch = t[k]; if (ch === '(' || ch === '[' || ch === '{') depth++; else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1); }
  }
  if (expectIndent) issues.push({ line: headerLine, message: 'Expected an indented block after line ' + headerLine, severity: 'error' });
  if (usesTabs && usesSpaces) issues.push({ line: 1, message: 'Mix of tabs and spaces for indentation - use 4 spaces consistently', severity: 'warning' });
  return issues;
}

/* ---------------------------- JavaScript ---------------------------- */

function checkJs(code, scrubbed) {
  var issues = [];
  var ls = lines(code);
  for (var i = 0; i < ls.length; i++) {
    var t = ls[i].trim();
    if (/console\.(Log|LOG|print)\s*\(|Console\.log/.test(t)) issues.push({ line: i + 1, message: "Use 'console.log' (lower case)", severity: 'error' });
    if (/^(if|while|for|switch)\b(?!\s*\()/.test(t)) issues.push({ line: i + 1, message: "'" + t.split(/\s/)[0] + "' condition must be inside parentheses", severity: 'error' });
    if (/\bfunction\s*\w*\s*[^(\s\w]/.test(t) && !/function\s*\*/.test(t)) issues.push({ line: i + 1, message: "function declaration is missing '('", severity: 'error' });
    if (/^(let|const|var)\s+\d/.test(t)) issues.push({ line: i + 1, message: 'Variable names cannot start with a digit', severity: 'error' });
    if (/^(let|const|var)\s+(class|function|return|if|for|while|new)\b/.test(t)) issues.push({ line: i + 1, message: 'Reserved word used as a variable name', severity: 'error' });
  }
  var constRe = /\bconst\s+(\w+)\s*=/g, m, consts = {};
  while ((m = constRe.exec(scrubbed))) consts[m[1]] = true;
  for (var name in consts) {
    if (new RegExp('(^|[^.\\w])' + name + '\\s*(=[^=>]|\\+\\+|--|\\+=|-=)').test(scrubbed.replace(new RegExp('const\\s+' + name + '\\s*='), ''))) issues.push({ line: 1, message: "'" + name + "' is declared const but reassigned - this throws at run time", severity: 'error' });
  }
  return issues;
}

/* -------------------------------- SQL ------------------------------- */

var SQL_START = /^(select|insert|update|delete|create|drop|alter|with|truncate|grant|revoke|begin|commit|rollback|use|show|describe|desc|explain|set|declare|merge|rename|call)\b/i;

function checkSql(code, scrubbed) {
  var issues = [];
  var parts = scrubbed.split(';');
  var lineOf = function (offset) { return scrubbed.slice(0, offset).split('\n').length; };
  var offset = 0;
  for (var p = 0; p < parts.length; p++) {
    var stmt = parts[p];
    var trimmed = stmt.trim();
    var leading = stmt.length - stmt.replace(/^\s+/, '').length;
    var ln = lineOf(offset + leading);
    offset += stmt.length + 1;
    if (!trimmed) continue;
    var s = trimmed.replace(/\s+/g, ' ');
    var low = s.toLowerCase();
    if (!SQL_START.test(s)) { issues.push({ line: ln, message: "Statement must start with a SQL keyword (SELECT, INSERT, UPDATE, CREATE, ...) - found '" + s.split(' ')[0] + "'", severity: 'error' }); continue; }
    if (/^select\b/i.test(s)) {
      if (/\bselect\s+from\b/i.test(s)) issues.push({ line: ln, message: 'SELECT has no column list before FROM', severity: 'error' });
      if (/,\s*from\b/i.test(s)) issues.push({ line: ln, message: "Trailing comma before FROM", severity: 'error' });
      var wi = low.indexOf(' where '), fi = low.indexOf(' from ');
      if (wi >= 0 && (fi < 0 || wi < fi)) issues.push({ line: ln, message: 'WHERE must come after FROM', severity: 'error' });
      var gi = low.indexOf(' group by '), oi = low.indexOf(' order by '), hi = low.indexOf(' having ');
      if (gi >= 0 && oi >= 0 && oi < gi) issues.push({ line: ln, message: 'ORDER BY must come after GROUP BY', severity: 'error' });
      if (hi >= 0 && gi >= 0 && hi < gi) issues.push({ line: ln, message: 'HAVING must come after GROUP BY', severity: 'error' });
      if (wi >= 0 && /\bwhere\b[^]*\b(count|sum|avg|max|min)\s*\(/i.test(s.slice(wi, gi > wi ? gi : undefined))) issues.push({ line: ln, message: 'Aggregate functions cannot be used in WHERE - use HAVING', severity: 'error' });
      if (/\bwhere\s*$|\bfrom\s*$|\band\s*$|\bor\s*$/i.test(s)) issues.push({ line: ln, message: 'Statement ends unexpectedly after a keyword', severity: 'error' });
      if (/\bgroup\s+(?!by\b)/i.test(s) || /\border\s+(?!by\b)/i.test(s)) issues.push({ line: ln, message: "Use 'GROUP BY' / 'ORDER BY'", severity: 'error' });
    }
    if (/^insert\b/i.test(s)) {
      if (!/^insert\s+into\b/i.test(s)) issues.push({ line: ln, message: 'Use INSERT INTO table ...', severity: 'error' });
      if (!/\bvalues\b|\bselect\b/i.test(s)) issues.push({ line: ln, message: 'INSERT needs VALUES (...) or a SELECT', severity: 'error' });
      var cols = /^insert\s+into\s+\w+\s*\(([^)]*)\)\s*values\s*\(([^)]*)\)/i.exec(s);
      if (cols && cols[1].split(',').length !== cols[2].split(',').length) issues.push({ line: ln, message: 'Column count does not match VALUES count', severity: 'error' });
    }
    if (/^update\b/i.test(s) && !/\bset\b/i.test(s)) issues.push({ line: ln, message: 'UPDATE needs a SET clause', severity: 'error' });
    if (/^update\b/i.test(s) && !/\bwhere\b/i.test(s)) issues.push({ line: ln, message: 'UPDATE without WHERE changes every row', severity: 'warning' });
    if (/^delete\b/i.test(s) && !/^delete\s+from\b/i.test(s)) issues.push({ line: ln, message: 'Use DELETE FROM table ...', severity: 'error' });
    if (/^create\s+table\b/i.test(s)) {
      if (!/\(/.test(s)) issues.push({ line: ln, message: 'CREATE TABLE needs a column list in ( )', severity: 'error' });
      if (/,\s*\)\s*$/.test(s)) issues.push({ line: ln, message: "Trailing comma before ')' in CREATE TABLE", severity: 'error' });
    }
  }
  if (code.trim() && !/;\s*$/.test(code.replace(/--[^\n]*$/gm, '').trim())) issues.push({ line: lines(code).length, message: "Missing ';' at the end of the last statement", severity: 'warning' });
  return issues;
}

/* ------------------------------ public ------------------------------ */

/**
 * Static syntax + run-readiness check (no compiling). Returns { syntaxOk, verdict, issues }.
 * syntaxOk is false when any error-level issue is found.
 */
export function checkSyntax(code, lang) {
  code = String(code || '').replace(/\r\n?/g, '\n');
  lang = String(lang || 'c').toLowerCase();
  if (!code.trim()) return { syntaxOk: false, verdict: 'No code submitted', issues: [{ line: 1, message: 'The answer is empty', severity: 'error' }] };
  var sc = scrubSource(code, lang);
  var issues = sc.issues.slice();
  issues = issues.concat(checkBrackets(sc.text));
  if (lang === 'c' || lang === 'cpp' || lang === 'java') issues = issues.concat(checkCFamily(code, sc.text, lang));
  else if (lang === 'python') issues = issues.concat(checkPython(code, sc.text));
  else if (lang === 'javascript') issues = issues.concat(checkJs(code, sc.text));
  else if (lang === 'sql') issues = issues.concat(checkSql(code, sc.text));
  var seen = {};
  issues = issues.filter(function (x) { var k = x.line + '|' + x.message; if (seen[k]) return false; seen[k] = true; return true; })
    .sort(function (a, b) { return a.line - b.line; }).slice(0, 25);
  var errors = issues.filter(function (x) { return x.severity === 'error'; }).length;
  var warnings = issues.length - errors;
  var verdict = errors ? 'Syntax issues found - ' + errors + ' error' + (errors > 1 ? 's' : '') + ' would stop it from ' + (lang === 'python' || lang === 'javascript' || lang === 'sql' ? 'running' : 'compiling')
    : warnings ? 'Valid syntax - should run, with ' + warnings + ' warning' + (warnings > 1 ? 's' : '')
    : 'Valid syntax - the program should compile and run';
  return { syntaxOk: errors === 0, verdict: verdict, issues: issues };
}

var AI_MARKERS = [
  { re: /(#|\/\/)\s*(Example usage|Test the function|Driver code|Main function|Helper function|Edge case|Time complexity|Space complexity)/i, w: 9, why: 'Tutorial-style section comments (e.g. "Example usage", "Time complexity")' },
  { re: /O\((n|log n|n\^?2|1|n log n)\)/i, w: 6, why: 'Complexity annotations in comments' },
  { re: /"""[\s\S]*?(Args|Returns|Parameters|Raises):[\s\S]*?"""/, w: 10, why: 'Formal docstrings with Args/Returns sections' },
  { re: /\/\*\*[\s\S]*?@(param|return)/, w: 10, why: 'Javadoc/JSDoc blocks with @param/@return' },
  { re: /def \w+\([^)]*:\s*(int|str|float|list|List|dict|Optional)[^)]*\)\s*->/, w: 8, why: 'Full type hints on functions' },
  { re: /if __name__ == ["']__main__["']:/, w: 5, why: 'if __name__ == "__main__" guard' },
  { re: /(try:[\s\S]*?except (ValueError|Exception)|catch \((InputMismatchException|NumberFormatException|Exception) )/, w: 5, why: 'Defensive input validation blocks' },
  { re: /(\/\/|#) ?(Step \d|Initialize|Check if|Iterate (through|over)|Calculate|Return the|Function to|This (function|program|method))/i, w: 7, why: 'Narrating comments ("Initialize ...", "Iterate through ...")' },
  { re: /[\u2018\u2019\u201c\u201d\u2014\u2192\u2705\u274c]/, w: 8, why: 'Typographic characters (smart quotes, arrows, em dash) unusual in hand-typed code' },
  { re: /\b(result|current|temp|count|index|total|input_number|user_input|num_elements|is_valid|largest_element|smallest_number)_?\w*\b[\s\S]*\b(is_\w+|_\w+_\w+)\b/, w: 4, why: 'Very descriptive variable naming throughout' },
];

/**
 * Estimates how likely code was AI-generated / pasted (0-100) from style markers plus editor
 * telemetry { pastes, pastedChars, typedChars, keystrokes, activeMs, maxBurst }.
 */
export function estimateAiLikelihood(code, lang, telemetry) {
  code = String(code || '');
  var t = telemetry || {};
  var reasons = [];
  var score = 6;
  var len = Math.max(code.replace(/\s/g, '').length, 1);
  var styleScore = 0;
  for (var i = 0; i < AI_MARKERS.length; i++) if (AI_MARKERS[i].re.test(code)) { styleScore += AI_MARKERS[i].w; reasons.push(AI_MARKERS[i].why); }
  var ls = code.split('\n').filter(function (l) { return l.trim(); });
  var commentLines = ls.filter(function (l) { return /^\s*(#|\/\/|\/\*|\*|--)/.test(l) || /\s(#|\/\/) \w/.test(l); }).length;
  var ratio = ls.length ? commentLines / ls.length : 0;
  if (ls.length >= 6 && ratio > 0.3) { styleScore += 8; reasons.push('High comment density (' + Math.round(ratio * 100) + '% of lines)'); }
  var shortNames = (code.match(/\b(int|float|double|char|let|var)\s+[a-z]\b/g) || []).length + (code.match(/^\s*[a-z]\s*=/gm) || []).length;
  if (shortNames >= 3) { styleScore -= 6; reasons.push('Short hand-typed variable names (a, b, i, n) - typical of students'); }
  if (/\b(pritnf|retrun|mian|lenght|scnaf|pirnt)\b/.test(code)) { styleScore -= 8; reasons.push('Human typos present'); }
  score += clampNum(styleScore, -10, 38);

  var pasted = Number(t.pastedChars || 0);
  var pastedRatio = clampNum(pasted / len, 0, 1);
  if (pastedRatio >= 0.6) { score += 45; reasons.push(Math.round(pastedRatio * 100) + '% of the code was pasted in'); }
  else if (pastedRatio >= 0.3) { score += 26; reasons.push(Math.round(pastedRatio * 100) + '% of the code was pasted in'); }
  else if (pasted > 40) { score += 10; reasons.push('Some code was pasted (' + pasted + ' characters)'); }
  if (Number(t.maxBurst || 0) >= 120 && pastedRatio < 0.3) { score += 14; reasons.push('A large block (' + t.maxBurst + ' chars) appeared in a single edit'); }
  var mins = Number(t.activeMs || 0) / 60000;
  var typed = Number(t.typedChars || 0);
  if (mins > 0.2 && typed / mins > 450) { score += 10; reasons.push('Typing speed above ' + Math.round(typed / mins) + ' chars/min is unusually fast'); }
  if (Number(t.tabSwitches || 0) >= 3) { score += 6; reasons.push('Left the exam tab ' + t.tabSwitches + ' times while answering'); }
  if (Number(t.keystrokes || 0) > 0 && typed > 0 && pastedRatio < 0.1 && styleScore <= 0) { score -= 4; reasons.push('Typed steadily inside the editor'); }
  if (!reasons.length) reasons.push('No strong AI or copy-paste signals found');
  return { aiLikelihood: Math.round(clampNum(score, 1, 99)), aiReasons: reasons.slice(0, 6) };
}

var STOP = {};
('a an the of to in on for and or is are was were be been being it its this that these those with as by at from into than then so such can will would should could may might do does did has have had not no but if else when which who whom what where how why there their they them we you your our i me my he she his her also using use used very more most any each other some only own same both all about over under between through during before after above below up down out off again further once here just follow follows following means mean called known refers refer basically like etc').split(' ').forEach(function (w) { STOP[w] = true; });

var SYN = {
  fast: 'quick', quickly: 'quick', speedy: 'quick', big: 'large', huge: 'large', small: 'little', tiny: 'little',
  begin: 'start', starts: 'start', end: 'finish', ends: 'finish', remove: 'delete', erase: 'delete', insert: 'add', append: 'add', push: 'add',
  array: 'array', arrays: 'array', list: 'array', lists: 'array', func: 'function', method: 'function', procedure: 'function',
  loop: 'iterate', loops: 'iterate', iteration: 'iterate', iterates: 'iterate', repeat: 'iterate', repeats: 'iterate',
  memory: 'memory', ram: 'memory', storage: 'memory', heap: 'heap', stack: 'stack',
  error: 'error', bug: 'error', exception: 'error', mistake: 'error', compiler: 'compile', compiles: 'compile', compiled: 'compile',
  pointer: 'pointer', pointers: 'pointer', address: 'address', addresses: 'address', variable: 'variable', variables: 'variable', var: 'variable',
};

export function stem(w) {
  w = w.toLowerCase();
  if (SYN[w]) return SYN[w];
  if (w.length > 5) w = w.replace(/(ations?|ings?|ments?|ness|ities|ity|ies|edly|ed|ly|es|s)$/, function (m) { return m === 'ies' ? 'y' : ''; });
  else if (w.length > 3) w = w.replace(/s$/, '');
  return SYN[w] || w;
}

export function tokens(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9+#\s]/g, ' ').split(/\s+/).filter(function (w) { return w && !STOP[w] && w.length > 1; }).map(stem).filter(function (w) { return w && !STOP[w]; });
}

/** Splits a rubric / key-points field into individual points (one per line, bullet or ';'). */
export function splitKeyPoints(rubric, modelAnswer) {
  var src = String(rubric || '').trim();
  var pts = src.split(/\n|;|\u2022/).map(function (s) { return s.replace(/^\s*([-*\d.)]+\s*)/, '').trim(); }).filter(function (s) { return tokens(s).length > 0; });
  if (!pts.length && modelAnswer) pts = String(modelAnswer).split(/(?<=[.!?])\s+|\n/).map(function (s) { return s.trim(); }).filter(function (s) { return tokens(s).length >= 2; });
  return pts.slice(0, 20);
}

/**
 * Rubric / key-point coverage scorer for theory and viva answers.
 * Returns { correctness (0-100), covered[], missed[], feedback }.
 */
export function evaluateAnswer(answer, rubric, modelAnswer) {
  var ans = tokens(answer);
  var words = String(answer || '').trim().split(/\s+/).filter(Boolean).length;
  var bag = {};
  ans.forEach(function (w) { bag[w] = true; });
  var points = splitKeyPoints(rubric, modelAnswer);
  if (!words) return { correctness: 0, covered: [], missed: points, feedback: 'No answer was given.' };
  if (!points.length) {
    var c0 = clampNum(Math.round(words / 60 * 60), 10, 60);
    return { correctness: c0, covered: [], missed: [], feedback: 'No expected key points were set by the examiner, so this score reflects answer length only and should be reviewed.' };
  }
  var covered = [], missed = [], credit = 0;
  points.forEach(function (p) {
    var pt = tokens(p);
    var uniq = pt.filter(function (w, i) { return pt.indexOf(w) === i; });
    var hit = uniq.filter(function (w) { return bag[w] || (w.length > 4 && Object.keys(bag).some(function (b) { return b.length > 4 && (b.indexOf(w) === 0 || w.indexOf(b) === 0); })); }).length;
    var cov = uniq.length ? hit / uniq.length : 0;
    var need = uniq.length <= 2 ? 0.5 : 0.4;
    var c = clampNum(cov / Math.max(need, 0.01), 0, 1);
    if (cov >= need) covered.push(p); else missed.push(p);
    credit += cov >= need ? 1 : c * 0.6;
  });
  var pct = credit / points.length * 100;
  var expectedWords = Math.max(points.length * 6, 12);
  if (words < expectedWords * 0.4) pct *= 0.75;
  pct = Math.round(clampNum(pct, 0, 100));
  var fb = pct >= 85 ? 'Excellent - the answer covers the expected points clearly.'
    : pct >= 60 ? 'Good answer. To improve, also explain: ' + missed.slice(0, 3).join('; ') + '.'
    : pct >= 30 ? 'Partially correct. Key points missing: ' + missed.slice(0, 4).join('; ') + '.'
    : 'The answer misses most of the expected points. Revise: ' + missed.slice(0, 4).join('; ') + '.';
  return { correctness: pct, covered: covered, missed: missed, feedback: fb };
}

var CONCEPTS = {
  loop: /\b(for|while|do)\b|\.forEach\(|\bmap\(/, iterate: /\b(for|while|do)\b/, condition: /\b(if|switch|case|elif|when)\b|\?/,
  function: /\b(def|function|void|int|float|double|static)\s+\w+\s*\(|=>/, recursion: null, array: /\[|\blist\(|\bvector<|ArrayList|\barray\b/,
  input: /\b(scanf|cin|input\(|Scanner|readline|prompt\(|nextInt|gets|fgets)\b/, output: /\b(printf|cout|print\(|System\.out|console\.log|puts)\b/,
  pointer: /\*\w|->|&\w/, struct: /\bstruct\b|\bclass\b/, sort: /sort|swap|\btemp\b/i, swap: /swap|\btemp\b|\w+\s*,\s*\w+\s*=\s*\w+\s*,\s*\w+/, string: /\b(char\s*\w+\s*\[|string|String|str\(|strlen|len\()/,
  file: /\b(fopen|FILE|open\(|ifstream|ofstream|FileReader|BufferedReader)\b/, join: /\bjoin\b/i, group: /\bgroup\s+by\b/i, order: /\border\s+by\b/i, aggregate: /\b(count|sum|avg|max|min)\s*\(/i,
  where: /\bwhere\b/i, select: /\bselect\b/i, insert: /\binsert\b/i, update: /\bupdate\b/i, delete: /\bdelete\b/i, create: /\bcreate\b/i,
  queue: /queue|enqueue|dequeue|front|rear/i, stack: /stack|push|pop|top/i, link: /next|->|node/i, node: /node/i, tree: /left|right|root|node/i,
  matrix: /\]\s*\[|\[\s*\w+\s*\]\s*\[/, factorial: /fact|\*=|\bfactorial\b/i, prime: /prime|%\s*\w+\s*==\s*0/i, fibonacci: /fib|\w+\s*=\s*\w+\s*\+\s*\w+/i,
  palindrome: /palin|reverse|rev/i, reverse: /reverse|rev|\[::-1\]/i, sum: /sum|\+=/i, max: /max|>/i, min: /min|</i, count: /count|\+\+|\+=\s*1/i,
  multiply: /\*/, product: /\*/, add: /\+/, plus: /\+/, divide: /\/(?![\/*])/, modulo: /%/, remainder: /%/, increment: /\+\+|\+=/, decrement: /--|-=/,
  read: /\b(scanf|cin|input\(|Scanner|readline|nextInt|fgets|gets)\b/, scan: /\b(scanf|Scanner)\b/, print: /\b(printf|cout|print\(|System\.out|console\.log|puts)\b/, display: /\b(printf|cout|print\(|System\.out|console\.log|puts)\b/,
  compare: /==|<|>|\bstrcmp\b|equals\(/, return: /\breturn\b/, result: /=/, variable: /=/, initialize: /=\s*[\w'"[{(]/, initialise: /=\s*[\w'"[{(]/,
  binary: /binary|mid|low|high/i, search: /search|find|==/i, exception: /\b(try|catch|except|throw|raise)\b/, inheritance: /\bextends\b|\bclass\s+\w+\s*\(\w+\)|:\s*public\b/,
};

var CSTEM = null;
function conceptFor(w) {
  if (!CSTEM) { CSTEM = {}; Object.keys(CONCEPTS).forEach(function (k) { var st = stem(k); if (!CSTEM[st]) CSTEM[st] = CONCEPTS[k]; }); }
  return CONCEPTS[w] || CSTEM[w] || null;
}

function hasRecursion(code) {
  var fnRe = /\b(?:def|function|int|void|long|float|double|static\s+\w+|public\s+static\s+\w+)\s+(\w+)\s*\(/g, m;
  while ((m = fnRe.exec(code))) {
    var name = m[1];
    if (name === 'main' || name === 'if' || name === 'while' || name === 'for') continue;
    var rest = code.slice(m.index + m[0].length);
    var calls = rest.match(new RegExp('\\b' + name + '\\s*\\(', 'g'));
    if (calls && calls.length >= 1) return true;
  }
  return false;
}

/**
 * Grades a programming answer without compiling: syntax/run-readiness (40%) + logic coverage of the
 * examiner's expected-logic notes (60%). Returns the full analysis including AI likelihood.
 */
export function gradeCode(code, lang, rubric, maxMarks, telemetry, starterCode) {
  var syn = checkSyntax(code, lang);
  var ai = estimateAiLikelihood(code, lang, telemetry);
  var max = Number(maxMarks || 0);
  var clean = String(code || '').trim();
  var base = { syntaxOk: syn.syntaxOk, verdict: syn.verdict, issues: syn.issues, aiLikelihood: ai.aiLikelihood, aiReasons: ai.aiReasons };
  if (!clean || (starterCode && clean === String(starterCode).trim())) {
    return Object.assign(base, { marks: 0, maxMarks: max, correctness: 0, covered: [], missed: splitKeyPoints(rubric, ''), feedback: 'No working code was written.' });
  }
  var errors = syn.issues.filter(function (x) { return x.severity === 'error'; }).length;
  var warns = syn.issues.length - errors;
  var syntaxPart = errors === 0 ? (warns ? 0.85 : 1) : clampNum(0.6 - errors * 0.15, 0, 0.6);
  var points = splitKeyPoints(rubric, '');
  var covered = [], missed = [];
  var logicPart;
  var codeLow = clean.toLowerCase();
  var codeTok = {};
  tokens(clean.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ')).forEach(function (w) { codeTok[w] = true; });
  if (points.length) {
    var credit = 0;
    points.forEach(function (p) {
      var pt = tokens(p);
      var hits = 0, total = 0;
      pt.forEach(function (w) {
        total++;
        var re = conceptFor(w);
        if (w === 'recursion' || w === 'recursive' || w === 'recursiv') { if (hasRecursion(clean)) hits++; }
        else if (re && re.test(clean)) hits++;
        else if (codeTok[w] || codeLow.indexOf(w) >= 0) hits++;
      });
      var cov = total ? hits / total : 0;
      if (cov >= 0.5) { covered.push(p); credit += 1; } else { missed.push(p); credit += cov; }
    });
    logicPart = credit / points.length;
  } else {
    var structure = 0;
    if (CONCEPTS.output.test(clean)) structure += 0.35;
    if (CONCEPTS.condition.test(clean) || CONCEPTS.loop.test(clean)) structure += 0.35;
    if (clean.split('\n').length >= 5) structure += 0.3;
    if (lang === 'sql') structure = /\bselect|insert|update|create|delete\b/i.test(clean) ? 0.9 : 0.3;
    logicPart = clampNum(structure, 0, 1);
  }
  var pct = (syntaxPart * 0.4 + logicPart * 0.6) * 100;
  var marks = roundMarks(max * pct / 100, max);
  var fb = errors ? 'Fix the syntax errors listed above - as written the program would not ' + (lang === 'python' || lang === 'javascript' || lang === 'sql' ? 'run' : 'compile') + '.' : 'Syntax looks correct.';
  if (points.length) fb += missed.length ? ' Logic still missing: ' + missed.slice(0, 3).join('; ') + '.' : ' All the expected logic steps are present.';
  return Object.assign(base, { marks: marks, maxMarks: max, correctness: Math.round(pct), covered: covered, missed: missed, feedback: fb });
}

/** MCQ grading against the protected key. */
export function gradeMcq(selected, correct, maxMarks) {
  var ok = String(selected || '').trim().toUpperCase() === String(correct || '').trim().toUpperCase() && !!selected;
  return { correct: ok, marks: ok ? Number(maxMarks || 0) : 0, maxMarks: Number(maxMarks || 0), feedback: ok ? 'Correct answer.' : selected ? 'Incorrect answer.' : 'Not answered.' };
}

/** Theory / viva grading wrapper. */
export function gradeText(answer, rubric, modelAnswer, maxMarks) {
  var r = evaluateAnswer(answer, rubric, modelAnswer);
  var max = Number(maxMarks || 0);
  return { correctness: r.correctness, covered: r.covered, missed: r.missed, feedback: r.feedback, marks: roundMarks(max * r.correctness / 100, max), maxMarks: max };
}
