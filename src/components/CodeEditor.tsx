import { Box, Stack, Typography } from '@mui/material';
import { useEffect, useMemo, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { C, FONT_MONO } from '../theme';
import type { Telemetry } from '../lib/types';

interface Props {
  value: string;
  onChange: (v: string) => void;
  language: string;
  telemetry?: React.MutableRefObject<Telemetry>;
  readOnly?: boolean;
  minRows?: number;
  onPaste?: () => void;
  ariaLabel?: string;
}

/**
 * Lightweight editorial code editor (textarea + gutter). Tracks paste events, pasted characters,
 * typed characters, keystrokes, active time and the largest single insert for the AI-likelihood
 * analyzer. Tab inserts four spaces; Enter keeps indentation.
 */
export default function CodeEditor({ value, onChange, language, telemetry, readOnly, minRows = 14, onPaste, ariaLabel }: Props) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const focusAt = useRef<number | null>(null);
  const lastLen = useRef(value.length);
  const pasting = useRef(false);
  const lineCount = Math.max(minRows, value.split('\n').length);
  const nums = useMemo(() => Array.from({ length: lineCount }, (_, i) => i + 1).join('\n'), [lineCount]);

  useEffect(() => { lastLen.current = value.length; }, [value]);

  const track = (fn: (t: Telemetry) => void) => { if (telemetry) fn(telemetry.current); };

  const setVal = (next: string, caret?: number) => {
    const delta = next.length - lastLen.current;
    if (delta > 0) {
      track((t) => {
        if (pasting.current) t.pastedChars += delta; else t.typedChars += delta;
        if (!pasting.current && delta > t.maxBurst) t.maxBurst = delta;
      });
    }
    pasting.current = false;
    lastLen.current = next.length;
    onChange(next);
    if (caret !== undefined) requestAnimationFrame(() => { if (ta.current) { ta.current.selectionStart = ta.current.selectionEnd = caret; } });
  };

  /** Inserts text at the caret natively (keeps caret position + undo history, fires onChange). */
  const insert = (el: HTMLTextAreaElement, text: string) => {
    el.focus();
    if (!document.execCommand('insertText', false, text)) {
      const { selectionStart: s, selectionEnd: en } = el;
      setVal(el.value.slice(0, s) + text + el.value.slice(en), s + text.length);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    track((t) => { t.keystrokes++; });
    if (readOnly) return;
    const el = e.currentTarget;
    const s = el.selectionStart;
    const v = el.value;
    if (e.key === 'Tab') {
      e.preventDefault();
      insert(el, '    ');
    } else if (e.key === 'Enter') {
      const lineStart = v.lastIndexOf('\n', s - 1) + 1;
      const indent = /^[ \t]*/.exec(v.slice(lineStart, s))?.[0] || '';
      const extra = /[{:(\[]\s*$/.test(v.slice(lineStart, s)) ? '    ' : '';
      if (indent || extra) { e.preventDefault(); insert(el, '\n' + indent + extra); }
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    pasting.current = true;
    const len = e.clipboardData.getData('text').length;
    track((t) => { t.pastes++; if (len > t.maxBurst) t.maxBurst = len; });
    onPaste?.();
  };

  return (
    <Box sx={{ borderRadius: 2.5, overflow: 'hidden', border: `1px solid ${C.codeLine}`, bgcolor: C.code, boxShadow: '0 1px 0 rgba(0,0,0,.04), 0 10px 30px -18px rgba(0,0,0,.35)' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 1.75, py: 0.9, borderBottom: `1px solid ${C.codeLine}`, bgcolor: C.codeHeader }}>
        <Stack direction="row" spacing={0.75}>
          {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => <Box key={c} sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: c, opacity: 0.85 }} />)}
        </Stack>
        <Typography sx={{ fontFamily: FONT_MONO, fontSize: '0.72rem', color: '#8E8E93', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{language}</Typography>
      </Stack>
      <Box sx={{ display: 'flex', maxHeight: 520, overflow: 'auto' }} onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = (e.target as HTMLElement).scrollTop; }}>
        <Box ref={gutter} aria-hidden sx={{ py: 1.5, pl: 1.5, pr: 1.25, color: '#6E6E73', fontFamily: FONT_MONO, fontSize: 13.5, lineHeight: '21px', whiteSpace: 'pre', textAlign: 'right', userSelect: 'none', borderRight: `1px solid ${C.codeLine}`, minWidth: 44 }}>{nums}</Box>
        <Box
          component="textarea"
          ref={ta}
          aria-label={ariaLabel || 'Code editor'}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          readOnly={readOnly}
          value={value}
          rows={lineCount}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setVal(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={handlePaste}
          onFocus={() => { focusAt.current = Date.now(); }}
          onBlur={() => { if (focusAt.current) { const d = Date.now() - focusAt.current; track((t) => { t.activeMs += d; }); focusAt.current = null; } }}
          sx={{
            flex: 1, resize: 'none', border: 0, outline: 0, bgcolor: 'transparent', color: C.codeText, caretColor: '#0A84FF',
            fontFamily: FONT_MONO, fontSize: 13.5, lineHeight: '21px', py: 1.5, px: 1.75, whiteSpace: 'pre', overflow: 'hidden', tabSize: 4,
            '&::selection': { bgcolor: 'rgba(10,132,255,.4)' },
          }}
        />
      </Box>
    </Box>
  );
}
