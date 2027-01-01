import {
  AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial,
  SphereGeometry, SRGBColorSpace, TextureLoader, type BufferGeometry, type Texture,
} from "three";
import { createGlass } from "../../scripts/glass";
import { CLOUDS, TIME, createTraffic } from "../../scripts/night";
import screens from "./screens.json" with { type: "json" };

// The skyscraper, in metres: three shifted blocks of stone piers, a room behind every window, twelve screens pushed out of them, and the city around it.
// Everything is boxes with their light worked out in the shader, so it stays sharp at any distance and costs next to nothing.
export interface Files { day: string; night: string; rooms: string }
export const SCREENS = screens as { x: number; y: number; z: number; w: number; h: number }[];
const BAY = 8.8, FLOOR = 4.6, BASE = 10, PAVE = 44;
/** Columns, floors, shift to the right, how far the front stands out, depth. */
const BLOCKS = [[8, 8, 0, 0, 30], [6, 11, 3.4, -2.2, 26], [4, 12, -5, -4.6, 22]];
const STEPS = BLOCKS.map((_, i) => BASE + BLOCKS.slice(0, i).reduce((s, b) => s + b[1] * FLOOR, 0)), TOP = STEPS[2] + 12 * FLOOR;
export const HEIGHT = TOP + 50;

const COMMON = `varying vec3 w, n; varying float d;
  vec3 haze(vec3 c){ float k = smoothstep(150., 900., d)*.93; return mix(c, vec3(.085,.048,.125), k); }
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x), mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y); }
  vec3 film(vec3 c){ return c/(1. + .18*max(c.r, max(c.g, c.b))); }`;
const WORLD = `vec4 q = modelMatrix*instanceMatrix*vec4(position, 1.); w = q.xyz; n = normalize(mat3(instanceMatrix)*normal/vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))); vec4 e = viewMatrix*q; d = length(e.xyz); gl_Position = projectionMatrix*e;`;
const OUT = `\n#include <colorspace_fragment>\n`;

export function createBuilding(files: Files, name: string, stone = "") {
  const root = new Group(), body = new Group(), loader = new TextureLoader(); root.add(body);
  let waiting = 3, seed = 20;
  const load = (url: string) => { const t = loader.load(url, () => waiting--, undefined, () => waiting--); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t; };
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), range = (a: number, b: number) => a + random() * (b - a), pick = <T,>(a: T[]) => a[Math.floor(random() * a.length)];

  // ---- boxes, lit by uplights at the foot of every block
  const own = stone ? new Color(stone) : null, tint = (c: number[]) => (own ? own.clone().multiplyScalar(c[0] / 0.5) : new Color(...(c as [number, number, number])));
  const LIME = tint([0.5, 0.44, 0.36]), TERRA = own ? tint([0.34, 0, 0]) : new Color(0.38, 0.16, 0.09), BRONZE = new Color(0.085, 0.068, 0.055), DARK = new Color(0.02, 0.021, 0.026), LEAF = new Color(0.05, 0.11, 0.04), WOOD = new Color(0.34, 0.2, 0.1);
  const lists = { box: [] as [Matrix4, Color, number][], drum: [] as [Matrix4, Color, number][], blob: [] as [Matrix4, Color, number][] };
  const put = (kind: keyof typeof lists, x: number, y: number, z: number, w: number, h: number, l: number, c: Color, glow = 0) => lists[kind].push([new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeScale(w, h, l)), c, glow]);
  const B = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color, glow = 0) => put("box", (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, glow);
  const WARM = new Color(1, 0.72, 0.4), LED = new Color(1, 0.78, 0.5);

  const rooms: { x: number; y: number; z: number; cell: number; level: number; flip: number }[] = [], sides: [Matrix4, number][] = [];
  const taken = (x: number, y: number) => SCREENS.some((s) => Math.abs(x - s.x) < s.w / 2 && Math.abs(y - s.y) < s.h / 2);
  BLOCKS.forEach(([cols, floors, dx, out, deep], s) => {
    const wide = cols * BAY, x0 = dx - wide / 2, x1 = x0 + wide, y = STEPS[s], h = floors * FLOOR, z = out, pier = s === 1 ? TERRA : LIME;
    B(x0 + 0.4, x1 - 0.4, y, y + h, z - deep, z - 6.4, DARK); B(x0 - 0.5, x0, y, y + h, z - deep, z - 0.5, pier); B(x1, x1 + 0.5, y, y + h, z - deep, z - 0.5, pier); B(x0 - 0.5, x1 + 0.5, y + h, y + h + 0.5, z - deep, z - 0.4, pier);
    for (const q of [-1, 1]) for (let f = 0; f < floors; f++) {
      const ex = q < 0 ? x0 - 0.52 : x1 + 0.52; B(Math.min(ex, ex + q * 0.14), Math.max(ex, ex + q * 0.14), y + f * FLOOR - 0.05, y + f * FLOOR + 0.45, z - deep, z - 0.5, BRONZE);
      for (let i = 0; i < Math.floor(deep / 4.4); i++) sides.push([new Matrix4().makeTranslation(ex, y + f * FLOOR + 2.35, z - 3.5 - i * 4.4).multiply(new Matrix4().makeRotationY((q * Math.PI) / 2)).multiply(new Matrix4().makeScale(3, 3.3, 1)), random() < 0.45 ? range(0.25, 1) : 0]);
    }
    for (let c = 0; c <= cols; c++) { // piers run up the whole block and past its edge
      const px = x0 + c * BAY, tall = y + h + (c % 2 ? 1.2 : 2.2); B(px - 0.55, px + 0.55, y - (s ? 0 : 1.5), tall, z - 0.9, z + 0.85, pier); B(px - 0.18, px + 0.18, y, tall + 0.5, z + 0.85, z + 1.1, pier);
    }
    for (let f = 0; f <= floors; f++) { const e = y + f * FLOOR; B(x0, x1, e - 0.38, e + 0.42, z - 1, z + 0.25, BRONZE); B(x0, x1, e - 0.03, e + 0.03, z + 0.25, z + 0.34, LIME); }
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const x = x0 + (c + 0.5) * BAY, e = y + f * FLOOR + 2.3; if (taken(x, e)) continue;
      const k = random(); rooms.push({ x, y: e + 0.02, z: z - 0.42, cell: Math.floor(random() * 16), level: k < 0.3 ? range(0.04, 0.12) : k < 0.62 ? range(0.3, 0.6) : range(0.75, 1.3), flip: random() < 0.5 ? -1 : 1 });
      for (const q of [-1, 1]) B(x + q * 1.283 - 0.05, x + q * 1.283 + 0.05, e - 1.9, e + 1.9, z - 0.28, z - 0.1, BRONZE);
    }
    // gardens on the setbacks
    if (s < 2) { const [nc, , nx] = BLOCKS[s + 1]; for (const [a, b] of [[x0 + 1.5, nx - (nc * BAY) / 2 - 1], [nx + (nc * BAY) / 2 + 1, x1 - 1.5]]) for (let x = a; x < b; x += range(1.6, 2.8)) { const t = range(2.6, 5), g = y + h + 0.5, zz = z - range(1.5, 5); B(x - 0.08, x + 0.08, g, g + t * 0.6, zz - 0.08, zz + 0.08, WOOD); for (let i = 0; i < 5; i++) { const r = range(0.16, 0.27) * t; put("blob", x + range(-0.3, 0.3) * t, g + t * range(0.5, 1), zz + range(-0.3, 0.3) * t, r, r, r, LEAF); } } }
  });

  // ---- screens: a bronze box around each, a line of light under it
  for (const s of SCREENS) {
    const a = s.x - s.w / 2 - 0.45, b = s.x + s.w / 2 + 0.45, e = s.y - s.h / 2 - 0.45, t = s.y + s.h / 2 + 0.45, z1 = s.z + 0.55, z0 = s.z - 3.6;
    B(a, b, e, e + 0.45, z0, z1, BRONZE); B(a, b, t - 0.45, t, z0, z1, BRONZE); B(a, a + 0.45, e + 0.45, t - 0.45, z0, z1, BRONZE); B(b - 0.45, b, e + 0.45, t - 0.45, z0, z1, BRONZE);
    B(a + 0.45, b - 0.45, e + 0.45, t - 0.45, s.z - 1.4, s.z - 1.1, DARK); B(a + 0.3, b - 0.3, e - 0.07, e, z1 - 0.4, z1 - 0.2, LED, 3.2);
  }

  // ---- the crown and the mast
  { const wide = 4 * BAY, cx = BLOCKS[2][2], z = BLOCKS[2][3]; let y = TOP;
    [[0.78, 7], [0.56, 7], [0.34, 8]].forEach(([k, h], i) => {
      const w = wide * k, front = z - 1.9 - i * 2; B(cx - w / 2, cx + w / 2, y, y + h, z - 20 + i * 2, front, LIME); const m = Math.round(w / 2.2);
      for (let j = 0; j <= m; j++) { const q = cx - w / 2 + (j * w) / m; B(q - 0.28, q + 0.28, y, y + h + 1.2, front, front + 0.6, LIME); }
      for (let j = 0; j < m; j++) { const q = cx - w / 2 + ((j + 0.5) * w) / m; B(q - 0.5, q + 0.5, y + 0.8, y + h - 0.6, front, front + 0.08, WARM, 2.6); }
      for (const q of [-1, 1]) for (let j = 0; j < 5; j++) B(cx + q * (w / 2 + 0.04) - 0.05, cx + q * (w / 2 + 0.04) + 0.05, y + 0.8, y + h - 0.6, front - 2.2 - j * 2.6, front - 1.2 - j * 2.6, WARM, 1.9);
      y += h;
    });
    for (const [r, h] of [[1.6, 5], [0.8, 9], [0.3, 14]]) { put("drum", cx, y + h / 2, z - 10, r, h, r, LIME); y += h; } put("blob", cx, y + 0.3, z - 10, 0.5, 0.5, 0.5, new Color(1, 0.05, 0.03), 7);
  }

  // ---- the ground floor: tall glass, timber, lamps
  { const x0 = -35.2, x1 = 35.2; B(x0, x1, 0, 8.4, -7.2, -7, WOOD); B(x0, x1, 8.3, 8.5, -8, 2.4, BRONZE); B(x0, x1, 8.22, 8.3, 2, 2.2, LED, 3); B(x0, x1, 0, 0.14, -7, 0.5, LIME);
    for (let c = 0; c < 9; c++) B(x0 + c * BAY - 0.6, x0 + c * BAY + 0.6, 0, 8.6, -1, 0.6, LIME); for (let i = 0; i < 33; i++) { const q = x0 + (i * (x1 - x0)) / 32; B(q - 0.05, q + 0.05, 0, 8.3, -0.62, -0.5, BRONZE); }
    for (let i = 0; i < 24; i++) { const q = x0 + 2 + i * 2.95; B(q - 0.35, q + 0.35, 6 + 0.5 * (i % 3), 6.3 + 0.5 * (i % 3), -3.9, -3.2, WARM, 4); }
    for (const q of [-14, 9]) { B(q, q + 7, 0, 1.1, -5.4, -4.6, new Color(0.7, 0.7, 0.68)); B(q + 1, q + 1.4, 1.1, 1.6, -5, -4.8, WARM, 3); }
    for (const q of [-34, -25, 26, 35]) { B(q - 1.4, q + 1.4, 0.1, 0.7, 11.6, 14.4, LIME); B(q - 0.12, q + 0.12, 0.7, 4, 12.9, 13.1, WOOD); for (let i = 0; i < 11; i++) { const r = range(0.9, 1.6); put("blob", q + range(-1.9, 1.9), range(3.8, 7.2), 13 + range(-1.9, 1.9), r, r, r, LEAF); } }
    for (const q of [-60, -42, -14, 14, 42, 60]) { B(q - 0.1, q + 0.1, 0, 7.5, 20.4, 20.6, BRONZE); B(q - 0.7, q + 0.7, 7.4, 7.55, 20.1, 21.2, WARM, 4); } }

  // ---- the city: houses of 18 metres with real façades, higher the farther away
  const houses: { m: Matrix4; style: number; start: number; shop: number; tint: number }[] = [];
  const house = (x: number, z: number, n: number, style: number, shop: boolean) => {
    const h = n * 18 + (shop ? 5 : 0); houses.push({ m: new Matrix4().makeTranslation(x, h / 2, z).multiply(new Matrix4().makeScale(18, h, 18)), style, start: Math.floor(random() * 5) * 2, shop: shop ? 1 : 0, tint: range(0.75, 1.15) });
    B(x - 9.2, x + 9.2, h, h + 0.5, z - 9.2, z + 9.2, CONCRETE); B(x - 9.2, x + 9.2, h + 0.5, h + 1.3, z + 8.9, z + 9.2, CONCRETE);
    const q = x + range(-4, 4), r = z + range(-4, 3);
    if (random() < 0.5) { for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) B(q + a - 0.1, q + a + 0.1, h, h + 3, r + b - 0.1, r + b + 0.1, DARK); put("drum", q, h + 5, r, 2.1, 4, 2.1, WOOD); put("drum", q, h + 7.3, r, 1.5, 0.8, 1.5, DARK); }
    else { B(q - 2.5, q + 2.5, h, h + 3.2, r - 2, r + 3, CONCRETE); B(q - 0.06, q + 0.06, h + 3.2, h + 10, r, r + 0.12, DARK); if (n > 3) put("blob", q, h + 10, r, 0.22, 0.22, 0.22, new Color(1, 0.05, 0.03), 5); }
  };
  const CONCRETE = new Color(0.25, 0.25, 0.265);
  for (const side of [-1, 1]) {
    [[59, 1, 2], [83, 2, 4], [107, 3, 5], [135, 4, 6]].forEach(([x, lo, hi], r) => { for (let i = 0; i < 9; i++) house(side * x, 51 - i * 21 - r * 3, lo + Math.floor(random() * (hi - lo + 1)), Math.floor(random() * 5), r < 2); });
    for (let r = 0; r < 5; r++) for (let i = 0; i < 8; i++) house(side * (167 + r * 27), 101 - i * 27 - r * 4, 2 + Math.floor(random() * 4), Math.floor(random() * 6), false);
  }
  for (let i = -9; i <= 9; i++) for (let r = 0; r < 3; r++) if (Math.abs(i) > 3 || r) house(i * 21, -69 - r * 34 - range(0, 8), r < 2 ? pick([2, 3, 4, 5]) : pick([4, 5, 6]), Math.floor(random() * 6), false);
  for (let i = -14; i <= 14; i++) for (let r = 0; r < 2; r++) house(i * 27, -180 - r * 36, pick([4, 5, 6, 7]), Math.floor(random() * 6), false);

  // ---- drawing it
  const lit = new ShaderMaterial({ vertexShader: `attribute float glow; varying vec3 c; varying float g; varying vec3 w, n; varying float d; void main(){ c = instanceColor; g = glow; ${WORLD} }`,
    fragmentShader: `varying vec3 c; varying float g; ${COMMON}
      void main(){ if (g > 0.) { gl_FragColor = vec4(film(haze(c*g)), 1.);${OUT}return; }
        vec3 k = normalize(n); float y = abs(w.y), up = k.y*sign(w.y + 1e-3); vec3 e = vec3(.085,.075,.155)*(.72 + .28*up) + vec3(.62,.62,1.)*.085*max(0., dot(k, normalize(vec3(-.5, .45, .74)))) + vec3(1.,.62,.36)*.20*exp(-y/9.);
        float inside = step(abs(w.x), 40.)*step(-40., w.z)*step(w.z, 12.), foot = y < ${STEPS[1].toFixed(1)} ? ${(STEPS[0] - 1).toFixed(1)} : y < ${STEPS[2].toFixed(1)} ? ${STEPS[1].toFixed(1)} : y < ${TOP.toFixed(1)} ? ${STEPS[2].toFixed(1)} : ${TOP.toFixed(1)};
        float r = max(0., y - foot), lamp = (1.25*exp(-r/7.) + .55*exp(-r/26.) + .10)*(k.z > .5 ? 1. : .42 + .3*step(.5, abs(k.x))) ; if (y < ${(STEPS[0] - 1).toFixed(1)}) lamp = .75; e += vec3(1.,.72,.44)*lamp*inside;
        vec2 s = abs(k.z) > .5 ? w.xy : abs(k.x) > .5 ? w.zy : w.xz; vec3 col = c*(.80 + .22*noise(s*vec2(1.3,.35)) + .16*noise(s*5.));
        if (inside > .5 && abs(k.z) > .5 && c.r > .2) { vec2 f = fwidth(s); float j = abs(fract(s.y/1.15) - .5)*1.15; col *= 1. - .28*(1. - smoothstep(.0, .025 + f.y, .575 - j))*(1. - smoothstep(.1, .5, f.y)); }
        gl_FragColor = vec4(film(haze(col*e*1.9)), 1.);${OUT}}` });
  const shapes: Record<keyof typeof lists, BufferGeometry> = { box: new BoxGeometry(1, 1, 1), drum: new CylinderGeometry(1, 1, 1, 18), blob: new IcosahedronGeometry(1, 1) };
  for (const kind of ["box", "drum", "blob"] as const) {
    const list = lists[kind], o = new InstancedMesh(shapes[kind], lit, list.length), glow = new Float32Array(list.length);
    list.forEach(([m, c, g], i) => { o.setMatrixAt(i, m); o.setColorAt(i, c); glow[i] = g; }); o.geometry.setAttribute("glow", new InstancedBufferAttribute(glow, 1)); o.frustumCulled = false; body.add(o);
  }
  const map = load(files.rooms);
  { const g = new PlaneGeometry(7.7, 3.84), o = new InstancedMesh(g, new ShaderMaterial({ uniforms: { map: { value: map } },
      vertexShader: `attribute vec4 room; varying vec4 a; varying vec3 p, eye; varying vec3 w, n; varying float d; void main(){ a = room; p = position; ${WORLD} eye = cameraPosition - (modelMatrix*instanceMatrix*vec4(0., 0., 0., 1.)).xyz; if (modelMatrix[1][1] < 0.) eye.y *= -1.; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 a; varying vec3 p, eye; ${COMMON}
        void main(){ vec3 r = normalize(p - eye); vec2 half_ = vec2(3.85, 1.92); float deep = 5.;
          vec3 t = vec3((sign(r.x)*half_ - p.xy*1.).x/r.x, (sign(r.y)*half_.y - p.y)/r.y, deep/max(-r.z, 1e-3)); float far = min(t.x, min(t.y, t.z)); vec3 h = p + r*far; // where the look lands in the room
          vec2 u = .5 + h.xy/(2.*half_)*(deep/(deep - h.z)); if (a.z < 0.) u.x = 1. - u.x; u = clamp(u, .004, .996); vec2 dx = dFdx(p.xy)/(2.*half_)*.25, dy = dFdy(p.xy)/(2.*half_)*.25; dx.y = -dx.y; dy.y = -dy.y;
          vec2 cell = vec2(mod(a.x, 4.), 3. - floor(a.x/4.)); vec3 c = textureGrad(map, (cell + u)/4., dx, dy).rgb*a.y*1.5; float m = dot(c, vec3(.3,.6,.1)); c = mix(m*vec3(.95,1.,1.35), c, smoothstep(.015, .12, m));
          vec3 k = reflect(r, normalize(vec3((hash(vec2(floor((p.x + 3.85)/2.567), a.w)) - .5)*.05, .0, 1.))); float f = .04 + .96*pow(1. - clamp(-r.z, 0., 1.), 5.); vec3 sky = mix(vec3(.16,.08,.17), vec3(.03,.035,.10), smoothstep(0., .5, abs(k.y)));
          gl_FragColor = vec4(film(haze(c*(1. - f) + sky*(f + .05))), 1.);${OUT}}` }), rooms.length), a = new Float32Array(rooms.length * 4);
    rooms.forEach((r, i) => { o.setMatrixAt(i, new Matrix4().makeTranslation(r.x, r.y, r.z)); a.set([r.cell, r.level, r.flip, i], i * 4); }); g.setAttribute("room", new InstancedBufferAttribute(a, 4)); o.frustumCulled = false; body.add(o);
    const s = new PlaneGeometry(1, 1), l = new Float32Array(sides.map((v) => v[1])), q = new InstancedMesh(s, new ShaderMaterial({ vertexShader: `attribute float level; varying float l; varying vec2 u; varying vec3 w, n; varying float d; void main(){ l = level; u = uv; ${WORLD} }`,
      fragmentShader: `varying float l; varying vec2 u; ${COMMON} void main(){ vec3 c = mix(vec3(.018,.02,.045), vec3(1.,.64,.34)*l*(.25 + .6*u.y)*(.7 + .5*noise(w.zy*.9)), step(.01, l)); c *= 1. - .85*(1. - smoothstep(.01, .02, abs(u.x - .5))); gl_FragColor = vec4(film(haze(c)), 1.);${OUT}}` }), sides.length);
    sides.forEach(([m], i) => q.setMatrixAt(i, m)); s.setAttribute("level", new InstancedBufferAttribute(l, 1)); q.frustumCulled = false; body.add(q); }
  { const g = new BoxGeometry(1, 1, 1), a = new Float32Array(houses.length * 4), size = new Float32Array(houses.length);
    const o = new InstancedMesh(g, new ShaderMaterial({ uniforms: { day: { value: load(files.day) }, night: { value: load(files.night) } },
      vertexShader: `attribute vec4 look; attribute float tall; varying vec4 a; varying vec2 u; varying vec3 w, n; varying float d; void main(){ a = look; ${WORLD} float along = abs(normal.x) > .5 ? -position.z*sign(normal.x) : position.x*sign(normal.z + .001); u = vec2((along + .5)*18., (position.y + .5)*tall); }`,
      fragmentShader: `uniform sampler2D day, night; varying vec4 a; varying vec2 u; ${COMMON}
        void main(){ vec3 k = normalize(n); if (abs(k.y) > .5) { gl_FragColor = vec4(film(haze(vec3(.018,.017,.03))), 1.);${OUT}return; }
          float ground = a.z*5., y = u.y < ground ? u.y - .0 : mod(u.y - ground + a.y*3.6, 36.) + 6.; vec2 s = vec2((a.x*18. + clamp(u.x, .04, 17.96))/108., y/42.), g = vec2(1./108., 1./42.); vec2 dx = dFdx(u)*g, dy = dFdy(u)*g;
          float h = abs(w.y); vec3 e = (vec3(.10,.085,.18) + vec3(.62,.62,1.)*.06*max(0., k.z) + vec3(1.,.66,.4)*.55*exp(-h/11.))*a.w, l = textureGrad(night, s, dx, dy).rgb;
          gl_FragColor = vec4(film(haze(textureGrad(day, s, dx, dy).rgb*e*1.5 + l*.95 + l*l*.8)), 1.);${OUT}}` }), houses.length);
    houses.forEach((h, i) => { o.setMatrixAt(i, h.m); a.set([h.style, h.start, h.shop, h.tint], i * 4); size[i] = h.m.elements[5]; }); g.setAttribute("look", new InstancedBufferAttribute(a, 4)); g.setAttribute("tall", new InstancedBufferAttribute(size, 1)); o.frustumCulled = false; body.add(o); }

  // ---- the glass of the screens, and the glow in front of them
  const windows = SCREENS.map((s, i) => { const { glass, uniforms } = createGlass(s.w, s.h, i, s.w / 6); glass.position.set(s.x - s.w / 2, s.y - s.h / 2, s.z); body.add(glass); return { glass, uniforms }; });
  const paper = (w: number, h: number, paint: (k: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d")!); const t: Texture = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t; };
  const shine = paper(128, 128, (k) => { const g = k.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, "rgb(255 190 110 / .75)"); g.addColorStop(0.35, "rgb(255 165 90 / .22)"); g.addColorStop(1, "rgb(255 150 80 / 0)"); k.fillStyle = g; k.fillRect(0, 0, 128, 128); });
  const halo = (x: number, y: number, z: number, w: number, h: number, opacity: number) => { const o = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: shine, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false })); o.position.set(x, y, z); o.renderOrder = 3; root.add(o); };
  halo(-5, TOP + 12, -2, 74, 62, 0.42); halo(0, 5, 5, 110, 26, 0.3);
  const sign = new Mesh(new PlaneGeometry(32, 2.72), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: paper(2048, 174, (k) => {
    k.font = '700 128px "Helvetica Neue", Helvetica, Arial, sans-serif'; k.textAlign = "center"; k.textBaseline = "middle"; if ("letterSpacing" in k) k.letterSpacing = "14px"; for (const blur of [26, 0]) { k.shadowBlur = blur; k.shadowColor = k.fillStyle = blur ? "#ffb45e" : "#fff1d4"; k.fillText(name, 1024, 92, 1980); } }) }));
  sign.position.set(0, 7.05, 2.55); sign.renderOrder = 2; body.add(sign);

  // ---- the sky and the wet ground, in which all of it stands upside down
  const sky = new Mesh(new SphereGeometry(1400, 32, 20), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { time: TIME }, vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: `${CLOUDS} varying vec3 v; float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
      void main(){ vec3 q = normalize(v); float y = abs(q.y); vec3 c = mix(vec3(.115,.062,.135), vec3(.045,.034,.115), smoothstep(0., .22, y)); c = mix(c, vec3(.006,.012,.045), smoothstep(.2, .75, y)); c += vec3(.07,.02,.03)*exp(-y*12.);
        vec2 g = vec2(atan(q.x, q.z)*70., q.y*90.), i = floor(g), f = fract(g) - .5; float s = hash(i); c += vec3(.7,.75,.95)*step(.975, s)*smoothstep(.16, .0, length(f - (vec2(hash(i + 3.), hash(i + 9.)) - .5)*.6))*smoothstep(.12, .5, y)*.7;
        vec3 m = normalize(vec3(.42, .50, -.76)); float a = dot(vec3(q.x, y, q.z), m); c += vec3(.16,.15,.22)*pow(max(a, 0.), 60.) + vec3(.05,.05,.09)*pow(max(a, 0.), 8.); c = clouds(c, q, m); c = mix(c, vec3(1.,.94,.84)*(.82 + .18*cn(q.xy*90.)), smoothstep(.99940, .99952, a));
        gl_FragColor = vec4(c, 1.);${OUT}}` })); sky.renderOrder = -10; sky.frustumCulled = false; root.add(sky);
  const mirror = body.clone(); mirror.scale.y = -1; root.add(mirror);
  const ground = new Mesh(new PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: "varying vec3 w, n; varying float d; void main(){ w = position; n = vec3(0., 1., 0.); vec4 e = modelViewMatrix*vec4(position, 1.); d = length(e.xyz); gl_Position = projectionMatrix*e; }",
    fragmentShader: `${COMMON}
      float band(float v, float h){ float f = fwidth(v) + 1e-4; return 1. - smoothstep(h - f*.5, h + f*.5, abs(v)); }
      void main(){ vec2 p = w.xz; float px = fwidth(p.x) + fwidth(p.y), close = 1. - smoothstep(.25, 1.2, px);
        float cross_ = p.y - ${PAVE - 11}., walk = step(p.y, 22.)*step(abs(p.x), 50.), road = band(cross_, 11.), avenue = step(44., p.y)*band(p.x, 13.);
        float soft = noise(p*.11)*.6 + noise(p*.37 + 7.)*.3 + noise(p*1.1)*.1, pool = smoothstep(.42, .60, soft);
        vec3 c = vec3(.016,.016,.024)*(.8 + .4*noise(p*3.)); vec2 t = abs(fract(p/vec2(2.)) - .5); float joint = 1. - (1. - smoothstep(.02, .02 + px*.5, .5 - max(t.x, t.y)))*.55*close;
        float pave = max(walk, (1. - max(road, avenue))*step(22., p.y)); vec3 stone = vec3(.105,.095,.105)*joint*(.85 + .3*noise(p*.9)); c = mix(c, stone, pave*.85);
        float warm = exp(-max(0., p.y)/16.)*step(abs(p.x), 48.)*walk; c += vec3(1.,.68,.38)*.16*warm*joint; float lx = 1e3; for (int i = 0; i < 6; i++) { float q = i == 0 ? -60. : i == 1 ? -42. : i == 2 ? -14. : i == 3 ? 14. : i == 4 ? 42. : 60.; lx = min(lx, length(p - vec2(q, 21.))); } c += vec3(1.,.66,.36)*.15*exp(-lx*lx/60.);
        float lines = band(cross_, .09)*step(.45, fract(p.x/7.)) + max(band(cross_ - 9.8, .08), band(cross_ + 9.8, .08)) + avenue*(band(p.x, .1)*step(.45, fract(p.y/7.)) + band(abs(p.x) - 11.8, .09)); lines += avenue*step(45.5, p.y)*step(p.y, 49.5)*step(.5, fract(p.x/1.3)); c += vec3(.34,.34,.40)*min(lines, 1.)*(1. - .5*pool);
        float look = clamp(abs(normalize(cameraPosition - w).y), 0., 1.), shine = mix(.10, .62, pow(1. - look, 2.))*mix(.55, 1., pool)*mix(1., .5, pave);
        gl_FragColor = vec4(film(mix(c, vec3(.040,.026,.066), smoothstep(150., 900., d)*.9)), mix(1. - shine, 1., smoothstep(260., 620., d)));${OUT}}` })); ground.position.y = 0.01; ground.renderOrder = 1; root.add(ground);
  // ---- traffic on the street and up the avenue
  const road = PAVE - 11, flow = createTraffic([
    { along: "x", at: road + 3, from: -230, to: 230, cars: 11 }, { along: "x", at: road + 7, from: -230, to: 230, cars: 8, speed: 12 }, { along: "x", at: road - 3, from: 230, to: -230, cars: 11 }, { along: "x", at: road - 7, from: 230, to: -230, cars: 8, speed: 12 },
    { along: "z", at: 4, from: 420, to: 50, cars: 12 }, { along: "z", at: 9, from: 420, to: 50, cars: 9, speed: 12 }, { along: "z", at: -4, from: 50, to: 420, cars: 12 }, { along: "z", at: -9, from: 50, to: 420, cars: 9, speed: 12 },
  ]); root.add(flow);

  return { root, sky, windows, get ready() { return waiting <= 0; } };
}
