/* Parts Unlimited: site script. No dependencies, no tracking. */
(() => {
'use strict';

// To receive requests (and uploaded files) straight from the form, paste a form service URL here.
// While it is empty, the form prepares an email for the visitor to send.
const FORM_ENDPOINT = '';
const CONTACT = 'contact@unltd.lv';
const BUILD = [325, 325, 320];                 // Bambu Lab H2D build volume in mm, longest sides first
const PREVIEW_MAX = 120 * 1024 * 1024;         // larger 3D files are not opened in the browser

const D = document, root = D.documentElement, $ = id => D.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const LIVE = /(^|\.)unltd\.lv$|\.github\.io$/.test(location.hostname);
let base = root.dataset.root || './';
try { base = new URL(base, D.baseURI).href; } catch (e) {}
const asset = p => base + p;
const loadScript = src => new Promise((ok, fail) => {
  const s = D.createElement('script');
  s.src = src; s.async = true; s.onload = ok; s.onerror = fail;
  D.head.append(s);
});

/* ---------- languages ---------- */
// Every language has its own static page (/, /lv/, /sv/ ...). Switching swaps the text in place
// and, on the live site, updates the address so the link can be shared.
const sel = $('lang'), LANGS = [...sel.options].map(o => o.value);
let lang = LANGS.includes(root.lang) ? root.lang : 'en';
let S = JSON.parse($('i18n').textContent);
const dicts = {};
let wanted = lang;
const t = k => (S[k] == null ? '' : S[k]);
const say = (el, key) => { el.dataset.t = key; el.textContent = t(key); };
const locale = () => (lang === 'no' ? 'nb' : lang);
window.unltdLang = (code, dict) => { dicts[code] = dict; };
const pageURL = code => asset(code === 'en' ? '' : code + '/');

function setLang(code, save) {
  if (!LANGS.includes(code)) return Promise.resolve();
  wanted = code;
  if (save) try { localStorage.setItem('unltd-lang', code); } catch (e) {}
  const got = dicts[code] ? Promise.resolve() : loadScript(asset('i18n/' + code + '.js'));
  return got.then(() => {
    const dict = dicts[code];
    if (!dict) throw new Error('language file did not load');
    if (wanted !== code) return;
    S = dict; lang = code; root.lang = code;
    D.title = dict.title;
    D.querySelector('meta[name=description]').content = dict.desc;
    D.querySelectorAll('[data-t]').forEach(el => { const v = dict[el.dataset.t]; if (v != null) el.textContent = v; });
    D.querySelectorAll('[data-tp]').forEach(el => { el.placeholder = dict[el.dataset.tp] || ''; });
    D.querySelectorAll('[data-ta]').forEach(el => { el.setAttribute('aria-label', dict[el.dataset.ta] || ''); });
    const canon = D.querySelector('link[rel=canonical]');
    if (LIVE) {
      try { history.replaceState(history.state, '', pageURL(code) + location.search + location.hash); } catch (e) {}
      if (canon) canon.href = pageURL(code);
    }
    showStats(); if (!sendEl.hidden) fillSend();
    measure(); frame();
  }).catch(() => {})
    .then(() => (root.classList.contains('lang-wait') ? heroFonts() : null))   // first visit in another language: show the page once its fonts are in
    .then(() => { sel.value = lang; root.classList.remove('lang-wait'); });
}
sel.addEventListener('change', () => setLang(sel.value, true));
$('f-langs').addEventListener('click', e => {
  const a = e.target.closest('a[data-lang]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  setLang(a.dataset.lang, true).then(() => scrollTo(0, 0));
});
$('f-langs').querySelectorAll('a[data-lang]').forEach(a => { a.href = pageURL(a.dataset.lang); });

/* ---------- header menu (small screens) ---------- */
const bar = $('bar'), menuBtn = $('menu');
const setMenu = on => { bar.classList.toggle('open', on); menuBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
menuBtn.addEventListener('click', () => setMenu(!bar.classList.contains('open')));
$('nav').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
D.addEventListener('click', e => { if (bar.classList.contains('open') && !bar.contains(e.target)) setMenu(false); });
D.addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });

/* ---------- copy to clipboard ---------- */
function copyText(text) {
  const legacy = () => new Promise((ok, fail) => {
    const ta = D.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    D.body.append(ta); ta.select();
    let done = false;
    try { done = D.execCommand('copy'); } catch (e) {}
    ta.remove();
    done ? ok() : fail();
  });
  return (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject()).catch(legacy);
}
function copyButton(btn, key, getText) {
  btn.addEventListener('click', () => copyText(getText()).then(() => {
    say(btn, 'contact.copied');
    clearTimeout(btn._t);
    btn._t = setTimeout(() => say(btn, key), 1800);
  }).catch(() => {}));
}
copyButton($('copy-mail'), 'contact.copy', () => CONTACT);

/* ---------- materials: pick by what the part has to handle ---------- */
const chips = [...D.querySelectorAll('#chips .chip')], matsEl = $('mats'), matEls = [...matsEl.querySelectorAll('.mat')];
$('chips').addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  const need = chip.dataset.need;
  chips.forEach(c => c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'));
  matsEl.classList.toggle('filter', !!need);
  matEls.forEach(m => m.classList.toggle('hit', !!need && m.dataset.tags.split(' ').includes(need)));
});

/* ---------- scroll-to-print sections ---------- */
const LAYER = 6;
const blocks = [...D.querySelectorAll('.print')].map(el => {
  const pc = D.createElement('div');
  pc.className = 'pc';
  if (el.dataset.t) { pc.dataset.t = el.dataset.t; delete el.dataset.t; }
  while (el.firstChild) pc.appendChild(el.firstChild);
  const edge = D.createElement('i');
  edge.className = 'edge';
  el.append(pc, edge);
  return { el, top: 0, h: 0, cut: -1, on: false, done: false };
});
function finish(b) {
  if (b.done) return;
  b.done = true;
  b.el.classList.add('done'); b.el.classList.remove('printing');
  b.el.style.removeProperty('--cut');
  setTimeout(() => b.el.classList.add('cool'), 900);
}
function printBlocks(y, vh) {
  for (const b of blocks) {
    if (b.done) continue;
    const top = b.top - y;
    if (top > vh) continue;
    // starts as the block's top enters the lower screen, finishes before it reaches the middle
    const span = Math.min(vh * 0.4, Math.max(140, b.h * 0.9));
    const p = clamp((vh * 0.95 - top) / span);
    if (p >= 1) { finish(b); continue; }
    const layers = Math.max(1, Math.ceil(b.h / LAYER));
    const cut = Math.max(0, b.h - Math.floor(p * layers) * LAYER);
    if (cut !== b.cut) { b.cut = cut; b.el.style.setProperty('--cut', cut + 'px'); }
    const on = p > 0;
    if (on !== b.on) { b.on = on; b.el.classList.toggle('printing', on); }
  }
}
// keyboard users must never land on something that is still hidden
D.addEventListener('focusin', e => {
  const el = e.target.closest && e.target.closest('.print');
  if (el) { const b = blocks.find(x => x.el === el); if (b) finish(b); }
});

/* ---------- layout numbers, read only when the layout changes ---------- */
const hero = $('hero'), copyEl = hero.querySelector('.copy'), ctasEl = hero.querySelector('.ctas'), statsEl = hero.querySelector('.stats');
const footEl = D.querySelector('.foot'), finaleEl = $('finale'), contactEl = $('contact');
const hintEl = $('hint');
const probe = D.createElement('div');           // height of the screen with the phone's toolbars showing, so nothing jumps when they hide
probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
D.body.append(probe);
const M = { docH: 0, foot: 0, finale: 0, contact: 0, ctas: 0, stats: 0, copyR: 0, W: 0, H: 0 };
function measure() {
  const y = scrollY, top = el => el.getBoundingClientRect().top + y;
  for (const b of blocks) if (!b.done) { const r = b.el.getBoundingClientRect(); b.top = r.top + y; b.h = r.height; }
  M.foot = top(footEl); M.finale = top(finaleEl); M.contact = top(contactEl); M.stats = top(statsEl);
  M.ctas = ctasEl.getBoundingClientRect().bottom + y;
  M.copyR = copyEl.getBoundingClientRect().right;
  M.docH = root.scrollHeight;
  M.W = root.clientWidth; M.H = probe.offsetHeight || innerHeight;
  layoutPart();
}

/* ---------- background part: a compound helical gear on a flanged base ---------- */
// The part is a stack of flat slices. Nothing is redrawn that has not changed:
//   cache  = all cooled layers so far, with checkpoints behind it so scrolling back up is cheap too
//   stage  = plate + ghost + cache + the still-hot layers + top face, redrawn only when a layer is added or removed
//   screen = stage + the bead being laid down right now
const cv = $('part'), ctx = cv.getContext('2d');
const mk = () => { const c = D.createElement('canvas'); return [c, c.getContext('2d')]; };
const [plateC, pctx] = mk(), [ghostC, gctx] = mk(), [cache, cctx] = mk(), [stageC, sctx] = mk();
const small = matchMedia('(max-width: 860px)').matches;
const L = small ? 150 : 230;      // printed layers
const SEG = small ? 240 : 420;    // points around each outline
const HOT = 8, INTRO = 0.07, STEP = 12, ANCHOR = small ? 32 : 64;
const mark = () => { const [c, x] = mk(); return { c, x, at: -1 }; };
const marks = [mark(), mark()];                                             // checkpoints of the cache just behind the print
const anchors = Array.from({ length: Math.floor((L - 1) / ANCHOR) }, mark);  // and fixed ones further back
$('layerAll').textContent = L;

const TAU = Math.PI * 2, TILT = 0.38, PAD = 26;
const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const tooth = (ang, n) => clamp(2.2 * Math.sin(n * ang), -1, 1);

// outer radius of the part at angle a and height z (0..1)
function outer(a, z) {
  const flange = 1.0 + 0.035 * Math.cos(6 * a);                       // scalloped mounting flange
  const gearA = 0.80 + 0.055 * tooth(a + z * 1.5, 28);                // big helical gear
  const neck = 0.50;                                                   // shoulder
  const gearB = 0.44 + 0.05 * tooth(a - z * 2.6, 14);                 // small gear, opposite helix
  const tip = 0.24;                                                    // shaft end
  let r = flange;
  r += (gearA - r) * sstep(0.10, 0.125, z);
  r += (neck - r) * sstep(0.46, 0.50, z);
  r += (gearB - r) * sstep(0.56, 0.59, z);
  r += (tip - r) * sstep(0.86, 0.90, z);
  return r;
}
// holes at height z: [centre radius, centre angle, hole radius, sides]
function holes(z) {
  const hs = [[0, 0, 0.13, 6]];                                        // hex bore, all the way through
  if (z < 0.11) for (let i = 0; i < 6; i++) hs.push([0.9, (i + 0.5) / 6 * TAU, 0.05, 14]);          // bolt holes
  if (z < 0.47) for (let i = 0; i < 6; i++) hs.push([0.5, i / 6 * TAU, z < 0.11 ? 0.1 : 0.135, 18]); // lightening holes
  return hs;
}
// every layer is computed once, in unit coordinates
const cosT = new Float32Array(SEG), sinT = new Float32Array(SEG);
for (let s = 0; s < SEG; s++) { cosT[s] = Math.cos(s / SEG * TAU); sinT[s] = Math.sin(s / SEG * TAU); }
const layers = [];
for (let k = 0; k < L; k++) {
  const z = k / L, rad = new Float32Array(SEG);
  for (let s = 0; s < SEG; s++) rad[s] = outer(s / SEG * TAU, z);
  layers.push({ z, rad, holes: holes(z), path: null, edge: null, gen: 0 });
}

let geo = null, gen = 0, dpr = 1, pageP = reduce ? 1 : 0, intro = reduce ? 1 : 0;
let cachedTo = 0, stageKey = '', lastKey = '', lastAlpha = -1, lastShift = -1, lastFull = -1;
let sideC = null, sideS = null, topS = null, hatch = [null, null];

// outline of one slice in canvas coordinates: the outer edge alone, and the same with its holes
function shape(layer) {
  if (layer.gen === gen) return layer;
  const { cx, base, R, tall } = geo, y0 = base - layer.z * tall, rad = layer.rad;
  const edge = new Path2D();
  edge.moveTo(cx + rad[0] * R, y0);
  for (let s = 1; s < SEG; s++) edge.lineTo(cx + cosT[s] * rad[s] * R, y0 + sinT[s] * rad[s] * R * TILT);
  edge.closePath();
  const path = new Path2D(edge);
  for (const [hr, ha, r, n] of layer.holes) {
    const hx = Math.cos(ha) * hr, hy = Math.sin(ha) * hr;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, x = cx + (hx + Math.cos(a) * r) * R, y = y0 + (hy + Math.sin(a) * r) * R * TILT;
      i ? path.lineTo(x, y) : path.moveTo(x, y);
    }
    path.closePath();
  }
  layer.edge = edge; layer.path = path; layer.gen = gen;
  return layer;
}
function grad(c, stops) {
  const g = c.createLinearGradient(geo.cx - geo.R, 0, geo.cx + geo.R, 0);
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  return g;
}
function coldLayer(k) {
  const l = shape(layers[k]);
  cctx.strokeStyle = k % 2 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.28)';
  cctx.fill(l.path, 'evenodd'); cctx.stroke(l.path);
}
const wipe = (c, x) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); };

// Size and place the canvas around the part only, so each frame repaints a small area instead of the whole screen.
function layoutPart() {
  const W = M.W, H = M.H;
  if (!W || !H) return;
  const wide = W > 860;
  let R, cxv, topv;
  const height = r => r * (1.345 + 1.3 * TILT) + 4;
  if (wide) {
    const a0 = 82, a1 = Math.min(H, M.stats || H) - 46;                       // between the header and the facts strip, with room for the hint
    const room = W - 8 - (M.copyR + 10);
    R = clamp(Math.min(W * 0.21, (a1 - a0) / 1.85, room / 2.3), 110, 340);
    cxv = Math.min(W - 8 - R * 1.3, Math.max(M.copyR + 10 + R, W * 0.73));
    topv = Math.max(a0, a0 + (a1 - a0 - height(R)) / 2);
  } else {
    R = Math.min(W * 0.4, H * 0.2);
    cxv = W / 2;
    topv = 0;                                                                  // anchored to the bottom edge in CSS
  }
  const partH = height(R), cw = Math.min(W, Math.ceil(R * 2.6) + PAD * 2), ch = Math.ceil(partH) + PAD * 2;
  const d = Math.min(2, devicePixelRatio || 1, Math.sqrt(1.3e6 / (cw * ch)));   // sharp, but never a huge bitmap
  const key = [wide, Math.round(R), Math.round(cxv), Math.round(topv), d.toFixed(2)].join();
  if (geo && geo.key === key) return;
  dpr = d; gen++;
  geo = { key, wide, R, tall: R * 1.25, cx: cw / 2, base: PAD + R * 1.345, partH, top: topv };
  for (const c of [cv, plateC, ghostC, cache, stageC]) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  for (const m of marks.concat(anchors)) { m.at = -1; m.c.width = m.c.height = 0; }   // sized when first used
  const st = cv.style;
  st.width = cw + 'px'; st.height = ch + 'px';
  st.left = Math.round(cxv - cw / 2) + 'px';
  if (wide) { st.top = Math.round(topv - PAD) + 'px'; st.bottom = 'auto'; }
  else { st.top = 'auto'; st.bottom = (14 - PAD) + 'px'; }
  root.style.setProperty('--parth', Math.round(partH) + 'px');
  hintEl.classList.toggle('on', wide && !reduce);
  hintEl.style.setProperty('--hintx', Math.round(cxv) + 'px');
  hintEl.style.setProperty('--hinty', Math.round(topv + partH + 10) + 'px');

  const { cx, base } = geo;
  sideC = grad(cctx, ['#2c3035', '#555a60', '#4c5157', '#1f2327']);
  sideS = grad(sctx, ['#2c3035', '#555a60', '#4c5157', '#1f2327']);
  topS = grad(sctx, ['#62676d', '#989da3', '#50555b']);
  // infill lines for the top face, one tile per direction
  hatch = [1, -1].map(dir => {
    const [t, x] = mk(), w = Math.max(2, Math.round(8 * dpr)), h = w * 2;
    t.width = w; t.height = h;
    x.strokeStyle = 'rgba(0,0,0,.2)'; x.lineWidth = dpr;
    x.beginPath();
    for (let i = -1; i <= 1; i++) { x.moveTo(i * w + (dir > 0 ? 0 : w), 0); x.lineTo(i * w + (dir > 0 ? w : 0), h); }
    x.stroke();
    const pat = sctx.createPattern(t, 'repeat');
    try { pat.setTransform(new DOMMatrix().scale(1 / dpr)); } catch (e) {}
    return pat;
  });

  // build plate
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pctx.beginPath();
  pctx.ellipse(cx, base + 4, R * 1.3, R * 1.3 * TILT, 0, 0, TAU);
  pctx.fillStyle = '#1c2024'; pctx.fill();
  pctx.strokeStyle = '#333a41'; pctx.lineWidth = 1; pctx.stroke();
  pctx.save(); pctx.clip();
  pctx.strokeStyle = 'rgba(255,255,255,.05)';
  pctx.beginPath();
  for (let g = -R * 1.4; g < R * 1.4; g += 18) { pctx.moveTo(cx + g, base - R); pctx.lineTo(cx + g, base + R); }
  pctx.stroke();
  pctx.restore();

  // ghost of the finished part: what the print is heading for
  gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gctx.lineWidth = 1;
  const every = small ? 5 : 6, keys = [0.11, 0.125, 0.46, 0.5, 0.59, 0.86, 0.9].map(z => Math.round(z * L));
  for (let k = 0; k < L; k++) {
    const key = keys.includes(k) || k === L - 1;
    if (!key && k % every) continue;
    gctx.strokeStyle = key ? 'rgba(255,190,150,.34)' : 'rgba(255,190,150,.13)';
    gctx.stroke(key ? shape(layers[k]).path : shape(layers[k]).edge);
  }
  cachedTo = 0; stageKey = ''; lastKey = '';
  wipe(cache, cctx);
}

// bring the cache to exactly `cold` layers
function cacheTo(cold) {
  if (cold === cachedTo) return;
  if (cold < cachedTo) {                                   // scrolling back up: return to the nearest checkpoint below
    let best = null;
    for (const m of marks.concat(anchors)) if (m.at >= 0 && m.at <= cold && (!best || m.at > best.at)) best = m;
    wipe(cache, cctx);
    if (best) cctx.drawImage(best.c, 0, 0);
    cachedTo = best ? best.at : 0;
  }
  const keep = m => {
    if (m.c.width !== cache.width) { m.c.width = cache.width; m.c.height = cache.height; } else wipe(m.c, m.x);
    m.x.drawImage(cache, 0, 0);
  };
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cctx.lineWidth = 1; cctx.fillStyle = sideC;
  for (let k = cachedTo; k < cold; k++) {
    coldLayer(k);
    const at = k + 1;
    if (at >= L) continue;
    if (at % ANCHOR === 0) { const a = anchors[at / ANCHOR - 1]; if (a.at !== at) { keep(a); a.at = at; } }
    else if (at % STEP === 0 && !marks.some(m => m.at === at)) {        // keep the two nearest to where we are
      const m = marks[0].at < 0 || Math.abs(marks[0].at - at) > Math.abs(marks[1].at - at) ? marks[0] : marks[1];
      keep(m); m.at = at;
    }
  }
  cachedTo = cold;
}

function renderStage(full, ghostA) {
  const cold = full < L ? Math.max(0, full - HOT) : L;
  cacheTo(cold);
  wipe(stageC, sctx);
  sctx.drawImage(plateC, 0, 0);
  if (ghostA > 0) { sctx.globalAlpha = ghostA; sctx.drawImage(ghostC, 0, 0); sctx.globalAlpha = 1; }
  sctx.drawImage(cache, 0, 0);
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sctx.lineWidth = 1;
  // the newest layers are still hot
  for (let k = cold; k < full; k++) {
    const warm = clamp(1 - (full - k) / HOT), l = shape(layers[k]);
    sctx.fillStyle = 'rgb(' + Math.round(70 + 170 * warm) + ',' + Math.round(72 + 30 * warm) + ',' + Math.round(76 - 30 * warm) + ')';
    sctx.strokeStyle = 'rgba(255,' + Math.round(150 - 40 * warm) + ',' + Math.round(90 - 50 * warm) + ',' + (0.25 + 0.5 * warm) + ')';
    sctx.fill(l.path, 'evenodd'); sctx.stroke(l.path);
  }
  // top face of the stack, with infill lines
  if (full > 0) {
    const top = shape(layers[full - 1]);
    sctx.fillStyle = topS; sctx.fill(top.path, 'evenodd');
    sctx.fillStyle = hatch[full % 2]; sctx.fill(top.path, 'evenodd');
    sctx.strokeStyle = full < L ? 'rgba(255,120,60,.9)' : 'rgba(255,255,255,.35)';
    sctx.lineWidth = full < L ? 1.6 : 1;
    sctx.stroke(top.path);
  }
}

function drawPart(y, vh) {
  if (!geo) return;
  const { cx, base, R, tall, wide } = geo;
  // the intro lays the first layers, scrolling prints the rest
  const prog = (INTRO * intro + (1 - INTRO) * pageP) * L;
  const full = Math.min(L, Math.floor(prog)), frac = prog - full;

  // full strength in the hero, dimmed behind the content, full again when it is finished
  // (on a phone the part stays bright until the facts strip has slid over it)
  const away = wide ? clamp(y / (M.H * 0.6)) : clamp((y - (M.stats - (vh - 14 - geo.partH))) / (geo.partH * 0.8));
  const near = clamp((y + vh - M.finale) / (vh * 0.5)), dim = wide ? 0.34 : 0.2;
  const alpha = Math.round(Math.max(1 - (1 - dim) * away, dim + (1 - dim) * near) * 100) / 100;
  if (alpha !== lastAlpha) { lastAlpha = alpha; cv.style.opacity = alpha; }
  // at the very end the part rides up with the page, so the footer never covers it
  const bottom = wide ? geo.top + geo.partH : vh - 14;
  const shift = Math.max(0, Math.round(bottom + 18 - (M.foot - y)));
  if (shift !== lastShift) { lastShift = shift; cv.style.transform = shift ? 'translate3d(0,' + -shift + 'px,0)' : ''; }

  const ghostA = full >= L ? 0 : Math.round((1 - away) * 20) / 20;
  const upto = full < L ? Math.max(2, Math.round(frac * SEG)) : 0;
  const key = full + '|' + upto + '|' + ghostA;
  if (key === lastKey) return;
  lastKey = key;
  const sk = full + '|' + ghostA;
  if (sk !== stageKey) { stageKey = sk; renderStage(full, ghostA); }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(stageC, 0, 0);

  // the layer being laid down right now: a hot bead with a glowing tip
  if (full < L) {
    const cur = layers[full], rad = cur.rad, y0 = base - cur.z * tall, s = upto - 1;
    const px = i => cx + cosT[i] * rad[i] * R, py = i => y0 + sinT[i] * rad[i] * R * TILT;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = 'bevel'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px(0), py(0));
    for (let i = 1; i < upto; i++) ctx.lineTo(px(i), py(i));
    ctx.strokeStyle = '#ff5a1f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px(Math.max(0, s - (SEG >> 4))), py(Math.max(0, s - (SEG >> 4))));   // soft halo behind the tip
    for (let i = Math.max(0, s - (SEG >> 4)) + 1; i < upto; i++) ctx.lineTo(px(i), py(i));
    ctx.strokeStyle = 'rgba(255,90,31,.22)'; ctx.lineWidth = 10; ctx.stroke();
    const tx = px(s), ty = py(s), glow = ctx.createRadialGradient(tx, ty, 0, tx, ty, 16);
    glow.addColorStop(0, 'rgba(255,200,160,.95)'); glow.addColorStop(0.25, 'rgba(255,110,50,.55)'); glow.addColorStop(1, 'rgba(255,90,31,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(tx, ty, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9dc'; ctx.beginPath(); ctx.arc(tx, ty, 3.2, 0, TAU); ctx.fill();
  }

  if (full !== lastFull) {
    lastFull = full;
    $('layerNow').textContent = full;
    $('pct').textContent = Math.round(full / L * 100) + '%';
  }
}

/* ---------- one frame per scroll step: read first, then write ---------- */
const hud = $('hud'), mbar = $('mbar');
let ticking = false, hudState = 'hint', barOn = false;
function frame() {
  ticking = false;
  const y = scrollY, vh = innerHeight;
  // the print finishes as the last section arrives
  const end = Math.max(1, Math.min(M.finale - vh * 0.45, (M.docH - vh) * 0.985));
  pageP = reduce ? 1 : clamp(y / end);
  if (!reduce) printBlocks(y, vh);
  drawPart(y, vh);
  const state = pageP >= 1 || y + vh * 0.8 >= M.contact ? 'done' : y < 40 ? 'hint' : 'run';   // the readout only shows while printing
  if (state !== hudState) { hud.classList.remove('is-' + hudState); hud.classList.add('is-' + state); hudState = state; hintEl.classList.toggle('gone', state !== 'hint'); }
  // phone action bar: after the hero buttons scroll away, until the form is on screen
  const on = y > M.ctas - 68 && y + vh * 0.8 < M.contact;
  if (on !== barOn) { barOn = on; mbar.classList.toggle('off', !on); }
}
const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
addEventListener('scroll', queue, { passive: true });
const relayout = () => { measure(); queue(); };
addEventListener('resize', relayout);
if (window.ResizeObserver) new ResizeObserver(relayout).observe(D.body);
if (D.fonts && D.fonts.ready) D.fonts.ready.then(relayout);
addEventListener('load', relayout);
// The part is placed from the text's measurements, and text moves when its fonts arrive.
// So follow every font as it loads, and keep the part hidden until the hero's fonts are in: it never jumps.
if (D.fonts && D.fonts.forEach) D.fonts.forEach(f => f.loaded.then(relayout, () => {}));
function heroFonts() {
  if (!D.fonts || !D.fonts.load) return Promise.resolve();
  return Promise.all([D.fonts.load('700 1em "Space Grotesk"', hero.querySelector('.hl').textContent), D.fonts.load('400 1em Inter', copyEl.textContent)]).catch(() => {});
}

if (reduce) blocks.forEach(finish);
measure();
frame();
let partShown = false;
function showPart() {
  if (partShown) return;
  partShown = true;
  measure();
  root.classList.remove('part-wait');
  frame();
  if (reduce) return;
  // short intro so the first screen is never an empty plate
  const t0 = performance.now();
  const step = now => {
    intro = 1 - (1 - clamp((now - t0) / 1600)) ** 3;
    drawPart(scrollY, innerHeight);
    if (intro < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
heroFonts().then(showPart);
setTimeout(showPart, 700);

/* ---------- quote form: drop a file, see it print, send the request ---------- */
const form = $('quote'), drop = $('drop'), fileIn = $('q-file'), viewerEl = $('viewer'), stage = $('v-stage');
const vMsg = $('v-msg'), sendEl = $('send'), result = $('q-result'), sendBtn = $('q-send');
let picked = null, model = null, viewer = null, job = 0, worker = null;

const num = (v, digits) => new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(v);
const bytes = n => (n < 1048576 ? num(Math.max(1, n / 1024), 0) + ' KB' : num(n / 1048576, 1) + ' MB');
const dims = m => [0, 1, 2].map(i => m.max[i] - m.min[i]);
const sizeText = m => dims(m).map(v => num(v, v < 10 ? 2 : 1)).join(' × ') + ' mm';
const volText = m => (m.volume > 0 ? num(m.volume / 1000, m.volume < 10000 ? 2 : 1) + ' cm³' : '');
function vmsg(key, cls) { vMsg.className = 'v-msg' + (cls ? ' ' + cls : ''); say(vMsg, key); }
function showStats() {
  if (!model) return;
  $('v-size').textContent = sizeText(model);
  $('v-vol').textContent = volText(model) || '–';
  if (picked) $('v-name').textContent = picked.name + ' · ' + bytes(picked.size);
}

function readFile(file) {
  if (file.arrayBuffer) return file.arrayBuffer();
  return new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = fail; r.readAsArrayBuffer(file); });
}
// parse in a worker so the page stays smooth; fall back to the page itself where workers are not allowed
function parseMesh(buf, ext) {
  const inPage = () => (self.unltdMesh ? Promise.resolve() : loadScript(asset('mesh-worker.js'))).then(() => self.unltdMesh.parse(buf, ext));
  return new Promise(ok => {
    let w;
    try { w = worker = new Worker(asset('mesh-worker.js')); } catch (e) { return ok(inPage()); }
    w.onmessage = e => { w.terminate(); ok(e.data); };
    w.onerror = e => { e.preventDefault && e.preventDefault(); w.terminate(); ok(inPage()); };
    try { w.postMessage({ buf, ext }); } catch (e) { w.terminate(); ok(inPage()); }
  });
}

function setFile(file) {
  const my = ++job;
  if (worker) { worker.terminate(); worker = null; }
  if (viewer) viewer.clear();
  picked = file || null; model = null;
  drop.hidden = !!picked; viewerEl.hidden = !picked;
  stage.hidden = true;
  for (const id of ['v-stats', 'v-mm', 'v-replay']) $(id).hidden = true;
  if (!sendEl.hidden) fillSend();
  if (!picked) { fileIn.value = ''; vMsg.textContent = ''; delete vMsg.dataset.t; return; }
  $('v-name').textContent = picked.name + ' · ' + bytes(picked.size);
  const ext = (/\.([a-z0-9]+)$/i.exec(picked.name) || [])[1];
  if (!/^(stl|obj)$/i.test(ext || '') || picked.size > PREVIEW_MAX) return vmsg('view.nopreview');
  vmsg('view.reading');
  readFile(picked).then(buf => parseMesh(buf, ext.toLowerCase())).then(m => {
    if (my !== job) return;
    if (!m || !m.ok) throw new Error('unreadable');
    model = m;
    const s = dims(m).sort((a, b) => b - a), fits = s[0] <= BUILD[0] && s[1] <= BUILD[1] && s[2] <= BUILD[2];
    showStats();
    $('v-stats').hidden = false; $('v-mm').hidden = false;
    vmsg(fits ? 'view.fit' : 'view.big', fits ? 'ok' : 'warn');
    if (!sendEl.hidden) fillSend();
    return (window.unltdViewer ? Promise.resolve() : loadScript(asset('viewer.js'))).then(() => {
      if (my !== job) return;
      viewer = viewer || window.unltdViewer($('view'));
      if (!viewer) return;
      stage.hidden = false;
      const pos = m.pos; m.pos = null;               // the graphics card keeps the only copy from here on
      if (viewer.show(pos, m.min, m.max, { reduce })) $('v-replay').hidden = reduce;
      else { viewer.clear(); stage.hidden = true; }
    }).catch(() => { stage.hidden = true; });
  }).catch(() => { if (my === job) vmsg('view.fail', 'warn'); });
}
fileIn.addEventListener('change', () => setFile(fileIn.files[0]));
$('v-remove').addEventListener('click', () => { setFile(null); fileIn.focus(); });
$('v-replay').addEventListener('click', () => viewer && viewer.replay());

// a file dropped anywhere on the page goes to the quote form (and never navigates away from the site)
const hasFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
let dragDepth = 0;
addEventListener('dragenter', e => { if (hasFiles(e)) { dragDepth++; drop.classList.add('over'); } });
addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; drop.classList.remove('over'); } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0; drop.classList.remove('over');
  const f = e.dataTransfer.files[0];
  if (!f) return;
  setFile(f);
  const r = form.getBoundingClientRect();
  if (r.top < 60 || r.top > innerHeight * 0.6) form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
});

const field = n => form.elements[n].value.trim();
function message() {
  const mat = form.elements.material, lines = [
    t('form.name') + ': ' + field('name'),
    t('form.email') + ': ' + field('email')
  ];
  if (field('phone')) lines.push(t('contact.phone') + ': ' + field('phone'));
  lines.push(t('form.qty') + ': ' + (field('quantity') || '1'));
  lines.push(t('form.mat') + ': ' + (mat.value ? mat.options[mat.selectedIndex].text : t('form.matauto')));
  if (picked) lines.push(model
    ? t('msg.model') + ': ' + picked.name + ', ' + sizeText(model) + (volText(model) ? ', ' + volText(model) : '')
    : t('msg.file') + ': ' + picked.name);
  return lines.join('\n') + '\n\n' + field('message');
}
const subject = () => t('form.subject') + ': ' + field('name');
function fillSend() {
  const q = encodeURIComponent, body = message(), su = subject();
  $('send-app').href = 'mailto:' + CONTACT + '?subject=' + q(su) + '&body=' + q(body.replace(/\n/g, '\r\n'));
  $('send-gmail').href = 'https://mail.google.com/mail/u/0/?tf=cm&to=' + q(CONTACT) + '&su=' + q(su) + '&body=' + q(body);
  $('send-attach').hidden = !picked;
  $('send-file').textContent = picked ? picked.name : '';
}
function showResult(key, cls) { result.className = 'result ' + cls; say(result, key); result.hidden = false; }
function openSend() {
  fillSend();
  sendEl.hidden = false;
  sendEl.focus({ preventScroll: true });
  sendEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
}
copyButton($('send-copy'), 'send.copy', message);
copyButton($('send-copy-mail'), 'contact.copy', () => CONTACT);
form.addEventListener('input', () => { if (!sendEl.hidden) fillSend(); });
form.addEventListener('submit', e => {
  e.preventDefault();
  result.hidden = true;
  if (!FORM_ENDPOINT) return openSend();
  const data = new FormData(form);
  data.set('message', message());
  data.set('_subject', subject());
  data.delete('file');
  if (picked) data.append('file', picked, picked.name);
  sendBtn.disabled = true; say(sendBtn, 'form.sending');
  fetch(FORM_ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
    .then(r => { if (!r.ok) throw new Error(r.status); })
    .then(() => { sendEl.hidden = true; form.reset(); setFile(null); showResult('form.ok', 'ok'); })
    .catch(() => { showResult('form.err', 'err'); openSend(); })
    .then(() => { sendBtn.disabled = false; say(sendBtn, 'form.send'); });
});

// first visit in another language: swap the text before the page is shown
if (root.dataset.want) setLang(root.dataset.want, false); else root.classList.remove('lang-wait');
})();
