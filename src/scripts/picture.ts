import { SRGBColorSpace, Texture, Vector2, type WebGLRenderer } from "three";

/** A picture from its original file. `fit` is the part of it that fills a frame of the given shape, centred like `object-fit: cover`. */
export interface Picture { texture: Texture; fit: Vector2 }

/** Loads the file as it is. Only what is wider than the screen could ever show is made smaller, in the browser; `most` asks for less, for pictures far away. */
export async function loadPicture(renderer: WebGLRenderer, url: string, ratio: number, most = Infinity): Promise<Picture> {
  const img = new Image(); img.src = url; await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight, shown = renderer.domElement.clientWidth * devicePixelRatio;
  const limit = Math.min(renderer.capabilities.maxTextureSize, Math.max(2048, shown * 2), most), k = Math.min(1, limit / Math.max(w, h));
  // Decoded off the main thread, so that a large picture does not stop the flight.
  const bitmap = await createImageBitmap(img, { imageOrientation: "flipY", premultiplyAlpha: "none", ...(k < 1 && { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: "high" as const }) }).catch(() => null);
  const texture = new Texture(bitmap ?? img); texture.flipY = !bitmap; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 16; texture.needsUpdate = true;
  renderer.initTexture(texture); if (bitmap) texture.addEventListener("dispose", () => bitmap.close());
  const own = w / h; return { texture, fit: own > ratio ? new Vector2(ratio / own, 1) : new Vector2(1, own / ratio) };
}

/** Full pictures for the windows near the bird, small ones for those already passed, nothing for the rest. Keeps the memory of a phone free. */
export function createPictures(renderer: WebGLRenderer, list: { cover: string; inside: string }[], ratio: (i: number) => number, wear: (i: number, a: Picture, b: Picture) => void) {
  const state = list.map(() => ({ has: 0, busy: false, worn: [] as Texture[] }));
  return {
    /** `at` is the window the bird is heading for, counted from 0. */
    update(at: number, all: boolean) {
      state.forEach((s, i) => {
        const want = Math.abs(i - at) <= 1 ? 2 : s.has || all ? 1 : 0;
        if (s.busy || want === s.has || (want === 1 && s.has === 2 && Math.abs(i - at) <= 2)) return;
        s.busy = true; const most = want === 1 ? 1024 : Infinity, { cover, inside } = list[i];
        const first = loadPicture(renderer, cover, ratio(i), most);
        Promise.all([first, inside === cover ? first : loadPicture(renderer, inside, ratio(i), most)]).then(([a, b]) => {
          wear(i, a, b); s.worn.forEach((t) => t.dispose()); s.worn = [...new Set([a.texture, b.texture])]; s.has = want; s.busy = false;
        }).catch(() => { s.has = want; s.busy = false; });
      });
    },
  };
}
