import { AdditiveBlending, Color, DirectionalLight, HemisphereLight, MathUtils, Mesh, PlaneGeometry, ShaderMaterial, PerspectiveCamera, Raycaster, Vector2, Vector3, type Object3D, type Scene as World, type Texture, type WebGLRenderer } from "three";
import { createBird } from "./bird";
import { createCover } from "./cover";
import type { Scene as Flyable, Stage } from "./fly";
import { TIME } from "./night";
import { createPace } from "./pace";
import { createPictures } from "./picture";

// The flight past large windows, shared by Skyscraper and Glass boxes: one building, one picture window per app.
export interface Window { glass: Mesh; uniforms: { a: { value: Texture }; b: { value: Texture }; fitA: { value: Vector2 }; fitB: { value: Vector2 }; open: { value: number }; turn: { value: number } } }
export interface Home { cx: number; cy: number; z: number; w: number; h: number; /** The part of it that is glass. */ W: number; H: number }
export interface Stop { pos: Vector3; look: Vector3; perch: Vector3; shift: Vector2; size: number }
interface Options extends Stage {
  renderer: WebGLRenderer; scene: World; camera: PerspectiveCamera; root: Object3D; sky: Object3D; windows: Window[]; homes: Home[]; pictures: { cover: string; inside: string; far?: string; color: string }[];
  /** The whole route for this shape of screen: the ground, every window, the whole building. */
  route(aspect: number): Stop[]; ready(): boolean; low: number; each?(camera: PerspectiveCamera): void;
}
const { lerp, clamp, damp, smootherstep } = MathUtils;
export function aimAt(camera: PerspectiveCamera, look: Vector3, shift: { x: number; y: number }, w: number, h: number) { camera.lookAt(look); camera.setViewOffset(w, h, shift.x * w, shift.y * h, w, h); }

export function createGlide({ canvas, still, style, onEmpty, renderer, scene, camera, root, sky, windows, homes, pictures, route, ready, low, each }: Options): Flyable {
  const last = homes.length + 1; let shown = false;
  scene.add(new HemisphereLight("#e8edff", "#cfc4c4", 2.7));
  const sun = new DirectionalLight("#ffe9d6", 1.6); sun.position.set(-3, 5, 6); scene.add(sun);
  const { bird, flap } = createBird(style.bird); scene.add(bird);
  const covers = homes.map((b, i) => { if (style.windows.kind === "glass") return; const c = createCover(style.windows.kind, b.W, b.H, { color: style.windows.color, seed: i }); c.root.position.set(b.cx, b.cy, b.z + 0.02); c.hits.forEach((h) => (h.userData.home = i)); root.add(c.root); return c; });
  windows.forEach((w, i) => (w.glass.userData.home = i));

  // ---- sharp pictures arrive just before their window does
  const sharp = createPictures(renderer, pictures, (i) => homes[i].W / homes[i].H, (i, a, b) => { const u = windows[i].uniforms; u.a.value = a.texture; u.b.value = b.texture; u.fitA.value = a.fit; u.fitB.value = b.fit; });
  // An open window throws the colour of its app on the wall around it.
  const spill = homes.map((b, i) => {
    const o = new Mesh(new PlaneGeometry(b.w + 14, b.h + 12), new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new Color(pictures[i].color) }, half_: { value: new Vector2(b.w / 2, b.h / 2) } },
      vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
      fragmentShader: "uniform float k; uniform vec3 c; uniform vec2 half_; varying vec2 p; void main(){ vec2 q = max(abs(p) - half_, 0.); float d = length(q); gl_FragColor = vec4(c*k*.11*exp(-d*.75)*smoothstep(5., 2., d)*step(.001, d), 1.);\n#include <colorspace_fragment>\n}" }));
    o.position.set(b.cx, b.cy, b.z - 0.6); o.renderOrder = 3; root.add(o); return o;
  });

  let width = 0, height = 0, stops: Stop[] = [];
  function resize() { width = canvas.clientWidth; height = canvas.clientHeight; renderer.setSize(width, height, false); camera.aspect = width / height; stops = route(camera.aspect); }
  const pace = createPace(renderer, () => renderer.setSize(width, height, false));

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const eye = new Vector3(), look = new Vector3(), shift = new Vector2(), where = new Vector3(), before = new Vector3(), speed = new Vector3(), aim = new Vector3(), step = new Vector3();
  const state = homes.map(() => ({ open: 0, flipped: false, since: 0 }));
  let target = 0, cam = 0, wing = 0, flight = 0, clock = 0, lastTime = 0, lastTick = 0, odd = false, running = true;
  const between = (u: number, from: number, to: number) => { const i = Math.min(last - 1, Math.floor(u)); return { a: stops[i], b: stops[i + 1], e: smootherstep(u - i, from, to) }; };

  function frame(ms: number) {
    if (!running) return;
    requestAnimationFrame(frame);
    // At rest only the wings move: every other picture is enough.
    const calm = shown && Math.abs(cam - target) < 0.004 && Math.abs(wing - target) < 0.004;
    pace.tick(ms - lastTick, calm); lastTick = ms;
    odd = !odd; if (calm && odd) return;
    const dt = Math.min(0.05, (ms - lastTime) / 1000 || 0.016); lastTime = ms; clock += dt; if (!still) TIME.value = clock;
    cam = damp(cam, target, 3.4, dt); wing = damp(wing, target, 4.6, dt);

    // Bird: leaves early, arrives early, then hovers at the corner of the window.
    const g = between(wing, 0.08, 0.78), arc = Math.sin(Math.PI * g.e), big = lerp(g.a.size, g.b.size, g.e);
    where.lerpVectors(g.a.perch, g.b.perch, g.e); where.z += arc * 6;
    flight = damp(flight, arc > 0.05 ? 1 : 0, 5, dt);
    speed.lerp(step.copy(where).sub(before).divideScalar(dt * big), 0.2); before.copy(where);
    bird.position.copy(where); bird.scale.setScalar(big); if (!still) bird.position.y += Math.sin(clock * 2.1) * 0.05 * big;
    aim.copy(speed).setZ(speed.z + 0.4);
    const rest = g.e > 0.5 ? g.b : g.a, yaw = flight > 0.3 ? Math.atan2(aim.x, aim.z) : rest.perch.x < rest.look.x ? 0.95 : -0.95;
    const turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.y += turn * Math.min(1, dt * 6);
    bird.rotation.x = damp(bird.rotation.x, -clamp(speed.y * 0.09, -0.6, 0.75) * flight - 0.5 * (1 - flight), 5, dt);
    bird.rotation.z = damp(bird.rotation.z, clamp(turn, -0.5, 0.5) * flight, 5, dt);
    if (!still) flap(dt * lerp(1.1, 1.5, flight));

    // Camera: holds still at a window, swings out in between so that the whole façade passes by.
    const c = between(cam, 0.14, 0.9), hop = c.a.look.distanceTo(c.b.look), swing = Math.sin(Math.PI * c.e) * (cam > 1 && cam < last - 1 ? 6 + hop * 0.6 : 0);
    mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt);
    eye.lerpVectors(c.a.pos, c.b.pos, c.e); look.lerpVectors(c.a.look, c.b.look, c.e); shift.lerpVectors(c.a.shift, c.b.shift, c.e);
    const reach = eye.distanceTo(look) * 0.05;
    camera.position.set(eye.x + mouse.sx * reach, Math.max(low, eye.y - mouse.sy * reach * 0.7), eye.z + swing);
    aimAt(camera, look, shift, width, height); sky.position.copy(camera.position); each?.(camera);

    sharp.update(Math.round(target) - 1, cam > last - 0.5);
    state.forEach((h, i) => {
      const at = wing > i + 1 - 0.36 && sharp.has(i); h.open = damp(h.open, at !== h.flipped ? 1 : 0, covers[i] ? 2.8 : 1.9, dt); if (!shown && target > last - 0.5) h.open = +at; if (h.open > 0.998) h.open = 1; if (h.open < 0.001) h.open = 0;
      const u = windows[i].uniforms, cover = covers[i]; if (cover) { cover.set(h.open); u.open.value = 1; } else u.open.value = h.open;
      // Cover first, then a look inside the app, and back.
      if (Math.abs(target - i - 1) < 0.5 && h.open > 0.96 && !still) h.since += dt; else if (Math.abs(target - i - 1) >= 0.5) h.since = 0;
      (spill[i].material as ShaderMaterial).uniforms.k.value = h.open;
      u.turn.value = damp(u.turn.value, h.since % 6 > 2.4 ? 1 : 0, 3.2, dt);
    });
    renderer.render(scene, camera);
    // Seen from afar, the building appears with all its pictures in place.
    if (ready() && !shown && (target < last - 0.5 || homes.every((_, i) => sharp.has(i)))) { shown = true; canvas.classList.add("ready"); }
  }

  const ray = new Raycaster(), spot = new Vector2();
  return {
    /** 0 is the ground, then the windows, then the whole building. */
    fly(u) { target = clamp(u, 0, last); },
    jump(u) { target = cam = wing = clamp(u, 0, last); },
    resize,
    point(x, y) { if (!still) { mouse.x = (x / width) * 2 - 1; mouse.y = (y / height) * 2 - 1; } },
    knock(x, y) {
      ray.setFromCamera(spot.set((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      const hit = ray.intersectObjects([...windows.map((w) => w.glass), ...covers.flatMap((c) => c?.hits ?? [])], false)[0];
      if (hit) { const h = state[hit.object.userData.home as number]; h.flipped = !h.flipped; } else if (low > 2 && ray.ray.direction.z < -0.2 && Math.abs(x / width - 0.5) < 0.3) onEmpty();
    },
    start() { resize(); before.copy(stops[0].perch); requestAnimationFrame(frame); },
    pause(off) { if (running === !off) return; running = !off; if (running) requestAnimationFrame(frame); },
  };
}
