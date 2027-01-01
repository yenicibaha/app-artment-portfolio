import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import { z } from "astro/zod";
import raw from "../../apps/apps.json";
import { cover, icon, tone } from "./draw";
import { BIRDS, DESIGNS, spell, WINDOWS } from "./designs.mjs";
import { labelsFor, placeOf } from "./labels";
import { PROFESSIONS } from "./professions.mjs";
import { stork } from "./stork";
import tracks from "../../music/tracks.json";

const color = z.string().regex(/^#[\da-f]{6}$/i, "write it like #ff8800").optional();
const one = (list: string[][]) => z.string().refine((v) => list.some(([id]) => id === v), `pick one of: ${list.map(([id]) => id).join(", ")}`);
const schema = z.object({
  $schema: z.string().optional(),
  profession: one(PROFESSIONS.map((p) => [p.id])).default("developer"), words: z.object({ one: z.string().optional(), many: z.string().optional(), button: z.string().optional() }).default({}),
  name: z.string().min(1), building: z.string().min(1), tagline: z.string().default(""),
  email: z.string().optional(), phone: z.string().optional(), github: z.string().optional(), links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  language: z.string().default("en"), design: z.string().default("tower"), music: z.union([z.boolean(), z.string()]).default(true),
  bird: z.union([one(BIRDS), z.object({ kind: one(BIRDS).optional(), body: color, wings: color, beak: color })]).optional(),
  windows: z.union([one(WINDOWS), z.object({ kind: one(WINDOWS).optional(), color })]).optional(), wall: color, gallery: z.boolean().default(false),
  plate: z.object({ text: z.string(), country: z.string().optional() }).default({ text: "HELLO" }),
  apps: z.array(z.object({
    name: z.string().min(1), text: z.string(), short: z.string().optional(), details: z.string().optional(), tech: z.string().optional(), url: z.string(), button: z.string().optional(),
    icon: z.string().optional(), image: z.string().optional(), inside: z.string().optional(), color,
  })).min(1, "add at least one"),
});
const files = import.meta.glob<{ default: ImageMetadata }>("../../apps/images/*.{png,jpg,jpeg,webp,avif}", { eager: true });
/** The address of the original file: nothing is made smaller or compressed again. */
const full = (file: string) => {
  const found = files[`../../apps/images/${file}`];
  if (!found) throw new Error(`apps/apps.json uses "${file}", but apps/images has no such picture.`);
  return found.default.src;
};

/** A light copy of a picture for a window seen from across the street. Near the bird the original is shown. */
export async function fromAfar(src: string) {
  const file = Object.values(files).find((f) => f.default.src === src)?.default;
  return file && file.format !== "svg" ? (await getImage({ src: file, width: Math.min(1024, file.width), format: "webp", quality: 82 })).src : src;
}

/** Adds the base path, so the site also works in a subfolder such as github.io/name. */
export const at = (path: string) => (/^(\w+:|\/\/|#)/.test(path) ? path : `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`);

/** `true` plays the first track, a name one of music/tracks.json, a file name your own file in the music folder. */
const musicOf = (own: string | boolean) => {
  if (own === false) return undefined;
  const found = own === true ? tracks[0] : tracks.find((k) => k.id === own), file = found?.file ?? String(own);
  return at(`/music/${encodeURIComponent(file)}`);
};
export { tracks };

/** "works" and "apps" are two names for the same list. */
function read(given: object, file: string) {
  const { works, ...rest } = given as { works?: unknown }, found = schema.safeParse(works ? { ...rest, apps: works } : rest);
  if (!found.success) throw new Error(`${file} needs a fix:\n${found.error.issues.map((i) => `  ${i.path.join(".") || "file"}: ${i.message}`).join("\n")}`);
  const site = found.data, t = labelsFor(site.language, site.profession, site.words);
  /** In the order of the file: the first app is the most important one and lives at the top. */
  const apps = site.apps.map((a, i) => {
    const line = a.short ?? a.text, details = a.details ?? a.tech ?? "";
  return {
    name: a.name, text: a.text, short: line, tech: details, url: at(a.url), color: a.color ?? tone(a.name, i),
    button: a.button ?? placeOf(a.url) ?? t.website,
    icon: a.icon ? full(a.icon) : icon(a.name, i),
    /** What a big window shows first, and what it turns to. */
    cover: a.image ? full(a.image) : cover(a.name, line, false, i),
    inside: a.inside ? full(a.inside) : a.image ? full(a.image) : cover(a.name, details || line, true, i),
  };
  });
  const contacts = [...(site.phone ? [{ label: site.phone, url: `tel:${site.phone.replace(/[^\d+]/g, "")}` }] : []), ...(site.github ? [{ label: "GitHub", url: `https://github.com/${site.github}` }] : []), ...site.links.map((l) => ({ ...l, url: at(l.url) }))];
  const summary = `${t.by(site.name)}: ${apps.slice(0, 4).map((a) => a.name).join(", ")}${apps.length > 4 ? ` ${t.more}` : ""}.`;
  /** The bird, the windows and the wall for a building: its own ones, unless apps.json says otherwise. */
const styleFor = (design: string) => {
  const own = DESIGNS.find((d) => d.id === design)!, bird = { kind: own.bird ?? "stork", ...spell(site.bird ?? {}) }, windows = { kind: own.windows ?? "glass", ...spell(site.windows ?? {}) };
  return { gallery: site.gallery, bird: bird.kind === "stork" || site.gallery ? { ...bird, ...stork } : bird, windows, wall: site.wall };
  };
  return { site, t, apps, contacts, summary, styleFor, music: musicOf(site.music) };
}

const examples = import.meta.glob<{ default: object }>("../../apps/examples/*.json", { eager: true });
const own = read(raw, "apps/apps.json"), samples = new Map<string, ReturnType<typeof read>>();
if (own.site.gallery) for (const [path, file] of Object.entries(examples)) samples.set(/(\w+)\.json$/.exec(path)![1], read({ ...raw, github: undefined, apps: undefined, ...file.default }, path.slice(6)));
/** Every page asks for its content here. Yours is always the same; the demo has another one under /for/<profession>/. */
export const open = (url: URL) => samples.get(/\/for\/(\w+)/.exec(url.pathname)?.[1] ?? "") ?? own;
export type App = (typeof own.apps)[number];
