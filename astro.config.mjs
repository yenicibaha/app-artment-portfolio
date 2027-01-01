import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { DESIGNS } from "./src/lib/designs.mjs";
import { PROFESSIONS } from "./src/lib/professions.mjs";

const config = JSON.parse(readFileSync(new URL("./apps/apps.json", import.meta.url), "utf8")), gallery = config.gallery === true;
const design = config.design ?? "tower", file = (id) => fileURLToPath(new URL(`./src/designs/${id}/Design.astro`, import.meta.url));
if (!DESIGNS.some((d) => d.id === design)) throw new Error(`apps/apps.json: there is no design called "${design}". Pick one of: ${DESIGNS.map((d) => d.id).join(", ")}.`);

const tracks = JSON.parse(readFileSync(new URL("./music/tracks.json", import.meta.url), "utf8")), folder = new URL("./music/", import.meta.url);
/** The songs a visitor can hear: yours, or all of them in the demo. */
const songs = gallery ? tracks.map((k) => k.file) : config.music === false ? [] : [(config.music === true || config.music === undefined ? tracks[0] : tracks.find((k) => k.id === config.music))?.file ?? config.music];
for (const k of songs) if (!existsSync(new URL(encodeURIComponent(k), folder))) throw new Error(`apps/apps.json: there is no song called "${k}" in the music folder. Pick one of: ${tracks.map((t) => t.id).join(", ")}, or put your own file there.`);

/** Only your design ends up on your site. With "gallery": true the front page is the studio, and /designs/ has all of them. */
const building = {
  name: "app-artment",
  hooks: {
    "astro:config:setup"({ injectRoute, updateConfig }) {
      const studio = fileURLToPath(new URL("./src/components/Studio.astro", import.meta.url));
      updateConfig({ vite: { resolve: { alias: { "#design": gallery ? studio : file(design) } } } });
      if (gallery) for (const { id } of DESIGNS) {
        injectRoute({ pattern: `/designs/${id}/`, entrypoint: file(id) });
        for (const p of PROFESSIONS) if (existsSync(new URL(`./apps/examples/${p.id}.json`, import.meta.url))) injectRoute({ pattern: `/for/${p.id}/${id}/`, entrypoint: file(id) });
      }
    },
    "astro:server:setup"({ server }) {
      server.middlewares.use((req, res, next) => {
        const name = /\/music\/([^/?]+)$/.exec((req.url ?? "").split("?")[0])?.[1];
        if (!name || !songs.includes(decodeURIComponent(name))) return next();
        res.setHeader("Content-Type", name.endsWith(".mp3") ? "audio/mpeg" : "audio/mp4"); createReadStream(new URL(name, folder)).pipe(res);
      });
    },
    "astro:build:done"({ dir }) { if (songs.length) mkdirSync(new URL("music/", dir), { recursive: true }); for (const k of songs) copyFileSync(new URL(encodeURIComponent(k), folder), new URL(`music/${encodeURIComponent(k)}`, dir)); },
  },
};

// GitHub Pages fills these in by itself. Anywhere else, set SITE to your address, for example https://example.com
export default defineConfig({
  site: process.env.SITE || "https://example.com",
  base: process.env.BASE || "/",
  ...(gallery && { redirects: { "/designs": `${(process.env.BASE || "").replace(/\/$/, "")}/` } }),
  integrations: [building, sitemap({ filter: (page) => !/\/(designs|for)\//.test(page) })],
});
