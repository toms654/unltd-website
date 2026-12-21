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

/* ---------- background part: an organic drone frame, printed in place ---------- */
// A quadcopter frame in the style of generative design: four motor mounts, bone-like struts that rise towards a
// centre ring, lens-shaped openings. The model is a set of rounded struts and discs blended into one height map.
// A layer is the outline of that map at one height, traced on a grid. So the low mounts finish first and the print
// draws in towards the centre while the page scrolls.
// Nothing is redrawn that has not changed:
//   cache  = all layers printed so far, lit from the upper left, with checkpoints behind it so scrolling back up is cheap too
//   stage  = plate + outline of the finished part + cache + the glow of the newest layers, redrawn only when a layer is added or removed
//   screen = stage + the bead being laid down right now
const cv = $('part'), ctx = cv.getContext('2d');
const mk = () => { const c = D.createElement('canvas'); return [c, c.getContext('2d')]; };
const [plateC, pctx] = mk(), [ghostC, gctx] = mk(), [cache, cctx] = mk(), [stageC, sctx] = mk();
const small = matchMedia('(max-width: 860px)').matches;
const L = small ? 100 : 140;      // printed layers
const HOT = 6, INTRO = 0.13, STEP = 10, ANCHOR = small ? 25 : 35;
const mark = () => { const [c, x] = mk(); return { c, x, at: -1 }; };
const marks = [mark(), mark()];                                             // checkpoints of the cache just behind the print
const anchors = Array.from({ length: Math.floor((L - 1) / ANCHOR) }, mark);  // and fixed ones further back
$('layerAll').textContent = L;
D.querySelectorAll('.ro-all').forEach(el => { el.textContent = L; });

const TAU = Math.PI * 2, TILT = 0.55, PAD = 26, PLATE = 1.13;
const ZS = 0.15;                                               // height of the finished part on screen, in part radii
// The model. Sizes are in part radii, heights run from 0 to 1.
const GN = small ? 150 : 210, GX = 1.12, GS = 2 * GX / (GN - 1);     // grid: points per side, half its width, spacing
const SOFT = 0.016;                                            // how far struts melt into each other where they meet
const fS = new Float64Array(GN * GN), fH = new Float64Array(GN * GN), fE = new Float64Array(GN * GN);
const fD = new Float32Array(GN * GN), fHole = new Float32Array(GN * GN).fill(1);
const ROT = 0.3, rc = Math.cos(ROT), rs = Math.sin(ROT);       // the frame is turned a little towards the viewer
const turn = (x, y) => [x * rc - y * rs, x * rs + y * rc];
const node = v => clamp(Math.round((v + GX) / GS), 0, GN - 1);
// one strut from a to b; radius r, height h and how far its edge is rounded e change along it
const tV = new Float32Array(GN * GN).fill(-9), tH = new Float32Array(GN * GN), tE = new Float32Array(GN * GN), hit = [];
function strut(ax, ay, bx, by, r0, r1, h0, h1, e0, e1, open) {
  [ax, ay] = turn(ax, ay); [bx, by] = turn(bx, by);
  const m = Math.max(r0, r1) + 4 * SOFT, dx = bx - ax, dy = by - ay, ll = dx * dx + dy * dy || 1e-9;
  const i0 = node(Math.min(ax, bx) - m), i1 = node(Math.max(ax, bx) + m), j0 = node(Math.min(ay, by) - m), j1 = node(Math.max(ay, by) + m);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * GS - GX - ax, y = j * GS - GX - ay, t = clamp((x * dx + y * dy) / ll);
    const v = (r0 + (r1 - r0) * t - Math.hypot(x - dx * t, y - dy * t)) / SOFT;
    const n = j * GN + i;
    if (v < -4 || v <= tV[n]) continue;
    if (tV[n] === -9) hit.push(n);
    tV[n] = v; tH[n] = h0 + (h1 - h0) * t; tE[n] = e0 + (e1 - e0) * t;
  }
  if (!open) done();
}
// the pieces of one bone do not add up; different bones and discs melt together
function done() {
  for (const n of hit) { const w = Math.exp(tV[n]); fS[n] += w; fH[n] += w * tH[n]; fE[n] += w * tE[n]; tV[n] = -9; }
  hit.length = 0;
}
const disc = (x, y, r, h, e) => strut(x, y, x, y, r, r, h, h, e, e);
// a curved strut: from a to b, bent towards c
function bone(a, c, b, r0, r1, h0, h1, lift) {
  const n = 12, at = t => [(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]];
  const rr = t => r0 + (r1 - r0) * t, hh = t => h0 + (h1 - h0) * t + (lift || 0) * 4 * t * (1 - t);
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, p = at(t0), q = at(t1); strut(p[0], p[1], q[0], q[1], rr(t0), rr(t1), hh(t0), hh(t1), rr(t0) * 0.5, rr(t1) * 0.5, true); }
  done();
  return at;
}
function hole(x, y, r) {
  [x, y] = turn(x, y);
  for (let j = node(y - r - 0.04); j <= node(y + r + 0.04); j++) for (let i = node(x - r - 0.04); i <= node(x + r + 0.04); i++) {
    const n = j * GN + i; fHole[n] = Math.min(fHole[n], Math.hypot(i * GS - GX - x, j * GS - GX - y) - r);
  }
}
const PX = 0.78, PY = 0.56, BX = 0.2;                           // a motor mount, and a corner of the centre ring
const H_PAD = 0.24;
for (const sx of [-1, 1]) {
  for (const sy of [-1, 1]) {
    const P = [PX * sx, PY * sy];
    disc(P[0], P[1], 0.125, H_PAD, 0.022);                                           // motor mount
    hole(P[0], P[1], 0.042);
    for (let q = 0; q < 4; q++) hole(P[0] + Math.cos(q * TAU / 4 + 0.785) * 0.083, P[1] + Math.sin(q * TAU / 4 + 0.785) * 0.083, 0.016);
    disc(BX * sx, BX * sy, 0.062, 1, 0.02);                                          // post of the centre ring
    hole(BX * sx, BX * sy, 0.022);
    // an arm: two bones with a lens between them, and a brace across
    const b1 = bone([0.25 * sx, 0.15 * sy], [0.56 * sx, 0.21 * sy], P, 0.03, 0.036, 0.82, 0.3, 0.06);
    const b2 = bone([0.15 * sx, 0.25 * sy], [0.41 * sx, 0.5 * sy], P, 0.03, 0.036, 0.82, 0.3, 0.06);
    const m1 = b1(0.45), m2 = b2(0.45);
    strut(m1[0], m1[1], m2[0], m2[1], 0.021, 0.021, 0.5, 0.5, 0.011, 0.011);
  }
  // the rim between two mounts curves inwards; a rib ties it to the centre ring
  bone([PX * sx, -PY], [0.4 * sx, 0], [PX * sx, PY], 0.031, 0.031, 0.3, 0.3, 0.12);
  bone([-PX, PY * sx], [0, 0.27 * sx], [PX, PY * sx], 0.031, 0.031, 0.3, 0.3, 0.12);
  strut(0.59 * sx, 0, 0.25 * sx, 0, 0.026, 0.028, 0.42, 0.86, 0.013, 0.014);
  strut(0, 0.415 * sx, 0, 0.25 * sx, 0.026, 0.028, 0.42, 0.86, 0.013, 0.014);
  bone([BX * sx, -BX], [0.262 * sx, 0], [BX * sx, BX], 0.031, 0.031, 0.88, 0.88);    // centre ring
  bone([-BX, BX * sx], [0, 0.262 * sx], [BX, BX * sx], 0.031, 0.031, 0.88, 0.88);
}
for (let n = 0; n < GN * GN; n++) {
  const s = fS[n], i = n % GN, j = (n - i) / GN;
  if (!s || !i || !j || i === GN - 1 || j === GN - 1) { fD[n] = -1; fH[n] = 1; continue; }
  fD[n] = SOFT * Math.log(s); fH[n] /= s; fE[n] /= s;
}

// the outlines of layer k: solid parts first, the largest leading (the nozzle is shown on that one), then the holes
const phi = new Float32Array(GN * GN), nxt = new Int32Array(2 * GN * GN), vx = new Float32Array(2 * GN * GN), vy = new Float32Array(2 * GN * GN);
const WALLF = 0.4;                                             // the lower part of every strut is a straight wall, above it the top is rounded
function slice(k) {
  const z = (k + 0.5) / L * 0.985;
  for (let n = 0; n < GN * GN; n++) {
    const d = fD[n];
    if (d < -0.5) { phi[n] = -1; continue; }
    const h = fH[n], q = z / h, u = (q - WALLF) / (1 - WALLF);
    const t = q <= WALLF ? 0 : q >= 1 ? 1 : 1 - Math.sqrt(1 - u * u);
    phi[n] = Math.min(d - fE[n] * t, (h - z) * 1.2, fHole[n]);
  }
  nxt.fill(-1);
  const starts = [];
  // a point where the outline crosses the grid line from node a to node b
  const cut = (a, b, id) => { const t = phi[a] / (phi[a] - phi[b]); vx[id] = (a % GN + (b - a === 1 ? t : 0)) * GS - GX; vy[id] = (((a / GN) | 0) + (b - a === 1 ? 0 : t)) * GS - GX; return id; };
  for (let j = 0; j < GN - 1; j++) for (let i = 0; i < GN - 1; i++) {
    const a = j * GN + i, b = a + 1, c = a + GN + 1, d = a + GN;
    const m = (phi[a] > 0) | (phi[b] > 0) << 1 | (phi[c] > 0) << 2 | (phi[d] > 0) << 3;
    if (!m || m === 15) continue;
    const S = 2 * a, E = 2 * b + 1, N = 2 * d, W = 2 * a + 1;                       // the four sides of the cell (y grows towards the viewer)
    const link = (from, to) => { nxt[from] = to; starts.push(from); };
    // the solid lies to the left of the way the outline runs
    switch (m) {
      case 1: link(cut(a, b, S), cut(a, d, W)); break;
      case 2: link(cut(b, c, E), cut(a, b, S)); break;
      case 4: link(cut(d, c, N), cut(b, c, E)); break;
      case 8: link(cut(a, d, W), cut(d, c, N)); break;
      case 3: link(cut(b, c, E), cut(a, d, W)); break;
      case 6: link(cut(d, c, N), cut(a, b, S)); break;
      case 12: link(cut(a, d, W), cut(b, c, E)); break;
      case 9: link(cut(a, b, S), cut(d, c, N)); break;
      case 14: link(cut(a, d, W), cut(a, b, S)); break;
      case 13: link(cut(a, b, S), cut(b, c, E)); break;
      case 11: link(cut(b, c, E), cut(d, c, N)); break;
      case 7: link(cut(d, c, N), cut(a, d, W)); break;
      case 5: link(cut(a, b, S), cut(a, d, W)); link(cut(d, c, N), cut(b, c, E)); break;
      default: link(cut(b, c, E), cut(a, b, S)); link(cut(a, d, W), cut(d, c, N));
    }
  }
  const out = [], TOL = small ? 0.0022 : 0.0016;
  for (const s of starts) {
    if (nxt[s] < 0) continue;
    const raw = [];
    for (let e = s; e >= 0 && nxt[e] >= 0;) { raw.push(vx[e], vy[e]); const f = nxt[e]; nxt[e] = -1; e = f; }
    const n = raw.length >> 1;
    if (n < 4) continue;
    // drop points that sit on the line between their neighbours
    const p = [raw[0], raw[1]];
    for (let i = 1; i < n; i++) {
      const ax = p[p.length - 2], ay = p[p.length - 1], j = (i + 1) % n, bx = raw[2 * j] - ax, by = raw[2 * j + 1] - ay, len = Math.hypot(bx, by);
      if (len > 0.07 || Math.abs((raw[2 * i] - ax) * by - (raw[2 * i + 1] - ay) * bx) > TOL * len) p.push(raw[2 * i], raw[2 * i + 1]);
    }
    const m = p.length >> 1;
    if (m < 3) continue;
    let area = 0;
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; area += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; }
    area /= 2;
    if (Math.abs(area) > 3e-5) out.push({ p: new Float32Array(p), area });
  }
  out.sort((a, b) => (b.area > 0) - (a.area > 0) || Math.abs(b.area) - Math.abs(a.area));
  return { cs: out.map(o => o.p), deep: out.map(o => o.area > 0 ? 1 : o.area < -0.01 ? 0.9 : 0.6), area: out.reduce((s, o) => s + o.area, 0) };
}
const layers = new Array(L);       // computed when the print first reaches them
const layer = k => layers[k] || (layers[k] = Object.assign(slice(k), { gen: -1, path: null, walls: null, bins: null, flat: -1 }));
// a layer whose top stays in view over a wide area: the top of the motor mounts, and the last layer
const flat = k => { const l = layer(k); if (l.flat < 0) l.flat = k === L - 1 || l.area - layer(k + 1).area > 0.03 ? 1 : 0; return l.flat; };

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
  const l = layer(k);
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
    const n = c.length >> 1, bin = new Uint8Array(n), deep = l.deep[ci];        // walls inside a hole get less light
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
  const c = shape(k).cs[0], { cx, base, R, tall } = geo, y0 = base - k / L * tall, p = new Path2D();
  if (!c) return p;
  const n = c.length >> 1;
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
  cctx.fillStyle = topC; cctx.fill(l.path);
  if (flat(k)) {                                    // finished faces keep their infill lines, and a fine line round them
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
  const height = r => r * 2 * PLATE * TILT + 8;
  if (wide) {
    const a0 = 82, a1 = Math.min(H, M.stats || H) - 46;                       // between the header and the facts strip, with room for the hint
    const room = W - 8 - (M.copyR + 10);
    R = clamp(Math.min(W * 0.22, (a1 - a0) / 1.3, room / (2 * PLATE)), 110, 360);
    cxv = Math.min(W - 8 - R * PLATE, Math.max(M.copyR + 10 + R * PLATE, W * 0.73));
    topv = Math.max(a0, a0 + (a1 - a0 - height(R)) / 2);
  } else {
    R = Math.min(W * 0.43, H * 0.3);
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
  geo = { key, wide, R, tall: R * ZS, dz: R * ZS / L, cx: cw / 2, base: PAD + R * PLATE * TILT + 2, partH, top: topv, mid: cxv };
  for (const c of [cv, plateC, ghostC, cache, stageC]) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  for (const m of marks.concat(anchors)) { m.at = -1; m.c.width = m.c.height = 0; }   // sized when first used
  st.width = cw + 'px'; st.height = ch + 'px';
  root.style.setProperty('--parth', Math.round(partH) + 'px');
  hintEl.classList.toggle('on', wide && !reduce);
  hintEl.style.setProperty('--hintx', Math.round(cxv) + 'px');
  hintEl.style.setProperty('--hinty', Math.round(topv + partH + 10) + 'px');

  const { cx, base } = geo;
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
  pctx.shadowColor = 'rgba(0,0,0,.7)'; pctx.shadowBlur = R * 0.07 * dpr; pctx.shadowOffsetX = R * 0.02 * dpr; pctx.shadowOffsetY = R * 0.03 * dpr;
  pctx.fillStyle = '#14171a'; pctx.fill(shape(0).path);
  pctx.restore();

  // outline of the finished part: what the print is heading for
  gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gctx.lineWidth = 1; gctx.lineJoin = 'round';
  gctx.strokeStyle = 'rgba(255,190,150,.16)';
  for (const z of [0.3, 0.5, 0.7, 0.9]) gctx.stroke(shape(Math.round(z * L)).path);
  gctx.strokeStyle = 'rgba(255,190,150,.42)';
  gctx.stroke(shape(0).path);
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
    const x0 = geo.mid - R * 0.95, x1 = geo.mid + R * 0.95, y0 = y + geo.top + R * (PLATE * TILT - 0.5), y1 = y + geo.top + R * (PLATE * TILT + 0.46);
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
    const c = shape(full).cs[0] || new Float32Array(2), n = c.length >> 1, y0 = base - full / L * tall, ry = R * TILT;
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

// parts printed this year: one number from the production sheet (the order status web app, ?stats=1).
// Asked for only when the section comes near; nothing is shown unless the answer has a real count.
const STATS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzMSL9vSMhvmPmVl75ZCWZZX5PVKD4LB_Zmz3jhlOC3T_okoWxQWA9huyd_OUE4ZgcE-A/exec?stats=1';
const tally = $('tally');
if (tally && STATS_ENDPOINT && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    fetch(STATS_ENDPOINT).then(r => r.json()).then(d => {
      const n = Math.round(Number(d && d.printed));
      if (!(n > 0)) return;
      const out = $('tally-n'), fmt = v => Math.round(v).toLocaleString(root.lang || 'en');
      tally.hidden = false;
      relayout();
      if (reduce) { out.textContent = fmt(n); return; }
      const run = new IntersectionObserver(es => {   // count up once the number itself is in view
        if (!es.some(e => e.isIntersecting)) return;
        run.disconnect();
        const t0 = performance.now();
        const step = now => { const k = clamp((now - t0) / 1800); out.textContent = fmt(n * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }, { threshold: 0.6 });
      run.observe(out);
    }).catch(() => {});
  }, { rootMargin: '300px 0px' });
  io.observe($('about'));
}

// first visit in another language: swap the text before the page is shown
if (root.dataset.want) setLang(root.dataset.want, false); else root.classList.remove('lang-wait');
})();
