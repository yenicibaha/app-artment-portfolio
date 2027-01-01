import { MathUtils, PerspectiveCamera, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import type { Scene as Flyable, Stage } from "../../scripts/fly";
import { createGlide, type Stop } from "../../scripts/glide";
import { createCar, type CarFiles } from "./car";
import { CAR, PARKED, VIEW, box, createTower, hero, type TowerFiles } from "./tower";

interface Options extends Stage { files: TowerFiles; flats: { key: string; cover: string; inside: string; far?: string; color: string }[]; car: CarFiles; name: string; sign: [string, string] }
const { lerp, mapLinear } = MathUtils;

export function createCity({ files, flats, car: carFiles, name, sign, ...stage }: Options): Flyable {
  const renderer = new WebGLRenderer({ canvas: stage.canvas, antialias: true, powerPreference: "high-performance" }), scene = new Scene(), camera = new PerspectiveCamera(40, 1, 0.5, 1500);
  const tower = createTower(files, sign, name, stage.style.wall); scene.add(tower.root);
  const homes = flats.map((f) => { const b = box(f.key); return { ...b, W: b.w - 0.6, H: b.h - 0.6 }; });
  const car = createCar(carFiles, () => {}); car.scale.setScalar(CAR); car.position.set(PARKED.x, 0.02, PARKED.z); car.rotation.y = PARKED.turn; scene.add(car);

  // The forecourt, the lit windows from the smallest up to the largest, then the whole building.
  const route = (aspect: number): Stop[] => {
    const wide = aspect > 1.05, d = wide ? 116 : 172;
    return [
      { ...hero(aspect), perch: new Vector3(wide ? 3 : -2, wide ? 8 : 9, 16), size: 2.6 },
      ...homes.map((b, i) => {
        // Large windows also look larger: they fill more of the picture.
        const part = mapLinear(b.w, 8.6, 17.6, 0, 1), s = i % 2 ? 1 : -1, d = Math.max(b.w / ((wide ? lerp(0.46, 0.6, part) : lerp(0.8, 0.97, part)) * aspect * VIEW), b.h / (0.62 * VIEW)), look = new Vector3(b.cx, b.cy, b.z);
        return { look, pos: look.clone().add(new Vector3(s * d * 0.3, -d * 0.1, d * 0.95)), shift: new Vector2(wide ? -0.13 : 0, wide ? 0.03 : 0.12), perch: new Vector3(b.cx + s * b.w * 0.46, b.cy + b.h * 0.5 + d * 0.035, b.z + d * 0.1), size: d / 10.5 };
      }),
      { pos: new Vector3(0.5 * d, 22, 0.84 * d), look: new Vector3(0, 33, -4), shift: new Vector2(wide ? -0.2 : 0, wide ? 0.035 : -0.14), perch: new Vector3(wide ? 22 : 10, wide ? 40 : 30, 30), size: wide ? 3 : 3.6 },
    ];
  };
  return createGlide({ ...stage, renderer, scene, camera, root: tower.root, sky: tower.sky, windows: tower.windows.slice(-flats.length), homes, pictures: flats, route, ready: () => tower.ready, low: 1.6 });
}
