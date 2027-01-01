<h1 align="center">app-artment portfolio</h1>

<p align="center"><b>A portfolio and link in bio where your work lives in a building.</b><br>Every app, photo series, song or dish gets a flat in your building. Scroll, and a bird flies up to the windows and shows them one by one. Made for phones.</p>

<p align="center"><a href="https://baha.is-a.dev/app-artment/"><b>Try it in the studio</b></a> · <a href="https://github.com/new?template_name=app-artment-portfolio&template_owner=yenicibaha"><b>Use this template</b></a> · <a href="#make-it-yours">Make it yours</a></p>

<p align="center"><img src="docs/demo.gif" width="720" alt="Three phones. Birds fly past a skyscraper, a brick street and a gothic canal house, and the windows show apps"></p>

You answer a few questions and paste links to your work. Names, pictures and descriptions are filled in for you.

## Not only for developers

Choose what you do, and the building speaks your language: “9 dishes, one building” with a “See the recipe” button, or “9 releases” with “Listen”.

[Developer](https://baha.is-a.dev/app-artment/designs/giant/) · [Designer](https://baha.is-a.dev/app-artment/for/designer/giant/) · [Photographer](https://baha.is-a.dev/app-artment/for/photographer/gothic/) · [Architect](https://baha.is-a.dev/app-artment/for/architect/tower/) · [Musician](https://baha.is-a.dev/app-artment/for/musician/casement/) · [Writer](https://baha.is-a.dev/app-artment/for/writer/street/) · [Chef](https://baha.is-a.dev/app-artment/for/chef/giant/) · [Teacher](https://baha.is-a.dev/app-artment/for/teacher/tower/) · [Maker](https://baha.is-a.dev/app-artment/for/maker/brick/) · [Consultant](https://baha.is-a.dev/app-artment/for/consultant/shutters/)

A filled file for each is in [`apps/examples`](apps/examples). Do something else? Use `"profession": "other"` and name your work with `"words"`.

## Quick start

You need [Node.js](https://nodejs.org) 22.23 or newer. Click **Use this template**, clone your copy, then:

```bash
npm install
npm run setup
npm run dev
```

`setup` asks what you do, your name, your links, a building and your work. Paste a link to a shop, Spotify, Behance, the App Store, GitHub or your own page, check what it found, and press Enter.

## Pick a building

| | | |
|:-:|:-:|:-:|
| <img src="docs/designs/giant.jpg" width="230" alt=""><br>**Skyscraper** `giant`<br>12 windows | <img src="docs/designs/tower.jpg" width="230" alt=""><br>**Glass boxes** `tower`<br>11 windows | <img src="docs/designs/gothic.jpg" width="230" alt=""><br>**Gothic canal** `gothic`<br>24 windows |
| <img src="docs/designs/casement.jpg" width="230" alt=""><br>**Brick street** `casement`<br>24 windows | <img src="docs/designs/street.jpg" width="230" alt=""><br>**Little bird** `street`<br>24 windows | <img src="docs/designs/brick.jpg" width="230" alt=""><br>**One per floor** `brick`<br>grows with your list |
| <img src="docs/designs/shutters.jpg" width="230" alt=""><br>**Green shutters** `shutters`<br>grows with your list | <img src="docs/designs/flat.jpg" width="230" alt=""><br>**Line drawing** `flat`<br>grows with your list | <img src="docs/designs/list.jpg" width="230" alt=""><br>**Plain list** `list`<br>grows with your list |

Moving takes one command, and only the building you picked is sent to visitors:

```bash
npm run design -- gothic
```

## Pick a bird, windows and music

Try everything in the [studio](https://baha.is-a.dev/app-artment/). It gives you the command for what you chose, for example:

```bash
npm run style -- casement bird=parrot windows=shutters tone=aa2244
```

| Word | Choices |
|---|---|
| `bird` | `stork`, `swallow`, `robin`, `parrot`, `owl`, `gull` |
| `body`, `wings`, `beak` | Colours of the bird, such as `e8602a`. The stork has `body` only |
| `windows` | `glass`, `leaded`, `shutters`, `screens`, `blinds`, `curtains` |
| `tone` | Colour of the windows |
| `wall` | Colour of the walls |
| `profession` | Changes the words, such as `chef` |
| `music` | A track from [`music/tracks.json`](music/tracks.json), or `off` for no music button |

The first five buildings have a bird. One per floor and Green shutters have windows to choose, without a bird or music. Line drawing and Plain list have neither.

**Your own song:** use an `.mp3` or `.m4a` that you have the right to publish.

```bash
npm run music -- ~/Music/my-song.mp3
```

If you have more to show than windows, the rest are linked at the end of the page.

## Make it yours

Add one more later:

```bash
npm run add -- https://apps.apple.com/app/your-app/id123456789
```

Everything is saved in [`apps/apps.json`](apps/apps.json), and you can edit it by hand. One entry of the list `works` (or `apps`, both names work) looks like this. Only `name`, `text` and `url` are required:

```json
{
  "name": "Tidepool",
  "text": "A shared calendar that finds the hour everyone is free.",
  "short": "Finds the free hour",
  "details": "TypeScript, React",
  "url": "https://tidepool.example",
  "button": "App Store",
  "icon": "tidepool.png",
  "image": "tidepool-cover.png",
  "inside": "tidepool-screen.png",
  "color": "#5b6cff"
}
```

- **Order matters.** The first one lives at the top.
- **`details`** is the small line: what it is built with, the year, the size, the material.
- **`button`** is optional. Known shops and sites name themselves.
- **Pictures** go in `apps/images/`. Big windows show `image` first, then `inside`. About 2048 × 1000 pixels works best.
- **No pictures yet?** An icon and a cover are drawn for everything that has none.

| Setting | What it does |
|---|---|
| `"profession"` | `developer`, `designer`, `photographer`, `architect`, `musician`, `writer`, `chef`, `teacher`, `maker`, `consultant` or `other` |
| `"words"` | Your own words: `{ "one": "garden", "many": "gardens", "button": "Visit" }` |
| `"building"` | The name on the building |
| `"tagline"` | One line under it |
| `"email"` | Visitors copy it with a tap |
| `"phone"`, `"github"`, `"links"` | Your bells at the door |
| `"language"` | `en` or `tr`. Add yours in `src/lib/labels.ts` |
| `"bird"` | A name, or `{ "kind": "robin", "body": "#e8602a" }` |
| `"windows"` | A name, or `{ "kind": "shutters", "color": "#aa2244" }` |
| `"wall"` | A colour for the walls |
| `"music"` | A track, the name of your file in `music/`, or `false` for no button |
| `"plate"` | The number plate of the car in front of `giant` and `tower` |
| `"gallery"` | `true` turns the site into the studio with all buildings, as in the demo |

If something in the file is wrong, the build stops and names the setting to fix.

## Put it online

**GitHub Pages:** in your repository, open Settings > Pages, set Source to **GitHub Actions**, and push. The workflow is already here.

**Cloudflare Pages, Netlify or Vercel:** build command `npm run build`, output folder `dist`, and an environment variable `SITE` with your address, such as `https://example.com`.

Your share picture, sitemap and search engine data are made from the same file.

## Good to know

- Your work is plain HTML links, so search engines and screen readers get them without the 3D.
- Visitors who ask their device for less motion get still scenes, and every page works without WebGL.
- While the building loads, visitors see an empty page with a loading sign, never half a page.
- Tap a window to open or close it. The dark flats react too.

Built with [Astro](https://astro.build) and [three.js](https://threejs.org).

## Contributing

New buildings are the most welcome contribution: one folder in `src/designs/` with a `Design.astro`, plus a line in `src/lib/designs.mjs`. Bug reports and new languages are welcome too. Made a building of your own? Open an issue and show it.

## License

The code is [MIT](LICENSE). The two 3D models are CC BY, so keep the small credit line on the page. Details are in [CREDITS.md](CREDITS.md).
