// Plays pictures rendered in Blender forwards and backwards. The browser only shows finished pictures, so the scene can
// be as detailed as it likes. Where the film rests, a sharper still takes over.
export interface Cut { dir: string; at: number[]; wide: boolean }
const NEAR = 10, AHEAD = 40, name = (n: number) => String(n).padStart(3, "0");

export function createFilm(canvas: HTMLCanvasElement, cuts: { wide: Cut; tall: Cut }, still: boolean) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  let cut = cuts.wide, W = 1, H = 1, ratio = 1, target = 0, cur = 0, last = 0, ready = false, drawn = "", rest = 0, way = 1, seen = 0, queue: string[] = [], busy = 0;
  const files = new Map<string, Promise<Blob>>(), done = new Map<string, Blob>(), shots = new Map<string, ImageBitmap | null>();

  function pump() {
    while (busy < 6 && queue.length) {
      const url = queue.shift()!; if (files.has(url)) continue;
      busy++;
      const p = fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob(); });
      files.set(url, p); p.then((b) => { done.set(url, b); }, () => { setTimeout(() => files.delete(url), 1500); }).finally(() => { busy--; pump(); });
    }
  }
  const frame = (i: number) => `${cut.dir}/${name(i)}.webp`, sharp = (u: number) => `${cut.dir}/s${u}.webp`;
  /** Where in the film moment u is, in pictures. */
  function index(u: number) {
    const a = cut.at; let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= u) lo = m; else hi = m; }
    return lo + Math.min(1, Math.max(0, (u - a[lo]) / (a[hi] - a[lo] || 1)));
  }
  function plan(i: number) {
    const n = cut.at.length, want: string[] = [], add = (k: number) => { if (k >= 0 && k < n && !files.has(frame(k))) want.push(frame(k)); };
    const s = sharp(Math.round(target)); if (!files.has(s)) want.push(s);
    if (!still) {
      add(i); for (let d = 4; d <= AHEAD; d += 4) { add(i + d * way); if (d <= 12) add(i - d * way); }
      for (let d = 1; d <= AHEAD; d++) { add(i + d * way); if (d <= AHEAD / 2) add(i - d * way); }
    }
    queue = want; pump();
  }
  function unpack(url: string) {
    const b = done.get(url); if (!b || shots.has(url)) return;
    shots.set(url, null);
    createImageBitmap(b).then((m) => { if (shots.has(url)) shots.set(url, m); else m.close(); }, () => shots.delete(url));
  }
  const drop = (keep: Set<string>) => shots.forEach((m, url) => { if (m && !keep.has(url)) { m.close(); shots.delete(url); } });
  /** The film covers the page: how large it is drawn, and how much hangs over on the left and top. */
  const fit = () => { const shape = cut.wide ? 16 / 9 : 9 / 19, w = Math.max(W, H * shape), h = w / shape; return { x: (W - w) / 2, y: (H - h) / 2, w, h }; };
  function paint(m: ImageBitmap, alpha: number) { const f = fit(); ctx.globalAlpha = alpha; ctx.drawImage(m, f.x * ratio, f.y * ratio, f.w * ratio, f.h * ratio); }

  return {
    fit,
    get wide() { return cut.wide; }, get ready() { return ready; }, get u() { return cur; },
    /** The moment the picture on screen was taken at: what is drawn over it has to use this one. */
    get seen() { return seen; },
    to(u: number) { if (u !== target) { way = u > target ? 1 : -1; target = u; } },
    jump(u: number) { target = cur = u; },
    resize() {
      W = canvas.clientWidth; H = canvas.clientHeight; ratio = Math.min(devicePixelRatio || 1, 2, Math.max(1, 2400 / W)); // the stills are 2400 wide
      canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); ctx.imageSmoothingQuality = "high";
      const now = W / H < 0.85 ? cuts.tall : cuts.wide;
      if (now !== cut) { cut = now; drop(new Set()); }
      drawn = "";
    },
    tick(ms: number) {
      const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms;
      if (still) cur = target = Math.round(target); else { cur += (target - cur) * (1 - Math.exp(-6 * dt)); if (Math.abs(target - cur) < 0.0015) cur = target; }
      const moving = cur !== target, f = index(cur), i = Math.floor(f), t = f - i, near = Math.round(cur), calm = !moving && Math.abs(cur - near) < 0.035;
      rest = still ? 1 : calm ? Math.min(1, rest + dt * 4) : Math.max(0, rest - dt * 7);
      plan(Math.round(f));
      const keep = new Set<string>([sharp(near)]);
      if (Math.abs(cur - near) < 0.2) unpack(sharp(near));
      if (!still) for (let d = -NEAR; d <= NEAR; d++) { const url = frame(i + d); keep.add(url); if (d * way > -4 && d * way < 7) unpack(url); }
      // The nearest picture that has arrived.
      let a: ImageBitmap | null | undefined, from = i;
      for (let d = 0; d <= NEAR && !a; d++) for (const k of [i - d, i + d]) if ((a = shots.get(frame(k)))) { from = k; break; }
      const next = from === i && t > 0.02 ? shots.get(frame(i + 1)) : null, blend = moving && next, turn = !moving && next && t > 0.5;
      const s = shots.get(sharp(near)), off = Math.abs(from - f) > 1, show = s && (rest > 0 || (!a && !ready)) ? (a && !off ? rest : 1) : 0; // never fade over a picture from elsewhere
      const key = `${from}|${blend ? t.toFixed(2) : Boolean(turn)}|${show.toFixed(2)}|${near}|${canvas.width}x${canvas.height}|${cut.dir}`;
      if ((!a && !show) || key === drawn) return;
      if (show < 1) { paint((turn ? next : a)!, 1); if (blend) paint(next, t); }
      if (show) paint(s!, show);
      const at = cut.at; seen = show > 0.5 ? near : blend ? at[i] + (at[i + 1] - at[i]) * t : at[turn ? i + 1 : from];
      drawn = key; drop(keep); ready = true;
    },
  };
}
