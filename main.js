{
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

/* ---------- content ---------- */
const icons = {
  robot: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="16" width="28" height="22" rx="5"/><circle cx="19" cy="27" r="3"/><circle cx="29" cy="27" r="3"/><path d="M24 16V9M20 9h8M6 24v8M42 24v8"/></svg>',
  layers: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 7 6 16l18 9 18-9z"/><path d="m6 24 18 9 18-9M6 32l18 9 18-9"/></svg>',
  pen: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 40l4-12L32 8l8 8-20 20z"/><path d="m28 12 8 8M8 40l12-4"/></svg>',
  caliper: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 10h36v8H6zM12 18v20l6-6V18M30 18v14l6 6V18"/><path d="M16 10v4M22 10v4M28 10v4M34 10v4"/></svg>',
  wrench: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M30 6a10 10 0 0 0-9 14L7 34a4 4 0 0 0 6 6l14-14a10 10 0 0 0 14-9l-6 6-6-2-2-6z"/></svg>'
};

const services = [
  ['robot', 'Prototipi un robotika', 'Lieli, vairāku komponentu prototipi, robotikas un mehatronikas projekti, no idejas līdz strādājošam modelim.'],
  ['layers', '3D druka', 'Atsevišķi prototipi un mazās sērijas, ar pareizi izvēlētu materiālu katrai detaļai.'],
  ['pen', '3D modelēšana un dizains', 'Pārvēršam skici, rasējumu vai aprakstu drukājamā 3D modelī.'],
  ['caliper', 'Reversā inženierija', 'Izmērām nolietotu vai vairs nepieejamu detaļu, uzmodelējam un izdrukājam no jauna.'],
  ['wrench', 'Pēcapstrāde un montāža', 'Slīpēšana, apstrāde un salikšana, lai detaļa nonāk pie jums gatava lietošanai.']
];

const steps = [
  ['Jūs atsūtāt', 'STL, OBJ vai STEP failu, skici, rasējumu vai fotogrāfiju.', 10],
  ['Konsultācija un tāme', 'Noskaidrojam darba apstākļus un izvēlamies materiālu. Tāme 1–2 darba dienās.', 35],
  ['Druka', 'Standarta pasūtījumi 3–5 darba dienās, lielākiem projektiem individuāls grafiks.', 85],
  ['Gatavs', 'Pēcapstrāde, montāža un nodošana jums rokās.', 100]
];

const mats = [
  ['PLA', '#e9e4d8', 'Precīzs un ātrs. Prototipiem, maketiem un formas pārbaudei.'],
  ['PETG', '#4fb3c9', 'Izturīgs un nedaudz elastīgs. Funkcionālām detaļām un korpusiem.'],
  ['ABS', '#e2483b', 'Iztur karstumu un triecienus. Tehniskām un mehāniskām detaļām.'],
  ['TPU', '#2d2f33', 'Gumijai līdzīgs. Blīvēm, amortizatoriem un satveršanas virsmām.'],
  ['Sveķi', '#d9a441', 'Ļoti smalkas detaļas un gludas virsmas sīkām daļām.']
];

const faq = [
  ['Kā veikt pasūtījumu?', 'Rakstiet uz contact@unltd.lv vai zvaniet +371 26282737. Pastāstiet, kas jums vajadzīgs, un pievienojiet failu vai skici, ja tāda ir.'],
  ['Kādus failus jūs pieņemat?', 'Drukai der .STL, .OBJ vai .STEP faili. Ja modeļa vēl nav, atsūtiet skici, rasējumu (PDF) vai fotogrāfiju (JPG), un mēs to uzmodelēsim.'],
  ['Cik ātri saņemšu tāmi?', 'Parasti 1–2 darba dienu laikā.'],
  ['Cik ilgi jāgaida gatavs pasūtījums?', 'Standarta pasūtījumi ir gatavi 3–5 darba dienās. Lielākiem projektiem grafiku saskaņojam individuāli.'],
  ['Kā izvēlēties materiālu?', 'Mēs pajautāsim, kur detaļa strādās: slodze, temperatūra, mitrums, elastība. Pēc tam ieteiksim piemērotāko, piemēram, PLA, PETG, ABS vai TPU.']
];

$('services').innerHTML = services.map(([i, t, d]) =>
  `<div class="print"><article class="card"><div class="ico">${icons[i]}</div><h3>${t}</h3><p>${d}</p></article></div>`).join('');
$('steps').innerHTML = steps.map(([t, d, w], n) =>
  `<li class="print"><div class="st"><span class="t">${n + 1}. ${t}</span><p>${d}</p><div class="meter"><i style="width:${w}%"></i></div></div></li>`).join('');
$('mats').innerHTML = mats.map(([t, c, d]) =>
  `<div class="print"><div class="mat"><h3><span class="sw" style="background:${c}"></span>${t}</h3><p>${d}</p></div></div>`).join('');
$('faq').innerHTML = faq.map(([q, a]) =>
  `<div class="print"><details><summary>${q}</summary><p>${a}</p></details></div>`).join('');

/* ---------- quote form: opens a prepared email ---------- */
$('quote').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, v = n => f.elements[n].value.trim();
  const file = f.elements.file.files[0];
  const body = `Vārds: ${v('name')}\nE-pasts: ${v('email')}\nTālrunis: ${v('phone') || '-'}\n\n${v('msg')}` +
    (file ? `\n\nFails: ${file.name} (pievienoju šai vēstulei)` : '');
  location.href = 'mailto:contact@unltd.lv?subject=' + encodeURIComponent('Tāmes pieprasījums: ' + v('name')) +
    '&body=' + encodeURIComponent(body);
  $('q-note').textContent = 'Ja e-pasts neatvērās, rakstiet uz contact@unltd.lv.';
});

/* ---------- scroll-to-print sections ---------- */
const LAYER = 6;
const blocks = [...document.querySelectorAll('.print')].map(el => {
  const pc = document.createElement('div');
  pc.className = 'pc';
  while (el.firstChild) pc.appendChild(el.firstChild);
  el.append(pc);
  const edge = document.createElement('i'); edge.className = 'edge';
  const head = document.createElement('i'); head.className = 'head';
  el.append(edge, head);
  return { el, done: false };
});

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
    const exact = p * layers, shown = Math.floor(exact);
    const cut = Math.max(0, h - shown * LAYER);
    b.el.style.setProperty('--cut', cut + 'px');
    b.el.style.setProperty('--cutpx', cut + 'px');
    const frac = exact - shown, dir = shown % 2 ? 1 - frac : frac;
    b.el.style.setProperty('--x', (dir * r.width).toFixed(1) + 'px');
    b.el.classList.toggle('printing', p > 0 && p < 1);
    if (p >= 1) { b.done = true; b.el.classList.add('done'); b.el.classList.remove('printing'); b.el.style.setProperty('--cut', '-40px'); }
  }
}

/* ---------- hero: a part printing on canvas ---------- */
const cv = $('part'), ctx = cv.getContext('2d');
const hero = $('hero');
const L = 160, SEG = 140;
$('layerAll').textContent = L;
let W = 0, H = 0, dpr = 1, heroP = reduce ? 1 : 0, intro = reduce ? 1 : 0;

function radius(t, z) {
  // twisted, lobed housing: a vase with gear-like ribs
  const prof = 0.78 + 0.22 * Math.sin(Math.PI * (0.15 + 0.8 * z)) - 0.12 * z;
  const ribs = 1 + 0.07 * Math.cos(9 * t + z * 5.5);
  return prof * ribs;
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
  const R = Math.min(W * 0.36, H * 0.33);
  const tall = Math.min(H * 0.62, R * 2.1);
  const cx = W / 2, base = H * 0.5 + tall * 0.5, tilt = 0.36;
  const P = (t, z, r) => [cx + Math.cos(t) * r * R, base - z * tall + Math.sin(t) * r * R * tilt];

  // build plate
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, base + 6, R * 1.35, R * 1.35 * tilt, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1c2024'; ctx.fill();
  ctx.strokeStyle = '#2f353b'; ctx.lineWidth = 1; ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.04)';
  for (let g = -R * 1.4; g < R * 1.4; g += 18) {
    ctx.beginPath(); ctx.moveTo(cx + g, base - R); ctx.lineTo(cx + g, base + R); ctx.stroke();
  }
  ctx.restore();

  const prog = Math.max(intro * 0.16, heroP) * L;
  const full = Math.floor(prog), frac = prog - full;

  // finished layers, bottom to top, drawn as solid discs so they occlude
  for (let k = 0; k < full; k++) {
    const z = k / L;
    ctx.beginPath();
    for (let s = 0; s <= SEG; s++) {
      const t = (s / SEG) * Math.PI * 2;
      const [x, y] = P(t, z, radius(t, z));
      s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    const age = full - k;
    const warm = Math.max(0, 1 - age / 10);
    const shade = 46 + 18 * Math.sin(z * Math.PI * 0.9) + (k % 2) * 4;
    ctx.fillStyle = `rgb(${shade + 150 * warm},${shade + 45 * warm},${shade + 8 * warm})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${200 + 55 * warm},${200 - 90 * warm},${200 - 170 * warm},${0.16 + 0.5 * warm})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // top face of the finished stack
  if (full > 0) {
    const z = (full - 1) / L;
    ctx.beginPath();
    for (let s = 0; s <= SEG; s++) {
      const t = (s / SEG) * Math.PI * 2;
      const [x, y] = P(t, z, radius(t, z) * 0.995);
      s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    const g = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    g.addColorStop(0, '#5a5f65'); g.addColorStop(0.5, '#8b9096'); g.addColorStop(1, '#4b5056');
    ctx.fillStyle = g; ctx.fill();
    // infill pattern on top face
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1;
    const off = full % 2 ? 1 : -1, cy = base - z * tall;
    for (let g2 = -R * 2; g2 < R * 2; g2 += 9) {
      ctx.beginPath(); ctx.moveTo(cx + g2, cy - R); ctx.lineTo(cx + g2 + off * R, cy + R); ctx.stroke();
    }
    ctx.restore();
  }

  // the layer being printed right now: hot partial outline + nozzle
  let nx = cx, ny = base - (full / L) * tall;
  if (full < L) {
    const z = full / L, end = Math.max(0.001, frac) * Math.PI * 2;
    ctx.beginPath();
    for (let s = 0; s <= SEG; s++) {
      const t = (s / SEG) * end + Math.PI * 0.5;
      const [x, y] = P(t, z, radius(t, z));
      s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      nx = x; ny = y;
    }
    ctx.strokeStyle = '#ff5a1f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
  }

  // gantry + print head
  if (full < L || reduce) {
    const gy = ny - 46;
    ctx.fillStyle = '#2b3036';
    ctx.fillRect(0, gy - 6, W, 10);
    ctx.fillStyle = '#3a4047';
    ctx.fillRect(nx - 26, gy - 18, 52, 30);
    ctx.fillStyle = '#23272b';
    ctx.fillRect(nx - 26, gy + 8, 52, 4);
    const grd = ctx.createLinearGradient(0, gy + 12, 0, ny);
    grd.addColorStop(0, '#d5d9dd'); grd.addColorStop(1, '#7f868d');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.moveTo(nx - 10, gy + 12); ctx.lineTo(nx + 10, gy + 12); ctx.lineTo(nx + 3, ny - 3); ctx.lineTo(nx - 3, ny - 3); ctx.closePath(); ctx.fill();
    if (full < L) {
      ctx.beginPath(); ctx.arc(nx, ny, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd2b8'; ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = 20; ctx.fill(); ctx.shadowBlur = 0;
    }
  }

  const shownLayer = Math.min(L, full);
  $('layerNow').textContent = shownLayer;
  $('pct').textContent = Math.round((shownLayer / L) * 100) + '%';
}

function heroProgress() {
  const r = hero.getBoundingClientRect();
  const total = r.height - innerHeight;
  heroP = reduce ? 1 : Math.min(1, Math.max(0, -r.top / (total * 0.92)));
  $('hint').style.opacity = heroP > 0.05 ? 0 : 1;
}

let ticking = false;
function frame() {
  ticking = false;
  heroProgress();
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
