/** Estimates server-clock offset (ms) from the HTTP Date header, so the timer can't be cheated by changing the PC clock. */
let cached: Promise<number> | null = null;
export function serverOffset(): Promise<number> {
  if (!cached) {
    cached = (async () => {
      try {
        const t0 = Date.now();
        const r = await fetch(`${location.pathname}?t=${t0}`, { method: 'HEAD', cache: 'no-store' });
        const t1 = Date.now();
        const h = r.headers.get('date');
        if (!h) return 0;
        const server = new Date(h).getTime() + 500; // Date header has 1 s resolution
        const off = server - (t0 + t1) / 2;
        return Math.abs(off) < 1500 ? 0 : off;
      } catch { return 0; }
    })();
  }
  return cached;
}
