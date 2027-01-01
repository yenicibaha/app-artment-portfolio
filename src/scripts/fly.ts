import { createMusic } from "./music";
import { readStyle, type Style } from "./style";

/** What every filmed or live scene offers. Place 0 is the door, then one whole number per app, then the whole building. */
export interface Scene {
  fly(u: number): void; jump(u: number): void; resize(): void; start(): void; pause(off: boolean): void;
  point(x: number, y: number): void; knock(x: number, y: number): void;
}
export interface Stage { canvas: HTMLCanvasElement; still: boolean; style: Style; onEmpty: () => void }

/** Ties a scene to the page: scrolling flies, a tap knocks at a window. */
export function fly(create: (stage: Stage & any) => Scene) {
  const canvas = document.querySelector<HTMLCanvasElement>(".city")!, toast = document.querySelector<HTMLElement>(".toast")!, player = document.querySelector<HTMLButtonElement>(".music");
  const items = [...document.querySelectorAll<HTMLElement>(".street ol > li")], tabs = [...document.querySelectorAll<HTMLElement>(".dock a")], root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, style = readStyle(); if (player) createMusic(player, style.music);
  let hush = 0;
  const onEmpty = () => { toast.textContent = toast.dataset.text!; toast.classList.add("on"); clearTimeout(hush); hush = window.setTimeout(() => { toast.classList.remove("on"); toast.textContent = ""; }, 3200); };
  root.classList.add("fly");
  let scene: Scene;
  try { scene = create({ canvas, still, style, onEmpty, ...JSON.parse(document.getElementById("city-data")!.textContent!) }); }
  catch (e) { root.classList.remove("fly", "loading"); console.warn(e); return; } // without WebGL the page stays a plain list

  // The page appears together with the building.
  const show = () => { if (canvas.classList.contains("ready")) { root.classList.remove("loading"); seen.disconnect(); } }, seen = new MutationObserver(show);
  seen.observe(canvas, { attributeFilter: ["class"] }); show();

  let step = 1, now = -2, far = root.classList.contains("far"); // the preview of the demo starts with the whole building
  const last = items.length + 1, where = () => scrollY / step;
  const update = () => {
    if (far && where() < 0.03) return scene.jump(last);
    if (far) { far = false; root.classList.remove("far"); }
    const u = Math.min(last, Math.max(0, where())), near = Math.round(u), k = Math.abs(u - near) < 0.34 ? near : -1;
    still ? scene.jump(near) : scene.fly(u);
    root.classList.toggle("away", u > 0.3);
    if (k === now) return;
    now = k;
    items.forEach((li, i) => li.classList.toggle("on", i + 1 === k));
    tabs.forEach((a, i) => (i + 1 === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    const tab = tabs[k - 1]; if (tab) tab.parentElement!.scrollTo({ left: tab.offsetLeft - innerWidth / 2 + tab.offsetWidth / 2, behavior: still ? "instant" : "smooth" });
  };
  const measure = () => { step = items[0].offsetHeight; scene.resize(); update(); };
  scene.start(); measure(); if (!far) scene.jump(Math.min(last, where()));
  addEventListener("scroll", update, { passive: true });
  // Phones resize the window when their address bar hides: only a new width counts there.
  let wide = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== wide || matchMedia("(hover: hover)").matches) { wide = innerWidth; measure(); } });
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") scene.point(e.clientX, e.clientY); }, { passive: true });
  document.querySelector(".street")!.addEventListener("click", (e) => { const m = e as MouseEvent; if (!(m.target as Element).closest("a, button, .card")) scene.knock(m.clientX, m.clientY); });
  document.addEventListener("visibilitychange", () => scene.pause(document.hidden));

  if (document.documentElement.classList.contains("embed")) { const at = Number(new URLSearchParams(location.search).get("at")); if (at > 0) scrollTo({ top: Math.min(last, at) * step, behavior: "instant" }); } // the preview of the demo starts at a window
  if (location.search.includes("test")) Object.assign(window, { scene });
}
