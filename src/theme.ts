import { alpha, createTheme } from '@mui/material/styles';

/** Apple / Google product palette: light-gray canvas, white cards, hairlines, one crisp blue. */
export const C = {
  canvas: '#F5F5F7',
  card: '#FFFFFF',
  surfaceAlt: '#F9F9FB',
  closedTint: '#F1F3F4',
  hairline: '#E5E5EA',
  hairlineStrong: '#DADCE0',
  blue: '#0071E3',
  blueDeep: '#005BB5',
  blueTint: '#E8F0FE',
  accent: '#1A73E8',
  accentDeep: '#1557B0',
  accentTint: '#E8F0FE',
  accentInk: '#1557B0',
  ink: '#1D1D1F',
  inkSoft: '#5F6368',
  inkMuted: '#6E6E73',
  green: '#1E8E3E',
  greenTint: '#E6F4EA',
  amber: '#F9AB00',
  amberDeep: '#E37400',
  amberTint: '#FEF7E0',
  amberInk: '#B06000',
  red: '#D93025',
  redDeep: '#B3261E',
  redTint: '#FCE8E6',
  purple: '#7B1FA2',
  purpleTint: '#F3E8FD',
  slate: '#5F6368',
  slateTint: '#F1F3F4',
  code: '#1D1D1F',
  codeHeader: '#161618',
  codeLine: '#2C2C2E',
  codeText: '#F5F5F7',
};

const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Plus Jakarta Sans", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
/** Headings use the same clean sans-serif (no serif display face). */
export const FONT_DISPLAY = SANS;
export const FONT_UI = SANS;
export const FONT_MONO = '"JetBrains Mono", ui-monospace, "SF Mono", "SFMono-Regular", Menlo, Consolas, monospace';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: C.blue, dark: C.blueDeep, light: '#2E8AF0', contrastText: '#FFFFFF' },
    secondary: { main: C.accent, dark: C.accentDeep, contrastText: '#FFFFFF' },
    success: { main: C.green },
    warning: { main: C.amberDeep },
    error: { main: C.red },
    info: { main: C.accent },
    background: { default: C.canvas, paper: C.card },
    text: { primary: C.ink, secondary: C.inkSoft },
    divider: C.hairline,
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: FONT_UI,
    h1: { fontWeight: 700, letterSpacing: '-0.035em' },
    h2: { fontWeight: 700, letterSpacing: '-0.03em' },
    h3: { fontWeight: 700, letterSpacing: '-0.025em' },
    h4: { fontWeight: 700, letterSpacing: '-0.02em' },
    h5: { fontWeight: 600, letterSpacing: '-0.015em' },
    h6: { fontWeight: 600, fontSize: '1rem', letterSpacing: '-0.01em' },
    subtitle2: { fontWeight: 600, letterSpacing: '0' },
    overline: { fontWeight: 600, letterSpacing: '0.08em' },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: '-0.005em' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: C.canvas, WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' },
        '::selection': { background: alpha(C.blue, 0.2) },
        code: { fontFamily: FONT_MONO },
      },
    },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' }, outlined: { borderColor: C.hairline } } },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderColor: C.hairline, borderRadius: 18, boxShadow: '0 1px 2px rgba(0,0,0,.04), 0 4px 16px -8px rgba(0,0,0,.08)' } },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 980, paddingInline: 18 },
        containedPrimary: { '&:hover': { backgroundColor: C.blueDeep } },
        outlined: { borderColor: C.hairlineStrong, '&:hover': { borderColor: C.blue, background: C.blueTint } },
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, borderRadius: 8 } } },
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          background: '#FFFFFF', borderRadius: 10,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: C.hairlineStrong },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: C.inkMuted },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.15)}` },
        },
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 20, border: `1px solid ${C.hairline}`, boxShadow: '0 24px 64px -24px rgba(0,0,0,.25)' } } },
    MuiTableCell: { styleOverrides: { root: { borderColor: C.hairline }, head: { fontWeight: 600, color: C.inkSoft, background: C.surfaceAlt, fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.04em' } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 44 } } },
    MuiTooltip: { styleOverrides: { tooltip: { background: 'rgba(29,29,31,.92)', fontSize: '0.75rem', borderRadius: 8 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 12 } } },
  },
});

/** Question-type badges: blue MCQ, graphite code, amber theory, soft-purple viva. */
export const TYPE_CHIP: Record<'mcq' | 'code' | 'theory' | 'viva', { bg: string; fg: string }> = {
  mcq: { bg: C.blueTint, fg: C.accentInk },
  code: { bg: C.closedTint, fg: C.ink },
  theory: { bg: C.amberTint, fg: C.amberInk },
  viva: { bg: C.purpleTint, fg: C.purple },
};
