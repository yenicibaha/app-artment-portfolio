import type { ImageMetadata } from "astro";
import { z } from "astro/zod";
import raw from "../../apps/apps.json";
import { cover, icon, tone } from "./draw";
import { BIRDS, DESIGNS, spell, WINDOWS } from "./designs.mjs";
import { languages } from "./labels";
import { stork } from "./stork";
import tracks from "../../music/tracks.json";

const color = z.string().regex(/^#[\da-f]{6}$/i, "write it like #ff8800").optional();
const one = (list: string[][]) => z.string().refine((v) => list.some(([id]) => id === v), `pick one of: ${list.map(([id]) => id).join(", ")}`);
const schema = z.object({
  $schema: z.string().optional(),
  name: z.string().min(1), building: z.string().min(1), tagline: z.string().default(""),
  email: z.string().optional(), github: z.string().optional(), links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  language: z.string().default("en"), design: z.string().default("tower"), music: z.union([z.boolean(), z.string()]).default(true),
  bird: z.union([one(BIRDS), z.object({ kind: one(BIRDS).optional(), body: color, wings: color, beak: color })]).optional(),
  windows: z.union([one(WINDOWS), z.object({ kind: one(WINDOWS).optional(), color })]).optional(), wall: color, gallery: z.boolean().default(false),
  plate: z.object({ text: z.string(), country: z.string().optional() }).default({ text: "HELLO" }),
  apps: z.array(z.object({
    name: z.string().min(1), text: z.string(), short: z.string().optional(), tech: z.string().default(""), url: z.string(), button: z.string().optional(),
    icon: z.string().optional(), image: z.string().optional(), inside: z.string().optional(), color,
  })).min(1, "add at least one app"),
});
const read = schema.safeParse(raw);
if (!read.success) throw new Error(`apps/apps.json needs a fix:\n${read.error.issues.map((i) => `  ${i.path.join(".") || "file"}: ${i.message}`).join("\n")}`);

const files = import.meta.glob<{ default: ImageMetadata }>("../../apps/images/*.{png,jpg,jpeg,webp,avif}", { eager: true });
/** The address of the original file: nothing is made smaller or compressed again. */
const full = (file: string) => {
  const found = files[`../../apps/images/${file}`];
  if (!found) throw new Error(`apps/apps.json uses "${file}", but apps/images has no such picture.`);
  return found.default.src;
};

/** Adds the base path, so the site also works in a subfolder such as github.io/name. */
export const at = (path: string) => (/^(\w+:|\/\/|#)/.test(path) ? path : `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`);

export const site = read.data;
export const t = languages[site.language] ?? languages.en;
/** In the order of the file: the first app is the most important one and lives at the top. */
export const apps = site.apps.map((a, i) => {
  const line = a.short ?? a.text;
  return {
    name: a.name, text: a.text, short: line, tech: a.tech, url: at(a.url), color: a.color ?? tone(a.name, i),
    button: a.button ?? (/(^|\.)apps\.apple\.com/.test(a.url) ? "App Store" : /play\.google\.com/.test(a.url) ? "Google Play" : /^https?:\/\/(www\.)?github\.com/.test(a.url) ? "GitHub" : t.website),
    icon: a.icon ? full(a.icon) : icon(a.name, i),
    /** What a big window shows first, and what it turns to. */
    cover: a.image ? full(a.image) : cover(a.name, line, false, i),
    inside: a.inside ? full(a.inside) : a.image ? full(a.image) : cover(a.name, a.tech || line, true, i),
  };
});
export type App = (typeof apps)[number];
export const contacts = [...(site.github ? [{ label: "GitHub", url: `https://github.com/${site.github}` }] : []), ...site.links.map((l) => ({ ...l, url: at(l.url) }))];
export const summary = `${t.by(site.name)}: ${apps.slice(0, 4).map((a) => a.name).join(", ")}${apps.length > 4 ? ` ${t.more}` : ""}.`;
/** The bird, the windows and the wall for a building: its own ones, unless apps.json says otherwise. */
export function styleFor(design: string) {
  const own = DESIGNS.find((d) => d.id === design)!, bird = { kind: own.bird ?? "stork", ...spell(site.bird ?? {}) }, windows = { kind: own.windows ?? "glass", ...spell(site.windows ?? {}) };
  return { gallery: site.gallery, bird: bird.kind === "stork" || site.gallery ? { ...bird, ...stork } : bird, windows, wall: site.wall };
}
/** `true` plays the first track, a name one of music/tracks.json, a file name your own file in the music folder. */
export const music = (() => {
  if (site.music === false) return undefined;
  const found = site.music === true ? tracks[0] : tracks.find((k) => k.id === site.music), file = found?.file ?? String(site.music);
  return at(`/music/${encodeURIComponent(file)}`);
})();
export { tracks };
