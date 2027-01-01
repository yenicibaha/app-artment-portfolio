import { PROFESSIONS } from "./professions.mjs";

/** Every word of the interface that is not in apps.json. Add a language by copying a block; `"language"` in apps.json picks it. */
const en = {
  window: "window", floor: "Floor", house: "Building", glass: "m² of glass",
  open: "open", close: "close", music: "Music", fly: "Fly", stop: "Stop", flyStork: "Fly the stork", flyBird: "Fly the bird", scroll: "or scroll",
  loading: "Loading", empty: "This flat is empty. Try the lit ones.", toLet: "TO LET", emptyFlat: "Empty flat", idea: "Got an idea? Write", ring: "Ring the bell", all: "Open or close every window",
  hintShutters: "Tap the shutters. The door works them all.", hintScreens: "Tap a screen to slide it. The front door works them all.",
  email: "Email", copyEmail: "Copy my email", copied: "Email copied", adapted: "adapted", notFound: "Page not found", home: "Go to the home page", more: "and more",
  one: "one building", street: "one street", count: (n: number, [one, many]: string[]) => `${n} ${n === 1 ? one : many}`, by: (name: string, many: string) => `${many} by ${name}`,
};
const tr: typeof en = {
  window: "penceresi", floor: "Kat", house: "Bina", glass: "m² cam",
  open: "aç", close: "kapat", music: "Müzik", fly: "Uçur", stop: "Durdur", flyStork: "Leyleği uçur", flyBird: "Kuşu uçur", scroll: "ya da kaydır",
  loading: "Yükleniyor", empty: "Bu daire boş. Işığı yananlara uğra.", toLet: "KİRALIK", emptyFlat: "Boş daire", idea: "Fikrin mi var? Yaz", ring: "Zile bas", all: "Bütün pencereleri aç veya kapat",
  hintShutters: "Pencerelere dokun. Kapı hepsini açıp kapatır.", hintScreens: "Panjura dokun, pencere açılıp kapansın. Kapı hepsini birden çalıştırır.",
  email: "E-posta", copyEmail: "E-postamı kopyala", copied: "E-posta kopyalandı", adapted: "uyarlandı", notFound: "Sayfa bulunamadı", home: "Ana sayfaya git", more: "ve diğerleri",
  one: "tek bina", street: "tek sokak", count: (n: number, [one]: string[]) => `${n} ${one}`, by: (name: string, many: string) => `${many}: ${name}`,
};
const languages: Record<string, typeof en> = { en, tr };
/** Language first, then the words of the profession: [one, many, button]. Your own "words" in apps.json replace them. */
export function labelsFor(language: string, profession: string, own: { one?: string; many?: string; button?: string }) {
  const base = languages[language] ?? en, job = PROFESSIONS.find((p) => p.id === profession)!, [one, many, button] = language === "tr" ? job.tr : job.en, words = [own.one ?? one, own.many ?? own.one ?? many];
  const Many = words[1].charAt(0).toLocaleUpperCase(language) + words[1].slice(1);
  return { ...base, apps: Many, website: own.button ?? button, count: (n: number) => base.count(n, words), by: (name: string) => base.by(name, Many) };
}

const HOSTS: [RegExp, string][] = [
  [/(^|\.)apps\.apple\.com$/, "App Store"], [/^play\.google\.com$/, "Google Play"], [/(^|\.)github\.com$/, "GitHub"], [/(^|\.)behance\.net$/, "Behance"], [/(^|\.)dribbble\.com$/, "Dribbble"], [/(^|\.)spotify\.com$/, "Spotify"],
  [/(^|\.)soundcloud\.com$/, "SoundCloud"], [/(^|\.)bandcamp\.com$/, "Bandcamp"], [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)vimeo\.com$/, "Vimeo"], [/(^|\.)instagram\.com$/, "Instagram"], [/(^|\.)etsy\.com$/, "Etsy"],
  [/(^|\.)amazon\.[a-z.]+$/, "Amazon"], [/(^|\.)medium\.com$/, "Medium"], [/(^|\.)substack\.com$/, "Substack"], [/(^|\.)linkedin\.com$/, "LinkedIn"],
];
/** What a button says when you did not name it: the shop or site it leads to, when it is a known one. */
export const placeOf = (url: string) => { try { const { hostname } = new URL(url); return HOSTS.find(([h]) => h.test(hostname))?.[1]; } catch { return undefined; } };

