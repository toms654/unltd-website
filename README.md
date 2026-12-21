# unltd-website

Website of SIA Parts Unlimited (unltd.lv): 3D printing and prototyping in Liepāja, Latvia.
A plain static site. No framework, no server, no cookies, no third-party requests.

## How it is put together

| Path | What it is |
| --- | --- |
| `src/template.html` | The page. Text slots carry `data-t` keys instead of text. |
| `src/i18n.js` | All text in 8 languages (English is the reference; lv, sv, no, da, fi, is, uk). |
| `build.js` | Builds one real page per language from the two files above. |
| `index.html`, `lv/`, `sv/`, `no/`, `da/`, `fi/`, `is/`, `uk/` | Built pages. Do not edit by hand. |
| `i18n/*.js` | Built text files for switching language without reloading. |
| `styles.css` | All styling. |
| `main.js` | Language switch, sections that print as you scroll, the part that prints as you scroll, the quote form. |
| `part.json` | The layers of the part that prints as you scroll. Made by `tools/part-layers.py`. |
| `viewer.js`, `mesh-worker.js` | The 3D preview in the quote form: reads STL and OBJ files in the visitor's browser and shows size and volume. |
| `fonts/` | Self-hosted Space Grotesk and Inter subsets (licences included). |
| `og/*.jpg` | Share images, one per language. Made by `tools/og.js`. |
| `sitemap.xml`, `robots.txt`, `404.html` | Built by `build.js`. |

## Changing something

1. Edit `src/i18n.js` (text) or `src/template.html` (structure). Every language must have the same keys; the build stops if one is missing.
2. Run `node build.js` (plain Node, nothing to install).
3. Open `index.html` in a browser to check, then commit everything, including the built files. GitHub Pages serves the repository as it is.

The list of materials lives in `build.js` (`mats`). Each entry has tags that drive the "What does your part have to handle?" picker.

Share images only need rebuilding when the hero headline or the printed part changes: see the comment at the top of `tools/og.js`.

## The part that prints as you scroll

One of our own designs (a housing, `Main Body_L_REV1`) is drawn layer by layer on a canvas; how far it has printed follows how far the page is scrolled. The browser only draws: `part.json` holds the outline of every layer, sliced ahead of time from the STL by `tools/part-layers.py` (see the top of that file for how to run it, and `--turn` for the angle; the current file is made with `--turn 160`). The STL itself is not in this repository.

- Wide screens (over 860 px): the part is fixed behind the page on the right. It is bright wherever the page is clear and steps back while text lies over it.
- Narrow screens: the part stands in the page itself, under the hero text, in the three readout blocks and in the finale (the `.pv` boxes).
- The readout blocks (`{{peek}}` in the template, built in `build.js`) sit between sections and say what is printing. Their texts are `peek.now` and `peek.name` in `src/i18n.js`.
- With reduced motion switched on in the visitor's system, the part is shown finished and the readout blocks are left out. Without JavaScript there is no part at all, and nothing else is missing.

## The quote form

There is no server, so the form prepares an email to contact@unltd.lv and opens the visitor's mail app (or Gmail, or copies the text). The 3D file cannot be attached automatically this way; the visitor is reminded to attach it.

To receive requests with the file attached, set `FORM_ENDPOINT` at the top of `main.js` to the address of a form service that accepts file uploads. The form then posts name, email, phone, quantity, material, message and the file there instead.

## Order tracking page (`track/`)

A private link opens `/track/#<code>`. The code stands for one order, or for all orders of one customer. The page shows status only: the stage, the parts with ready counts, the planned date and a note from the workshop. No prices, no names of people, no files. It is marked `noindex`.

- `track/track.js`: `TRACK_ENDPOINT` is the address that answers `?code=<code>` with JSON of this shape: `{ "customer": "…", "orders": [ { "ref", "title", "stage", "handover", "times": { "<stage>": "<ISO time>" }, "eta", "updated", "note", "noteAt", "lines": [ { "group", "part", "name", "qty", "done", "material" } ] } ] }`.
- Stages, in order: `received`, `confirmed`, `queued`, `printing`, `finishing`, `ready`, `done`. Hand-over: `pickup`, `parcel` or `bring`.
- While `TRACK_ENDPOINT` is empty, the page shows a built-in sample order with demo buttons.
- Order data never belongs in this repository. For local trials, `track/orders.test.js` (ignored by git) can define test orders as `window.TRACK_TEST`; load it before `track.js`.
- The texts are in English and Latvian inside `track.js` for now.

## Parts printed this year (`#tally`)

The About section shows how many parts were printed this year. `main.js` (`STATS_ENDPOINT`) asks the order status web app for `?stats=1` when the section comes near, and the web app answers `{ "year": 2026, "printed": 732 }`: the sum of the "izgatavots" column of every customer tab in the production sheet, from the start of the year. Only that one number leaves the sheet. If the answer has no count above 0 (or there is no JavaScript), the counter stays hidden, so the page never shows a made-up number. This is the only request the home page makes to Google.

## Languages

English is the default at `/`. A visitor whose browser is set to one of the other seven languages gets that language automatically on the home page; the choice in the menu is remembered. Every language also has its own address (`/lv/`, `/sv/` and so on) with `hreflang` links for search engines.

English and Latvian are the reference texts. The other six languages are translations of them.

## Hosting and domain

The site is made to be served by GitHub Pages straight from the `main` branch, folder `/ (root)`. The empty `.nojekyll` file tells Pages to serve the files as they are.

1. Repository settings, Pages: source "Deploy from a branch", branch `main`, folder `/ (root)`. On a free GitHub plan Pages needs a public repository.
2. Same page: custom domain `www.unltd.lv`. GitHub adds a `CNAME` file with that name to the repository.
3. DNS of unltd.lv: a `CNAME` record for `www` pointing to `toms654.github.io`, and four `A` records for the bare domain: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`. Mail records (`MX`) stay as they are.
4. When GitHub has issued the certificate, tick "Enforce HTTPS" on the Pages settings page.
5. Submit `https://www.unltd.lv/sitemap.xml` in Google Search Console.

After that, every commit on `main` is live within a minute or two.
