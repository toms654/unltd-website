// Makes the share images (og/xx.jpg, 1200 x 630), one per language: the picture a link to the site shows in chats and social networks.
// Not part of the normal build. Run it again only when the hero text or the look changes:
//   1. serve this folder on a local port, for example: npx serve -l 8802 .
//   2. npm i puppeteer-core   (anywhere on NODE_PATH), with Chrome installed
//   3. BASE=http://localhost:8802 CHROME=/usr/bin/google-chrome node tools/og.js
const fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const { T, LANGS } = require('../src/i18n.js');
const ROOT = path.join(__dirname, '..'), BASE = process.env.BASE || 'http://localhost:8802';
const PROGRESS = +(process.env.PROGRESS || 0.6);   // how far the part is printed in the picture

(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });

  // 1. take the half-printed part straight from the page's own canvas
  const site = await browser.newPage();
  await site.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 });
  await site.goto(BASE + '/', { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 2000));
  const part = await site.evaluate(async p => {
    document.documentElement.style.scrollBehavior = 'auto';
    const end = document.getElementById('finale').getBoundingClientRect().top + scrollY - innerHeight * 0.45;
    for (let y = 0; y <= end * p; y += 240) { scrollTo(0, y); await new Promise(r => requestAnimationFrame(r)); }
    scrollTo(0, end * p);
    await new Promise(r => setTimeout(r, 500));
    return document.getElementById('part').toDataURL('image/png');
  }, PROGRESS);
  await site.close();

  // 2. lay out one card per language with the site's own fonts and colours
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  for (const [lang] of LANGS) {
    const t = T[lang];
    const card = await browser.newPage();
    await card.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
    const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8">
<link rel="stylesheet" href="${BASE}/styles.css">
<style>
html,body{margin:0;width:1200px;height:630px;overflow:hidden;background:#111315}
body{position:relative;font-family:Inter,system-ui,sans-serif;color:var(--ink)}
.glow{position:absolute;right:-140px;bottom:-240px;width:900px;height:900px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,90,31,.20),rgba(255,90,31,0) 70%)}
.lines{position:absolute;inset:0;background:repeating-linear-gradient(to bottom,rgba(255,255,255,.028) 0 1px,transparent 1px 9px);-webkit-mask-image:linear-gradient(to right,transparent 30%,#000 100%);mask-image:linear-gradient(to right,transparent 30%,#000 100%)}
.p{position:absolute;right:-64px;bottom:-6px;width:690px}
.shade{position:absolute;inset:0;background:linear-gradient(to right,#111315 0,#111315 36%,rgba(17,19,21,0) 62%)}
.txt{position:absolute;left:72px;top:64px;bottom:60px;width:640px;display:flex;flex-direction:column}
.logo{display:flex;align-items:center;gap:14px;font:700 34px/1 var(--head);letter-spacing:-.01em}
.logo .mark{width:36px;height:36px}
.k{margin:auto 0 18px;font:600 25px/1.3 Inter,sans-serif;color:var(--hot2)}
h1{margin:0;font:700 78px/1.03 var(--head);letter-spacing:-.025em;text-wrap:balance}
.u{margin:auto 0 0;display:flex;align-items:center;gap:14px;font:600 26px/1 Inter,sans-serif;color:var(--soft)}
.u i{width:44px;height:4px;border-radius:2px;background:var(--hot)}
</style></head><body>
<div class="glow"></div><div class="lines"></div>
<img class="p" src="${part}" alt="">
<div class="shade"></div>
<div class="txt">
  <div class="logo"><span class="mark"></span><span>unltd</span></div>
  <p class="k">${esc(t['hero.kicker'])}</p>
  <h1 id="h">${esc(t['hero.h1'])}</h1>
  <p class="u"><i></i>unltd.lv</p>
</div>
</body></html>`;
    // served from the site's own address so its fonts load
    await card.setRequestInterception(true);
    card.on('request', r => (r.url() === BASE + '/__card' ? r.respond({ contentType: 'text/html; charset=utf-8', body: html }) : r.continue()));
    await card.goto(BASE + '/__card', { waitUntil: 'networkidle0' });
    await card.evaluate(async () => {
      await document.fonts.ready;
      const h = document.getElementById('h');
      let size = 78;                                            // long headlines step down until they fit in three lines
      while (size > 46 && (h.getBoundingClientRect().height > size * 1.03 * 3 + 2 || h.scrollWidth > h.clientWidth)) { size -= 2; h.style.fontSize = size + 'px'; }
    });
    const file = path.join(ROOT, 'og', lang + '.jpg');
    await card.screenshot({ path: file, type: 'jpeg', quality: 88 });
    console.log(lang, Math.round(fs.statSync(file).size / 1024) + ' KB');
    await card.close();
  }
  await browser.close();
})();
