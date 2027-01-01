import { AnimationMixer, BufferAttribute, Color, ConeGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, type BufferGeometry, type Material } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/** `body` and `wings` recolour the bird; the stork only has one coat of feathers, so there `body` tints all of it. */
export interface BirdFiles { kind: string; body?: string; wings?: string; beak?: string; model?: string; skins?: Record<string, string> }
export interface Bird { bird: Group; flap(dt: number, rest?: number): void }

/** A bird looking along +z, its wings about one unit across. */
export function createBird(files: BirdFiles): Bird { return files.kind === "stork" ? stork(files) : small(files); }

function stork({ model, skins, body }: BirdFiles): Bird {
  const bird = new Group(), loader = new TextureLoader(); bird.rotation.order = "YXZ";
  let mixer: AnimationMixer | undefined;
  new GLTFLoader().load(model!, ({ scene, animations }) => {
    scene.traverse((o) => {
      const m = o as Mesh; if (!m.isMesh) return;
      if (/pCube1/.test(m.name) || /pCube1/.test(m.parent?.name ?? "")) m.visible = false; // the bundle in its beak
      const skin = loader.load(skins![(m.material as Material).name.at(-1)!]); skin.flipY = false; skin.colorSpace = SRGBColorSpace;
      m.material = new MeshLambertMaterial({ map: skin, side: DoubleSide, color: body ?? "#fff" }); m.frustumCulled = false;
    });
    const turned = new Group(); scene.position.set(1.26, 0.2, 0); turned.add(scene); turned.rotation.y = Math.PI; turned.scale.setScalar(0.42); bird.add(turned);
    if (animations[0]) { mixer = new AnimationMixer(scene); mixer.clipAction(animations[0]).play(); mixer.update(0.3); }
  });
  return { bird, flap(dt) { mixer?.update(dt); } };
}

/** back, belly, wing, wing tip, beak; then how large the head is, how wide the wings are, and the tail: its length, its width and how deep it is forked. */
const KINDS: Record<string, { paint: string[]; head: number; wing: number; tail: number; fan: number; fork: number; hook?: boolean; wide?: number }> = {
  swallow: { paint: ["#27408f", "#f3e6d2", "#2f4aa3", "#182757", "#20222c"], head: 1, wing: 1.08, tail: 0.5, fan: 0.16, fork: 0.24 },
  robin: { paint: ["#7b5c40", "#e8602a", "#80603f", "#4f3c2c", "#33271d"], head: 1.18, wing: 0.86, tail: 0.3, fan: 0.08, fork: 0.03, wide: 1.16 },
  parrot: { paint: ["#1f9d4d", "#ffc928", "#1e8fd0", "#1b4fb0", "#2b2b30"], head: 1.2, wing: 1, tail: 0.62, fan: 0.06, fork: -0.16, hook: true },
  owl: { paint: ["#8a6a48", "#e9d7b6", "#94734e", "#5d4630", "#e0a437"], head: 1.62, wing: 1.06, tail: 0.24, fan: 0.12, fork: -0.03, hook: true, wide: 1.34 },
  gull: { paint: ["#f5f7fb", "#ffffff", "#aab6c6", "#20242d", "#ffb323"], head: 1.05, wing: 1.26, tail: 0.3, fan: 0.13, fork: -0.03 },
};
export const BIRDS = ["stork", ...Object.keys(KINDS)];

function small({ kind, body, wings, beak }: BirdFiles): Bird {
  const k = KINDS[kind] ?? KINDS.swallow, [back, belly, wing, tip, bill] = k.paint, bird = new Group(), all = new Group(); bird.rotation.order = "YXZ"; bird.add(all); all.scale.setScalar(0.66);
  const own = body ? new Color(body) : null, tone = (c: string, o: Color | null, mix = 1) => (o ? o.clone().multiplyScalar(mix) : new Color(c));
  const paint = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  /** Two colours on one shape: `top` above, `below` underneath. */
  const two = (g: BufferGeometry, top: Color, below: Color, edge: number) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), q = new Color(); for (let i = 0; i < p.count; i++) q.copy(below).lerp(top, Math.min(1, Math.max(0, (p.getY(i) - edge) / 0.05 + 0.5))).toArray(c, i * 3); return g.setAttribute("color", new BufferAttribute(c, 3)); };
  const put = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); all.add(o); return o; };
  const light = own ? own.clone().lerp(new Color("#fff"), 0.55) : new Color(belly);
  const fat = k.wide ?? 1, outline = [[0, -0.44], [0.04, -0.38], [0.1, -0.2], [0.14, 0], [0.13, 0.16], [0.09, 0.28], [0, 0.34]].map(([x, y]) => new Vector2(x * fat, y));
  put(two(new LatheGeometry(outline, 26).rotateX(Math.PI / 2), tone(back, own), light, -0.015), paint);
  const r = 0.1 * k.head, hy = 0.07 + r * 0.25, hz = 0.27 + r * 0.45;
  put(two(new SphereGeometry(r, 24, 18), tone(back, own), light, kind === "robin" || kind === "owl" ? r * 0.35 : -r * 0.3), paint, 0, hy, hz);
  const horn = new MeshLambertMaterial({ color: beak ?? bill });
  const b = put(new ConeGeometry(k.hook ? 0.036 : 0.026, k.hook ? 0.085 : 0.13, 14).rotateX(Math.PI / 2 + (k.hook ? 0.75 : 0.08)), horn, 0, hy - r * 0.18, hz + r * (k.hook ? 1.02 : 1.35)); b.scale.y = k.hook ? 1.2 : 0.8;
  for (const s of [-1, 1]) {
    const big = kind === "owl" ? 2 : 1;
    if (big > 1) put(new SphereGeometry(0.046, 16, 12), new MeshBasicMaterial({ color: "#ffd75e" }), s * r * 0.44, hy + r * 0.2, hz + r * 0.68);
    put(new SphereGeometry(0.017 * big ** 0.6, 12, 10), new MeshBasicMaterial({ color: "#08080d" }), s * r * (big > 1 ? 0.5 : 0.76), hy + r * (big > 1 ? 0.2 : 0.26), hz + r * (big > 1 ? 1.04 : 0.58));
  }
  const inks = wings ? [new Color(wings), new Color(wings).multiplyScalar(0.55)] : own ? [own.clone().multiplyScalar(0.85), own.clone().multiplyScalar(0.45)] : [new Color(wing), new Color(tip)];
  const feather = inks.map((color) => new MeshLambertMaterial({ color, side: DoubleSide }));
  const sheet = (points: number[][]) => new ShapeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y)))).rotateX(Math.PI / 2);
  const L = k.tail, F = k.fan; put(sheet([[-0.045, -0.3], [0.045, -0.3], [F, -0.34 - L], [F * 0.35, -0.34 - L + k.fork * 0.75], [0, -0.34 - L + k.fork], [-F * 0.35, -0.34 - L + k.fork * 0.75], [-F, -0.34 - L]]), feather[1], 0, 0.01);
  /** Feathers as fingers along the back edge. */
  const fringe = (from: number[], to: number[], n: number, deep: number) => Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / (n * 2); return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - (i % 2 ? deep : 0)]; });
  const pairs = [-1, 1].map((s) => {
    const inner = new Group(), outer = new Group(), m = (p: number[][]) => p.map(([x, y]) => [x * s, y]);
    inner.add(new Mesh(sheet(m([[0, 0.17], [0.22, 0.23], [0.43, 0.2], ...fringe([0.43, -0.12], [0, -0.17], 4, 0.035)])), feather[0]));
    const cover = new Mesh(sheet(m([[0, 0.16], [0.22, 0.22], [0.43, 0.19], [0.43, 0.02], [0, -0.03]])), new MeshLambertMaterial({ color: inks[0].clone().lerp(new Color("#fff"), 0.16), side: DoubleSide })); cover.position.y = 0.004; inner.add(cover);
    outer.add(new Mesh(sheet(m([[0, 0.2], [0.3, 0.12], [0.62, -0.16], ...fringe([0.52, -0.17], [0, -0.12], 5, 0.045)])), feather[1]));
    const arm = new Mesh(sheet(m([[0, 0.19], [0.3, 0.11], [0.5, -0.05], [0.2, 0.0], [0, 0.0]])), feather[0]); arm.position.y = 0.004; outer.add(arm);
    inner.scale.x = k.wing; inner.position.set(s * 0.07, 0.06, 0.03); outer.position.x = s * 0.43; inner.add(outer); all.add(inner);
    return { s, inner, outer };
  });
  let beat = 0, calm = 0;
  const pose = () => { for (const { s, inner, outer } of pairs) {
    inner.rotation.z = s * (Math.sin(beat) * 0.72 * (1 - calm) - 0.95 * calm); inner.rotation.y = s * 1.25 * calm;
    outer.rotation.z = s * Math.sin(beat - 0.9) * 0.6 * (1 - calm); outer.rotation.y = s * 0.25 * calm;
  } all.position.y = -Math.cos(beat) * 0.025 * (1 - calm); };
  pose();
  return { bird, flap(dt, rest = 0) { calm += (rest - calm) * Math.min(1, dt * 6); beat += dt * 8.4; pose(); } };
}
