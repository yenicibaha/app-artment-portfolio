import {
  DirectionalLight, HemisphereLight, MathUtils, Mesh, OrthographicCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, type Texture,
} from "three";
import { createBird, type BirdFiles } from "../../scripts/bird";
import type { Scene as Flyable, Stage } from "../../scripts/fly";
import { createFilm } from "./film";
import { LAST, SCREENS, aim, filmCamera } from "./path";

interface Options extends Stage { film: string; frames: { wide: number[]; tall: number[] }; bird: BirdFiles; flats: { screen: number; cover: string; inside: string }[] }
const { lerp, clamp, damp, smootherstep, smoothstep } = MathUtils;

/** The film below, and on a clear canvas above it the live screens and the stork. */
export function createCity({ canvas, film: dir, frames, bird: birdFiles, flats, still }: Options): Flyable {
  const glass = document.createElement("canvas"); glass.className = "over"; glass.setAttribute("aria-hidden", "true");
  glass.style.cssText = "position:fixed;inset:0;z-index:-1;width:100%;height:100lvh;pointer-events:none";
  const renderer = new WebGLRenderer({ canvas: glass, alpha: true, antialias: true, powerPreference: "high-performance" }); renderer.autoClear = false; canvas.after(glass);
  const film = createFilm(canvas, { wide: { dir: `${dir}/wide`, at: frames.wide, wide: true }, tall: { dir: `${dir}/tall`, at: frames.tall, wide: false } }, still);
  const last = flats.length + 1, stops = [0, ...flats.map((f) => f.screen + 1), LAST];
  /** From the page's count of places to the film's, which passes the dark screens too. */
  const inFilm = (u: number) => { const i = Math.min(last - 1, Math.floor(u)); return lerp(stops[i], stops[i + 1], u - i); };

  // ---- the screens: planes that stand exactly where the screens of the building were filmed
  const wall = new Scene(), loader = new TextureLoader(), eyes = { wide: filmCamera(true), tall: filmCamera(false) };
  const panes = flats.map(({ screen }) => {
    const b = SCREENS[screen], uniforms = { a: { value: null as Texture | null }, b: { value: null as Texture | null }, open: { value: 0 }, turn: { value: 0 }, w: { value: b.w } };
    const mesh = new Mesh(new PlaneGeometry(b.w, b.h), new ShaderMaterial({
      uniforms, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `uniform sampler2D a, b; uniform float open, turn, w; varying vec2 u;
        void main(){
          vec3 c = mix(texture2D(a, u).rgb, texture2D(b, u).rgb, smoothstep(0., .12, turn*1.12 - u.x));
          // Six panels clear one after another; thin joints stay between them.
          float n = 6., i = floor(u.x*n), o = smoothstep(0., 1., open*1.9 - (i/n)*.9), edge = min(fract(u.x*n), 1. - fract(u.x*n))*w/n;
          c *= mix(.55, 1., smoothstep(.02, .02 + fwidth(u.x)*w*1.2, edge));
          gl_FragColor = vec4(c, o);
          #include <colorspace_fragment>
        }`,
    }));
    mesh.position.set(b.x, b.y, b.z); mesh.visible = false; wall.add(mesh);
    return { mesh, uniforms, open: 0, flipped: false, since: 0 };
  });
  panes.forEach((p, i) => (p.mesh.userData.home = i));
  const asked = new Set<number>();
  function fetchPictures(i: number) {
    if (i < 0 || i >= flats.length || asked.has(i)) return;
    asked.add(i);
    const get = (url: string) => loader.loadAsync(url).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; renderer.initTexture(t); return t; });
    Promise.all([get(flats[i].cover), get(flats[i].inside)]).then(([a, b]) => { panes[i].uniforms.a.value = a; panes[i].uniforms.b.value = b; }, () => asked.delete(i));
  }

  // ---- the stork, on a flat stage where one unit is one pixel
  const air = new Scene(), flat = new OrthographicCamera(0, 1, 0, -1, -2000, 2000), { bird, flap } = createBird(birdFiles); air.add(bird);
  air.add(new HemisphereLight("#ffe9d2", "#6a5a9a", 2.6)); const sun = new DirectionalLight("#ffd9ae", 1.8); sun.position.set(-3, -2, 6); air.add(sun);

  let W = 1, H = 1, target = 0, u = 0, wing = 0, flight = 0, x = 0, y = 0, clock = 0, lastTime = 0, running = true, odd = false, perches: { x: number; y: number; size: number; side: number }[] = [];
  const v = new Vector3(), eye = () => (film.wide ? eyes.wide : eyes.tall);
  const onPage = (p: Vector3) => { const f = film.fit(), q = p.project(eye()); return { x: f.x + ((q.x + 1) / 2) * f.w, y: f.y + ((1 - q.y) / 2) * f.h }; };
  function resize() {
    film.resize(); W = canvas.clientWidth; H = canvas.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
    flat.right = W; flat.bottom = -H; flat.updateProjectionMatrix();
    const f = film.fit(); eye().setViewOffset(f.w, f.h, 0, 0, f.w, f.h);
    const wide = W > H, unit = H / (wide ? 8 : 11);
    perches = stops.map((place, i) => {
      if (i === 0 || i === last) return { x: W * (wide ? 0.52 : 0.8), y: H * (wide ? 0.42 : 0.5), size: unit * 0.9, side: 1 };
      aim(eye(), place, film.wide); const side = i % 2 ? 1 : -1, b = SCREENS[place - 1], p = onPage(v.set(b.x + (side * b.w) / 2, b.y + b.h / 2, b.z));
      return { x: clamp(p.x - side * unit * 0.3, unit * 0.7, W - unit * 0.7), y: p.y - unit * 0.18, size: unit, side: -side };
    });
    eye().setViewOffset(f.w, f.h, -f.x, -f.y, W, H); // draw only the part of the film the page shows
  }

  function frame(ms: number) {
    if (!running) return;
    requestAnimationFrame(frame);
    const calm = film.ready && Math.abs(target - wing) < 0.004 && Math.abs(u - target) < 0.001; odd = !odd; if (calm && odd) return; // at rest every other picture is enough
    const dt = Math.min(0.05, (ms - lastTime) / 1000 || 0.016); lastTime = ms; clock += dt; u = target; wing = still ? Math.round(target) : damp(wing, target, 5, dt);
    film.to(inFilm(target)); film.tick(ms);
    if (!film.ready) return;
    canvas.classList.add("ready");
    const near = Math.round(target) - 1; fetchPictures(near); fetchPictures(near + 1); fetchPictures(near - 1); if (target > last - 1) flats.forEach((_, i) => fetchPictures(i));
    panes.forEach((p, i) => {
      const n = p.uniforms, on = film.u > stops[i + 1] - 0.42; p.open = n.a.value ? damp(p.open, on !== p.flipped ? 1 : 0, 2.4, dt) : 0; if (p.open > 0.998) p.open = 1;
      if (i !== near) p.since = 0; else if (p.open > 0.96 && !still) p.since += dt;
      n.open.value = still ? (p.open > 0 ? 1 : 0) : p.open; n.turn.value = damp(n.turn.value, p.since % 6 > 2.4 ? 1 : 0, 3.2, dt); p.mesh.visible = p.open > 0.002;
    });
    aim(eye(), film.seen, film.wide);
    renderer.clear(); renderer.render(wall, eye());

    const i = Math.min(last - 1, Math.floor(wing)), a = perches[i], b = perches[i + 1], e = smootherstep(wing - i, 0.12, 0.84), arc = Math.sin(Math.PI * e);
    const nx = lerp(lerp(a.x, b.x, e), W * 0.5, arc * 0.35), ny = lerp(lerp(a.y, b.y, e), H * 0.4, arc * 0.6), dx = (b.x - a.x) * Math.sign(target - wing || 1), lean = clamp((nx - x) / (dt * W * 0.8), -1, 1); x = nx; y = ny;
    flight = damp(flight, arc > 0.06 ? 1 : 0, 6, dt);
    const yaw = flight > 0.35 ? (dx < 0 ? -1 : 1) * 1.9 : (e > 0.5 ? b.side : a.side) * 0.95, turn = Math.atan2(Math.sin(yaw - bird.rotation.y), Math.cos(yaw - bird.rotation.y));
    bird.rotation.y += turn * Math.min(1, dt * 6); bird.rotation.x = damp(bird.rotation.x, lerp(-0.5, -0.15, flight), 5, dt); bird.rotation.z = damp(bird.rotation.z, -lean * 0.3 * flight, 5, dt);
    const s = lerp(a.size, b.size, e) * (1 + arc * 0.55); bird.scale.setScalar(s); bird.position.set(x, -y + (still ? 0 : Math.sin(clock * 2.1) * s * 0.05), 0);
    if (!still) flap(dt * lerp(1.1, 1.5, smoothstep(flight, 0, 1)));
    renderer.clearDepth(); renderer.render(air, flat);
  }

  const ray = new Raycaster(), spot = new Vector2();
  return {
    fly(v) { target = clamp(v, 0, last); },
    jump(v) { target = u = wing = clamp(v, 0, last); film.jump(inFilm(target)); },
    resize,
    point() {},
    knock(px, py) {
      const cam = eye(); aim(cam, film.seen, film.wide);
      ray.setFromCamera(spot.set((px / W) * 2 - 1, 1 - (py / H) * 2), cam);
      const hit = ray.intersectObjects(panes.map((p) => p.mesh), false)[0]; if (hit) { const p = panes[hit.object.userData.home as number]; p.flipped = !p.flipped; }
    },
    start() { resize(); requestAnimationFrame(frame); },
    pause(off) { if (running === !off) return; running = !off; if (running) requestAnimationFrame(frame); },
  };
}
