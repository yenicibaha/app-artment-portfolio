import { MathUtils, PerspectiveCamera, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import type { Scene as Flyable, Stage } from "../../scripts/fly";
import { createGlide, type Stop } from "../../scripts/glide";
import { createCar, type CarFiles } from "../tower/car";
import { createBuilding, SCREENS, type Files } from "./building";

interface Options extends Stage { files: Files; flats: { screen: number; cover: string; inside: string; far?: string; color: string }[]; car: CarFiles; name: string }
const tan = (deg: number) => Math.tan(MathUtils.degToRad(deg));

export function createCity({ files, flats, car: carFiles, name, ...stage }: Options): Flyable {
  const renderer = new WebGLRenderer({ canvas: stage.canvas, antialias: true, powerPreference: "high-performance" }), scene = new Scene(), camera = new PerspectiveCamera(46, 1, 1, 3000);
  const building = createBuilding(files, name, stage.style.wall); scene.add(building.root);
  const homes = flats.map((f) => { const s = SCREENS[f.screen]; return { cx: s.x, cy: s.y, z: s.z, w: s.w, h: s.h, W: s.w, H: s.h }; });
  const car = createCar(carFiles, () => {}); car.scale.setScalar(1.75); car.position.set(24, 0.02, 26.4); car.rotation.y = -Math.PI / 2; scene.add(car);

  // From the avenue up, screen by screen, and out again to see all of it.
  const route = (aspect: number): Stop[] => {
    const wide = aspect > 1.05, VH = 2 * tan(wide ? 23 : 30), VW = VH * aspect, far = wide ? 1 : Math.max(1, 0.5 / aspect); camera.fov = wide ? 46 : 60; camera.updateProjectionMatrix();
    return [
      wide ? { pos: new Vector3(-40, 26, 205), look: new Vector3(-46, 78, 0), shift: new Vector2(), perch: new Vector3(6, 52, 60), size: 8 } : { pos: new Vector3(-34 * far, 24, 226 * far), look: new Vector3(-2, 116, 0), shift: new Vector2(), perch: new Vector3(6, 40, 60), size: 9 },
      ...homes.map((b, i) => {
        const d = Math.max(b.w / (VW * (wide ? (b.w > 20 ? 0.56 : 0.47) : 0.88)), b.h / (0.6 * VH)), s = i % 2 ? -1 : 1, look = new Vector3(b.cx, b.cy, b.z);
        return { look, pos: new Vector3(b.cx + s * d * 0.26, b.cy - d * 0.1, b.z + d), shift: new Vector2(wide ? -0.13 : 0, wide ? 0.02 : 0.12), perch: new Vector3(b.cx + s * b.w * 0.44, b.cy + b.h * 0.5 + d * 0.045, b.z + d * 0.13), size: d / 9 };
      }),
      wide ? { pos: new Vector3(88, 64, 215), look: new Vector3(-52, 88, 0), shift: new Vector2(), perch: new Vector3(36, 70, 70), size: 9 } : { pos: new Vector3(66 * far, 48, 254 * far), look: new Vector3(0, 126, 0), shift: new Vector2(), perch: new Vector3(18, 62, 70), size: 9 },
    ];
  };
  return createGlide({ ...stage, renderer, scene, camera, root: building.root, sky: building.sky, windows: flats.map((f) => building.windows[f.screen]), homes, pictures: flats, route, ready: () => building.ready, low: 3 });
}
