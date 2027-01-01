import sharp from "sharp";
import { open } from "../lib/apps";
const { apps, site, t } = open(new URL("https://x.dev/"));

/** The picture shown when somebody shares the page: your building, one lit window per app. */
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export async function GET() {
  const size = Math.min(86, 1050 / Math.max(site.building.length, 8)), lit = new Map(apps.slice(0, 28).map((a, i) => [(i * 11 + 3) % 28, a.color]));
  let windows = ""; for (let i = 0; i < 28; i++) windows += `<rect x="${830 + (i % 4) * 78}" y="${84 + Math.floor(i / 4) * 68}" width="52" height="44" fill="${lit.get(i) ?? "#11132a"}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="Helvetica,Arial,DejaVu Sans,sans-serif"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#0b0d2a"/><stop offset="1" stop-color="#5a3560"/></linearGradient></defs><rect width="1200" height="630" fill="url(#s)"/><path d="M806 50h332v580H806z" fill="#2a2c44"/><path d="M790 40h364v18H790z" fill="#ededed"/>${windows}<path d="M930 566h84v64h-84z" fill="#ffc477"/><text x="70" y="300" font-weight="800" font-size="${size}" fill="#fff">${safe(site.building)}</text><text x="72" y="362" font-size="36" fill="#ffd9a0">${safe(`${t.count(apps.length)}, ${t.one}`)}</text></svg>`;
  return new Response(new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer()), { headers: { "Content-Type": "image/png" } });
}
