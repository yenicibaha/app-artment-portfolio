import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import { z } from "astro/zod";
import raw from "../../apps/apps.json";
import { cover, icon, tone } from "./draw";
import { languages } from "./labels";

const schema = z.object({
  $schema: z.string().optional(),
  name: z.string().min(1), building: z.string().min(1), tagline: z.string().default(""),
  email: z.string().optional(), github: z.string().optional(), links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  language: z.string().default("en"), design: z.string().default("tower"), music: z.boolean().default(true), gallery: z.boolean().default(false),
  plate: z.object({ text: z.string(), country: z.string().optional() }).default({ text: "HELLO" }),
  apps: z.array(z.object({
    name: z.string().min(1), text: z.string(), short: z.string().optional(), tech: z.string().default(""), url: z.string(), button: z.string().optional(),
    icon: z.string().optional(), image: z.string().optional(), inside: z.string().optional(), color: z.string().regex(/^#[\da-f]{6}$/i, "write it like #ff8800").optional(),
  })).min(1, "add at least one app"),
});
const read = schema.safeParse(raw);
if (!read.success) throw new Error(`apps/apps.json needs a fix:\n${read.error.issues.map((i) => `  ${i.path.join(".") || "file"}: ${i.message}`).join("\n")}`);

const files = import.meta.glob<{ default: ImageMetadata }>("../../apps/images/*.{png,jpg,jpeg,webp,avif}", { eager: true });
const sized = async (file: string, width: number, height: number) => {
  const found = files[`../../apps/images/${file}`];
  if (!found) throw new Error(`apps/apps.json uses "${file}", but apps/images has no such picture.`);
  return (await getImage({ src: found.default, width, height, fit: "cover", format: "webp", quality: 82 })).src;
};

/** Adds the base path, so the site also works in a subfolder such as github.io/name. */
export const at = (path: string) => (/^(\w+:|\/\/|#)/.test(path) ? path : `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`);

export const site = read.data;
export const t = languages[site.language] ?? languages.en;
/** In the order of the file: the first app is the most important one and lives at the top. */
export const apps = await Promise.all(site.apps.map(async (a, i) => {
  const line = a.short ?? a.text;
  return {
    name: a.name, text: a.text, short: line, tech: a.tech, url: at(a.url), color: a.color ?? tone(a.name, i),
    button: a.button ?? (/(^|\.)apps\.apple\.com/.test(a.url) ? "App Store" : /play\.google\.com/.test(a.url) ? "Google Play" : /^https?:\/\/(www\.)?github\.com/.test(a.url) ? "GitHub" : t.website),
    icon: a.icon ? await sized(a.icon, 256, 256) : icon(a.name, i),
    /** What a big window shows first, and what it turns to. */
    cover: a.image ? await sized(a.image, 1024, 500) : cover(a.name, line, false, i),
    inside: a.inside ? await sized(a.inside, 1024, 500) : a.image ? await sized(a.image, 1024, 500) : cover(a.name, a.tech || line, true, i),
  };
}));
export type App = (typeof apps)[number];
export const contacts = [...(site.github ? [{ label: "GitHub", url: `https://github.com/${site.github}` }] : []), ...site.links.map((l) => ({ ...l, url: at(l.url) }))];
export const summary = `${t.by(site.name)}: ${apps.slice(0, 4).map((a) => a.name).join(", ")}${apps.length > 4 ? ` ${t.more}` : ""}.`;
/** Put one track in assets/music and the button appears. */
export const music = site.music ? Object.values(import.meta.glob<string>("../assets/music/*.{m4a,mp3}", { eager: true, query: "?url", import: "default" }))[0] : undefined;
