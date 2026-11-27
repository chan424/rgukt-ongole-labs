import { Alert, Box, Button, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import MicRoundedIcon from '@mui/icons-material/MicRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import { useEffect, useRef, useState } from 'react';
import { C } from '../theme';
import { fmtClock } from '../lib/examStatus';

export interface Recording { blob: Blob | null; transcript: string; durationSec: number }

interface SpeechRec {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function speechCtor(): (new () => SpeechRec) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function pickMime(): string {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  const MR = (window as unknown as { MediaRecorder?: { isTypeSupported(t: string): boolean } }).MediaRecorder;
  return types.find((t) => MR?.isTypeSupported?.(t)) || '';
}

/**
 * Viva recorder: MediaRecorder audio + live SpeechRecognition transcript (en-IN). If the browser has no
 * speech-to-text or the microphone is blocked, the student can type what they said, so nobody is blocked.
 */
export default function Recorder({ maxSeconds, value, onChange, disabled }: { maxSeconds: number; value: Recording; onChange: (r: Recording) => void; disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'recording' | 'done'>(value.blob || value.transcript ? 'done' : 'idle');
  const [elapsed, setElapsed] = useState(0);
  const [interim, setInterim] = useState('');
  const [err, setErr] = useState('');
  const [url, setUrl] = useState('');
  const mr = useRef<MediaRecorder | null>(null);
  const rec = useRef<SpeechRec | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const finalText = useRef(value.transcript);
  const tick = useRef<number | null>(null);
  const hasSpeech = !!speechCtor();
  const hasRecorder = typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia;

  useEffect(() => () => { if (tick.current) clearInterval(tick.current); rec.current?.abort(); mr.current?.stream.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => { if (value.blob) { const u = URL.createObjectURL(value.blob); setUrl(u); return () => URL.revokeObjectURL(u); } setUrl(''); }, [value.blob]);

  const stop = () => {
    if (tick.current) { clearInterval(tick.current); tick.current = null; }
    try { rec.current?.stop(); } catch { /* ignore */ }
    if (mr.current && mr.current.state !== 'inactive') mr.current.stop();
    else finish(null);
  };

  const finish = (blob: Blob | null) => {
    const dur = Math.round((Date.now() - started.current) / 1000);
    setState('done'); setInterim('');
    onChange({ blob, transcript: finalText.current.trim(), durationSec: dur });
  };

  const start = async () => {
    setErr(''); chunks.current = []; finalText.current = ''; setElapsed(0);
    started.current = Date.now();
    if (hasRecorder) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const mime = pickMime();
        const m = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
        m.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
        m.onstop = () => { stream.getTracks().forEach((t) => t.stop()); finish(new Blob(chunks.current, { type: m.mimeType || 'audio/webm' })); };
        m.start(1000);
        mr.current = m;
      } catch {
        setErr('Microphone access was blocked. Allow the microphone in the address bar, or type your answer below.');
        return;
      }
    }
    const Ctor = speechCtor();
    if (Ctor) {
      const r = new Ctor();
      r.lang = 'en-IN'; r.continuous = true; r.interimResults = true;
      r.onresult = (e) => {
        let inter = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText.current += res[0].transcript + ' ';
          else inter += res[0].transcript;
        }
        setInterim(inter);
        onChange({ blob: null, transcript: (finalText.current + inter).trim(), durationSec: Math.round((Date.now() - started.current) / 1000) });
      };
      r.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') setErr(`Speech-to-text stopped (${e.error}). Your audio is still recorded - you can correct the transcript below.`); };
      r.onend = () => { if (tick.current && rec.current === r) { try { r.start(); } catch { /* ignore */ } } };
      try { r.start(); rec.current = r; } catch { /* ignore */ }
    }
    setState('recording');
    tick.current = window.setInterval(() => {
      const s = Math.floor((Date.now() - started.current) / 1000);
      setElapsed(s);
      if (s >= maxSeconds) stop();
    }, 250);
  };

  const pct = Math.min(100, (elapsed / maxSeconds) * 100);

  return (
    <Box>
      {!hasSpeech && (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          This browser can't convert speech to text. Record your answer, then type a short summary of what you said in the box below (Chrome or Edge give live transcripts).
        </Alert>
      )}
      {err && <Alert severity="warning" sx={{ mb: 1.5 }}>{err}</Alert>}
      <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${state === 'recording' ? C.terracotta : C.stone}`, bgcolor: state === 'recording' ? C.terracottaTint : '#FBF9F5', transition: 'all .2s' }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
          {state !== 'recording' ? (
            <Button variant="contained" size="large" startIcon={state === 'done' ? <ReplayRoundedIcon /> : <MicRoundedIcon />} onClick={start} disabled={disabled}
              sx={{ borderRadius: 99, px: 3, bgcolor: C.terracotta, '&:hover': { bgcolor: '#9C3B26' } }}>
              {state === 'done' ? 'Record again' : 'Record answer'}
            </Button>
          ) : (
            <Button variant="contained" size="large" startIcon={<StopRoundedIcon />} onClick={stop} sx={{ borderRadius: 99, px: 3, bgcolor: C.ink, '&:hover': { bgcolor: '#000' } }}>
              Stop
            </Button>
          )}
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.75 }}>
              <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: state === 'recording' ? C.terracotta : C.inkSoft }}>
                {state === 'recording' ? '● Recording…' : state === 'done' ? 'Recording saved' : `Up to ${fmtClock(maxSeconds * 1000)} of speaking time`}
              </Typography>
              <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700, fontSize: '0.85rem' }}>{fmtClock(elapsed * 1000)} / {fmtClock(maxSeconds * 1000)}</Typography>
            </Stack>
            <LinearProgress variant="determinate" value={state === 'done' ? 100 : pct} sx={{ height: 6, borderRadius: 3, bgcolor: C.stone, '& .MuiLinearProgress-bar': { bgcolor: state === 'recording' ? C.terracotta : C.green } }} />
          </Box>
        </Stack>
        {url && <Box component="audio" controls src={url} sx={{ width: '100%', mt: 2, height: 36 }} />}
      </Box>
      <TextField
        label={hasSpeech ? 'Transcript (auto-generated - correct any mis-heard words)' : 'Type what you said'}
        multiline minRows={4} sx={{ mt: 2 }} disabled={disabled || state === 'recording'}
        value={value.transcript}
        onChange={(e) => { finalText.current = e.target.value; onChange({ ...value, transcript: e.target.value }); }}
        helperText={state === 'recording' && interim ? `Hearing: "${interim}"` : `${value.transcript.trim().split(/\s+/).filter(Boolean).length} words`}
      />
    </Box>
  );
}
