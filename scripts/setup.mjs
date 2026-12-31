// npm run setup              asks a few questions and writes apps/apps.json
// npm run add -- <link>      adds one app
// npm run design -- <name>   moves everybody to another building
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { DESIGNS } from "../src/lib/designs.mjs";

const FILE = new URL("../apps/apps.json", import.meta.url), BACKUP = new URL("../apps/apps.backup.json", import.meta.url), IMAGES = new URL("../apps/images/", import.meta.url);
const [command, ...rest] = process.argv.slice(2);
const load = async () => JSON.parse(await readFile(FILE, "utf8"));
const save = async (data) => { await copyFile(FILE, BACKUP); await writeFile(FILE, `${JSON.stringify(data, null, 2)}\n`); };

// ---- looking an app up by its link
const web = (link) => (/^https?:\/\//i.test(link) ? link : `https://${link}`);
async function get(url, headers = {}) {
  const answer = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; app-artman)", ...headers }, signal: AbortSignal.timeout(12000) });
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
  let app = { url: web(link) };
  try { process.stdout.write("  Looking it up…\n"); app = await lookUp(link); } catch (e) { console.log(`  Could not read it (${e.message}). Fill it in yourself:`); }
  app.name = await ask("  Name", app.name || new URL(app.url).hostname);
  app.text = await ask("  What does it do, in one sentence", app.text || app.name);
  app.short = await ask("  The same in three or four words", brief(app.text, 28).replace(/\.$/, ""));
  app.tech = await ask("  Built with", app.tech);
  const { name, text, short, tech, url, icon, image } = app;
  console.log(`  ${name} moves in${icon ? "" : ". It has no icon yet, so one is drawn for it"}.\n`);
  return tidy({ name, text, short, tech, url, icon, image });
}
const list = () => DESIGNS.map((d, i) => `  ${i + 1}. ${d.name} [${d.id}] ${d.text}`).join("\n");
const pick = (word) => DESIGNS.find((d, i) => d.id === word.toLowerCase() || String(i + 1) === word || d.name.toLowerCase() === word.toLowerCase());
const room = (data) => { const d = pick(data.design); if (d && data.apps.length > d.most) console.log(`${d.name} has ${d.most} windows. The other ${data.apps.length - d.most} apps are only named at the end of the page.`); };

try {
  if (command === "design") {
    const d = pick(rest.join(" "));
    if (!d) { console.log(`Pick one: npm run design -- ${DESIGNS[1].id}\n\n${list()}`); process.exit(rest.length ? 1 : 0); }
    const data = await load(); data.design = d.id; await save(data); console.log(`Moved to ${d.name}.`); room(data);
  } else if (command === "add") {
    const link = rest[0] ?? await ask("Link to the app"); if (!link) throw new Error("Usage: npm run add -- https://your-app.com");
    const data = await load(); data.apps.push(await newApp(link)); await save(data); room(data);
    console.log("It is the last in apps/apps.json. Move it up in the file to give it a higher floor.");
  } else {
    const old = await load();
    console.log("Press Enter to skip a question or keep the answer in brackets. You can change everything later in apps/apps.json.\n");
    const name = await ask("Your name"); if (!name) throw new Error("A name is needed. Nothing was changed.");
    const building = await ask("Name of the building", `${name.split(" ")[0]}'s Appartman`), tagline = await ask("One line about you"), email = await ask("Email (visitors copy it with a tap)"), github = (await ask("GitHub username")).replace(/^.*github\.com\/|^@|\/+$/g, "");
    const links = [];
    for (let link; (link = await ask("Another link, such as LinkedIn or X (Enter when done)")); ) { const url = web(link), host = new URL(url).hostname.replace(/^www\./, "").split(".")[0]; links.push({ label: await ask("  Its label", ({ linkedin: "LinkedIn", x: "X", youtube: "YouTube" })[host] ?? host[0].toUpperCase() + host.slice(1)), url }); }
    const language = await ask("Language of the buttons, en or tr", "en");
    console.log(`\n${list()}`);
    const design = pick(await ask("Which building", "1")) ?? DESIGNS[0], apps = [];
    console.log("\nNow your apps, the most important one first. Paste an App Store, Google Play, GitHub or website link.");
    for (let link; (link = await ask("Link to an app (Enter when done)")); ) { try { apps.push(await newApp(link)); } catch (e) { console.log(`  That is not a link (${e.message}).`); } }
    if (!apps.length) throw new Error("A building needs at least one app. Nothing was changed.");
    const data = { ...tidy({ name, building, tagline, email, github }), links, language, design: design.id, music: old.music ?? true, plate: { text: name.split(" ")[0].toUpperCase().slice(0, 9) }, apps };
    await save(data); room(data);
    console.log(`\n${building} is ready with ${apps.length} ${apps.length === 1 ? "app" : "apps"}. See it with: npm run dev`);
  }
  process.exit(0);
} catch (e) { console.error(`\n${e.message}`); process.exit(1); }
