const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** A colour for every place in the list, and dice that always fall the same way for the same name. */
function dice(name: string, index: number) {
  let seed = [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return { random, hue: (index * 137 + 215 + Math.floor(random() * 30)) % 360 };
}
export const tone = (name: string, index: number) => { const { hue } = dice(name, index), a = 0.42, f = (n: number) => { const k = (n + ((hue + 35) % 360) / 30) % 12; return Math.round(255 * (0.66 - a * 0.8 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${f(0)}${f(8)}${f(4)}`; };

/** Draws an icon for an app that has none, in the colours of its poster. */
export function icon(name: string, index: number) {
  const { random, hue } = dice(name, index), light = `hsl(${(hue + 35) % 360} 95% 70%)`, kind = index % 4;
  let art = "";
  if (kind === 0) for (let i = 0; i < 4; i++) art += `<circle cx="256" cy="256" r="${54 + i * 46}" stroke-dasharray="${120 + random() * 400} ${40 + random() * 70}" transform="rotate(${random() * 360} 256 256)"/>`;
  if (kind === 1) for (let i = 0; i < 5; i++) { const h = 90 + random() * 250; art += `<rect x="${91 + i * 70}" y="${420 - h}" width="46" height="${h}" rx="23" fill="${light}" stroke="none"/>`; }
  if (kind === 2) for (let i = 0; i < 5; i++) art += `<path d="M70 ${130 + i * 62}C170 ${60 + i * 62 + random() * 40} 330 ${210 + i * 62 - random() * 40} 442 ${120 + i * 62}"/>`;
  if (kind === 3) for (let i = 0; i < 9; i++) art += `<rect x="${98 + (i % 3) * 112}" y="${98 + Math.floor(i / 3) * 112}" width="92" height="92" rx="22" fill="${light}" fill-opacity="${random() < 0.5 ? 1 : 0.25}" stroke="none"/>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 512 512"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="hsl(${hue} 68% 40%)"/><stop offset="1" stop-color="hsl(${hue} 70% 17%)"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/><g fill="none" stroke="${light}" stroke-width="24" stroke-linecap="round">${art}</g></svg>`)}`;
}

/** Draws a poster for a project that has no picture: 2048 x 1000, always the same for the same name. */
export function cover(name: string, line: string, inside: boolean, index: number) {
  const { random, hue } = dice(name, index), kind = index % 4, light = `hsl(${(hue + 35) % 360} 95% 68%)`, deep = `hsl(${hue} 70% 13%)`, mid = `hsl(${hue} 68% ${inside ? 24 : 36}%)`;
  let art = "";
  if (kind === 0) for (let i = 0; i < 9; i++) art += `<circle cx="1560" cy="500" r="${70 + i * 62}" stroke-dasharray="${60 + random() * 500} ${20 + random() * 120}" transform="rotate(${random() * 360} 1560 500)"/>`;
  if (kind === 1) for (let i = 0; i < 14; i++) { const h = 120 + random() * 640; art += `<rect x="${1090 + i * 62}" y="${880 - h}" width="38" height="${h}" rx="19" fill="${light}" fill-opacity="${0.25 + random() * 0.7}" stroke="none"/>`; }
  if (kind === 2) for (let i = 0; i < 12; i++) art += `<path d="M1040 ${160 + i * 62}C1300 ${20 + i * 62 + random() * 120} 1640 ${330 + i * 62 - random() * 120} 2090 ${140 + i * 62}"/>`;
  if (kind === 3) for (let i = 0; i < 40; i++) art += `<rect x="${1110 + (i % 8) * 108}" y="${190 + Math.floor(i / 8) * 128}" width="92" height="112" rx="16" fill="${light}" fill-opacity="${random() < 0.4 ? 0.85 : 0.12}" stroke="none"/>`;
  const wrap = (text: string, most: number, lines: number) => { const out = [""]; for (const w of text.split(" ")) (out.at(-1)! + " " + w).trim().length > most && out.at(-1) ? out.push(w) : (out[out.length - 1] = (out.at(-1)! + " " + w).trim()); return out.slice(0, lines); };
  const title = wrap(name, 11, 2), size = Math.min(190, 1500 / Math.max(...title.map((t) => t.length), 6)), top = 480 - (title.length - 1) * size * 0.5;
  const words = [...title.map((t, i) => `<text x="130" y="${top + i * size}" font-size="${size}" font-weight="800" fill="#fff" letter-spacing="-4">${safe(t)}</text>`), ...wrap(line, 26, 3).map((t, i) => `<text x="136" y="${top + title.length * size - size * 0.28 + i * 74}" font-size="60" font-weight="600" fill="${light}">${safe(t)}</text>`)];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="3072" height="1500" viewBox="0 0 2048 1000" font-family="Helvetica Neue,Helvetica,Arial,sans-serif"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><rect width="2048" height="1000" fill="url(#g)"/><g fill="none" stroke="${light}" stroke-width="20" stroke-linecap="round" opacity="${inside ? 0.55 : 1}">${art}</g>${words.join("")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
