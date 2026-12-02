# portfolio-website

Ya-Sin Zenk's portfolio: a static site (plain HTML, CSS and JavaScript, no build step), served by GitHub Pages from the root of `main`.

- Layout, typography and the layered-ASCII figures follow [alinakuznetsova.net](https://alinakuznetsova.net/).
- Palettes in `css/palettes.css`: **A** (gold on grey-green paper, default) and **D** (brass on forest green). The switch in the masthead toggles them and remembers the choice in `localStorage` (`yz-palette`).
- `js/main.js` draws every `[data-ascii]` image as ten brightness layers of text that shift with the cursor; the ink follows `--ascii-rgb`.
- `images/portrait.webp` is a background-removed, contrast-adjusted crop of the portrait; the project figures are drawn procedurally.

Run locally: `python3 -m http.server` in this folder (the figures need HTTP, not `file://`).
