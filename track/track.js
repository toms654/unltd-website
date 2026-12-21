/* Order tracking for unltd.lv.
   A private link opens this page: /track/#<code>. The code stands for one order, or for all orders of one customer.
   The page shows status only: no prices, no names of people, no files.
   Orders come from TRACK_ENDPOINT. While that is empty, the page shows a sample order with demo buttons. */
(() => {
  'use strict';

  // The web address that answers "?code=…" with { customer, orders: [...] } as JSON. Empty = sample order only.
  const TRACK_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzMSL9vSMhvmPmVl75ZCWZZX5PVKD4LB_Zmz3jhlOC3T_okoWxQWA9huyd_OUE4ZgcE-A/exec';

  const STAGES = ['received', 'confirmed', 'queued', 'printing', 'finishing', 'ready', 'done'];
  const HAND = ['pickup', 'parcel', 'bring'];            // how the order reaches the customer
  const MAIL = 'contact@unltd.lv', TEL = '+371 26282737';
  const D = document, $ = id => D.getElementById(id), view = $('view');

  /* ---------- text ---------- */
  const T = {
    en: {
      where: 'Order tracking', order: 'Order',
      'st.received': ['Received', 'We have your order', 'Your request and files have arrived.'],
      'st.confirmed': ['Confirmed', 'Your order is confirmed', 'Price and deadline are agreed.'],
      'st.queued': ['In the queue', 'Your order is in the queue', 'Waiting for a free printer.'],
      'st.printing': ['Printing', 'Your order is printing', 'The parts are being printed, layer by layer.'],
      'st.finishing': ['Finishing', 'Your order is being finished', 'Supports come off, parts are cleaned and checked.'],
      'st.ready.pickup': ['Ready', 'Your order is ready', 'Pick it up at Brīvības iela 113, Liepāja.'],
      'st.ready.parcel': ['Ready', 'Your order is ready', 'Packed and waiting for the parcel service.'],
      'st.ready.bring': ['Ready', 'Your order is ready', 'Packed. We will bring it to you.'],
      'st.done.pickup': ['Collected', 'Your order has been collected', 'Thank you!'],
      'st.done.parcel': ['Sent', 'Your order is on its way', 'Handed to the parcel service.'],
      'st.done.bring': ['Delivered', 'Your order has been delivered', 'Handed over to you. Thank you!'],
      eta: 'Planned ready', since: 'Ready since',
      partsReady: '{d} of {q} parts ready', pct: 'About {p}% printed', left: 'roughly {h} left', almost: 'almost done',
      est: 'An estimate from the planned print time, not a live reading from the printer.',
      steps: 'Progress', parts: 'Parts', pcs: 'pcs',
      items: { one: '{n} item', other: '{n} items' },
      lineReady: 'ready', lineNow: 'in production',
      note: 'Note from the workshop', updated: 'Last update',
      help: 'Questions about this order?', helpP: 'Write or call us and mention {ref}.',
      fine: 'Only people who have this link can open this page. No account, no cookies.',
      all: 'All orders', yours: 'Your orders', open: 'In progress', closed: 'Finished',
      count: { one: '{n} order', other: '{n} orders' },
      load: 'Loading your order…',
      missingH: 'We can’t find this order', missingP: 'The link may be incomplete. Open it again from our email, or write to us.',
      errorH: 'The order didn’t load', errorP: 'This is on our side or your connection. Please try again in a moment.', retry: 'Try again',
      'demo.t': 'Demo',
      'demo.sample': 'This is a sample order, not a real one. Press a stage to see what your customer would see.',
      'demo.test': 'Test orders taken from your recent emails with {c}. The stages are guesses from the dates in those emails. Only you can see this page.',
      'demo.set': 'Set the stage of this order', 'demo.hand': 'Hand-over',
      pickup: 'Pick-up', parcel: 'Parcel', bring: 'We deliver',
      'demo.how': 'How it would work for real',
      'demo.steps': [
        'You keep one list of orders, for example a Google Sheet: order number, parts, stage. When you change a stage there, this page changes too.',
        'Each order gets its own long private link. A customer with many orders gets one link that shows them all, like this page.',
        'You send the link once. The customer opens it whenever they like, on a phone or a computer, without logging in.',
        'The page shows status only. No prices, no names of people and no files, in case a link is ever forwarded.',
        'Optional: an email to the customer the moment an order becomes ready.'
      ]
    },
    lv: {
      where: 'Pasūtījuma izsekošana', order: 'Pasūtījums',
      'st.received': ['Saņemts', 'Pasūtījums ir saņemts', 'Jūsu pieprasījums un faili ir pie mums.'],
      'st.confirmed': ['Apstiprināts', 'Pasūtījums ir apstiprināts', 'Cena un termiņš ir saskaņoti.'],
      'st.queued': ['Rindā', 'Pasūtījums gaida rindā', 'Gaida brīvu printeri.'],
      'st.printing': ['Drukājas', 'Pasūtījums drukājas', 'Detaļas top slāni pa slānim.'],
      'st.finishing': ['Pēcapstrāde', 'Pasūtījums ir pēcapstrādē', 'Noņemam atbalstus, tīrām un pārbaudām detaļas.'],
      'st.ready.pickup': ['Gatavs', 'Pasūtījums ir gatavs', 'Saņemiet to Brīvības ielā 113, Liepājā.'],
      'st.ready.parcel': ['Gatavs', 'Pasūtījums ir gatavs', 'Iepakots un gaida nodošanu piegādes dienestam.'],
      'st.ready.bring': ['Gatavs', 'Pasūtījums ir gatavs', 'Iepakots. Atvedīsim to jums.'],
      'st.done.pickup': ['Izsniegts', 'Pasūtījums ir izsniegts', 'Paldies!'],
      'st.done.parcel': ['Nosūtīts', 'Pasūtījums ir ceļā', 'Nodots piegādes dienestam.'],
      'st.done.bring': ['Piegādāts', 'Pasūtījums ir piegādāts', 'Nodots jums. Paldies!'],
      eta: 'Plānots gatavs', since: 'Gatavs kopš',
      partsReady: 'Gatavas {d} no {q} detaļām', pct: 'Izdrukāts aptuveni {p}%', left: 'vēl aptuveni {h}', almost: 'gandrīz gatavs',
      est: 'Aplēse pēc plānotā drukas laika, nevis tiešs printera rādījums.',
      steps: 'Gaita', parts: 'Detaļas', pcs: 'gab.',
      items: { zero: '{n} pozīciju', one: '{n} pozīcija', other: '{n} pozīcijas' },
      lineReady: 'gatavs', lineNow: 'ražošanā',
      note: 'Piezīme no darbnīcas', updated: 'Pēdējās izmaiņas',
      help: 'Jautājumi par šo pasūtījumu?', helpP: 'Rakstiet vai zvaniet un nosauciet {ref}.',
      fine: 'Šo lapu var atvērt tikai tie, kam ir šī saite. Bez konta un bez sīkdatnēm.',
      all: 'Visi pasūtījumi', yours: 'Jūsu pasūtījumi', open: 'Procesā', closed: 'Pabeigti',
      count: { zero: '{n} pasūtījumu', one: '{n} pasūtījums', other: '{n} pasūtījumi' },
      load: 'Ielādējam pasūtījumu…',
      missingH: 'Šādu pasūtījumu neatrodam', missingP: 'Iespējams, saite nav pilnīga. Atveriet to vēlreiz no mūsu e-pasta vai rakstiet mums.',
      errorH: 'Pasūtījumu neizdevās ielādēt', errorP: 'Vaina ir mūsu pusē vai savienojumā. Lūdzu, mēģiniet vēlreiz pēc brīža.', retry: 'Mēģināt vēlreiz',
      'demo.t': 'Demo',
      'demo.sample': 'Šis ir parauga pasūtījums, nevis īsts. Spiediet uz posma, lai redzētu, ko redzētu klients.',
      'demo.test': 'Testa pasūtījumi no jūsu pēdējām e-pasta sarakstēm ar {c}. Posmi ir minējumi pēc šo e-pastu datumiem. Šo lapu redzat tikai jūs.',
      'demo.set': 'Mainīt šī pasūtījuma posmu', 'demo.hand': 'Nodošana',
      pickup: 'Saņemšana uz vietas', parcel: 'Sūtījums', bring: 'Atvedam paši',
      'demo.how': 'Kā tas strādātu īstenībā',
      'demo.steps': [
        'Jūs uzturat vienu pasūtījumu sarakstu, piemēram, Google Sheets tabulu: pasūtījuma numurs, detaļas, posms. Nomainot posmu tur, mainās arī šī lapa.',
        'Katram pasūtījumam ir sava gara, privāta saite. Klients ar daudziem pasūtījumiem saņem vienu saiti, kas rāda visus, kā šajā lapā.',
        'Saiti nosūtāt vienreiz. Klients to atver, kad vien vēlas, telefonā vai datorā, bez pieslēgšanās.',
        'Lapa rāda tikai statusu. Bez cenām, cilvēku vārdiem un failiem, ja nu saiti kāds pārsūta.',
        'Pēc izvēles: e-pasts klientam brīdī, kad pasūtījums ir gatavs.'
      ]
    }
  };

  /* ---------- state ---------- */
  let lang = 'en';
  let state = 'load';          // load | ok | missing | error
  let data = null;             // { customer, orders, sample }
  let cur = null;              // the order on screen, or null for the list of all orders
  let demo = false;            // sample or test orders: show the demo controls
  let listY = 0;

  try { lang = localStorage.getItem('unltd-lang') || ''; } catch (e) { lang = ''; }
  if (!T[lang]) lang = (navigator.language || 'en').toLowerCase().startsWith('lv') ? 'lv' : 'en';

  /* ---------- small helpers ---------- */
  const t = k => T[lang][k];
  const tx = v => v == null ? '' : typeof v === 'string' ? v : v[lang] || v.en || '';      // text that may come in two languages
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k]);
  const loc = () => lang === 'lv' ? 'lv-LV' : 'en-GB';
  const num = n => n.toLocaleString(loc());
  const plural = (n, key) => { const f = t(key); return fill(f[new Intl.PluralRules(loc()).select(n)] || f.other, { n: num(n) }); };
  const at = o => Math.max(0, STAGES.indexOf(o.stage));
  const stage = (o, s) => t('st.' + s + (s === 'ready' || s === 'done' ? '.' + (HAND.includes(o.handover) ? o.handover : 'pickup') : ''));

  function h(tag, attrs, ...kids) {
    const el = D.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(2)) if (kid != null && kid !== false && kid !== '') el.append(kid);
    return el;
  }

  // "2026-12-21" is a day, anything longer is a moment
  function when(s, wd) {
    if (!s) return null;
    const day = /^\d{4}-\d\d-\d\d$/.test(s);
    const d = day ? new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8)) : new Date(s);
    if (isNaN(d)) return null;
    const o = { day: 'numeric', month: 'short' };
    if (wd) o.weekday = 'short';
    if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    if (!day) { o.hour = '2-digit'; o.minute = '2-digit'; }
    return h('time', { datetime: s }, new Intl.DateTimeFormat(loc(), o).format(d));
  }

  // how far the printing is: counted parts if the order has them, otherwise an estimate from the planned print time
  function prog(o) {
    const i = at(o);
    let q = 0, d = 0, counted = false;
    for (const l of o.lines || []) { q += l.qty || 0; if (l.done != null) { counted = true; d += Math.min(l.done, l.qty || 0); } }
    if (i > 3) return { p: 1, kind: 'none' };
    if (i < 3) return { p: 0, kind: 'none' };
    if (counted && q) return { p: d / q, q, d, kind: 'parts' };
    if (o.print && o.print.start && o.print.hours) {
      const p = Math.min(.99, Math.max(.02, (Date.now() - Date.parse(o.print.start)) / (o.print.hours * 36e5)));
      return { p, kind: 'time', left: Math.round((1 - p) * o.print.hours * 60) };
    }
    return { p: .5, kind: 'none' };
  }

  function meter(p) {
    const bar = h('i');
    bar.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(3));
    return h('span', { class: 'tr-meter', 'aria-hidden': 'true' }, bar);
  }

  // the date that matters most for an order right now
  function keyDate(o) {
    const i = at(o), tm = o.times || {};
    if (i === 6) return { label: stage(o, 'done')[0], date: when(tm.done) };
    if (i === 5) return { label: t('since'), date: when(tm.ready) };
    return { label: t('eta'), date: when(o.eta, true) };
  }

  /* ---------- the list of a customer's orders ---------- */
  function vList() {
    const open = data.orders.filter(o => o.stage !== 'done'), closed = data.orders.filter(o => o.stage === 'done');
    open.sort((a, b) => (a.eta || '9') < (b.eta || '9') ? -1 : 1);                                         // soonest first
    closed.sort((a, b) => ((b.times || {}).done || '') < ((a.times || {}).done || '') ? -1 : 1);          // newest first
    const group = (title, list) => !list.length ? null : h('section', { class: 'o-group' }, h('h2', null, title + ' · ' + list.length),
      h('ul', { class: 'o-list' }, list.map(o => {
        const p = prog(o), w = keyDate(o);
        return h('li', null, h('button', { class: 'o-row', type: 'button', onclick: () => go(o) },
          h('span', { class: 'o-id' }, h('span', { class: 'o-ref' }, o.ref || tx(o.title)), o.ref && o.title ? h('span', { class: 'o-title' }, tx(o.title)) : null),
          h('span', { class: 'o-mid' }, h('span', { class: 'o-st s-' + o.stage }, stage(o, o.stage)[0]), o.stage === 'printing' && p.kind !== 'none' ? meter(p.p) : null),
          h('span', { class: 'o-when' }, w.date ? [w.label, ' ', h('b', null, w.date)] : null),
          h('span', { class: 'o-go', 'aria-hidden': 'true' }, '›')));
      })));
    return [
      h('div', { class: 'tr-top' }, h('h1', { id: 'h', tabindex: '-1' }, t('yours')),
        h('p', null, [data.customer, plural(data.orders.length, 'count')].filter(Boolean).join(' · '))),
      group(t('open'), open), group(t('closed'), closed)
    ];
  }

  /* ---------- one order ---------- */
  function vOrder(o) {
    const i = at(o), [, head, desc] = stage(o, o.stage), p = prog(o), w = keyDate(o), name = o.ref || tx(o.title);

    let pct = null;
    if (i === 3 && p.kind === 'parts') pct = h('div', { class: 'tr-pct' }, h('p', null, fill(t('partsReady'), { d: num(p.d), q: num(p.q) })), meter(p.p));
    if (i === 3 && p.kind === 'time') {
      const left = p.left >= 90 ? Math.round(p.left / 60) + ' h' : p.left + ' min';
      pct = h('div', { class: 'tr-pct' },
        h('p', null, h('b', null, fill(t('pct'), { p: Math.round(p.p * 100) })), ' · ', p.left < 10 ? t('almost') : fill(t('left'), { h: left })),
        meter(p.p), h('small', null, t('est')));
    }

    const N = 14, n = i < 3 ? 0 : i > 3 ? N : Math.max(1, Math.min(N - 1, Math.round(p.p * N)));
    const stack = h('div', { class: 'stack' + (i >= 5 ? ' ready' : ''), 'aria-hidden': 'true' });
    for (let k = N - 1; k >= 0; k--) stack.append(h('i', { class: k >= n ? null : i === 3 && k === n - 1 ? 'hot run' : 'on' }));

    const hero = h('section', { class: 'tr-card tr-hero' },
      stack,
      h('div', null,
        h('p', { class: 'tr-no' }, t('order') + ' ', h('b', null, name)),
        o.ref && o.title ? h('p', { class: 'tr-name' }, tx(o.title)) : null,
        h('h1', { id: 'h', tabindex: '-1' }, head),
        h('p', { class: 'tr-desc' }, desc),
        w.date ? h('p', { class: 'tr-eta' }, w.label + ': ', h('b', null, w.date)) : null,
        pct));

    const steps = h('section', { class: 'tr-card c-steps' }, h('h2', { class: 'tr-h' }, t('steps')),
      h('ol', { class: 'tr-steps' }, STAGES.map((s, j) => {
        const [nm, , ds] = stage(o, s), tm = j <= i ? when((o.times || {})[s]) : null;
        return h('li', { class: j < i || (j === i && i === 6) ? 'done' : j === i ? 'now' : 'todo', 'aria-current': j === i ? 'step' : null },
          h('span', { class: 'dot', 'aria-hidden': 'true' }),
          h('div', null, h('h3', null, nm), j === i ? h('p', null, ds) : null, tm));
      })),
      o.updated ? h('p', { class: 'tr-upd' }, t('updated') + ': ', when(o.updated)) : null);

    let parts = null;
    if ((o.lines || []).length) {
      const ul = h('ul', { class: 'parts' });
      let g = null, total = 0;
      for (const l of o.lines) {
        total += l.qty || 0;
        const grp = tx(l.group) || null;
        if (grp !== g) { g = grp; if (g) ul.append(h('li', { class: 'p-grp' }, g)); }
        const all = i >= 5 || (l.done != null && l.done >= l.qty), some = !all && l.done > 0;
        ul.append(h('li', { class: 'p-row' + (all ? ' ready' : '') },
          h('div', null, h('span', { class: 'p-no' }, l.part || tx(l.name)),
            h('span', { class: 'p-name' }, [l.part ? tx(l.name) : '', l.material].filter(Boolean).join(' · ') || null)),
          h('div', { class: 'p-q' },
            some ? [h('b', null, num(l.done)), ' / ' + num(l.qty), meter(l.done / l.qty)] : [h('b', null, num(l.qty)), ' ' + t('pcs')],
            all ? h('small', null, t('lineReady')) : !some && i >= 3 ? h('small', null, t('lineNow')) : null)));
      }
      parts = h('section', { class: 'tr-card c-parts' },
        h('h2', { class: 'tr-h' }, t('parts'), h('span', null, plural(o.lines.length, 'items') + ' · ' + num(total) + ' ' + t('pcs'))), ul);
    }

    const note = !tx(o.note) ? null : h('section', { class: 'tr-card tr-note' }, h('h2', { class: 'tr-h' }, t('note')),
      h('blockquote', null, tx(o.note)), when(o.noteAt));

    const help = h('section', { class: 'tr-card tr-help' }, h('h2', null, t('help')), h('p', null, fill(t('helpP'), { ref: name })),
      h('div', { class: 'tr-ways' }, h('a', { href: 'mailto:' + MAIL + '?subject=' + encodeURIComponent(name) }, MAIL), h('a', { href: 'tel:' + TEL.replace(/\s/g, '') }, TEL)));

    return [
      data.orders.length > 1 ? h('button', { class: 'tr-back', type: 'button', onclick: () => go(null) }, h('span', { 'aria-hidden': 'true' }, '‹'), t('all')) : null,
      hero,
      h('div', { class: 'tr-grid' }, h('div', { class: 'tr-col' }, steps, note, help), h('div', { class: 'tr-col' }, parts))
    ];
  }

  const vMsg = (title, text, retry) => h('section', { class: 'tr-card tr-msg' }, h('h1', { id: 'h', tabindex: '-1' }, title), text ? h('p', null, text) : null,
    retry ? h('button', { class: 'tr-btn', type: 'button', onclick: start }, t('retry')) : null,
    text ? h('p', null, MAIL + ' · ' + TEL) : null);

  /* ---------- demo controls ---------- */
  function setStage(o, s) {
    const i = STAGES.indexOf(s), keep = o._times || (o._times = Object.assign({}, o.times));
    o.stage = s; o.times = {}; o.updated = new Date().toISOString();
    STAGES.forEach((k, j) => { if (j <= i && (keep[k] || j === i)) o.times[k] = keep[k] || new Date().toISOString(); });
    render();
    $('live').textContent = stage(o, s)[1];
  }

  function renderDemo() {
    $('demo').hidden = !demo;
    if (!demo) return;
    $('demo-p').textContent = data.sample ? t('demo.sample') : fill(t('demo.test'), { c: data.customer });
    $('demo-ctl').hidden = !cur;
    $('demo').classList.toggle('slim', !!cur && data.orders.length > 1);              // inside an order only the buttons stay, the explanation is on the list
    const act = D.activeElement, box = act && act.parentNode, was = box && /^demo-(stages|hand)$/.test(box.id) ? [...box.children].indexOf(act) : -1;
    if (cur) {
      $('demo-stages').replaceChildren(...STAGES.map(s => h('button', { type: 'button', 'aria-pressed': String(cur.stage === s), onclick: () => setStage(cur, s) }, stage(cur, s)[0])));
      $('demo-hand').replaceChildren(...HAND.map(k => h('button', { type: 'button', 'aria-pressed': String((cur.handover || 'pickup') === k), onclick: () => { cur.handover = k; render(); } }, t(k))));
    }
    if (was >= 0 && box.children[was]) box.children[was].focus();                      // keep keyboard focus on the button that was pressed
    $('demo-steps').replaceChildren(...t('demo.steps').map(s => h('li', null, s)));
  }

  /* ---------- drawing and moving around ---------- */
  function render() {
    D.documentElement.lang = lang;
    D.title = (cur ? (cur.ref || tx(cur.title)) + ' · ' : '') + t('where') + ' | Parts Unlimited';
    $('lang').value = lang;
    D.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    view.replaceChildren(...(
      state === 'load' ? [vMsg(t('load'))] :
      state === 'missing' ? [vMsg(t('missingH'), t('missingP'))] :
      state === 'error' ? [vMsg(t('errorH'), t('errorP'), true)] :
      cur ? vOrder(cur) : vList()).filter(Boolean));
    renderDemo();
  }

  function go(o) {
    if (!o) { cur = null; render(); scrollTo(0, listY); } else { listY = scrollY; cur = o; render(); scrollTo(0, 0); }
    const head = $('h');
    if (head) head.focus({ preventScroll: true });
  }

  function show(d, isDemo) {
    data = d; demo = isDemo; state = 'ok';
    const keep = cur && d.orders.find(o => (o.code || o.ref) === (cur.code || cur.ref));     // stay on the same order after a refresh
    cur = keep || (d.orders.length === 1 ? d.orders[0] : null);
    render();
  }

  const ago = hrs => new Date(Date.now() - hrs * 36e5).toISOString();
  const day = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const sample = () => ({
    sample: true,
    orders: [{
      ref: 'PU-0000', title: { en: 'Sensor housing (sample)', lv: 'Sensora korpuss (paraugs)' }, stage: 'printing', handover: 'pickup',
      times: { received: ago(77), confirmed: ago(72), queued: ago(52), printing: ago(5) }, eta: day(1), updated: ago(5),
      print: { start: ago(5), hours: 8 },
      lines: [
        { part: 'SH-01', name: { en: 'Housing, lower half', lv: 'Korpusa apakšdaļa' }, qty: 20, material: 'PETG' },
        { part: 'SH-02', name: { en: 'Housing, lid', lv: 'Korpusa vāks' }, qty: 20, material: 'PETG' }
      ],
      note: { en: 'Printing in black PETG, as agreed.', lv: 'Drukājam no melna PETG, kā norunāts.' }, noteAt: ago(72)
    }]
  });

  async function load(code, quiet) {
    if (!quiet) { state = 'load'; render(); }
    try {
      const r = await fetch(TRACK_ENDPOINT + (TRACK_ENDPOINT.includes('?') ? '&' : '?') + 'code=' + encodeURIComponent(code), { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      if (!j || !Array.isArray(j.orders) || !j.orders.length) { if (!quiet) { state = 'missing'; render(); } return; }
      show(j, false);
    } catch (e) {
      if (!quiet) { state = 'error'; render(); }
    }
  }

  function start() {
    const code = location.hash.slice(1);
    cur = null;
    if (window.TRACK_TEST) return show(window.TRACK_TEST, true);                       // test orders, kept out of the repository
    if (!TRACK_ENDPOINT || code === 'demo') return show(sample(), true);
    if (!/^[\w-]{8,80}$/.test(code)) { state = 'missing'; return render(); }
    load(code);
  }

  $('lang').addEventListener('change', e => {
    lang = T[e.target.value] ? e.target.value : 'en';
    try { localStorage.setItem('unltd-lang', lang); } catch (err) { /* private mode: the choice just lasts for this visit */ }
    render();
  });
  addEventListener('hashchange', start);
  setInterval(() => {
    if (D.hidden || state !== 'ok') return;
    if (view.contains(D.activeElement)) return;                                        // never redraw under someone's keyboard focus
    if (!demo) load(location.hash.slice(1), true);                                     // fresh data once a minute while the page is open
    else if (cur && prog(cur).kind === 'time') render();
  }, 60000);

  start();
})();
