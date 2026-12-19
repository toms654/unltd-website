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

A planetary gear set (ring, three planets, sun gear with a pinion on top) is drawn layer by layer on a canvas; how far it has printed follows how far the page is scrolled. The model is a few lines of maths in `main.js` (`slice`), not a 3D file.

- Wide screens (over 860 px): the part is fixed behind the page on the right. It is bright wherever the page is clear and steps back while text lies over it.
- Narrow screens: the part stands in the page itself, under the hero text, in the three readout blocks and in the finale (the `.pv` boxes).
- The readout blocks (`{{peek}}` in the template, built in `build.js`) sit between sections and say what is printing. Their texts are `peek.now` and `peek.name` in `src/i18n.js`.
- With reduced motion switched on in the visitor's system, the part is shown finished and the readout blocks are left out. Without JavaScript there is no part at all, and nothing else is missing.

## The quote form

There is no server, so the form prepares an email to contact@unltd.lv and opens the visitor's mail app (or Gmail, or copies the text). The 3D file cannot be attached automatically this way; the visitor is reminded to attach it.

To receive requests with the file attached, set `FORM_ENDPOINT` at the top of `main.js` to the address of a form service that accepts file uploads. The form then posts name, email, phone, quantity, material, message and the file there instead.

## Languages

English is the default at `/`. A visitor whose browser is set to one of the other seven languages gets that language automatically on the home page; the choice in the menu is remembered. Every language also has its own address (`/lv/`, `/sv/` and so on) with `hreflang` links for search engines.

Translations other than English and Latvian were written without a native speaker and should be proofread.

## Going live on unltd.lv (not done yet)

1. Make the repository public (needed for GitHub Pages on a free plan) and turn on Pages for the `main` branch.
2. Add a `CNAME` file containing `www.unltd.lv`.
3. Point the domain's DNS from Blogger to GitHub Pages.
4. Submit `https://www.unltd.lv/sitemap.xml` in Google Search Console.

## Facts that still need the owner's confirmation

- Which of the 14 listed materials are actually offered, and whether resin printing stays.
- `areaServed` in the structured data (`build.js`) lists the countries of the site's languages.
- Turnaround times (quote in 1–2 working days, standard orders in 3–5) come from the previous site.
