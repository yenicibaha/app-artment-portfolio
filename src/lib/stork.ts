import type { ImageMetadata } from "astro";
import model from "../assets/models/stork.glb?url";

/** The stork: its model and one small picture per part. */
const skins: Record<string, string> = {};
for (const [path, file] of Object.entries(import.meta.glob<{ default: ImageMetadata }>("../assets/models/stork*.webp", { eager: true }))) skins[path.at(-6)!] = file.default.src;
export const stork = { model, skins };
