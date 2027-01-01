import { SRGBColorSpace, Texture, Vector2, type WebGLRenderer } from "three";

/** A picture from its original file. `fit` is the part of it that fills a frame of the given shape, centred like `object-fit: cover`. */
export interface Picture { texture: Texture; fit: Vector2 }

interface Opened { bitmap?: ImageBitmap; w: number; h: number }
let helper: Worker | null | undefined, count = 0; const waiting = new Map<number, (o: Opened) => void>();
/** Asks the helper thread for a picture. Nothing comes back for SVG files and in browsers that cannot do it there. */
function open(url: string, limit: number): Promise<Opened> {
  if (helper === undefined) try {
    helper = new Worker(new URL("./decode.ts", import.meta.url), { type: "module" });
    helper.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); };
    helper.onerror = () => { helper = null; waiting.forEach((done) => done({ w: 0, h: 0 })); waiting.clear(); };
  } catch { helper = null; }
  if (!helper) return Promise.resolve({ w: 0, h: 0 });
  return new Promise((done) => { waiting.set(++count, done); helper!.postMessage({ id: count, url: new URL(url, location.href).href, limit }); });
}

/** Loads the file as it is. Only what is wider than the screen could ever show is made smaller, in the browser; `most` asks for less, for pictures far away. */
export async function loadPicture(renderer: WebGLRenderer, url: string, ratio: number, most = Infinity): Promise<Picture> {
  const shown = renderer.domElement.clientWidth * devicePixelRatio, limit = Math.min(renderer.capabilities.maxTextureSize, Math.max(2048, shown * 2), most);
  let { bitmap, w, h } = await open(url, limit); const img = new Image();
  if (!bitmap) { img.src = url; await img.decode(); w = img.naturalWidth; h = img.naturalHeight; }
  const texture = new Texture(bitmap ?? img); texture.flipY = !bitmap; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 16; texture.needsUpdate = true;
  renderer.initTexture(texture); if (bitmap) texture.addEventListener("dispose", () => bitmap.close());
  const own = w / h; return { texture, fit: own > ratio ? new Vector2(ratio / own, 1) : new Vector2(1, own / ratio) };
}

/** Full pictures for the windows near the bird, small ones for those already passed, nothing for the rest. Keeps the memory of a phone free. */
export function createPictures(renderer: WebGLRenderer, list: { cover: string; inside: string; far?: string }[], ratio: (i: number) => number, wear: (i: number, a: Picture, b: Picture) => void) {
  const state = list.map(() => ({ has: 0, tried: false, busy: false, worn: [] as Texture[] }));
  return {
    /** Whether a window has something to show; also true when its picture could not be loaded. */
    has: (i: number) => state[i].tried,
    /** `at` is the window the bird is heading for, counted from 0. */
    update(at: number, all: boolean) {
      state.forEach((s, i) => {
        const want = Math.abs(i - at) <= 1 ? 2 : s.has || all ? 1 : 0;
        if (s.busy || want === s.has || (want === 1 && s.has === 2 && Math.abs(i - at) <= 2)) return;
        s.busy = true; const most = want === 1 ? 1024 : Infinity, { cover, far = cover } = list[i], inside = want === 1 ? cover : list[i].inside;
        const first = loadPicture(renderer, want === 1 ? far : cover, ratio(i), most);
        Promise.all([first, inside === cover ? first : loadPicture(renderer, inside, ratio(i), most)]).then(([a, b]) => {
          wear(i, a, b); s.worn.forEach((t) => t.dispose()); s.worn = [...new Set([a.texture, b.texture])]; s.has = want; s.busy = false; s.tried = true;
        }).catch(() => { s.has = want; s.busy = false; s.tried = true; });
      });
    },
  };
}
