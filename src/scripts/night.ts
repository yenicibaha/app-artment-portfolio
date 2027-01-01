import { AdditiveBlending, BoxGeometry, BufferAttribute, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, type BufferGeometry, type Texture } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// What makes the nights alive: clouds in the moonlight, traffic, lamps and boats. Shared by all the buildings the bird flies past.
/** Seconds since the start, for everything that moves by itself. */
export const TIME = { value: 0 };

/** Thin clouds, drawn into a sky. `q` is the direction one looks in, `moon` the direction of the moon. */
export const CLOUDS = `uniform float time;
  float ch(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
  float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(ch(i), ch(i + vec2(1.,0.)), f.x), mix(ch(i + vec2(0.,1.)), ch(i + 1.), f.x), f.y); }
  vec3 clouds(vec3 c, vec3 q, vec3 moon){ float y = abs(q.y); vec2 p = q.xz/(y + .22)*1.5 + vec2(time*.012, 0.); float n = cn(p)*.5 + cn(p*2.1 + 3.)*.27 + cn(p*4.3 + 8.)*.15 + cn(p*9. + 1.)*.08;
    float k = smoothstep(.46, .80, n)*smoothstep(.02, .16, y)*(1. - smoothstep(.55, .95, y)), near = pow(max(0., dot(vec3(q.x, y, q.z), moon)), 14.);
    return mix(c, mix(c*1.35 + vec3(.020,.018,.034), vec3(.20,.19,.25), near), k*.8); }`;

/** Moving car lights, as on a long exposure. A lane runs along x or z, from `from` to `to`; its direction gives white or red. */
export interface Lane { along: "x" | "z"; at: number; from: number; to: number; cars: number; speed?: number }
export function createTraffic(lanes: Lane[], size = 1) {
  const list: [Matrix4, number[], Color][] = []; let seed = 77; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const l of lanes) for (let i = 0; i < l.cars; i++) {
    const phase = (i + random() * 0.7) / l.cars, speed = (l.speed ?? 9) * (0.85 + random() * 0.3), front = l.to > l.from ? l.along === "z" : l.along === "z" ? false : random() < 0, tone = new Color(front ? "#fff0d2" : l.to > l.from ? "#ffe6bd" : "#ff3b22");
    for (const side of [-0.62, 0.62]) for (const up of [1, -1]) list.push([new Matrix4().makeScale(0.16 * size, 0.13 * size, (3.2 + random() * 2.4) * size), [l.along === "x" ? 0 : 1, l.at + side * size, l.from, l.to, phase, speed, up * 0.62 * size], tone.clone().multiplyScalar(up > 0 ? 1.5 : 0.5)]);
  }
  const g = new BoxGeometry(1, 1, 1, 1, 1, 6), a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3);
  const o = new InstancedMesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { time: TIME },
    vertexShader: `uniform float time; attribute vec4 lane; attribute vec3 run; varying vec3 c; varying float k;
      void main(){ float len = abs(lane.w - lane.z), dir = sign(lane.w - lane.z), s = mod(run.x*len + time*run.y, len); vec3 q = (instanceMatrix*vec4(position, 1.)).xyz; float e = s + q.z; k = (.5 + position.z)*smoothstep(0., len*.06, s)*(1. - smoothstep(len*.94, len, s));
        float go = lane.z + dir*e; vec3 p = lane.x < .5 ? vec3(go, run.z + q.y, lane.y + q.x) : vec3(lane.y + q.x, run.z + q.y, go); c = instanceColor; gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }`,
    fragmentShader: `varying vec3 c; varying float k; void main(){ gl_FragColor = vec4(c*k*k, 1.);\n#include <colorspace_fragment>\n}` }), list.length);
  list.forEach(([m, v, c], i) => { o.setMatrixAt(i, m); o.setColorAt(i, c); a.set(v.slice(0, 4), i * 4); b.set(v.slice(4), i * 3); });
  g.setAttribute("lane", new InstancedBufferAttribute(a, 4)); g.setAttribute("run", new InstancedBufferAttribute(b, 3)); o.frustumCulled = false; o.renderOrder = 4; return o;
}

const paint = (g: BufferGeometry, tone: string, glow = 1) => { const c = new Color(tone).multiplyScalar(glow), n = g.attributes.position.count, k = g.attributes.normal, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = glow > 1 ? 1 : 0.62 + 0.3 * k.getY(i) + 0.22 * k.getZ(i); a.set([c.r * s, c.g * s, c.b * s], i * 3); } g.setAttribute("color", new BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g; };
const block = (w: number, h: number, d: number, x: number, y: number, z: number, tone: string, glow = 1) => paint(new BoxGeometry(w, h, d).translate(x, y, z), tone, glow);

/** A canal boat of six metres with a lit cabin, floating at y = 0. */
function boat(tone: string) {
  const hull = new BoxGeometry(6, 0.8, 1.7, 16, 2, 4), p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 3, y = p.getY(i) + 0.4, t = Math.max(0, Math.abs(x) - 0.45) / 0.55, wide = (1 - t ** 2.2 * 0.94) * (0.72 + 0.35 * y); p.setXYZ(i, x * (2.7 + 0.45 * y), y - 0.18 + t ** 2 * 0.26 * y * 1.25, p.getZ(i) * wide); }
  hull.computeVertexNormals();
  const rail = hull.clone().scale(1.01, 0.12, 1.03).translate(0, 0.53, 0);
  return mergeGeometries([paint(hull, tone), paint(rail, "#c9c2b0"), block(2.7, 0.66, 1.05, -0.3, 0.9, 0, "#3a3f58"), block(2.95, 0.07, 1.25, -0.3, 1.26, 0, "#8b8ea6"), ...[-1.25, -0.62, 0.02, 0.65].map((x) => block(0.44, 0.34, 1.07, x, 0.94, 0, "#ffc47a", 1.15)), block(0.05, 0.9, 0.05, 1.5, 1, 0, "#20222e"), block(0.14, 0.16, 0.14, 1.5, 1.5, 0, "#ffe2ae", 1.5)].map((g) => g.index ? g.toNonIndexed() : g));
}

interface Quay { /** Where lamps stand, along the edge. */ lamps: number[]; boats: { x: number; z: number; tone: string; drift?: number }[]; edge: number; water: number; halo: Texture; /** Draws everything upside down too, for water that is only painted. */ mirror: boolean }
/** Lamps along the water and boats on it. Returns what has to be called for every picture. */
export function createQuay({ lamps, boats, edge, water, halo, mirror }: Quay) {
  const root = new Group(), solid = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), light = (opacity: number) => new MeshBasicMaterial({ map: halo, color: "#ffb867", transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const post = lamps.flatMap((x) => [block(0.09, 2.7, 0.09, x, 1.35, edge, "#23263a"), block(0.2, 0.16, 0.2, x, 0.08, edge, "#23263a"), block(0.3, 0.05, 0.3, x, 3.12, edge, "#23263a"), block(0.2, 0.34, 0.2, x, 2.9, edge, "#ffdca4", 1.5)]);
  const rail: BufferGeometry[] = []; for (let i = 0; i + 1 < lamps.length; i++) { const w = lamps[i + 1] - lamps[i], n = Math.max(1, Math.round(w / 1.6)); for (let k = 1; k < n; k++) rail.push(block(0.12, 0.42, 0.12, lamps[i] + (k * w) / n, 0.21, edge, "#3a3d52")); }
  const still = new Group(); still.add(new Mesh(mergeGeometries([...post, ...rail]), solid));
  for (const x of lamps) { const a = new Mesh(new PlaneGeometry(3.2, 3.2), light(0.55)); a.position.set(x, 2.9, edge + 0.12); a.renderOrder = 3; const b = new Mesh(new PlaneGeometry(4.6, 3.4).rotateX(-Math.PI / 2), light(0.36)); b.position.set(x, 0.015, edge - 0.9); b.renderOrder = 3; still.add(a, b); }
  root.add(still);
  const shapes = new Map<string, BufferGeometry>(), fleet = boats.map((b) => { if (!shapes.has(b.tone)) shapes.set(b.tone, boat(b.tone)); const g = new Group(), glow = new Mesh(new PlaneGeometry(6.5, 2.6), light(0.4)); glow.position.set(-0.3, 0.95, 0.9); glow.renderOrder = 3; g.add(new Mesh(shapes.get(b.tone)!, solid), glow); g.position.set(b.x, water, b.z); g.scale.setScalar(0.8); root.add(g); return g; });
  let below: Group | undefined; if (mirror) { below = root.clone(); below.scale.y = -1; below.position.y = 2 * water; }
  const same = below?.children.slice(1) ?? [];
  return { root, below, update(t: number) { boats.forEach((b, i) => { for (const g of [fleet[i], same[i]]) { if (!g) continue; g.position.y = water + Math.sin(t * 0.9 + i * 2) * 0.03; g.rotation.x = Math.sin(t * 0.7 + i) * 0.02; if (b.drift) { const span = 90; g.position.x = ((((b.x + t * b.drift + span / 2) % span) + span) % span) - span / 2; } } }); } };
}

/** Small lit windows on the fronts of far houses, given as boxes. */
export function lights(boxes: Matrix4[], chance = 0.16) {
  const list: [Matrix4, Color][] = []; let seed = 31; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const m of boxes) { const e = m.elements, w = e[0], h = e[5], d = e[10]; for (let x = 0.8; x < w - 0.6; x += 1.15) for (let y = 1.2; y < h - 0.8; y += 1.7) if (random() < chance) list.push([new Matrix4().makeTranslation(e[12] - w / 2 + x, e[13] - h / 2 + y, e[14] + d / 2 + 0.05).multiply(new Matrix4().makeScale(0.34, 0.56, 1)), new Color(random() < 0.8 ? "#ffb766" : "#a9c4ff").multiplyScalar(0.25 + random() * 0.55)]); }
  const o = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ toneMapped: false }), list.length); list.forEach(([m, c], i) => { o.setMatrixAt(i, m); o.setColorAt(i, c); }); o.computeBoundingSphere(); return o;
}
