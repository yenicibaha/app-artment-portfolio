/** The preview of the demo shows a page design from across the street: the whole building, standing alone. A tap walks up to it. */
const root = document.documentElement, main = document.querySelector<HTMLElement>("main");
if (main && root.classList.contains("far") && !document.querySelector(".city")) {
  main.dataset.was = main.style.cssText;
  const near = document.createElement("button"), wide = main.offsetWidth;
  main.querySelectorAll("img").forEach((i) => { i.loading = "eager"; });
  near.className = "near"; near.type = "button"; near.textContent = "Walk closer";
  const place = () => {
    const h = main.offsetHeight, room = innerHeight - 64, k = Math.min(1, (room - 14) / h, (innerWidth * 0.92) / wide);
    main.style.cssText += `;position:fixed;z-index:1;left:50%;bottom:64px;width:${wide}px;margin:0;transform-origin:50% 100%;transform:translateX(-50%) scale(${k})`;
  };
  document.body.append(near); place(); addEventListener("resize", place); addEventListener("load", place);
  const closer = () => {
    removeEventListener("resize", place); removeEventListener("load", place); near.remove();
    const end = () => { main.style.cssText = main.dataset.was ?? ""; root.classList.remove("far"); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return end();
    main.animate({ transform: `translate(-50%, ${main.offsetHeight - innerHeight + 64}px) scale(1)` }, { duration: 700, easing: "cubic-bezier(.5,0,.2,1)" }).finished.then(end, end);
  };
  for (const type of ["click", "wheel", "touchmove"]) addEventListener(type, (e) => { e.preventDefault(); closer(); }, { once: true, capture: true, passive: false });
}
