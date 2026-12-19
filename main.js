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
// text that lies straight on the page, with nothing solid behind it: the background part steps back where it passes under these
const bareEls = [...D.querySelectorAll('.band h2.print, .steps, .lede, .picker p, #about p, .faq, #contact h2, #contact .big, .contact')];
const range = D.createRange();
let bare = [];
// Where the part stands in the page itself on a narrow screen (under the hero text, between sections, in the finale),
// and the readouts that say what is printing.
const pvs = [...D.querySelectorAll('.pv')];
const ros = [...D.querySelectorAll('.peek')].map(el => ({ el, pct: el.querySelector('.ro-pct'), now: el.querySelector('.ro-now'), bar: el.querySelector('.ro-bar i'), top: 0, bot: 0, at: -1 }));
const probe = D.createElement('div');           // height of the screen with the phone's toolbars showing, so nothing jumps when they hide
probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
D.body.append(probe);
const M = { docH: 0, foot: 0, finale: 0, contact: 0, ctas: 0, stats: 0, copyR: 0, W: 0, H: 0, pv: [], pvX: 0 };
function measure() {
  const y = scrollY, top = el => el.getBoundingClientRect().top + y;
  for (const b of blocks) if (!b.done) { const r = b.el.getBoundingClientRect(); b.top = r.top + y; b.h = r.height; }
  M.foot = top(footEl); M.finale = top(finaleEl); M.contact = top(contactEl); M.stats = top(statsEl);
  M.ctas = ctasEl.getBoundingClientRect().bottom + y;
  M.copyR = copyEl.getBoundingClientRect().right;
  M.docH = root.scrollHeight;
  bare = bareEls.map(el => {                               // the text itself, not the box it sits in
    range.selectNodeContents(el.classList.contains('print') ? el.firstChild : el);
    const r = range.getBoundingClientRect();
    return [r.left, r.right, r.top + y, r.bottom + y];
  });
  M.pv = pvs.map(el => { const r = el.getBoundingClientRect(); return [r.top + y, r.bottom + y]; });
  M.pvX = pvs[0].getBoundingClientRect().left;
  for (const o of ros) { const r = o.el.getBoundingClientRect(); o.top = r.height ? r.top + y : -1e9; o.bot = r.height ? r.bottom + y : -1e9; }   // left out with reduced motion
  M.W = root.clientWidth; M.H = probe.offsetHeight || innerHeight;
  layoutPart();
}

/* ---------- background part: a planetary gear set, printed in place ---------- */
// A ring with inner teeth, three planet gears and a sun gear whose shaft rises above the rest. The part is a stack of
// flat slices, and the teeth are helical: each slice is the one below it with every gear turned a little. So the gears
// on top run while the page scrolls, and what is being printed can be read from the first layer on.
// Nothing is redrawn that has not changed:
//   cache  = all layers printed so far, lit from the upper left, with checkpoints behind it so scrolling back up is cheap too
//   stage  = plate + outline of the finished part + cache + the glow of the newest layers, redrawn only when a layer is added or removed
//   screen = stage + the bead being laid down right now
const cv = $('part'), ctx = cv.getContext('2d');
const mk = () => { const c = D.createElement('canvas'); return [c, c.getContext('2d')]; };
const [plateC, pctx] = mk(), [ghostC, gctx] = mk(), [cache, cctx] = mk(), [stageC, sctx] = mk();
const small = matchMedia('(max-width: 860px)').matches;
const L = small ? 130 : 190;      // printed layers
const HOT = 8, INTRO = 0.13, STEP = 12, ANCHOR = small ? 32 : 48;
const mark = () => { const [c, x] = mk(); return { c, x, at: -1 }; };
const marks = [mark(), mark()];                                             // checkpoints of the cache just behind the print
const anchors = Array.from({ length: Math.floor((L - 1) / ANCHOR) }, mark);  // and fixed ones further back
$('layerAll').textContent = L;
D.querySelectorAll('.ro-all').forEach(el => { el.textContent = L; });

const TAU = Math.PI * 2, TILT = 0.5, PAD = 26, PLATE = 1.13;
const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
// every size below is in part radii
const NS = 9, NP = 12, NR = 33;                                // teeth on the sun, on a planet and inside the ring (ring = sun + 2 x planet)
const RR = 0.68, MOD = 2 * RR / NR;                            // pitch radius of the ring, and the size of one tooth
const RS = MOD * NS / 2, RP = MOD * NP / 2, ORBIT = RS + RP;   // pitch radii of sun and planet, and how far out the planets sit
const WALL = 0.86, SHAFT = 0.13, BORE = 0.085;                 // outside of the ring, the sun's shaft, the hex bore through it
const K_LUG = Math.round(0.11 * L), K_RING = Math.round(0.5 * L), K_SUN = Math.round(0.86 * L);   // layers where the lugs, the ring with its planets, and the sun's teeth end
const TWIST = 1.6;                                             // how far the sun turns between the first layer and the last
const PLANETS = [0, 1, 2].map(i => { const a = TAU / 4 + i * TAU / 3; return { a, x: Math.cos(a) * ORBIT, y: Math.sin(a) * ORBIT }; });   // one in front, two behind
const TOOTH = [-0.11, 1, 0.11, 1, 0.36, -1.15, 0.64, -1.15];   // one tooth as four corners: place across the pitch, height in tooth sizes
const flip = p => { const n = p.length, q = new Float32Array(n); for (let i = 0; i < n; i += 2) { q[i] = p[n - 2 - i]; q[i + 1] = p[n - 1 - i]; } return q; };
// Outlines are lists of x,y. Bodies run anticlockwise and holes clockwise, so the solid is always on the same side of the line.
function gear(x0, y0, pitch, n, phase, inner) {
  const p = new Float32Array(n * 8);
  for (let t = 0, o = 0; t < n; t++) for (let c = 0; c < 8; c += 2, o += 2) {
    const a = phase + (t + TOOTH[c]) / n * TAU, r = pitch + (inner ? -MOD : MOD) * TOOTH[c + 1];
    p[o] = x0 + Math.cos(a) * r; p[o + 1] = y0 + Math.sin(a) * r;
  }
  return inner ? flip(p) : p;
}
function circle(x0, y0, r, n, phase, hole) {
  const p = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const a = phase + i / n * TAU; p[2 * i] = x0 + Math.cos(a) * r; p[2 * i + 1] = y0 + Math.sin(a) * r; }
  return hole ? flip(p) : p;
}
const NH = small ? 96 : 144;                                    // points around the outside of the ring
const hc = new Float32Array(NH), hs = new Float32Array(NH), lug = new Float32Array(NH);
for (let i = 0; i < NH; i++) { const a = i / NH * TAU; hc[i] = Math.cos(a); hs[i] = Math.sin(a); lug[i] = 0.14 * sstep(0.1, 0.8, Math.cos(6 * a)); }
const BOLTS = [0, 1, 2, 3, 4, 5].map(i => circle(Math.cos(i * TAU / 6) * 0.93, Math.sin(i * TAU / 6) * 0.93, 0.034, small ? 10 : 12, 0, true));
const BORES = PLANETS.map(p => circle(p.x, p.y, 0.085, small ? 10 : 14, 0, true));

// the outlines of layer k; the first one is the path the nozzle is shown on
function slice(k) {
  const turn = TWIST * k / L;
  const sun = k < K_SUN ? gear(0, 0, RS, NS, turn, false) : circle(0, 0, SHAFT - 0.01 * clamp((k - (L - 3)) / 2), 28, 0, false);
  const hex = circle(0, 0, BORE, 6, turn, true);
  if (k >= K_RING) return [sun, hex];
  const house = new Float32Array(NH * 2);
  const groove = k > 0.72 * K_RING && k < 0.79 * K_RING ? 0.012 : 0, lip = 0.012 * clamp((k - (K_RING - 4)) / 3);
  for (let i = 0; i < NH; i++) { const r = WALL + (k < K_LUG ? lug[i] : 0) - groove - lip; house[2 * i] = hc[i] * r; house[2 * i + 1] = hs[i] * r; }
  const cs = [house];
  if (k < K_LUG) cs.push(...BOLTS);
  let ringTurn = 0;
  PLANETS.forEach((p, i) => {
    const ph = p.a + Math.PI - Math.PI / NP + (p.a - turn) * NS / NP;     // a planet's tooth sits in the sun's gap
    if (!i) ringTurn = p.a - Math.PI / NR - (p.a - ph) * NP / NR;         // and in the ring's
    cs.push(gear(p.x, p.y, RP, NP, ph, false), BORES[i]);
  });
  cs.push(gear(0, 0, RR, NR, ringTurn, true), sun, hex);
  return cs;
}
const layers = new Array(L);       // computed when the print first reaches them

let geo = null, gen = 0, dpr = 1, pageP = reduce ? 1 : 0, intro = reduce ? 1 : 0;
let cachedTo = 0, stageKey = '', lastKey = '', lastAlpha = -1, lastShift = -1, lastFull = -1;
let home = -1;                                    // narrow screens: which part view holds the canvas
let topC = null, hatchC = [null, null], hatchS = [null, null];

// Light comes from the upper left, with a weak second light from the right. Walls are sorted into NB shades.
const NB = 10;
const lit = (nx, ny) => 0.16 + 0.62 * Math.max(0, (-0.5 * nx + 0.45 * ny) / 0.673) + 0.22 * Math.max(0, 0.75 * nx + 0.3 * ny);
const WALLS = [1, 0.93].map(f => Array.from({ length: NB }, (_, b) => {     // every other layer a touch darker: the layer lines
  const t = (b + 0.5) / NB;
  return 'rgb(' + [24 + 150 * t, 27 + 153 * t, 31 + 157 * t].map(v => Math.round(v * f)).join() + ')';
}));

// one slice in canvas coordinates: its top face, and the strips of wall under every edge that faces the viewer
function shape(k) {
  let l = layers[k];
  if (!l) l = layers[k] = { cs: slice(k), gen: -1, path: null, walls: null, bins: null };
  if (l.gen === gen) return l;
  const { cx, base, R, tall } = geo, y0 = base - k / L * tall, ry = R * TILT, h = geo.dz + 0.75;
  const path = new Path2D(), walls = new Path2D(), bins = [];
  const strip = (p, c, n, a, e) => {
    p.moveTo(cx + c[2 * (a % n)] * R, y0 + c[2 * (a % n) + 1] * ry);
    for (let i = a + 1; i <= e; i++) p.lineTo(cx + c[2 * (i % n)] * R, y0 + c[2 * (i % n) + 1] * ry);
    for (let i = e; i >= a; i--) p.lineTo(cx + c[2 * (i % n)] * R, y0 + c[2 * (i % n) + 1] * ry + h);
    p.closePath();
  };
  l.cs.forEach((c, ci) => {
    const n = c.length >> 1, bin = new Uint8Array(n), deep = ci ? 0.68 : 1;     // walls inside the part get less light
    path.moveTo(cx + c[0] * R, y0 + c[1] * ry);
    for (let i = 1; i < n; i++) path.lineTo(cx + c[2 * i] * R, y0 + c[2 * i + 1] * ry);
    path.closePath();
    let s0 = -1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, dx = c[2 * j] - c[2 * i], dy = c[2 * j + 1] - c[2 * i + 1], len = Math.hypot(dx, dy) || 1;
      if (-dx / len > 0.02) bin[i] = 1 + clamp(Math.floor((lit(dy / len, -dx / len) * deep - 0.1) / 0.7 * NB + (k & 1) / 2), 0, NB - 1);   // every other layer rounds the other way, which blends the shades
      else if (s0 < 0) s0 = i;
    }
    if (s0 < 0) return;
    for (let q = 0; q < n;) {
      if (!bin[(s0 + q) % n]) { q++; continue; }
      let e = q;
      while (e < n && bin[(s0 + e) % n]) e++;
      strip(walls, c, n, s0 + q, s0 + e);
      for (let a = q; a < e;) {
        const b = bin[(s0 + a) % n];
        let f = a;
        while (f < e && bin[(s0 + f) % n] === b) f++;
        strip(bins[b - 1] || (bins[b - 1] = new Path2D()), c, n, s0 + a, s0 + f);
        a = f;
      }
      q = e;
    }
  });
  l.path = path; l.walls = walls; l.bins = bins; l.gen = gen;
  return l;
}
// the first outline of a slice on its own
function first(k) {
  const c = shape(k).cs[0], n = c.length >> 1, { cx, base, R, tall } = geo, y0 = base - k / L * tall, p = new Path2D();
  p.moveTo(cx + c[0] * R, y0 + c[1] * R * TILT);
  for (let i = 1; i < n; i++) p.lineTo(cx + c[2 * i] * R, y0 + c[2 * i + 1] * R * TILT);
  p.closePath();
  return p;
}
function grad(c, stops) {
  const g = c.createLinearGradient(geo.cx - geo.R, 0, geo.cx + geo.R, 0);
  stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
  return g;
}
function coldLayer(k) {
  const l = shape(k);
  if (k === K_LUG || k === K_RING) {                 // where a wall rises from a finished face, the face is darker along its foot
    cctx.save(); cctx.clip(shape(k - 1).path);
    cctx.lineJoin = 'round'; cctx.strokeStyle = 'rgba(0,0,0,.14)';
    const foot = first(k);
    for (const w of [0.1, 0.045]) { cctx.lineWidth = geo.R * w; cctx.stroke(foot); }
    cctx.restore();
  }
  cctx.fillStyle = topC; cctx.fill(l.path);
  if (k === K_LUG - 1 || k === K_RING - 1 || k === L - 1) {                                    // finished faces keep their infill lines, and a fine line round every gear
    cctx.fillStyle = hatchC[k & 1]; cctx.fill(l.path);
    cctx.lineJoin = 'round'; cctx.lineWidth = 1; cctx.strokeStyle = 'rgba(0,0,0,.34)'; cctx.stroke(l.path);
  }
  const pal = WALLS[k & 1];
  cctx.fillStyle = pal[NB >> 1]; cctx.fill(l.walls);
  for (let b = 0; b < NB; b++) if (l.bins[b]) { cctx.fillStyle = pal[b]; cctx.fill(l.bins[b]); }
}
const wipe = (c, x) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); };

// Size and place the canvas around the part only, so each frame repaints a small area instead of the whole screen.
function layoutPart() {
  const W = M.W, H = M.H;
  if (!W || !H) return;
  const wide = W > 860;
  let R, cxv, topv;
  const height = r => r * (1.09 + PLATE * TILT) + 4;
  if (wide) {
    const a0 = 82, a1 = Math.min(H, M.stats || H) - 46;                       // between the header and the facts strip, with room for the hint
    const room = W - 8 - (M.copyR + 10);
    R = clamp(Math.min(W * 0.22, (a1 - a0) / 1.68, room / (2 * PLATE)), 110, 360);
    cxv = Math.min(W - 8 - R * PLATE, Math.max(M.copyR + 10 + R * PLATE, W * 0.73));
    topv = Math.max(a0, a0 + (a1 - a0 - height(R)) / 2);
  } else {
    R = Math.min(W * 0.43, H * 0.21);
    cxv = W / 2;
    topv = 0;                                                                  // stands in the page: see place()
  }
  const partH = height(R), cw = Math.min(W, Math.ceil(R * 2 * PLATE) + PAD * 2), ch = Math.ceil(partH) + PAD * 2;
  const d = Math.min(2, devicePixelRatio || 1, Math.sqrt(1.3e6 / (cw * ch)));   // sharp, but never a huge bitmap
  const st = cv.style;
  if (wide) {                                                                  // behind the page, fixed to the screen
    if (cv.parentNode !== D.body) D.body.insertBefore(cv, hud);
    home = -1;
    st.position = 'fixed'; st.left = Math.round(cxv - cw / 2) + 'px'; st.top = Math.round(topv - PAD) + 'px';
  } else {                                                                     // in the page, in whichever view is on screen
    st.position = 'absolute'; st.left = (Math.round(cxv - cw / 2) - M.pvX) + 'px';
    if (home < 0) st.top = -PAD + 'px';
  }
  const key = [wide, Math.round(R), Math.round(cxv), Math.round(topv), d.toFixed(2)].join();
  if (geo && geo.key === key) return;
  dpr = d; gen++;
  geo = { key, wide, R, tall: R, dz: R / L, cx: cw / 2, base: PAD + R * 1.09, partH, top: topv, mid: cxv };
  for (const c of [cv, plateC, ghostC, cache, stageC]) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  for (const m of marks.concat(anchors)) { m.at = -1; m.c.width = m.c.height = 0; }   // sized when first used
  st.width = cw + 'px'; st.height = ch + 'px';
  root.style.setProperty('--parth', Math.round(partH) + 'px');
  hintEl.classList.toggle('on', wide && !reduce);
  hintEl.style.setProperty('--hintx', Math.round(cxv) + 'px');
  hintEl.style.setProperty('--hinty', Math.round(topv + partH + 10) + 'px');

  const { cx, base, tall } = geo;
  topC = grad(cctx, ['#ccd0d5', '#bcc1c7', '#a5aab1']);
  // infill lines for the top face, one tile per direction
  const tiles = [1, -1].map(dir => {
    const [t, x] = mk(), w = Math.max(2, Math.round(8 * dpr)), h = w * 2;
    t.width = w; t.height = h;
    x.strokeStyle = 'rgba(0,0,0,.17)'; x.lineWidth = dpr;
    x.beginPath();
    for (let i = -1; i <= 1; i++) { x.moveTo(i * w + (dir > 0 ? 0 : w), 0); x.lineTo(i * w + (dir > 0 ? w : 0), h); }
    x.stroke();
    return t;
  });
  const hatch = c => tiles.map(t => {
    const pat = c.createPattern(t, 'repeat');
    try { pat.setTransform(new DOMMatrix().scale(1 / dpr)); } catch (e) {}
    return pat;
  });
  hatchC = hatch(cctx); hatchS = hatch(sctx);

  // build plate, darker where the part stands
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pctx.beginPath();
  pctx.ellipse(cx, base + 4, R * PLATE, R * PLATE * TILT, 0, 0, TAU);
  pctx.fillStyle = '#1c2024'; pctx.fill();
  pctx.strokeStyle = '#333a41'; pctx.lineWidth = 1; pctx.stroke();
  pctx.save(); pctx.clip();
  pctx.strokeStyle = 'rgba(255,255,255,.05)';
  pctx.beginPath();
  for (let g = -R * 1.4; g < R * 1.4; g += 18) { pctx.moveTo(cx + g, base - R); pctx.lineTo(cx + g, base + R); }
  pctx.stroke();
  pctx.translate(cx + R * 0.05, base + 6); pctx.scale(1, TILT);
  const shadow = pctx.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.12);
  shadow.addColorStop(0, 'rgba(0,0,0,.5)'); shadow.addColorStop(1, 'rgba(0,0,0,0)');
  pctx.fillStyle = shadow; pctx.beginPath(); pctx.arc(0, 0, R * 1.12, 0, TAU); pctx.fill();
  pctx.restore();

  // outline of the finished part: what the print is heading for
  gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gctx.lineWidth = 1; gctx.lineJoin = 'round';
  const yz = z => base - z * tall;
  const hoop = (z, r) => { gctx.beginPath(); gctx.ellipse(cx, yz(z), r * R, r * R * TILT, 0, 0, TAU); gctx.stroke(); };
  const posts = (r, z0, z1) => { gctx.beginPath(); for (const s of [-1, 1]) { gctx.moveTo(cx + s * r * R, yz(z0)); gctx.lineTo(cx + s * r * R, yz(z1)); } gctx.stroke(); };
  const zl = K_LUG / L, zr = K_RING / L, zs = K_SUN / L, tip = RS + MOD;
  gctx.strokeStyle = 'rgba(255,190,150,.14)';
  gctx.stroke(shape(K_RING - 1).path);
  for (let z = zr + 0.09; z < zs - 0.04; z += 0.09) hoop(z, tip);
  gctx.strokeStyle = 'rgba(255,190,150,.4)';
  gctx.stroke(first(K_LUG - 1));
  hoop(zr, WALL - 0.012); posts(WALL, zl, zr);
  hoop(zs, tip); posts(tip, zr, zs);
  hoop(1, SHAFT - 0.01); posts(SHAFT, zs, 1);
  cachedTo = 0; stageKey = ''; lastKey = '';
  wipe(cache, cctx);
}

// bring the cache to exactly `upTo` layers
function cacheTo(upTo) {
  if (upTo === cachedTo) return;
  if (upTo < cachedTo) {                                   // scrolling back up: return to the nearest checkpoint below
    let best = null;
    for (const m of marks.concat(anchors)) if (m.at >= 0 && m.at <= upTo && (!best || m.at > best.at)) best = m;
    wipe(cache, cctx);
    if (best) cctx.drawImage(best.c, 0, 0);
    cachedTo = best ? best.at : 0;
  }
  const keep = m => {
    if (m.c.width !== cache.width) { m.c.width = cache.width; m.c.height = cache.height; } else wipe(m.c, m.x);
    m.x.drawImage(cache, 0, 0);
  };
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let k = cachedTo; k < upTo; k++) {
    coldLayer(k);
    const at = k + 1;
    if (at >= L) continue;
    if (at % ANCHOR === 0) { const a = anchors[at / ANCHOR - 1]; if (a.at !== at) { keep(a); a.at = at; } }
    else if (at % STEP === 0 && !marks.some(m => m.at === at)) {        // keep the two nearest to where we are
      const m = marks[0].at < 0 || Math.abs(marks[0].at - at) > Math.abs(marks[1].at - at) ? marks[0] : marks[1];
      keep(m); m.at = at;
    }
  }
  cachedTo = upTo;
}

function renderStage(full, ghostA) {
  cacheTo(full);
  wipe(stageC, sctx);
  sctx.drawImage(plateC, 0, 0);
  if (ghostA > 0) { sctx.globalAlpha = ghostA; sctx.drawImage(ghostC, 0, 0); sctx.globalAlpha = 1; }
  sctx.drawImage(cache, 0, 0);
  if (!full || full >= L) return;
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // the newest layers are still hot
  for (let k = Math.max(0, full - HOT); k < full; k++) {
    sctx.fillStyle = 'rgba(255,96,36,' + (0.92 * (1 - (full - 1 - k) / HOT)).toFixed(2) + ')';
    sctx.fill(shape(k).walls);
  }
  // and the face on top is fresh: infill lines and a glowing rim
  const top = shape(full - 1);
  sctx.fillStyle = hatchS[full & 1]; sctx.fill(top.path);
  sctx.strokeStyle = 'rgba(255,120,60,.9)'; sctx.lineWidth = 1.6; sctx.lineJoin = 'round';
  sctx.stroke(top.path);
}

function drawPart(y, vh) {
  if (!geo) return;
  const { cx, base, R, tall, wide } = geo;
  // the intro lays the first layers, scrolling prints the rest
  const prog = (INTRO * intro + (1 - INTRO) * pageP) * L;
  const full = Math.min(L, Math.floor(prog)), frac = prog - full;

  if (full !== lastFull) {
    lastFull = full;
    $('layerNow').textContent = full;
    $('pct').textContent = Math.round(full / L * 100) + '%';
  }
  for (const o of ros) if (o.at !== full && o.bot > y - vh && o.top < y + 2 * vh) {      // only the readouts near the screen
    o.at = full;
    o.pct.textContent = Math.round(full / L * 100) + '%';
    o.now.textContent = full;
    o.bar.style.setProperty('--p', (full / L).toFixed(3));
  }

  let alpha = 1, shift = 0, away = 0, show = true;
  if (wide) {
    // Behind the page: full strength in the hero and when it is finished. In between it stays bright wherever the page
    // is clear, and steps back only while text with nothing solid behind it passes over it.
    away = clamp(y / (M.H * 0.6));
    const near = clamp((y + vh - M.finale) / (vh * 0.5));
    const z = full / L, zr = K_RING / L;
    const up = Math.max(Math.min(z, zr) + WALL * TILT, z > zr ? z + (z > K_SUN / L ? SHAFT : RS + MOD) * TILT : 0);   // how high the printed part reaches
    const x0 = geo.mid - R * 0.96, x1 = geo.mid + R * 0.96, y0 = y + geo.top + (1.09 - up) * R - 4, y1 = y + geo.top + 1.62 * R;
    let cover = 0;
    for (const b of bare) if (b[1] > x0 && b[0] < x1) cover = Math.max(cover, Math.min(b[3], y1) - Math.max(b[2], y0));
    const dim = cover > 4 ? 0.34 : 1;                        // the change itself is eased in CSS
    alpha = Math.round(Math.max(1 - (1 - dim) * away, dim + (1 - dim) * near) * 100) / 100;
    // at the very end the part rides up with the page, so the footer never covers it
    shift = Math.max(0, Math.round(geo.top + geo.partH + 18 - (M.foot - y)));
  } else show = place(y, vh);
  if (alpha !== lastAlpha) { lastAlpha = alpha; cv.style.opacity = alpha; }
  if (shift !== lastShift) { lastShift = shift; cv.style.transform = shift ? 'translate3d(0,' + -shift + 'px,0)' : ''; }
  if (!show) { cacheTo(full); return; }                    // out of sight: keep the layers up to date, draw nothing

  const ghostA = full >= L ? 0 : Math.round(Math.max(0.5, 1 - away) * 20) / 20;
  const key = full + '|' + (full < L ? Math.round(frac * 400) : 0) + '|' + ghostA;
  if (key === lastKey) return;
  lastKey = key;
  const sk = full + '|' + ghostA;
  if (sk !== stageKey) { stageKey = sk; renderStage(full, ghostA); }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(stageC, 0, 0);

  // the layer being laid down right now: a hot bead with a glowing tip
  if (full < L) {
    const c = shape(full).cs[0], n = c.length >> 1, y0 = base - full / L * tall, ry = R * TILT;
    const px = i => cx + c[2 * (i % n)] * R, py = i => y0 + c[2 * (i % n) + 1] * ry;
    const f = frac * n, s = Math.floor(f), u = f - s, tail = Math.max(0, s - Math.max(2, n >> 4));
    const tx = px(s) + (px(s + 1) - px(s)) * u, ty = py(s) + (py(s + 1) - py(s)) * u;      // the tip sits between two points
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = 'bevel'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px(0), py(0));
    for (let i = 1; i <= s; i++) ctx.lineTo(px(i), py(i));
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = '#ff5a1f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px(tail), py(tail));                                         // soft halo behind the tip
    for (let i = tail + 1; i <= s; i++) ctx.lineTo(px(i), py(i));
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = 'rgba(255,90,31,.22)'; ctx.lineWidth = 10; ctx.stroke();
    const glow = ctx.createRadialGradient(tx, ty, 0, tx, ty, 16);
    glow.addColorStop(0, 'rgba(255,200,160,.95)'); glow.addColorStop(0.25, 'rgba(255,110,50,.55)'); glow.addColorStop(1, 'rgba(255,90,31,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(tx, ty, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9dc'; ctx.beginPath(); ctx.arc(tx, ty, 3.2, 0, TAU); ctx.fill();
  }

}

// Narrow screens: the canvas moves to the part view nearest the screen. Views are a screen or more apart, so it
// changes place while out of sight. Returns whether it is near enough to the screen to be worth drawing.
function place(y, vh) {
  let best = 0, bd = Infinity, bv = -1;
  for (let i = 0; i < M.pv.length; i++) {
    const t = M.pv[i][0], b = M.pv[i][1], d = Math.max(t - (y + vh), y - b, 0), v = Math.min(b, y + vh) - Math.max(t, y);
    if (d < bd || (d === bd && v > bv)) { best = i; bd = d; bv = v; }
  }
  if (best !== home) {
    home = best;
    pvs[best].appendChild(cv);
    const t = M.pv[best][0];
    cv.style.top = (-PAD - (t - Math.round(t))) + 'px';      // on whole pixels, so the picture stays sharp
  }
  return bd < vh * 0.4;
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
  // the small readout shows while printing, and steps aside while one of the large ones is on screen
  const peek = ros.some(o => o.top < y + vh * 0.92 && o.bot > y + vh * 0.08);
  const state = pageP >= 1 || y + vh * 0.8 >= M.contact ? 'done' : y < 40 ? 'hint' : peek ? 'peek' : 'run';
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
