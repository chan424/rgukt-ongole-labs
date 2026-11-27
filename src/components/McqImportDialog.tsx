import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import { useRef, useState } from 'react';
import { downloadMcqTemplate, parseMcqWorkbook, type McqParseResult } from '../lib/mcqExcel';
import { C, FONT_DISPLAY } from '../theme';

export default function McqImportDialog({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (r: McqParseResult['items']) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [res, setRes] = useState<McqParseResult | null>(null);
  const [file, setFile] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pick = async (f?: File) => {
    if (!f) return;
    setErr(''); setFile(f.name);
    try { setRes(parseMcqWorkbook(await f.arrayBuffer())); } catch (e) { setErr(`Could not read the file: ${(e as Error).message}`); setRes(null); }
    if (input.current) input.current.value = '';
  };
  const close = () => { setRes(null); setFile(''); setErr(''); onClose(); };

  return (
    <Dialog open={open} onClose={close} maxWidth="lg" fullWidth>
      <DialogTitle sx={{ fontFamily: FONT_DISPLAY, fontSize: '1.5rem' }}>Import MCQs from Excel</DialogTitle>
      <DialogContent dividers>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
          <Button variant="outlined" startIcon={<DownloadRoundedIcon />} onClick={downloadMcqTemplate}>Download Excel template</Button>
          <input ref={input} type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => pick(e.target.files?.[0])} />
          <Button variant="contained" startIcon={<UploadFileRoundedIcon />} onClick={() => input.current?.click()}>Choose .xlsx / .csv file</Button>
          {file && <Typography sx={{ alignSelf: 'center', color: C.inkSoft, fontSize: '0.9rem' }}>{file}</Typography>}
        </Stack>
        <Typography sx={{ fontSize: '0.88rem', color: C.inkSoft, mb: 2 }}>
          Columns: <b>Question, Option A, Option B, Option C, Option D, Correct Answer, Marks, Explanation</b>. Correct Answer is A–D (or the exact option text). Options C/D are optional. Blank marks = 1.
          Answers and explanations are stored privately — students never see them.
        </Typography>
        {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
        {res && (
          <>
            <Stack direction="row" spacing={1.5} sx={{ mb: 1.5 }}>
              <Alert severity="success" sx={{ flex: 1 }}>{res.items.length} valid question{res.items.length === 1 ? '' : 's'} ready · {res.items.reduce((s, i) => s + i.marks, 0)} marks</Alert>
              {res.errors.length > 0 && <Alert severity="warning" sx={{ flex: 1 }}>{res.errors.length} row{res.errors.length === 1 ? '' : 's'} will be skipped — fix and re-upload, or import the valid ones.</Alert>}
            </Stack>
            {res.errors.length > 0 && (
              <Box sx={{ mb: 2, p: 1.5, borderRadius: 2, bgcolor: C.terracottaTint }}>
                {res.errors.slice(0, 30).map((e) => <Typography key={e.row + e.message} sx={{ fontSize: '0.85rem' }}><b>Row {e.row}:</b> {e.message}</Typography>)}
              </Box>
            )}
            <TableContainer sx={{ maxHeight: 380, border: `1px solid ${C.stone}`, borderRadius: 2 }}>
              <Table size="small" stickyHeader>
                <TableHead><TableRow><TableCell>Row</TableCell><TableCell>Question</TableCell><TableCell>Options</TableCell><TableCell>Answer</TableCell><TableCell>Marks</TableCell></TableRow></TableHead>
                <TableBody>
                  {res.items.map((i) => (
                    <TableRow key={i.row}>
                      <TableCell>{i.row}</TableCell>
                      <TableCell sx={{ maxWidth: 420 }}>{i.prompt}</TableCell>
                      <TableCell sx={{ fontSize: '0.8rem', color: C.inkSoft }}>{i.options.map((o, k) => `${'ABCD'[k]}. ${o}`).join('  ·  ')}</TableCell>
                      <TableCell sx={{ fontWeight: 800, color: C.green }}>{i.correct}</TableCell>
                      <TableCell>{i.marks}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={close}>Cancel</Button>
        <Button variant="contained" disabled={!res?.items.length || busy} onClick={async () => { setBusy(true); try { await onImport(res!.items); close(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }}>
          {busy ? 'Importing…' : `Import ${res?.items.length || 0} MCQs`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
