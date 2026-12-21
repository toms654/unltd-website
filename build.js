// Builds the site: one static page per language from src/template.html and src/i18n.js.
// Run `node build.js` after editing anything in src/. Output is committed, GitHub Pages serves it as is.
const fs = require('fs'), path = require('path');
const { T, LANGS } = require('./src/i18n.js');

const SITE = 'https://www.unltd.lv/';
// Cloudflare Web Analytics site token (cookie-free visitor counts). Empty = no analytics script on the pages.
const CF_ANALYTICS_TOKEN = 'e186b67466d3406ba660b3a98b1ccdb2';
const ADDRESS = 'Brīvības iela 113, Liepāja';
const LOCALE = { en: 'en_GB', lv: 'lv_LV', sv: 'sv_SE', no: 'nb_NO', da: 'da_DK', fi: 'fi_FI', is: 'is_IS', uk: 'uk_UA' };
const HREFLANG = { no: 'nb' };
const hl = c => HREFLANG[c] || c;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const urlOf = l => SITE + (l === 'en' ? '' : l + '/');
// keeps number ranges and measurements on one line: 1–2, 325 × 320 × 325 mm
const nb = s => String(s).replace(/(\d)–(?=\d)/g, '$1–\u2060').replace(/(\d) × (?=\d)/g, '$1\u00a0×\u00a0').replace(/(\d) (?=(mm|cm³|мм|см³|°C)(?![\p{L}]))/gu, '$1\u00a0');
const out = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };

// ---- every language must have exactly the same keys ----
const KEYS = Object.keys(T.en);
for (const [l] of LANGS) {
  const missing = KEYS.filter(k => !(k in T[l])), extra = Object.keys(T[l]).filter(k => !KEYS.includes(k));
  if (missing.length || extra.length) throw new Error(`i18n ${l}: missing [${missing}] extra [${extra}]`);
}

// ---- repeated blocks ----
const svg = d => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const icons = [
  svg('<rect x="10" y="16" width="28" height="22" rx="5"/><circle cx="19" cy="27" r="3"/><circle cx="29" cy="27" r="3"/><path d="M24 16V9M20 9h8M6 24v8M42 24v8"/>'),
  svg('<path d="M24 7 6 16l18 9 18-9z"/><path d="m6 24 18 9 18-9M6 32l18 9 18-9"/>'),
  svg('<path d="M8 40l4-12L32 8l8 8-20 20z"/><path d="m28 12 8 8M8 40l12-4"/>'),
  svg('<path d="M6 10h36v8H6zM12 18v20l6-6V18M30 18v14l6 6V18"/><path d="M16 10v4M22 10v4M28 10v4M34 10v4"/>'),
  svg('<path d="M30 6a10 10 0 0 0-9 14L7 34a4 4 0 0 0 6 6l14-14a10 10 0 0 0 14-9l-6 6-6-2-2-6z"/>')
];
const meters = [10, 35, 85, 100];
// key, display name (null = translated), swatch colour, what the material is good at
const mats = [
  ['pla', 'PLA', '#e9e4d8', 'detail cost'], ['petg', 'PETG', '#4fb3c9', 'out chem cost'], ['abs', 'ABS', '#e2483b', 'heat'],
  ['asa', 'ASA', '#f2c230', 'out heat'], ['tpu', 'TPU', '#7d5cff', 'flex wear'], ['pc', 'PC', '#cfe6f2', 'heat strong'],
  ['pa', 'PA (Nylon)', '#d8d2c4', 'strong wear'], ['pet', 'PET', '#5fd08a', 'strong chem'], ['cf', 'PLA-CF / PETG-CF', '#3a3d42', 'strong'],
  ['pacf', 'PA-CF / PA-GF', '#2b2d31', 'strong heat wear'], ['ppa', 'PPA-CF', '#1f2124', 'strong heat chem'],
  ['pps', 'PPS / PPS-CF', '#8a6a3c', 'heat chem strong'], ['sup', 'PVA / BVOH', '#f4f4f0', ''], ['resin', null, '#d9a441', 'detail']
];
const needs = ['out', 'heat', 'flex', 'strong', 'wear', 'chem', 'detail', 'cost'];
const USE_N = 6, FAQ_ORDER = [5, 6, 1, 0, 2, 3, 7, 8, 4];   // price and "is an idea enough" first

const blocks = {
  uses: [...Array(USE_N).keys()].map(i =>
    `<div class="print"><article class="card use"><h3 data-t="use.${i}.t"></h3><p data-t="use.${i}.d"></p></article></div>`).join('\n      '),
  services: icons.map((ic, i) =>
    `<div class="print"><article class="card"><div class="ico">${ic}</div><h3 data-t="svc.${i}.t"></h3><p data-t="svc.${i}.d"></p></article></div>`).join('\n      ') +
    `\n      <div class="print"><a class="card ask" href="#contact"><h3 data-t="svc.cta.t"></h3><p data-t="svc.cta.d"></p><span class="go" data-t="cta.start"></span></a></div>`,
  steps: meters.map((w, i) =>
    `<li class="print"><div class="st"><span class="t">${i + 1}. <span data-t="step.${i}.t"></span></span><p data-t="step.${i}.d"></p><div class="meter"><i style="width:${w}%"></i></div></div></li>`).join('\n      '),
  chips: `<button type="button" class="chip" data-need="" aria-pressed="true" data-t="need.all"></button>` +
    needs.map(n => `<button type="button" class="chip" data-need="${n}" aria-pressed="false" data-t="need.${n}"></button>`).join(''),
  mats: mats.map(([k, name, c, tags]) =>
    `<div class="print"><div class="mat" data-tags="${tags}"><h3><span class="sw" style="background:${c}"></span>${name ? `<span>${name}</span>` : `<span data-t="mat.${k}.t"></span>`}</h3><p data-t="mat.${k}.d"></p></div></div>`).join('\n      '),
  matoptions: `<option value="" data-t="form.matauto"></option>` +
    mats.filter(m => m[0] !== 'sup').map(([k, name]) => name ? `<option>${name}</option>` : `<option value="Resin" data-t="mat.${k}.t"></option>`).join(''),
  faq: FAQ_ORDER.map(i =>
    `<div class="print"><details><summary data-t="faq.${i}.q"></summary><p data-t="faq.${i}.a"></p></details></div>`).join('\n      '),
  // a clear look at the part between sections, with a readout of what is printing; the numbers are filled in by main.js
  peek: `<div class="peek" aria-hidden="true">
  <div class="wrap">
    <div class="ro">
      <p class="ro-k" data-t="peek.now"></p>
      <p class="ro-n" data-t="peek.name"></p>
      <p class="ro-p"><b class="ro-pct">0%</b><span><span data-t="hud.layer"></span> <b class="ro-now">0</b> / <b class="ro-all">0</b></span></p>
      <div class="ro-bar"><i></i></div>
    </div>
    <div class="pv"></div>
  </div>
</div>`
};

// strings the scripts need before any language switch
const JS_KEYS = ['contact.copy', 'contact.copied', 'contact.phone', 'view.reading', 'view.fit', 'view.big', 'view.nopreview', 'view.fail',
  'form.name', 'form.email', 'form.qty', 'form.mat', 'form.matauto', 'form.send', 'form.sending', 'form.ok', 'form.err', 'form.subject',
  'msg.model', 'msg.file', 'send.copy'];

// runs before first paint: on the English home page, switch to the visitor's saved or browser language
const headScript = `(function(){var d=document.documentElement;d.className='js part-wait';if(d.getAttribute('data-root')!=='./')return;var L=${JSON.stringify(LANGS.map(l => l[0]))},s=null;try{s=localStorage.getItem('unltd-lang')}catch(e){}if(L.indexOf(s)<0){s=null;var n=navigator.languages||[navigator.language||''];for(var i=0;i<n.length&&!s;i++){var c=(n[i]||'').toLowerCase().slice(0,2);if(c==='nb'||c==='nn')c='no';if(L.indexOf(c)>-1)s=c}}if(s&&s!=='en'){d.setAttribute('data-want',s);d.className+=' lang-wait'}})();`;

const template = fs.readFileSync(path.join(__dirname, 'src/template.html'), 'utf8');
const used = new Set([...template.matchAll(/data-t[pa]?="([^"]+)"/g)].map(m => m[1]));
Object.values(blocks).forEach(b => [...b.matchAll(/data-t="([^"]+)"/g)].forEach(m => used.add(m[1])));

// The Claude preview cannot reach the stats web app: PREVIEW_PRINTED=<count> node build.js gives it a snapshot to show.
const PREVIEW_PRINTED = Math.round(Number(process.env.PREVIEW_PRINTED) || 0);

function page(lang, { preview = false } = {}) {
  const dict = { ...T[lang], addr: ADDRESS + (T[lang].country ? ', ' + T[lang].country : '') };
  const t = k => { if (!(k in dict)) throw new Error('unknown text key ' + k); return dict[k]; };
  const root = lang === 'en' ? './' : '../';
  const jsonld = [{
    '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': SITE + '#business',
    name: 'Parts Unlimited', legalName: 'SIA Parts Unlimited', url: urlOf(lang), image: SITE + 'og/' + lang + '.jpg', logo: SITE + 'apple-touch-icon.png',
    description: t('desc'), email: 'contact@unltd.lv', telephone: '+37126282737', vatID: 'LV40203607028',
    address: { '@type': 'PostalAddress', streetAddress: 'Brīvības iela 113', addressLocality: 'Liepāja', addressCountry: 'LV' },
    geo: { '@type': 'GeoCoordinates', latitude: 56.5321295, longitude: 21.0400347 },
    hasMap: 'https://maps.google.com/?cid=12048751967755440925',
    areaServed: ['LV', 'SE', 'NO', 'DK', 'FI', 'IS', 'UA'],   // the countries of the site's languages
    knowsLanguage: LANGS.map(([c]) => hl(c)),
    makesOffer: [0, 1, 2, 3, 4].map(i => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: t(`svc.${i}.t`), description: t(`svc.${i}.d`) } }))
  }, {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ_ORDER.map(i => ({ '@type': 'Question', name: t(`faq.${i}.q`), acceptedAnswer: { '@type': 'Answer', text: t(`faq.${i}.a`) } }))
  }];
  const preloads = ['grotesk-latin', 'inter-latin', 'inter-lv', ...(lang === 'lv' ? ['grotesk-lv'] : []), ...(lang === 'uk' ? ['inter-cyrillic'] : [])]
    .map(f => `<link rel="preload" href="${root}fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).concat(`<link rel="preload" href="${root}part.json" as="fetch" crossorigin>`).join('\n');
  const vars = {
    lang, root, site: SITE, matcount: mats.length, title: esc(t('title')), desc: esc(t('desc')), ogalt: esc(t('hero.h1')), url: urlOf(lang), locale: LOCALE[lang], preloads,
    alternates: LANGS.map(([c]) => `<link rel="alternate" hreflang="${hl(c)}" href="${urlOf(c)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${SITE}">`,
    headscript: headScript,
    jsonld: JSON.stringify(jsonld).replace(/</g, '\\u003c'),
    langs: LANGS.map(([c, n]) => `<option value="${c}"${c === lang ? ' selected' : ''}>${n}</option>`).join(''),
    langlinks: LANGS.map(([c, n]) => `<li><a href="${root}${c === 'en' ? '' : c + '/'}" hreflang="${hl(c)}" lang="${hl(c)}" data-lang="${c}">${n}</a></li>`).join(''),
    strings: JSON.stringify(Object.fromEntries(JS_KEYS.map(k => [k, nb(t(k))]))).replace(/</g, '\\u003c'),
    previewmeta: preview ? `<meta name="claude:search" content="Website of a 3D printing and prototyping workshop in Latvia. One of the workshop's own part designs, a housing, prints layer by layer as the visitor scrolls, and each section builds up in layers. Visitors can drop a 3D file to see it print and get its size, pick materials by need, and request a quote. Dark graphite page with a filament-orange accent, in eight languages.">\n` : '',
    previewscript: preview ? HOT + '\n' + (PREVIEW_PRINTED > 0 ? `<script>self.unltdPreviewStats={printed:${PREVIEW_PRINTED}}</script>\n` : '') : '',
    analytics: !preview && CF_ANALYTICS_TOKEN ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: CF_ANALYTICS_TOKEN })}'></script>\n` : '',
    ...blocks
  };
  let html = template.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in vars)) throw new Error('unknown template slot ' + k); return vars[k]; });
  html = html.replace(/(<[^>]*\bdata-t="([^"]+)"[^>]*>)(?=<\/)/g, (m, open, k) => open + esc(nb(t(k))));
  html = html.replace(/\bdata-tp="([^"]+)"/g, (m, k) => `${m} placeholder="${esc(t(k))}"`);
  html = html.replace(/\bdata-ta="([^"]+)"/g, (m, k) => `${m} aria-label="${esc(t(k))}"`);
  return { html, dict };
}

// keeps typed form fields when the preview is republished (preview build only)
const HOT = `<script type="module">const h=self.claude?.hot,$=i=>document.getElementById(i),v=e=>/checkbox|radio/.test(e.type)?e.checked:e.value,was={},t={},L=new Promise(r=>addEventListener('DOMContentLoaded',r)).then(()=>document.querySelectorAll('input,textarea,select').forEach(e=>{if(/^[cr]|-o/.test(e.type)||!/[^a-z](file|select-m.*|pass(wd|words?|code|phrase|port)?|pwd|[a-z]*(secret|token)|(api|private)[\\W_]*keys?|cc(n.*)?|(credit|debit)?card(n.*)?|cv[vc]|security[\\W_]*(code|num.*)|ssn|iban|pin(code)?|t?otp|(account|routing)[\\W_]*n(um(ber)?|o)|one-time)[^a-z]/i.test(['',e.type,e.id,e.name,e.autocomplete,e.ariaLabel,e.placeholder,e.labels?.[0]?.textContent,''].join().replace(/[A-Z]+/g,c=>' '+c)))was[e.id]=v(e)}));let n=0;for(const x of['keydown','pointerdown'])addEventListener(x,e=>e.isTrusted&&(n=0),true);addEventListener('input',e=>{t[e.target.id]=1;h?.snapshot(()=>({_:Object.keys(t).filter(i=>i in was&&$(i)).map(i=>[i,was[i],v($(i))]),n:n+1}))},true);h?.ready(async d=>{await L;if((n=d.n|0)<9)d._?.forEach(([i,a,b])=>{const e=$(i),c=e&&v(e);if(e&&was[i]===a&&c!==b)if(b===!!b)e.click();else if(e.value=b,e.value!==b)e.value=c;else for(const x of['input','change'])e.dispatchEvent(new Event(x,{bubbles:true}))})})</script>`;

for (const [lang] of LANGS) {
  const { html, dict } = page(lang);
  out(path.join(__dirname, lang === 'en' ? 'index.html' : `${lang}/index.html`), html);
  // loaded as a script (not fetched) so switching language also works from a file opened on disk
  const shown = Object.fromEntries(Object.entries(dict).map(([k, v]) => [k, k === 'title' || k === 'desc' ? v : nb(v)]));
  out(path.join(__dirname, 'i18n', `${lang}.js`), `unltdLang(${JSON.stringify(lang)},${JSON.stringify(shown)});\n`);
}
out(path.join(__dirname, '.preview/index.html'), page('en', { preview: true }).html);

const unused = KEYS.filter(k => !used.has(k) && !JS_KEYS.includes(k) && !['country', 'title', 'desc'].includes(k));
if (unused.length) console.warn('Text keys not used anywhere:', unused.join(', '));

out(path.join(__dirname, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
  LANGS.map(([c]) => `  <url><loc>${urlOf(c)}</loc>` + LANGS.map(([a]) => `<xhtml:link rel="alternate" hreflang="${hl(a)}" href="${urlOf(a)}"/>`).join('') + `</url>`).join('\n') + `\n</urlset>\n`);
out(path.join(__dirname, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
out(path.join(__dirname, '404.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | Parts Unlimited</title>
<meta name="robots" content="noindex">
<base href="/">
<script>if(/\\.github\\.io$/.test(location.hostname))document.querySelector('base').href='/'+location.pathname.split('/')[1]+'/'</script>
<link rel="icon" href="favicon.png" type="image/png" sizes="96x96">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="styles.css">
</head>
<body class="nf">
<main>
  <a class="logo" href="./"><span class="mark" aria-hidden="true"></span><span>unltd</span></a>
  <h1>This page was never printed.</h1>
  <p class="big">The address may be old or mistyped. The rest of the site is one click away.</p>
  <p><a class="btn" href="./">Back to the home page</a></p>
  <ul class="f-langs">${LANGS.map(([c, n]) => `<li><a href="${c === 'en' ? './' : c + '/'}" hreflang="${hl(c)}" lang="${hl(c)}">${n}</a></li>`).join('')}</ul>
</main>
</body>
</html>
`);
console.log(`Built ${LANGS.length} pages, ${KEYS.length} text keys each.`);
