{
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const T = window.T, LANGS = window.LANGS;

/* ---------- content (text comes from i18n.js) ---------- */
const icons = [
  '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="16" width="28" height="22" rx="5"/><circle cx="19" cy="27" r="3"/><circle cx="29" cy="27" r="3"/><path d="M24 16V9M20 9h8M6 24v8M42 24v8"/></svg>',
  '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 7 6 16l18 9 18-9z"/><path d="m6 24 18 9 18-9M6 32l18 9 18-9"/></svg>',
  '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 40l4-12L32 8l8 8-20 20z"/><path d="m28 12 8 8M8 40l12-4"/></svg>',
  '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 10h36v8H6zM12 18v20l6-6V18M30 18v14l6 6V18"/><path d="M16 10v4M22 10v4M28 10v4M34 10v4"/></svg>',
  '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M30 6a10 10 0 0 0-9 14L7 34a4 4 0 0 0 6 6l14-14a10 10 0 0 0 14-9l-6 6-6-2-2-6z"/></svg>'
];
const meters = [10, 35, 85, 100];
const mats = [
  ['pla', 'PLA', '#e9e4d8'], ['petg', 'PETG', '#4fb3c9'], ['abs', 'ABS', '#e2483b'], ['asa', 'ASA', '#f2c230'],
  ['tpu', 'TPU', '#7d5cff'], ['pc', 'PC', '#cfe6f2'], ['pa', 'PA (Nylon)', '#d8d2c4'], ['pet', 'PET', '#5fd08a'],
  ['cf', 'PLA-CF / PETG-CF', '#3a3d42'], ['pacf', 'PA-CF / PA-GF', '#2b2d31'], ['ppa', 'PPA-CF', '#1f2124'], ['pps', 'PPS / PPS-CF', '#8a6a3c'],
  ['sup', 'PVA / BVOH', '#f4f4f0'], ['resin', null, '#d9a441']
];

$('svc-list').innerHTML = icons.map((ic, i) =>
  `<div class="print"><article class="card"><div class="ico">${ic}</div><h3 data-t="svc.${i}.t"></h3><p data-t="svc.${i}.d"></p></article></div>`).join('');
$('steps').innerHTML = meters.map((w, i) =>
  `<li class="print"><div class="st"><span class="t">${i + 1}. <span data-t="step.${i}.t"></span></span><p data-t="step.${i}.d"></p><div class="meter"><i style="width:${w}%"></i></div></div></li>`).join('');
$('mats').innerHTML = mats.map(([k, name, c]) =>
  `<div class="print"><div class="mat"><h3><span class="sw" style="background:${c}"></span>${name || `<span data-t="mat.${k}.t"></span>`}</h3><p data-t="mat.${k}.d"></p></div></div>`).join('');
$('faq').innerHTML = [0, 1, 2, 3, 4].map(i =>
  `<div class="print"><details><summary data-t="faq.${i}.q"></summary><p data-t="faq.${i}.a"></p></details></div>`).join('');

/* ---------- languages ---------- */
let lang = 'en';
try { const saved = localStorage.getItem('unltd-lang'); if (T[saved]) lang = saved; } catch (e) {}
const t = k => (T[lang][k] ?? T.en[k] ?? '');
const sel = $('lang');
sel.innerHTML = LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');

function applyLang() {
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelector('meta[name=description]').content = t('desc');
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-tp]').forEach(el => { el.placeholder = t(el.dataset.tp); });
  const addr = 'Brīvības iela 113, Liepāja' + (t('country') ? ', ' + t('country') : '');
  document.querySelectorAll('.addr').forEach(el => { el.textContent = addr; });
  sel.value = lang;
}
sel.addEventListener('change', () => {
  lang = sel.value;
  try { localStorage.setItem('unltd-lang', lang); } catch (e) {}
  applyLang();
  frame();
});

/* ---------- quote form: opens a prepared email ---------- */
$('quote').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, v = n => f.elements[n].value.trim();
  const file = f.elements.file.files[0];
  const body = `${t('form.name')}: ${v('name')}\n${t('form.email')}: ${v('email')}\n${t('contact.phone')}: ${v('phone') || '-'}\n\n${v('msg')}` +
    (file ? `\n\n${file.name} (${t('form.attach')})` : '');
  location.href = 'mailto:contact@unltd.lv?subject=' + encodeURIComponent(t('form.subject') + ': ' + v('name')) +
    '&body=' + encodeURIComponent(body);
  const note = $('q-note');
  note.dataset.t = 'form.fallback';
  note.textContent = t('form.fallback');
});

/* ---------- scroll-to-print sections ---------- */
const LAYER = 6;
const blocks = [...document.querySelectorAll('.print')].map(el => {
  const pc = document.createElement('div');
  pc.className = 'pc';
  if (el.dataset.t) { pc.dataset.t = el.dataset.t; delete el.dataset.t; }
  while (el.firstChild) pc.appendChild(el.firstChild);
  el.append(pc);
  const edge = document.createElement('i'); edge.className = 'edge';
  el.append(edge);
  return { el, done: false };
});
applyLang();

function printBlocks() {
  const vh = innerHeight;
  for (const b of blocks) {
    if (b.done) continue;
    const r = b.el.getBoundingClientRect();
    const h = r.height;
    // starts as the block's top enters the lower screen, finishes before it reaches the middle
    const span = Math.min(vh * 0.4, Math.max(140, h * 0.9));
    let p = (vh * 0.95 - r.top) / span;
    p = Math.min(1, Math.max(0, p));
    const layers = Math.max(1, Math.ceil(h / LAYER));
    const shown = Math.floor(p * layers);
    const cut = Math.max(0, h - shown * LAYER);
    b.el.style.setProperty('--cut', cut + 'px');
    b.el.style.setProperty('--cutpx', cut + 'px');
    b.el.classList.toggle('printing', p > 0 && p < 1);
    if (p >= 1) { b.done = true; b.el.classList.add('done'); b.el.classList.remove('printing'); b.el.style.setProperty('--cut', '-40px'); }
  }
}

/* ---------- background part: a compound helical gear on a flanged base ---------- */
const cv = $('part'), ctx = cv.getContext('2d');
const small = matchMedia('(max-width: 860px)').matches;
const L = small ? 150 : 230;      // printed layers
const SEG = small ? 240 : 420;    // points around each outline
$('layerAll').textContent = L;
let W = 0, H = 0, dpr = 1, pageP = reduce ? 1 : 0, intro = reduce ? 1 : 0;

const TAU = Math.PI * 2;
const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const tooth = (ang, n) => Math.max(-1, Math.min(1, 2.2 * Math.sin(n * ang)));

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

// precompute every layer once, in unit coordinates
const cosT = new Float32Array(SEG), sinT = new Float32Array(SEG);
for (let s = 0; s < SEG; s++) { cosT[s] = Math.cos(s / SEG * TAU); sinT[s] = Math.sin(s / SEG * TAU); }
const layers = [];
for (let k = 0; k < L; k++) {
  const z = k / L, rad = new Float32Array(SEG);
  for (let s = 0; s < SEG; s++) rad[s] = outer(s / SEG * TAU, z);
  layers.push({ z, rad, holes: holes(z) });
}

let geo = { cx: 0, base: 0, R: 1, tall: 1, tilt: 0.38 };
function tracePath(layer, upto = SEG) {
  const { cx, base, R, tall, tilt } = geo, y0 = base - layer.z * tall;
  ctx.beginPath();
  for (let s = 0; s < upto; s++) {
    const x = cx + cosT[s] * layer.rad[s] * R, y = y0 + sinT[s] * layer.rad[s] * R * tilt;
    s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  if (upto < SEG) return;
  ctx.closePath();
  for (const [hr, ha, r, n] of layer.holes) {
    const hx = Math.cos(ha) * hr, hy = Math.sin(ha) * hr;
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU;
      const x = cx + (hx + Math.cos(a) * r) * R, y = y0 + (hy + Math.sin(a) * r) * R * tilt;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
}

function sizeCanvas() {
  dpr = Math.min(2, devicePixelRatio || 1);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  drawPart();
}

function drawPart() {
  if (!W || !H) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const wide = W > 860;
  const R = wide ? Math.min(W * 0.2, H * 0.36) : Math.min(W * 0.4, H * 0.2);
  const tall = R * 1.25, tilt = 0.38;
  const cx = wide ? W * 0.73 : W / 2;
  const base = wide ? H * 0.5 + tall * 0.5 + R * tilt * 0.4 : H - 30 - R * tilt;
  geo = { cx, base, R, tall, tilt };

  // full strength in the hero, dimmed behind the content, brighter again as it finishes
  const away = Math.min(1, scrollY / (H * 0.6));
  const dim = wide ? 0.32 : 0.18;
  let alpha = 1 - (1 - dim) * away;
  if (pageP > 0.9) alpha = Math.max(alpha, dim + (0.8 - dim) * (pageP - 0.9) / 0.1);
  ctx.globalAlpha = alpha;

  // build plate
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, base + 4, R * 1.3, R * 1.3 * tilt, 0, 0, TAU);
  ctx.fillStyle = '#1c2024'; ctx.fill();
  ctx.strokeStyle = '#2f353b'; ctx.lineWidth = 1; ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.045)';
  for (let g = -R * 1.4; g < R * 1.4; g += 18) {
    ctx.beginPath(); ctx.moveTo(cx + g, base - R); ctx.lineTo(cx + g, base + R); ctx.stroke();
  }
  ctx.restore();

  const prog = Math.max(intro * 0.07, pageP) * L;
  const full = Math.min(L, Math.floor(prog)), frac = prog - full;

  // side lighting shared by all cooled layers
  const side = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
  side.addColorStop(0, '#2c3035'); side.addColorStop(0.35, '#5d6268'); side.addColorStop(0.62, '#44494f'); side.addColorStop(1, '#1f2327');

  // finished layers, bottom to top; each is a filled slice, so upper ones hide lower ones
  ctx.lineWidth = 1;
  for (let k = 0; k < full; k++) {
    tracePath(layers[k]);
    const warm = full < L ? Math.max(0, 1 - (full - k) / 9) : 0;
    if (warm > 0) {
      ctx.fillStyle = `rgb(${70 + 170 * warm},${72 + 30 * warm},${76 - 30 * warm})`;
      ctx.strokeStyle = `rgba(255,${150 - 40 * warm},${90 - 50 * warm},${0.25 + 0.5 * warm})`;
    } else {
      ctx.fillStyle = side;
      ctx.strokeStyle = k % 2 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.28)';
    }
    ctx.fill('evenodd');
    ctx.stroke();
  }

  // top face of the stack, with infill lines
  if (full > 0) {
    const top = layers[full - 1];
    tracePath(top);
    const g = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    g.addColorStop(0, '#62676d'); g.addColorStop(0.45, '#9a9fa5'); g.addColorStop(1, '#50555b');
    ctx.fillStyle = g; ctx.fill('evenodd');
    ctx.save(); ctx.clip('evenodd');
    ctx.strokeStyle = 'rgba(0,0,0,.2)';
    const off = full % 2 ? 1 : -1, cy = base - top.z * tall;
    for (let g2 = -R * 2; g2 < R * 2; g2 += 8) {
      ctx.beginPath(); ctx.moveTo(cx + g2, cy - R); ctx.lineTo(cx + g2 + off * R, cy + R); ctx.stroke();
    }
    ctx.restore();
    tracePath(top);
    ctx.strokeStyle = full < L ? 'rgba(255,120,60,.9)' : 'rgba(255,255,255,.35)';
    ctx.lineWidth = full < L ? 1.6 : 1;
    ctx.stroke();
  }

  // the layer being laid down right now: a hot bead with a glowing tip
  if (full < L) {
    const cur = layers[full], upto = Math.max(2, Math.round(frac * SEG));
    tracePath(cur, upto);
    ctx.strokeStyle = '#ff5a1f'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = 16; ctx.stroke();
    const s = upto - 1;
    ctx.beginPath();
    ctx.arc(cx + cosT[s] * cur.rad[s] * R, base - cur.z * tall + sinT[s] * cur.rad[s] * R * tilt, 3.5, 0, TAU);
    ctx.fillStyle = '#ffe1cf'; ctx.shadowBlur = 22; ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;

  $('layerNow').textContent = full;
  $('pct').textContent = Math.round((full / L) * 100) + '%';
}

function pageProgress() {
  const total = document.documentElement.scrollHeight - innerHeight;
  pageP = reduce ? 1 : Math.min(1, Math.max(0, scrollY / Math.max(1, total * 0.97)));
  $('hint').style.opacity = scrollY > 40 ? 0 : 1;
}

let ticking = false;
function frame() {
  ticking = false;
  pageProgress();
  drawPart();
  if (!reduce) printBlocks();
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
const sizer = new ResizeObserver(() => { sizeCanvas(); frame(); });
sizer.observe(cv);

// short intro so the first screen is never an empty plate
if (!reduce) {
  const t0 = performance.now();
  const step = now => {
    intro = Math.min(1, (now - t0) / 1600);
    intro = 1 - (1 - intro) ** 3;
    drawPart();
    if (intro < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
if (reduce) document.querySelectorAll('.print').forEach(el => el.classList.add('done'));
frame();
}
