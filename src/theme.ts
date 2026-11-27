import { alpha, createTheme } from '@mui/material/styles';

export const C = {
  paper: '#F7F4EE',
  card: '#FFFFFF',
  stone: '#E5DFD3',
  stoneDark: '#CFC6B5',
  maroon: '#7A1F2B',
  maroonDeep: '#5E1620',
  maroonTint: '#F3E7E4',
  ochre: '#B87D2B',
  ochreTint: '#F6EBD8',
  ink: '#1F1B18',
  inkSoft: '#5A524A',
  inkMuted: '#8A8177',
  green: '#3F7A4E',
  greenTint: '#E6F0E5',
  amber: '#B7791F',
  amberTint: '#FAF0DC',
  terracotta: '#B4482F',
  terracottaTint: '#F7E4DD',
  slate: '#4D5B6A',
  slateTint: '#E7EBEE',
  code: '#1E1B19',
  codeLine: '#2A2623',
  codeText: '#EDE6DA',
};

export const FONT_DISPLAY = '"Newsreader", "Iowan Old Style", Georgia, serif';
export const FONT_UI = '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: C.maroon, dark: C.maroonDeep, light: '#9A3442', contrastText: '#FFFFFF' },
    secondary: { main: C.ochre, contrastText: '#FFFFFF' },
    success: { main: C.green },
    warning: { main: C.amber },
    error: { main: C.terracotta },
    info: { main: C.slate },
    background: { default: C.paper, paper: C.card },
    text: { primary: C.ink, secondary: C.inkSoft },
    divider: C.stone,
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: FONT_UI,
    h1: { fontFamily: FONT_DISPLAY, fontWeight: 600, letterSpacing: '-0.02em' },
    h2: { fontFamily: FONT_DISPLAY, fontWeight: 600, letterSpacing: '-0.015em' },
    h3: { fontFamily: FONT_DISPLAY, fontWeight: 600, letterSpacing: '-0.01em' },
    h4: { fontFamily: FONT_DISPLAY, fontWeight: 600 },
    h5: { fontFamily: FONT_DISPLAY, fontWeight: 600 },
    h6: { fontFamily: FONT_UI, fontWeight: 700, fontSize: '1rem' },
    subtitle2: { fontWeight: 700, letterSpacing: '0.02em' },
    overline: { fontWeight: 700, letterSpacing: '0.12em' },
    button: { textTransform: 'none', fontWeight: 700, letterSpacing: '0.01em' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: C.paper, WebkitFontSmoothing: 'antialiased' },
        '::selection': { background: alpha(C.ochre, 0.3) },
        code: { fontFamily: FONT_MONO },
      },
    },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' }, outlined: { borderColor: C.stone } } },
    MuiCard: { defaultProps: { variant: 'outlined' }, styleOverrides: { root: { borderColor: C.stone, borderRadius: 14 } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 9, paddingInline: 16 },
        outlined: { borderColor: C.stoneDark, '&:hover': { borderColor: C.maroon, background: C.maroonTint } },
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, borderRadius: 7 } } },
    MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { background: '#FFFFFF', '& .MuiOutlinedInput-notchedOutline': { borderColor: C.stoneDark }, '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: C.inkMuted } },
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16, border: `1px solid ${C.stone}` } } },
    MuiTableCell: { styleOverrides: { root: { borderColor: C.stone }, head: { fontWeight: 700, color: C.inkSoft, background: '#FBF9F5', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 700, minHeight: 44 } } },
    MuiTooltip: { styleOverrides: { tooltip: { background: C.ink, fontSize: '0.75rem' } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 10 } } },
  },
});
