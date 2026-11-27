import { Box, Chip, Stack, Typography, type SxProps } from '@mui/material';
import type { ReactNode } from 'react';
import { C, FONT_DISPLAY, FONT_MONO } from '../theme';
import type { LiveState } from '../lib/types';
import { STATE_LABEL } from '../lib/examStatus';

export function Logo({ size = 34, withText = true, light = false }: { size?: number; withText?: boolean; light?: boolean }) {
  return (
    <Stack direction="row" spacing={1.25} alignItems="center">
      <Box component="img" src="./logo.svg" alt="" sx={{ width: size, height: size, display: 'block' }} />
      {withText && (
        <Box sx={{ lineHeight: 1 }}>
          <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: size * 0.56, color: light ? '#fff' : C.ink, lineHeight: 1.05, letterSpacing: '-0.01em' }}>
            RGUKT Ongole Labs
          </Typography>
          <Typography sx={{ fontSize: size * 0.3, letterSpacing: '0.14em', textTransform: 'uppercase', color: light ? 'rgba(255,255,255,.75)' : C.inkMuted, fontWeight: 700, mt: 0.3 }}>
            CSE · Lab exams &amp; viva
          </Typography>
        </Box>
      )}
    </Stack>
  );
}

const STATE_STYLE: Record<LiveState, { bg: string; fg: string; dot: string }> = {
  live: { bg: C.greenTint, fg: C.green, dot: C.green },
  scheduled: { bg: C.amberTint, fg: C.amberInk, dot: C.amber },
  closed: { bg: C.closedTint, fg: C.inkSoft, dot: C.inkMuted },
  draft: { bg: C.slateTint, fg: C.slate, dot: C.slate },
};

export function StatusChip({ state, size = 'small' }: { state: LiveState; size?: 'small' | 'medium' }) {
  const s = STATE_STYLE[state];
  return (
    <Chip
      size={size}
      label={
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: s.dot, ...(state === 'live' ? { boxShadow: `0 0 0 3px ${s.dot}33`, animation: 'pulse 1.8s ease-in-out infinite' } : {}) }} />
          <span>{STATE_LABEL[state]}</span>
        </Stack>
      }
      sx={{ bgcolor: s.bg, color: s.fg, '@keyframes pulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.45 } } }}
    />
  );
}

export function SectionTitle({ eyebrow, title, action, sub }: { eyebrow?: string; title: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'flex-end' }} justifyContent="space-between" spacing={1.5} sx={{ mb: 2.5 }}>
      <Box>
        {eyebrow && <Typography variant="overline" sx={{ color: C.accent, fontSize: '0.7rem' }}>{eyebrow}</Typography>}
        <Typography variant="h4" sx={{ fontSize: { xs: '1.6rem', md: '2rem' }, lineHeight: 1.15 }}>{title}</Typography>
        {sub && <Typography sx={{ color: C.inkSoft, mt: 0.75, maxWidth: 720 }}>{sub}</Typography>}
      </Box>
      {action}
    </Stack>
  );
}

export function Stat({ label, value, hint, accent = C.blue }: { label: string; value: ReactNode; hint?: ReactNode; accent?: string }) {
  return (
    <Box sx={{ p: 2, border: `1px solid ${C.hairline}`, borderRadius: 3, bgcolor: '#fff', position: 'relative', overflow: 'hidden' }}>
      <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, bgcolor: accent }} />
      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.inkMuted }}>{label}</Typography>
      <Typography sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.9rem', fontWeight: 600, lineHeight: 1.2, mt: 0.5 }}>{value}</Typography>
      {hint && <Typography sx={{ fontSize: '0.8rem', color: C.inkSoft, mt: 0.25 }}>{hint}</Typography>}
    </Box>
  );
}

/** Semi-circular gauge for AI-likelihood / correctness. */
export function Gauge({ value, label, invert = false, size = 128 }: { value: number; label: string; invert?: boolean; size?: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const good = invert ? v < 35 : v >= 70;
  const mid = invert ? v < 65 : v >= 40;
  const color = good ? C.green : mid ? C.amber : C.red;
  const r = 44, cx = 50, cy = 52, len = Math.PI * r;
  return (
    <Box sx={{ width: size, textAlign: 'center' }}>
      <svg viewBox="0 0 100 60" width={size} height={size * 0.6} aria-label={`${label}: ${v}%`}>
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={C.hairline} strokeWidth="8" strokeLinecap="round" />
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${(len * v) / 100} ${len}`} style={{ transition: 'stroke-dasharray .8s cubic-bezier(.2,.8,.2,1)' }} />
        <text x="50" y="48" textAnchor="middle" fontFamily={FONT_DISPLAY} fontWeight="600" fontSize="20" fill={C.ink}>{v}%</text>
      </svg>
      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: C.inkSoft, textTransform: 'uppercase', letterSpacing: '0.06em', mt: -0.5 }}>{label}</Typography>
    </Box>
  );
}

export function EngineBadge({ engine }: { engine: 'ai' | 'builtin' | 'manual' | 'pending' }) {
  const map = {
    ai: { label: 'Evaluated by AI backend', bg: C.blueTint, fg: C.blue },
    builtin: { label: 'Built-in analyzer', bg: C.slateTint, fg: C.slate },
    manual: { label: 'Reviewed by exam admin', bg: C.accentTint, fg: C.accentInk },
    pending: { label: 'Awaiting grading', bg: C.amberTint, fg: C.amberInk },
  }[engine];
  return <Chip size="small" label={map.label} sx={{ bgcolor: map.bg, color: map.fg, height: 22, fontSize: '0.7rem' }} />;
}

export function Mono({ children, sx }: { children: ReactNode; sx?: SxProps }) {
  return <Box component="span" sx={{ fontFamily: FONT_MONO, fontSize: '0.85em', ...sx }}>{children}</Box>;
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <Box sx={{ textAlign: 'center', py: 7, px: 3, border: `1px dashed ${C.hairlineStrong}`, borderRadius: 4, bgcolor: 'rgba(255,255,255,.55)' }}>
      {icon && <Box sx={{ color: C.accent, mb: 1.5, '& svg': { fontSize: 40 } }}>{icon}</Box>}
      <Typography variant="h5" sx={{ fontSize: '1.35rem' }}>{title}</Typography>
      {body && <Typography sx={{ color: C.inkSoft, mt: 1, maxWidth: 520, mx: 'auto' }}>{body}</Typography>}
      {action && <Box sx={{ mt: 2.5 }}>{action}</Box>}
    </Box>
  );
}
