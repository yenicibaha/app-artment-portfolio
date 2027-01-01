// npm run setup              asks a few questions and writes apps/apps.json
// npm run add -- <link>      adds one app, or whatever you make
// npm run design -- <name>   moves everybody to another building
// npm run style -- <name> bird=robin body=e8602a windows=shutters tone=2f7257 wall=ffffff music=off profession=chef
// npm run music -- <file>    plays a song of your own
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { BIRDS, DESIGNS, WINDOWS } from "../src/lib/designs.mjs";
import { PROFESSIONS } from "../src/lib/professions.mjs";

const FILE = new URL("../apps/apps.json", import.meta.url), BACKUP = new URL("../apps/apps.backup.json", import.meta.url), IMAGES = new URL("../apps/images/", import.meta.url);
const [command, ...rest] = process.argv.slice(2);
const load = async () => JSON.parse(await readFile(FILE, "utf8"));
/** "works" and "apps" are two names for the same list. */
const worksOf = (data) => data.works ?? data.apps;
const save = async (data) => { await copyFile(FILE, BACKUP); await writeFile(FILE, `${JSON.stringify(data, null, 2)}\n`); };

// ---- looking an app up by its link
const web = (link) => (/^https?:\/\//i.test(link) ? link : `https://${link}`);
async function get(url, headers = {}) {
  const answer = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; app-artment)", ...headers }, signal: AbortSignal.timeout(12000) });
  if (!answer.ok) throw new Error(`${new URL(url).hostname} answered ${answer.status}`);
  return answer;
}
const slug = (name) => name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z\d]+/g, "-").replace(/^-|-$/g, "") || "app";
/** Saves a picture under apps/images and returns its file name, or nothing when it is no use. */
async function picture(url, name, least, width) {
  try {
    const image = sharp(Buffer.from(await (await get(url)).arrayBuffer()), { density: 300 }), { width: w = 0, height: h = 0 } = await image.metadata();
    if (Math.min(w, h) < least) return;
    await mkdir(IMAGES, { recursive: true });
    await image.resize({ width, withoutEnlargement: true }).png().toFile(fileURLToPath(new URL(`${name}.png`, IMAGES)));
    return `${name}.png`;
  } catch {}
}
const plain = (s = "") => s.replace(/<[^>]*>/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " })[n]).replace(/\s+/g, " ").trim();
/** The first sentence, or as many whole words as fit. */
const brief = (s, most) => { const first = plain(s).split(/(?<=[.!?])\s/)[0]; return first.length <= most ? first : `${first.slice(0, most).replace(/\s+\S*$/, "")}…`; };

async function lookUp(link) {
  const url = web(link), { hostname, pathname } = new URL(url), store = /(^|\.)apps\.apple\.com$/.test(hostname) && /\/id(\d+)/.exec(pathname), repo = /^(www\.)?github\.com$/.test(hostname) && /^\/([^/]+)\/([^/]+)/.exec(pathname);
  if (store) {
    const country = /^\/([a-z]{2})\//.exec(pathname)?.[1] ?? "us", { results } = await (await get(`https://itunes.apple.com/lookup?id=${store[1]}&country=${country}`)).json(), a = results[0];
    if (!a) throw new Error("The App Store does not know this app");
    return { name: a.trackName.split(/\s[-–—:|]\s|: /)[0], text: brief(a.description, 140), tech: a.primaryGenreName, url, icon: await picture(a.artworkUrl512 ?? a.artworkUrl100, slug(a.trackName), 60, 512) };
  }
  if (repo) {
    const r = await (await get(`https://api.github.com/repos/${repo[1]}/${repo[2].replace(/\.git$/, "")}`, process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {})).json();
    return { name: r.name, text: r.description || r.name, tech: r.language ?? "", url: r.homepage ? web(r.homepage) : r.html_url };
  }
  const answer = await get(url), html = (await answer.text()).slice(0, 600000), tags = [...html.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map((m) => Object.fromEntries([...m[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map((a) => [a[1].toLowerCase(), plain(a[2] ?? a[3] ?? a[4])])));
  const meta = (...names) => names.map((n) => tags.find((x) => (x.property ?? x.name)?.toLowerCase() === n)?.content).find(Boolean), rel = (r) => tags.find((x) => x.rel?.toLowerCase().split(/\s+/).includes(r))?.href, full = (p) => p && new URL(p, answer.url).href;
  const title = meta("og:site_name", "application-name") && hostname !== "play.google.com" ? meta("og:site_name", "application-name") : meta("og:title") ?? plain(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]), name = (title || hostname).split(/\s[-–—|·]\s|: /)[0], play = hostname === "play.google.com";
  const share = full(meta("og:image", "twitter:image")), mark = play ? share : full(rel("apple-touch-icon") ?? rel("icon"));
  return { name, text: brief(meta("description", "og:description") ?? name, 140), url, icon: mark && await picture(mark, slug(name), 60, 512), image: play || !share ? undefined : await picture(share, `${slug(name)}-cover`, 300, 1600) };
}
const tidy = (app) => Object.fromEntries(Object.entries(app).filter(([, v]) => v));

// ---- questions
const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
async function ask(question, fallback = "") {
  process.stdout.write(`${question}${fallback ? ` (${fallback})` : ""}: `);
  const { value, done } = await lines.next(); if (done) process.stdout.write("\n");
  return value?.trim() || fallback;
}
async function newApp(link) {
  if (!new URL(web(link)).hostname.includes(".")) throw new Error("it has no dot, such as example.com");
  let app = { url: web(link) };
  try { process.stdout.write("  Looking it up…\n"); app = await lookUp(link); } catch (e) { console.log(`  Could not read it (${e.message}). Fill it in yourself:`); }
  app.name = await ask("  Name", app.name || new URL(app.url).hostname);
  app.text = await ask("  In one sentence", app.text || app.name);
  app.short = await ask("  The same in three or four words", brief(app.text, 28).replace(/\.$/, ""));
  app.details = await ask("  Details, such as the year, the size or what you used", app.details ?? app.tech);
  const { name, text, short, details, url, icon, image } = app;
  console.log(`  ${name} moves in${icon ? "" : ". It has no icon yet, so one is drawn for it"}.\n`);
  return tidy({ name, text, short, details, url, icon, image });
}
const list = () => DESIGNS.map((d, i) => `  ${i + 1}. ${d.name} [${d.id}] ${d.text}`).join("\n");
const pick = (word) => DESIGNS.find((d, i) => d.id === word.toLowerCase() || String(i + 1) === word || d.name.toLowerCase() === word.toLowerCase());
const MUSIC = new URL("../music/", import.meta.url), songs = async () => JSON.parse(await readFile(new URL("tracks.json", MUSIC), "utf8"));
/** Copies a song next to the others and returns its file name. */
async function ownSong(path) {
  const file = basename(path).toLowerCase().replace(/[^a-z\d.]+/g, "-").replace(/^-|-(?=\.\w+$)/g, ""); if (!/\.(mp3|m4a)$/.test(file)) throw new Error("The song has to be an .mp3 or .m4a file");
  await copyFile(path, new URL(file, MUSIC)).catch(() => { throw new Error(`There is no file at ${path}`); }); return file;
}
/** Applies words such as bird=robin to the settings. */
async function dress(data, words) {
  const known = { profession: PROFESSIONS.map((p) => [p.id]), bird: BIRDS, windows: WINDOWS, music: [...(await songs()).map((k) => [k.id]), ["off"]] }, place = { body: "bird", wings: "bird", beak: "bird", tone: "windows" };
  for (const word of words) {
    const [key, given = ""] = word.split("="), value = given.replace(/^#/, "");
    if (known[key]) {
      if (!known[key].some(([id]) => id === value)) throw new Error(`${key}: pick one of ${known[key].map(([id]) => id).join(", ")}`);
      if (key === "music") data.music = value === "off" ? false : value; else data[key] = value;
    } else if (key === "wall" || place[key]) {
      if (!/^[\da-f]{6}$/i.test(value)) throw new Error(`${key}: write the colour like ff8800`);
      if (key === "wall") data.wall = `#${value}`; else { const p = place[key], old = data[p]; data[p] = { ...(typeof old === "string" ? { kind: old } : old), [key === "tone" ? "color" : key]: `#${value}` }; }
    } else throw new Error(`I do not know "${key}". Use bird, body, wings, beak, windows, tone, wall, music or profession.`);
  }
}
const room = (data) => { const d = pick(data.design); if (d && worksOf(data).length > d.most) console.log(`${d.name} has ${d.most} windows. The other ${worksOf(data).length - d.most} are only named at the end of the page.`); };

try {
  if (command === "design") {
    const d = pick(rest.join(" "));
    if (!d) { console.log(`Pick one: npm run design -- ${DESIGNS[1].id}\n\n${list()}`); process.exit(rest.length ? 1 : 0); }
    const data = await load(); data.design = d.id; await save(data); console.log(`Moved to ${d.name}.`); room(data);
  } else if (command === "style") {
    const data = await load(), d = rest[0] && !rest[0].includes("=") && pick(rest[0]); if (rest[0] && !rest[0].includes("=") && !d) throw new Error(`There is no building called "${rest[0]}".\n\n${list()}`);
    if (!rest.length) throw new Error("Try the choices in the studio first: https://baha.is-a.dev/app-artment/");
    if (d) { data.design = d.id; delete data.bird; delete data.windows; delete data.wall; }
    await dress(data, rest.slice(d ? 1 : 0)); await save(data); console.log("Done. See it with: npm run dev"); room(data);
  } else if (command === "music") {
    if (!rest[0]) { console.log(`npm run music -- path/to/your-song.mp3\nOr pick one: npm run style -- music=<name>\n\n${(await songs()).map((k) => `  ${k.id}  ${k.name}, ${k.by}`).join("\n")}\n  off  no music button`); process.exit(0); }
    const data = await load(); data.music = await ownSong(rest.join(" ")); await save(data); console.log(`Your building now plays ${data.music}. Use only music you have the right to publish.`);
  } else if (command === "add") {
    const link = rest[0] ?? await ask("Link to it"); if (!link) throw new Error("Usage: npm run add -- https://example.com/your-work");
    const data = await load(); worksOf(data).push(await newApp(link)); await save(data); room(data);
    console.log("It is the last in apps/apps.json. Move it up in the file to give it a higher floor.");
  } else {
    const old = await load();
    console.log("Press Enter to skip a question or keep the answer in brackets. You can change everything later in apps/apps.json.\n");
    console.log(PROFESSIONS.map((p, i) => `  ${i + 1}. ${p.name}`).join("\n"));
    const said = await ask("What do you do", "1"), job = PROFESSIONS.find((p, i) => p.id === said.toLowerCase() || p.name.toLowerCase() === said.toLowerCase() || String(i + 1) === said); if (!job) throw new Error("That is not in the list. Nothing was changed.");
    const [one, many] = job.en, name = await ask("Your name"); if (!name) throw new Error("A name is needed. Nothing was changed.");
    const building = await ask("Name of the building", `${name.split(" ")[0]}'s Appartman`), tagline = await ask("One line about you"), email = await ask("Email (visitors copy it with a tap)"), phone = await ask("Phone"), github = (job.id === "developer" ? await ask("GitHub username") : "").replace(/^.*github\.com\/|^@|\/+$/g, "");
    const links = [];
    for (let link; (link = await ask("Another link, such as Instagram or LinkedIn (Enter when done)")); ) { if (!/\.\w/.test(link)) { console.log("  That is not a link."); continue; } const url = web(link), host = new URL(url).hostname.replace(/^www\./, "").split(".")[0]; links.push({ label: await ask("  Its label", ({ linkedin: "LinkedIn", x: "X", youtube: "YouTube" })[host] ?? host[0].toUpperCase() + host.slice(1)), url }); }
    const language = await ask("Language of the buttons, en or tr", "en");
    console.log(`\n${list()}`);
    const design = pick(await ask("Which building", "1")) ?? DESIGNS[0], apps = [], look = {};
    const choose = async (question, among, own) => { const v = await ask(`${question}: ${among.map(([id]) => id).join(", ")}`, own), hit = among.find(([id]) => id === v.toLowerCase()); return hit && hit[0] !== own ? hit[0] : undefined; };
    if (design.bird) look.bird = await choose("Which bird", BIRDS, design.bird);
    if (design.windows) look.windows = await choose("What hangs in the windows", WINDOWS, design.windows);
    look.music = old.music ?? true;
    if (design.bird) {
      const all = await songs(), v = await ask(`Music: ${all.map((k) => k.id).join(", ")}, off, or the path to your own .mp3`, all[0].id);
      try { look.music = v === "off" ? false : all.some((k) => k.id === v) ? v : await ownSong(v); } catch (e) { console.log(`  ${e.message}. Keeping ${all[0].name}.`); look.music = all[0].id; }
    }
    console.log(`\nNow your ${many}, the most important one first. Paste a link: a shop, Spotify, Behance, the App Store, GitHub or a page of your own.`);
    for (let link; (link = await ask(`Link to ${/^[aeiou]/.test(one) ? "an" : "a"} ${one} (Enter when done)`)); ) { try { apps.push(await newApp(link)); } catch (e) { console.log(`  That is not a link (${e.message}).`); } }
    if (!apps.length) throw new Error(`A building needs at least one ${one}. Nothing was changed.`);
    const data = { profession: job.id, ...tidy({ name, building, tagline, email, phone, github }), links, language, design: design.id, ...Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined)), plate: { text: name.split(" ")[0].toUpperCase().slice(0, 9) }, works: apps };
    await save(data); room(data);
    console.log(`\n${building} is ready with ${apps.length} ${apps.length === 1 ? one : many}. See it with: npm run dev`);
  }
  process.exit(0);
} catch (e) { console.error(`\n${e.message}`); process.exit(1); }
