import { cpSync, createReadStream, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { DESIGNS } from "./src/lib/designs.mjs";

const config = JSON.parse(readFileSync(new URL("./apps/apps.json", import.meta.url), "utf8")), gallery = config.gallery === true;
const design = config.design ?? "tower", file = (id) => fileURLToPath(new URL(`./src/designs/${id}/Design.astro`, import.meta.url));
if (!DESIGNS.some((d) => d.id === design)) throw new Error(`apps/apps.json: there is no design called "${design}". Pick one of: ${DESIGNS.map((d) => d.id).join(", ")}.`);

/** Only your design ends up on your site. With "gallery": true, /designs/ shows all of them. */
const building = {
  name: "app-artman",
  hooks: {
    "astro:config:setup"({ injectRoute, updateConfig }) {
      updateConfig({ vite: { resolve: { alias: { "#design": file(design) } } } });
      if (!gallery) return;
      injectRoute({ pattern: "/designs/", entrypoint: fileURLToPath(new URL("./src/components/Gallery.astro", import.meta.url)) });
      for (const { id } of DESIGNS) injectRoute({ pattern: `/designs/${id}/`, entrypoint: file(id) });
    },
    // The pictures of the giant building are only published when it is used.
    "astro:server:setup"({ server }) {
      server.middlewares.use((req, res, next) => {
        const hit = /\/film\/((?:wide|tall)\/s?\d+\.webp)$/.exec((req.url ?? "").split("?")[0]), path = hit && fileURLToPath(new URL(`./src/designs/giant/film/${hit[1]}`, import.meta.url));
        if (!path || !existsSync(path)) return next();
        res.setHeader("Content-Type", "image/webp"); createReadStream(path).pipe(res);
      });
    },
    "astro:build:done"({ dir }) { if (gallery || design === "giant") cpSync(new URL("./src/designs/giant/film/", import.meta.url), new URL("film/", dir), { recursive: true }); },
  },
};

// GitHub Pages fills these in by itself. Anywhere else, set SITE to your address, for example https://ada.dev
export default defineConfig({
  site: process.env.SITE || "https://example.com",
  base: process.env.BASE || "/",
  integrations: [building, sitemap({ filter: (page) => !page.includes("/designs/") })],
});
