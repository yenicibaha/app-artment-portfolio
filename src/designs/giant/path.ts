import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import screens from "./screens.json" with { type: "json" };

// The flight around the building, exactly as it was filmed: with it, live pictures land on the screens of every frame.
export const SCREENS = screens as { x: number; y: number; z: number; w: number; h: number }[];
export const LAST = SCREENS.length + 1;
const { lerp, clamp } = MathUtils;
const tan = (deg: number) => Math.tan(MathUtils.degToRad(deg));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

export function filmCamera(wide: boolean) {
  const fov = wide ? 46 : MathUtils.radToDeg(2 * Math.atan((tan(30) * 19) / 16));
  return new PerspectiveCamera(fov, wide ? 16 / 9 : 9 / 19, 0.5, 2500);
}

/** Where the camera stands and looks at stop `i`: 0 is the street, then one per screen, then the whole building. */
function stop(i: number, wide: boolean): [Vector3, Vector3] {
  if (i === 0) return wide ? [new Vector3(-40, 30, 205), new Vector3(-46, 78, 0)] : [new Vector3(-36, 26, 232), new Vector3(-1, 128, 0)];
  if (i === LAST) return wide ? [new Vector3(88, 64, 215), new Vector3(-52, 88, 0)] : [new Vector3(60, 46, 228), new Vector3(0, 124, 0)];
  const b = SCREENS[i - 1], VH = 2 * tan(wide ? 23 : 30), VW = VH * (wide ? 16 / 9 : 9 / 16), d = b.w / (VW * (wide ? (b.w > 20 ? 0.56 : 0.47) : 0.86)), s = i % 2 ? 1 : -1;
  return [new Vector3(b.x + s * d * 0.26, b.y - d * 0.1, b.z + d), new Vector3(b.x - (wide ? d * VW * 0.13 : 0), b.y - d * VH * (wide ? 0.02 : 0.13), b.z)];
}

export function aim(camera: PerspectiveCamera, u: number, wide: boolean) {
  const i = clamp(Math.floor(u), 0, LAST - 1), f = u - i, a = stop(i, wide), b = stop(i + 1, wide), e = lerp(f, ss(0.08, 0.92, f), 0.9);
  camera.position.lerpVectors(a[0], b[0], e); if (i > 0 && i < LAST - 1) camera.position.z += Math.sin(Math.PI * e) * 14;
  camera.up.set(0, 1, 0); camera.lookAt(a[1].lerp(b[1], e)); camera.updateMatrixWorld();
}
