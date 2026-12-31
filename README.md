<h1 align="center">app-artman</h1>

<p align="center"><b>A link in bio for people who ship apps.</b><br>Every app gets a flat in your building. Scroll, and a stork flies up to the windows and lights them one by one. Made for phones.</p>

<p align="center"><a href="https://yenicibaha.github.io/app-artman/designs/"><b>See all nine buildings</b></a> · <a href="https://github.com/new?template_name=app-artman&template_owner=yenicibaha"><b>Use this template</b></a> · <a href="#make-it-yours">Make it yours</a></p>

<p align="center"><img src="docs/demo.gif" width="720" alt="Three phones. A stork flies up a skyscraper, a stack of glass boxes and a gothic canal house, and the windows show apps"></p>

You answer a few questions and paste links to your apps. Names, icons and descriptions are filled in for you.

## Quick start

You need [Node.js](https://nodejs.org) 22.23 or newer. Click **Use this template**, clone your copy, then:

```bash
npm install
npm run setup
npm run dev
```

`setup` asks for your name, your links, a building and your apps. Paste an App Store, Google Play, GitHub or website link, check what it found, and press Enter.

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

If you have more apps than windows, the rest are linked at the end of the page.

## Make it yours

Add an app later:

```bash
npm run add -- https://apps.apple.com/app/your-app/id123456789
```

Everything is saved in [`apps/apps.json`](apps/apps.json), and you can edit it by hand. An app looks like this. Only `name`, `text` and `url` are required:

```json
{
  "name": "Tidepool",
  "text": "A shared calendar that finds the hour everyone is free.",
  "short": "Finds the free hour",
  "tech": "TypeScript, React",
  "url": "https://tidepool.example",
  "button": "App Store",
  "icon": "tidepool.png",
  "image": "tidepool-cover.png",
  "inside": "tidepool-screen.png",
  "color": "#5b6cff"
}
```

- **Order matters.** The first app lives at the top.
- **Pictures** go in `apps/images/`. Big windows show `image` first, then `inside`. About 2048 × 1000 pixels works best.
- **No pictures yet?** An icon and a cover are drawn for every app that has none.

| Setting | What it does |
|---|---|
| `"building"` | The name on the building |
| `"tagline"` | One line under it |
| `"email"` | Visitors copy it with a tap |
| `"github"`, `"links"` | Your bells at the door |
| `"language"` | `en` or `tr`. Add yours in `src/lib/labels.ts` |
| `"music"` | `false` removes the button. To change the track, replace the file in `src/assets/music/` |
| `"plate"` | The number plate of the car in front of `tower` |
| `"gallery"` | `true` adds the page with all buildings, as in the demo |

If something in the file is wrong, the build stops and names the setting to fix.

## Put it online

**GitHub Pages:** in your repository, open Settings > Pages, set Source to **GitHub Actions**, and push. The workflow is already here.

**Cloudflare Pages, Netlify or Vercel:** build command `npm run build`, output folder `dist`, and an environment variable `SITE` with your address, such as `https://ada.dev`.

Your share picture, sitemap and search engine data are made from the same file.

## Good to know

- Your apps are plain HTML links, so search engines and screen readers get them without the 3D.
- Visitors who ask their device for less motion get still scenes, and every page works without WebGL.
- Tap a window to open or close it. The dark flats react too.

Built with [Astro](https://astro.build) and [three.js](https://threejs.org).

## Contributing

New buildings are the most welcome contribution: one folder in `src/designs/` with a `Design.astro`, plus a line in `src/lib/designs.mjs`. Bug reports and new languages are welcome too. Made a building of your own? Open an issue and show it.

## License

The code is [MIT](LICENSE). The two 3D models are CC BY, so keep the small credit line on the page. Details are in [CREDITS.md](CREDITS.md).
