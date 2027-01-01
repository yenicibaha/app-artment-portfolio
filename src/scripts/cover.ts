import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SRGBColorSpace } from "three";

/** What hangs in the windows. `glass` turns from black to clear; the others fold, swing or roll. */
export const COLORS: Record<string, string> = { glass: "#05070c", leaded: "#93633b", shutters: "#2f7257", screens: "#d8a768", blinds: "#e6dfcf", curtains: "#a5303a" };
export interface Cover { root: Group; hits: Mesh[]; set(open: number): void }
interface Options { color?: string; /** A window in a hole of the wall: nothing may swing outwards. */ sunk?: boolean; seed?: number }

const SHADE = `varying vec2 u; varying vec3 n; void main(){ u = uv; n = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`;

/** A cover for a window of `w` by `h`, its middle at the group's own place, facing +z. `set(0)` closes it. */
export function createCover(kind: string, w: number, h: number, { color, sunk = false, seed = 0 }: Options = {}): Cover {
  const root = new Group(), tone = new Color(color ?? COLORS[kind] ?? COLORS.glass), lap = 0.01 * w, hits: Mesh[] = [];
  const shader = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, more = {}) => new ShaderMaterial({ uniforms: { tone: { value: tone }, size: { value: [w, h] }, ...uniforms }, vertexShader: SHADE, fragmentShader: `uniform vec3 tone; uniform vec2 size; varying vec2 u; varying vec3 n; ${fragmentShader}`, side: DoubleSide, ...more });
  const plane = (m: ShaderMaterial | MeshBasicMaterial, width = w, x = 0) => { const o = new Mesh(new PlaneGeometry(width, h).translate(x, 0, 0), m); hits.push(o); return o; };
  const halves = (m: ShaderMaterial | MeshBasicMaterial) => [-1, 1].map((s) => { const o = plane(m, w / 2, w / 4), hinge = new Group(); hinge.position.x = (s * w) / 2; hinge.scale.x = -s; hinge.add(o); root.add(hinge); return { s, hinge }; });

  if (kind === "shutters" || kind === "leaded") {
    const art = new MeshBasicMaterial({ map: kind === "shutters" ? louvres(w / 2, h, tone) : lead(w / 2, h, tone), side: DoubleSide, toneMapped: false, transparent: kind === "leaded", depthWrite: kind !== "leaded" });
    const wings = halves(art); if (kind === "leaded") hits.forEach((o) => (o.renderOrder = 2));
    const far = kind === "shutters" ? 2.72 : 2.12;
    return { root, hits, set(o) { for (const { s, hinge } of wings) hinge.rotation.y = s * (sunk ? -1.5 : far) * o; } };
  }
  if (kind === "screens") {
    const wings = halves(new MeshBasicMaterial({ map: lattice(w / 2, h, tone), side: DoubleSide, toneMapped: false }));
    return { root, hits, set(o) { for (const { s, hinge } of wings) hinge.scale.x = -s * (1 - 0.93 * o); } };
  }
  if (kind === "curtains") {
    const open = { value: 0 }, cloth = shader(`uniform float open; void main(){ float k = mix(7., 9., open), x = u.x*k + .25*sin(u.y*3.); float f = .5 + .5*cos(x*6.2832); vec3 c = tone*(.34 + .66*f)*(.72 + .28*u.y); c += tone*.18*pow(f, 6.);
      c *= 1. - .35*smoothstep(.06, .0, u.y); gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`, { open }), wings = halves(cloth);
    return { root, hits, set(o) { open.value = o; for (const { s, hinge } of wings) hinge.scale.x = -s * (1 - 0.9 * o) * (1 + lap); } };
  }
  if (kind === "blinds") {
    const open = { value: 0 }, slats = shader(`uniform float open; void main(){ float top = 1. - u.y, up = max(0., open*1.3 - .3), turn = smoothstep(0., .45, open), end = 1. - up*.93; if (top > end) discard;
      float n = max(12., floor(size.y/.13 + .5)), pack = mix(1., 4., smoothstep(.8, 1., top/end)*step(.01, up)), y = fract(top*n*pack), gap = mix(.04, .62, turn*(1. - up)); if (y > 1. - gap && top < end - .02) discard;
      vec3 c = tone*(.95 - .45*y/(1. - gap)); float cord = min(abs(u.x - .18), abs(u.x - .82))*size.x; c *= .6 + .4*smoothstep(.01, .025, cord); if (top > end - .018) c = tone*.55;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`, { open }); root.add(plane(slats));
    return { root, hits, set(o) { open.value = o; } };
  }
  const open = { value: 0 }, black = shader(`uniform float open, seed; float hash(float v){ return fract(sin(v*12.9898)*43758.5453); } void main(){ float n = max(3., floor(size.x/1.1 + .5)), i = floor(u.x*n); float o = smoothstep(0., 1., open*1.85 - abs(i - (n - 1.)*.5)/n*1.7);
      vec3 c = tone + vec3(.018,.026,.055)*smoothstep(.2, 1., u.y + .3*hash(i + seed)); gl_FragColor = vec4(c, mix(.97, 0., o));
      #include <colorspace_fragment>
    }`, { open, seed: { value: seed } }, { transparent: true, depthWrite: false }); const pane = plane(black); pane.renderOrder = 2; root.add(pane);
  return { root, hits, set(o) { open.value = o; } };
}

// ---- drawn leaves, about 160 pixels to the metre on a small window
function draw(w: number, h: number, paint: (k: CanvasRenderingContext2D, W: number, H: number) => void) {
  const c = document.createElement("canvas"), s = Math.min(160, 760 / Math.max(w, h)); c.width = Math.round(w * s); c.height = Math.round(h * s);
  paint(c.getContext("2d")!, c.width, c.height); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t;
}
const mix = (c: Color, to: string, by: number) => `#${c.clone().lerp(new Color(to), by).getHexString()}`;
const louvres = (w: number, h: number, c: Color) => draw(w, h, (k, W, H) => {
  const e = Math.round(Math.min(W, H) * 0.075); k.fillStyle = mix(c, "#fff", 0.06); k.fillRect(0, 0, W, H); k.strokeStyle = mix(c, "#000", 0.6); k.lineWidth = Math.max(2, e * 0.18); k.strokeRect(0, 0, W, H);
  const parts = h > w ? 2 : 1, ph = (H - e * (parts + 1)) / parts;
  for (let p = 0; p < parts; p++) { const y = e + p * (ph + e), n = Math.max(6, Math.round(ph / (e * 0.62))), s = ph / n; k.fillStyle = mix(c, "#000", 0.75); k.fillRect(e, y, W - 2 * e, ph);
    for (let i = 0; i < n; i++) { const g = k.createLinearGradient(0, y + i * s, 0, y + (i + 1) * s); g.addColorStop(0, mix(c, "#fff", 0.2)); g.addColorStop(0.7, mix(c, "#000", 0.25)); g.addColorStop(0.78, mix(c, "#000", 0.8)); k.fillStyle = g; k.fillRect(e, y + i * s, W - 2 * e, s); } }
});
const lattice = (w: number, h: number, c: Color) => draw(w, h, (k, W, H) => {
  const g = k.createRadialGradient(W * 0.6, H * 0.5, H * 0.1, W * 0.6, H * 0.5, W * 0.8); g.addColorStop(0, mix(c, "#fff", 0.42)); g.addColorStop(1, mix(c, "#5a2c0c", 0.35)); k.fillStyle = g; k.fillRect(0, 0, W, H);
  const wood = mix(c, "#1d0d05", 0.86), nx = Math.max(3, Math.round(w / 0.42)), ny = Math.max(3, Math.round(h / 0.44)), t = Math.max(2, H * 0.014); k.fillStyle = wood;
  for (let i = 1; i < nx; i++) k.fillRect((i * W) / nx - t / 2, 0, t, H); for (let i = 1; i < ny; i++) k.fillRect(0, (i * H) / ny - t / 2, W, t); const e = t * 3; k.fillRect(0, 0, W, e); k.fillRect(0, H - e, W, e); k.fillRect(0, 0, e, H); k.fillRect(W - e, 0, e, H);
});
const lead = (w: number, h: number, c: Color) => draw(w, h, (k, W, H) => {
  const g = k.createLinearGradient(0, 0, W, 0); g.addColorStop(0, mix(c, "#000", 0.18)); g.addColorStop(0.5, mix(c, "#fff", 0.05)); g.addColorStop(1, mix(c, "#000", 0.25)); k.fillStyle = g; k.fillRect(0, 0, W, H);
  const e = Math.min(W, H) * 0.07; k.strokeStyle = mix(c, "#000", 0.8); k.lineWidth = e * 0.25; k.strokeRect(0, 0, W, H);
  const l = e, r = W - e, top = e, bottom = H - e, m = W / 2, spring = top + Math.min((r - l) * 0.62, (bottom - top) * 0.45);
  const lancet = () => { k.beginPath(); k.moveTo(l, bottom); k.lineTo(l, spring); k.quadraticCurveTo(l + W * 0.02, top + (spring - top) * 0.22, m, top); k.quadraticCurveTo(r - W * 0.02, top + (spring - top) * 0.22, r, spring); k.lineTo(r, bottom); k.closePath(); };
  lancet(); k.save(); k.clip(); k.clearRect(0, 0, W, H);
  const dx = (r - l) / Math.max(3, Math.round(w / 0.4)), dy = dx * 1.28, tints = ["255 214 140", "255 190 110", "244 150 130", "255 230 180", "170 190 235"];
  for (let j = -1; j < (H / dy) * 2 + 2; j++) for (let i = -1; i < W / dx + 1; i++) {
    const x = l + i * dx + (j % 2 ? dx / 2 : 0), y = top + (j * dy) / 2, t = (i * 7 + j * 3 + 40) % 11; k.beginPath(); k.moveTo(x, y - dy / 2); k.lineTo(x + dx / 2, y); k.lineTo(x, y + dy / 2); k.lineTo(x - dx / 2, y); k.closePath();
    k.fillStyle = `rgb(${tints[t < 5 ? t : 0]} / ${t < 5 ? 0.42 : 0.24})`; k.fill(); k.strokeStyle = "#241b14"; k.lineWidth = Math.max(1.5, dx * 0.08); k.stroke();
  }
  k.restore(); lancet(); k.strokeStyle = mix(c, "#000", 0.7); k.lineWidth = e * 0.4; k.stroke();
});
