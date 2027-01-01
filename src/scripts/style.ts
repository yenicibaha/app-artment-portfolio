import type { BirdFiles } from "./bird";

/** What a visitor of the demo may try out in the address: ?bird=robin&body=%23ff0000&windows=shutters&tone=…&wall=…&music=… */
export interface Style { bird: BirdFiles; windows: { kind: string; color?: string }; wall?: string }
const COLOR = /^#[\da-f]{6}$/i;

export function readStyle(): Style & { music?: string } {
  const own = JSON.parse(document.getElementById("style-data")!.textContent!) as Style & { gallery: boolean };
  if (!own.gallery) return own;
  const q = new URLSearchParams(location.search), word = (k: string) => q.get(k)?.replace(/[^\w-]/g, "") || undefined, color = (k: string) => { const v = q.get(k); return v && COLOR.test(v) ? v : undefined; };
  const bird = word("bird"), windows = word("windows");
  return {
    bird: { ...own.bird, ...(bird && { kind: bird, body: undefined, wings: undefined, beak: undefined }), ...Object.fromEntries(["body", "wings", "beak"].filter((k) => color(k)).map((k) => [k, color(k)])) },
    windows: { ...(windows ? { kind: windows } : own.windows), ...(color("tone") && { color: color("tone") }) },
    wall: color("wall") ?? own.wall, music: word("music"),
  };
}

/** For the pages without 3D: hangs something else in the windows, drawn with CSS. `own` is what their pictures already show. */
export function dress(own: string) {
  const { kind, color } = readStyle().windows; if (kind === own && !color) return;
  document.documentElement.dataset.windows = kind; if (color) document.documentElement.style.setProperty("--tone", color);
}
