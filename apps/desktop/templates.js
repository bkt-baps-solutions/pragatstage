'use strict';
/* Templates: ready-made, branded slides for a sabha. Pick them from the Templates button, then just type.
   A template slide keeps its words in tpl.v; tplBuild turns those into ordinary text and photo elements, placed by the
   rules below, so every screen, phone and export draws it like any other slide. The backdrop, header, wordmark and
   footer come from core.js (tplBack, tplBrand) and follow the BAPS UK & Europe brand guidelines' 16:9 spacing. The
   wordmark is always at the top, above the words; there is deliberately no setting to move it. */

const TPL_SERIF = { font: 'Oranienbaum', font2: 'Rasa', weight: 400 }, TPL_SANS = { font: 'Mukta Vaani', weight: 500 };
const TPL_L = 170, TPL_MAX_ITEMS = 8;
// Each text block: k = the words it shows ("title", or "items.0.a"), x/y/w in slide pixels, size, how many lines the
// design allows for (n), and optionally the sizes to try from largest to smallest (fit).
const tSerif = (k, x, y, w, size, o = {}) => ({ k, x, y, w, size, ...TPL_SERIF, lh: 1.2, n: 1, ...o });
const tSans = (k, x, y, w, size, o = {}) => ({ k, x, y, w, size, ...TPL_SANS, lh: 1.2, n: 1, ...o });
const T_MID = { align: 'center' }, T_SOFT = { soft: true };
const TEMPLATES = {
  commence: { name: 'Commencing', v: { title: 'The Sabha will\ncommence soon' }, fields: [['title', 'Words']],
    blocks: () => [tSerif('title', 98, 421, 800, 120, { ...T_MID, lh: 1.04, n: 2 })] },
  welcome: { name: 'Welcome', v: { title: 'Satsang\nSabha' }, fields: [['title', 'Title']],
    blocks: () => [tSerif('title', 48, 364, 900, 196, { ...T_MID, lh: 0.94, n: 2, fit: [196, 150, 112, 92] })] },
  programme: { name: 'Programme', v: { title: 'Today’s\nprogramme', items: [{ a: '5.00pm', b: 'Dhun and prarthana' }, { a: '5.15pm', b: 'Kirtan' }, { a: '5.40pm', b: 'Vachanamrut nirupan' }, { a: '6.20pm', b: 'Pravachan' }, { a: '7.00pm', b: 'Arti and mahaprasad' }] },
    fields: [['title', 'Heading']], items: { name: 'item', a: 'Time', b: 'What', blank: { a: '7.30pm', b: 'New item' } },
    blocks: v => [tSerif('title', TPL_L, 272, 600, 112, { lh: 1, n: 2, col: 1 }),
      ...v.items.flatMap((_, i) => [tSerif(`items.${i}.a`, 880, 266 + i * 126, 250, 66, T_SOFT), tSans(`items.${i}.b`, 1150, 274 + i * 126, 620, 52, { row: 266 + i * 126 })])] },
  speaker: { name: 'Speaker', v: { title: 'Speaker’s name', sub: 'The title of their talk' }, fields: [['title', 'Name'], ['sub', 'Talk']],
    blocks: () => [tSerif('title', 210, 400, 1500, 168, { ...T_MID, fit: [168, 132, 110] }), tSans('sub', 360, 610, 1200, 56, { ...T_MID, ...T_SOFT })] },
  points: { name: 'Key points', v: { title: 'A heading for\nthe main idea', items: [{ a: 'Keep each point to a single line' }, { a: 'Say the rest out loud' }, { a: 'Three or four points is plenty' }] },
    fields: [['title', 'Heading']], items: { name: 'point', a: 'Point', blank: { a: 'Another point' } },
    blocks: v => [tSerif('title', TPL_L, 290, 660, 112, { lh: 1, n: 2, col: 1 }), ...v.items.map((_, i) => tSans(`items.${i}.a`, 900, 302 + i * 180, 840, 58))] },
  quote: { name: 'Quote', v: { title: 'In the joy of others lies our own.', sub: 'Pramukh Swami Maharaj' }, fields: [['title', 'Quote'], ['sub', 'Who said it']],
    blocks: () => [tSerif('title', 98, 323, 800, 112, { ...T_MID, lh: 1.04, n: 3 }), tSans('sub', 98, 706, 800, 40, { ...T_MID, ...T_SOFT })] },
  phototext: { name: 'Photo and text', v: { title: 'A photo with\na few words', sub: 'Two or three short lines about the photo, big enough to read from the back of the hall.' }, fields: [['title', 'Heading'], ['sub', 'Text']],
    blocks: () => [tSerif('title', TPL_L, 300, 720, 122, { lh: 1, n: 2 }), tSans('sub', TPL_L, 606, 640, 44, { lh: 1.36, n: 3 })] },
  photo: { name: 'Full photo', v: {}, fields: [], blocks: () => [] },
  discussion: { name: 'Discussion', v: { title: 'What does samp look like at home?', sub: 'Five minutes, in pairs' }, fields: [['title', 'Question'], ['sub', 'Note']],
    blocks: () => [tSerif('title', 260, 349, 1400, 148, { ...T_MID, lh: 1.02, n: 2 }), tSans('sub', 460, 724, 1000, 50, { ...T_MID, ...T_SOFT })] },
  // Any number of announcements up to eight: one fills the slide, more sit in columns that re-space themselves.
  notices: { name: 'Announcements', v: { title: 'Announcements', items: [{ a: 'Yuvak Sabha', b: 'Saturday 16 January 2027\n6.00pm to 7.30pm', c: 'Bring a friend. Light refreshments will be served afterwards.' }, { a: 'Mandir seva', b: 'Sunday 17 January 2027\n9.00am to 12 noon', c: '' }, { a: 'Shibir bookings', b: 'Open until\nSunday 31 January 2027', c: '' }] },
    fields: [['title', 'Heading']], items: { name: 'announcement', a: 'Title', b: 'When', blank: { a: 'New announcement', b: 'Day, date, month and year\nTime', c: '' } }, aligns: true,
    blocks: v => {
      const n = v.items.length, left = v.align === 'left', al = left ? {} : T_MID;
      if (n === 1) return [tSerif('items.0.a', left ? TPL_L : 160, 360, left ? 1580 : 1600, 156, { ...al, fit: [156, 124, 104] }), tSans('items.0.b', left ? TPL_L : 260, 560, 1400, 62, { ...al, ...T_SOFT, lh: 1.35, n: 2 }), tSans('items.0.c', left ? TPL_L : 360, 770, 1200, 44, al)];
      // Two or three in a row; four as two rows of two; more as rows of three or four.
      const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4, two = cols === 2, w = two ? 750 : cols === 3 ? 540 : 410, x0 = left ? TPL_L : 960 - cols * w / 2, sz = two ? [80, 50] : cols === 3 ? [66, 42] : [52, 34], rowH = two ? 330 : 296;
      return [tSerif('title', left ? TPL_L : 160, 280, left ? 1500 : 1600, left ? 124 : 132, al), ...v.items.flatMap((_, i) => {
        // The last row is centred when it isn't full.
        const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), x = x0 + (i % cols) * w + (left ? 0 : (cols - inRow) * w / 2 + 10), y = 510 + r * rowH, bw = w - (left ? 40 : 20);
        return [tSerif(`items.${i}.a`, x, y, bw, sz[0], { ...al, ...T_SOFT }), tSans(`items.${i}.b`, x, y + (two ? 120 : 106), bw, sz[1], { ...al, lh: 1.4, n: 2 })];
      })];
    } },
  event: { name: 'Event details', v: { title: 'Satsang Sabha', date: 'Sunday 24 January 2027', sub: 'Sabha 5.00pm to 7.00pm\nMahaprasad 7.00pm onwards', venue: 'Name of venue\nFirst line of address\nTown and postcode' },
    fields: [['title', 'Event'], ['date', 'Date'], ['sub', 'Times'], ['venue', 'Venue']],
    blocks: () => [tSerif('title', 48, 320, 900, 118, { ...T_MID, lh: 1.02, fit: [118, 92] }), tSans('date', 98, 510, 800, 48, { ...T_MID, ...T_SOFT, weight: 600 }), tSans('sub', 98, 584, 800, 42, { ...T_MID, lh: 1.4, n: 2 }), tSans('venue', 98, 746, 800, 34, { ...T_MID, lh: 1.45, n: 3 })] },
  closing: { name: 'Closing', v: { title: 'Jay Swaminarayan' }, fields: [['title', 'Words']],
    blocks: () => [tSerif('title', 28, 480, 940, 106, { ...T_MID, lh: 1.1, fit: [106, 92] })] },
  concluded: { name: 'Concluded', v: { title: 'The Sabha has concluded', sub: 'Jay Swaminarayan' }, fields: [['title', 'Words'], ['sub', 'Second line']],
    blocks: () => [tSerif('title', 160, 418, 1600, 150, { ...T_MID, lh: 1.1 }), tSans('sub', 460, 624, 1000, 54, { ...T_MID, ...T_SOFT })] },
  commencewm: { name: 'Commencing, wordmark above', v: { title: 'The Sabha will commence soon' }, fields: [['title', 'Words']],
    blocks: () => [tSerif('title', 110, 560, 1700, 120, { ...T_MID, lh: 1.1 })] },
  concludedwm: { name: 'Concluded, wordmark above', v: { title: 'The Sabha has concluded' }, fields: [['title', 'Words']],
    blocks: () => [tSerif('title', 110, 560, 1700, 120, { ...T_MID, lh: 1.1 })] },
};
// The cards in the Templates window. Announcements appear once for each number people usually need.
const TPL_CARDS = [['commence'], ['commencewm'], ['welcome'], ['programme'], ['speaker'], ['points'], ['quote'], ['phototext'], ['photo'], ['discussion'],
  ['notices', { n: 1 }, 'One announcement'], ['notices', { n: 2 }, 'Two announcements'], ['notices', { n: 3 }, 'Three announcements'], ['notices', { n: 3, align: 'left' }, 'Announcements, left'],
  ['event'], ['closing'], ['concluded'], ['concludedwm']];
const TPL_SABHA = [0, 2, 3, 4, 5, 9, 12, 15, 16]; // what "Select a full sabha" picks

// ---------- Placing the words ----------
const tplGet = (v, k) => k.split('.').reduce((o, p) => o?.[p], v);
const tplPut = (v, k, x) => { const ps = k.split('.'), last = ps.pop(), o = ps.reduce((a, p) => a?.[p], v); if (o) o[last] = x; };
const tplFont = (b, size) => `${b.weight} ${size}px "${b.font}"${b.font2 ? `, "${b.font2}"` : ''}, "Helvetica Neue", Arial, sans-serif`;
const tplCtx = document.createElement('canvas').getContext('2d');
let tplRuler = null;
const tplEl = (b, text, size, c) => ({ type: 'text', text, x: Math.round(b.x), y: 0, w: Math.round(b.w), h: 0, font: b.font, font2: b.font2, size, weight: b.weight, color: b.soft ? c.soft : c.ink, bold: false, italic: false, underline: false, uppercase: false,
  align: b.align || 'left', valign: 'top', lineHeight: b.lh, shadow: false, outlineW: 0, outlineC: '#000000', fill: null, fillAlpha: 0.6, opacity: 1, padding: 0, autofit: false, tracking: b.font2 ? -Math.round(size * 1.2) / 100 : 0, radius: 0, tplEl: b.k, lock: true });
function tplHeight(el) {
  if (!tplRuler?.isConnected) { tplRuler = h('div', { class: 'tpl-ruler' }); document.body.append(tplRuler); }
  const n = elNode(el); tplRuler.append(n);
  const hh = n.querySelector('.txt').offsetHeight; n.remove();
  return hh;
}
// The widest single word, so a long word makes the text smaller instead of breaking across lines.
function tplWord(b, text, size) { tplCtx.font = tplFont(b, size); return Math.max(0, ...fmtTokens(text).split(/\s+/).map(w => tplCtx.measureText(w).width)); }
function tplSize(b, text, c, f) {
  const lines = text.split('\n').length;
  for (const s of b.fit || []) { const z = Math.round(s * f); if (tplWord(b, text, z) <= b.w && tplHeight(tplEl(b, text, z, c)) <= lines * z * b.lh + 3) return z; }
  const z = Math.round((b.fit ? b.fit[b.fit.length - 1] : b.size) * f), w = tplWord(b, text, z);
  return w > b.w ? Math.max(14, Math.floor(z * b.w / w)) : z;
}
// Top of the capitals on the first line and the baseline of the last: what the eye centres on, not the text box.
function tplInk(b, el) {
  tplCtx.font = tplFont(b, el.size);
  const m = tplCtx.measureText('H'), A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent, lh = el.size * b.lh, base = (lh - A - D) / 2 + A;
  return [el.y + base - m.actualBoundingBoxAscent, el.y + el.h - lh + base];
}
// Every block at scale f, before centring: [{ b: block, el: element }], and where the wordmark sits if it's in the group.
function tplPlace(t, c, f) {
  const out = [], blocks = TEMPLATES[t.id].blocks(t.v), mark = tplMark(t) ? 392 : null;
  const start = Math.min(...blocks.map(b => b.y), mark ?? Infinity);
  for (const col of new Set(blocks.map(b => b.col || 0))) {
    const list = blocks.filter(b => (b.col || 0) === col), rowOf = b => b.row ?? b.y, ys = [...new Set(list.map(rowOf))].sort((a, b) => a - b);
    // Blocks push the ones below them down when they need more lines, and close up when they need fewer.
    let d = 0;
    ys.forEach((y, i) => {
      let extra = null;
      for (const b of list.filter(x => rowOf(x) === y)) {
        const text = String(tplGet(t.v, b.k) ?? ''); if (!text.trim()) continue;
        const el = tplEl(b, text, tplSize(b, text, c, f), c);
        el.h = tplHeight(el); el.y = start + (b.y - start) * f + d;
        extra = Math.max(extra ?? -Infinity, el.h - b.n * (b.fit ? b.fit[0] : b.size) * b.lh * f);
        out.push({ b, el });
      }
      d += extra ?? (i + 1 < ys.length ? -(ys[i + 1] - y) * f : 0);
    });
  }
  return { list: out, mark };
}
// Words sit as one group between the bottom of the wordmark and the top of the footer (or on the whole slide when it's
// clean). Exactly centred looks low to the eye, so the group is raised a little. Too much text makes all of it smaller.
function tplWords(t, c) {
  const bare = t.clean || tplMark(t), clear = bare ? 60 : ANN.clear;
  const lo = bare ? 0 : ANN.top + ANN.head + ANN.gap + ANN.wm, hi = bare ? H : H - ANN.bottom - ANN.foot;
  let f = clamp(+t.size || 1, 0.6, 1.4), got, a, z;
  for (let n = 0; ; n++) {
    got = tplPlace(t, c, f);
    const ink = got.list.map(x => tplInk(x.b, x.el)); if (got.mark != null) ink.push([got.mark, got.mark + 96]);
    if (!ink.length) return [];
    a = Math.min(...ink.map(i => i[0])); z = Math.max(...ink.map(i => i[1]));
    if (z - a <= hi - lo - 2 * clear || n > 40) break;
    f *= 0.96;
  }
  const free = hi - lo - (z - a), raise = Math.max(0, Math.min(bare ? 16 : 26, free * 0.06, free / 2 - clear)), move = (lo + hi) / 2 - raise - (a + z) / 2;
  if (got.mark != null) t.markY = Math.round(got.mark + move); else delete t.markY;
  return got.list.map(({ el }) => ({ ...el, y: Math.round(el.y + move), h: Math.ceil(el.h) }));
}
function tplPhoto(t) {
  const c = tplSet(t), own = t.photo?.mediaId ? { mediaId: t.photo.mediaId, embedded: true, name: t.photo.name, pos: `${t.photo.x ?? 50}% ${t.photo.y ?? 35}%` } : null;
  const el = (x, y, w, hh, asset, pos, fade) => ({ type: 'image', x, y, w, h: hh, fit: 'cover', opacity: 1, fade, ...(own || { asset, pos }), tplEl: 'photo', lock: true });
  if (t.id === 'photo') return el(0, 0, W, H, 'D10.jpg', '50% 60%');
  if (t.id === 'phototext') return el(960, 0, 960, H, c.second, c.second === 'D38.jpg' ? '42% 50%' : '58% 50%');
  if (!['commence', 'welcome', 'quote', 'event', 'closing'].includes(t.id)) return null;
  // Your own photo fills from where the fade starts to the edge of the slide; the set's photo keeps its exact place.
  if (own) return el(c.fade[0], 0, W - c.fade[0], H, null, null, [0, c.fade[1] - c.fade[0]]);
  const [x, y, w, hh] = c.box;
  return el(x, y, w, Math.max(hh, H - y), c.photo, '50% 0%', [c.fade[0] - x, c.fade[1] - x]);
}
// Slides measured before one of their fonts had loaded. The stand-in font can be wide enough to turn one line into two,
// which leaves a gap under it, so each slide is placed again as soon as its fonts arrive.
const tplLate = new Set();
let tplWindow = null; // redraws the Templates window while it's open
// Rebuild a template slide's elements from its words and settings. Anything the operator added by hand stays on top.
function tplBuild(s) {
  const t = s.tpl; if (!TEMPLATES[t?.id]) return;
  const ids = new Map(s.elements.filter(e => e.tplEl).map(e => [e.tplEl, e.id]));
  s.elements = [tplPhoto(t), ...tplWords(t, tplSet(t))].filter(Boolean).map(e => ({ id: ids.get(e.tplEl) || uid(), ...e })).concat(s.elements.filter(e => !e.tplEl));
  // Fonts are loaded when first needed, e.g. for the first Gujarati heading.
  const fontOf = e => `${e.weight} 40px "${e.font2 || e.font}"`, late = s.elements.filter(e => e.tplEl && e.type === 'text' && !document.fonts.check(fontOf(e), e.text));
  if (!late.length || tplLate.has(s)) return;
  tplLate.add(s);
  Promise.all(late.map(e => document.fonts.load(fontOf(e), e.text).catch(() => {}))).then(() => {
    const places = () => JSON.stringify(s.elements.map(e => [e.y, e.h, e.size])), was = places();
    tplBuild(s); tplLate.delete(s);
    if (places() !== was) tplRedraw();
  });
}
// Slides moved after they were drawn: draw them again wherever they're showing, once for however many moved.
let tplRedrawing = 0;
function tplRedraw() {
  clearTimeout(tplRedrawing);
  tplRedrawing = setTimeout(() => {
    tplWindow?.();
    if (ui.mode === 'show') renderShow();
    else if (ui.mode === 'edit' && !$('[contenteditable=true]')) { renderEdCanvas(); renderEdThumbs(); }
    refreshCommence(); broadcast(); save();
  }, 30);
}
// Words edited straight on the slide go back into the template, which then places everything again.
function tplPull(s) {
  if (!TEMPLATES[s?.tpl?.id]) return;
  for (const e of s.elements) if (e.tplEl && e.type === 'text') tplPut(s.tpl.v, e.tplEl, e.text);
  tplBuild(s);
}
// The words' font is packed with the app, so it's always waited for. The headings' comes from the internet, so not for long.
const tplLoad = f => document.fonts.load(f, 'Jay').catch(() => {});
const tplFonts = () => Promise.all([tplLoad(tplFont(TPL_SANS, 60)), tplLoad(tplFont({ ...TPL_SANS, weight: 600 }, 60)), Promise.race([tplLoad(tplFont(TPL_SERIF, 60)), new Promise(r => setTimeout(r, 2500))])]);
addEventListener('load', () => tplFonts(), { once: true }); // once the app is up, so they're ready before anyone opens Templates
function tplSlide(id, { set = 'teal', centre = 'uk-europe', clean = false, n = null, align = null, label = null } = {}) {
  const def = TEMPLATES[id], v = clone(def.v);
  if (n) v.items = v.items.slice(0, n);
  if (align) v.align = align;
  const s = { id: uid(), groupId: null, label: label || def.name, elements: [], bg: null, notes: '', disabled: false, autoAdvance: 0, mediaCue: null, transition: null, tpl: { id, set, centre, clean, v } };
  tplBuild(s);
  return s;
}

// ---------- Templates window ----------
const tplPrefs = () => (data.settings.templates ||= { set: 'teal', clean: false });
function tplSwatches(value, onPick) {
  return h('div', { class: 'tpl-swatches' }, Object.entries(TPL_SETS).map(([k, c]) => h('button', { class: 'tpl-swatch' + (k === value ? ' on' : ''), 'aria-pressed': String(k === value), onclick: () => onPick(k) }, h('i', { style: { background: c.swatch } }), c.name)));
}
function tplBranding(clean, onPick) {
  return h('div', { class: 'toggle-group tpl-brand-pick' }, [[false, 'Header and footer'], [true, 'Clean']].map(([v, l]) => h('button', { class: !!clean === v ? 'on' : '', 'aria-pressed': String(!!clean === v), onclick: () => onPick(v) }, l)));
}
async function openTemplates({ after = null } = {}) {
  await tplFonts();
  const pref = tplPrefs(), p = curPres(), picked = [];
  let centre = commenceSet().centre;
  const bar = h('div', { class: 'tpl-bar' }), grid = h('div', { class: 'tpl-grid' }), body = h('div', { class: 'tpl-pick' }, bar, grid);
  const make = i => { const [id, o = {}, label] = TPL_CARDS[i]; return tplSlide(id, { set: pref.set, clean: pref.clean, centre, ...o, label: o.n ? 'Announcements' : label }); };
  const add = () => {
    if (!picked.length) return toast('Choose one or more slides first');
    if (p.activeArr) return toast('Switch to the Master arrangement to add slides');
    const at = after == null ? p.slides.length : after + 1;
    p.slides.splice(at, 0, ...picked.map(make)); ui.selSlide = at; ui.selEl = null; ui.editProp = null; commit(); close(); setMode('edit');
  };
  const create = async () => {
    if (!picked.length) return toast('Choose one or more slides first');
    const v = await ask('New Presentation', [{ key: 'name', label: 'Name', value: 'Satsang Sabha' }], 'Create'); if (!v) return;
    const np = makePres(v.name || 'Satsang Sabha', '', themeById(data.settings.defaultTheme), 'Sabha');
    np.slides = picked.map(make); data.presentations[np.id] = np; commit(); close(); openPres(np.id);
  };
  const buttons = [{ label: 'Close', onClick: () => close() }, { label: 'Select a full sabha', onClick: () => { picked.splice(0, picked.length, ...TPL_SABHA); paint(); } },
    { label: 'New presentation…', primary: !p, onClick: create }, ...(p ? [{ label: 'Add slides', primary: true, onClick: add }] : [])];
  const close = openModal('Templates', body, buttons, { cls: 'modal-xl tpl-modal' });
  const foot = body.closest('.modal').querySelector('.modal-foot');
  const paint = () => {
    $$('.tpl-card', grid).forEach((c, i) => { const n = picked.indexOf(i); c.classList.toggle('on', n >= 0); c.setAttribute('aria-pressed', String(n >= 0)); $('.tpl-n', c).textContent = n >= 0 ? n + 1 : ''; });
    if (p) foot.lastElementChild.textContent = picked.length ? `Add ${plural(picked.length, 'slide')} to “${p.name}”` : 'Add slides';
  };
  const draw = () => {
    bar.replaceChildren(tplSwatches(pref.set, k => { pref.set = k; save(); draw(); }), tplBranding(pref.clean, v => { pref.clean = v; save(); draw(); }),
      h('label', { class: 'tpl-centre' }, 'Wordmark ', centreSelect(centre, v => { centre = v; draw(); }, 'The wordmark at the top of every slide')));
    const top = grid.scrollTop; clearNode(grid);
    TPL_CARDS.forEach(([id, , label], i) => {
      const th = h('div', { class: 'mthumb' }); makeScreen(th).append(slideNode(make(i)));
      grid.append(h('button', { class: 'tpl-card', onclick: () => { const n = picked.indexOf(i); if (n >= 0) picked.splice(n, 1); else picked.push(i); paint(); } }, th, h('span', { class: 'tpl-n' }), h('span', { class: 'mname' }, label || TEMPLATES[id].name)));
    });
    grid.scrollTop = top; paint();
  };
  tplWindow = () => { if (body.isConnected) draw(); else tplWindow = null; };
  draw();
}

// ---------- Editing a template slide (the panel on the right in Edit) ----------
function tplInspector(s) {
  const t = s.tpl, def = TEMPLATES[t.id]; if (!def) return [];
  const sec = (title, ...rows) => h('div', { class: 'ins-sec' }, h('h4', {}, title), rows.flat(3));
  const apply = () => { tplBuild(s); if (ui.selEl && !s.elements.some(e => e.id === ui.selEl)) ui.selEl = null; edChanged(); edCommit(); renderInspector(); };
  // Typing updates the slide at once; the panel itself isn't redrawn, so the cursor stays where it is.
  const field = (k, label) => {
    const val = String(tplGet(t.v, k) ?? ''), ta = h('textarea', { rows: clamp(val.split('\n').length, 1, 4), 'data-tplk': k }); ta.value = val;
    ta.oninput = () => { tplPut(t.v, k, ta.value); tplBuild(s); edChanged(); };
    ta.onchange = () => edCommit();
    return h('label', { class: 'tpl-field' }, h('span', {}, label), ta);
  };
  const out = [], it = def.items, one = t.id === 'notices' && t.v.items.length === 1, words = one ? [] : def.fields.map(([k, l]) => field(k, l));
  if (it) {
    const Name = it.name[0].toUpperCase() + it.name.slice(1), list = t.v.items;
    list.forEach((x, i) => words.push(h('div', { class: 'tpl-item' },
      h('div', { class: 'tpl-item-head' }, h('b', {}, `${Name} ${i + 1}`), h('span', { class: 'spacer' }),
        i ? h('button', { class: 'small-btn', title: 'Move up', 'aria-label': `Move ${it.name} ${i + 1} up`, onclick: () => { list.splice(i - 1, 0, list.splice(i, 1)[0]); apply(); } }, '↑') : null,
        list.length > 1 ? h('button', { class: 'small-btn', 'aria-label': `Remove ${it.name} ${i + 1}`, onclick: () => { list.splice(i, 1); apply(); } }, 'Remove') : null),
      field(`items.${i}.a`, it.a), it.b ? field(`items.${i}.b`, it.b) : null, one ? field(`items.${i}.c`, 'More (optional)') : null)));
    words.push(h('button', { class: 'small-btn tpl-add', disabled: list.length >= TPL_MAX_ITEMS, onclick: () => { list.push(clone(it.blank)); apply(); } }, `Add ${/^[aeiou]/.test(it.name) ? 'an' : 'a'} ${it.name}`));
  }
  if (words.length) out.push(sec('Words', words,
    def.aligns ? irow('Align', h('div', { class: 'toggle-group' }, [['center', 'Centre'], ['left', 'Left']].map(([v, l]) => h('button', { class: (t.v.align || 'center') === v ? 'on' : '', onclick: () => { t.v.align = v; apply(); } }, l)))) : null,
    irow('Text size', bindInput(h('input', { type: 'range', min: 0.6, max: 1.4, step: 0.05, title: 'Text always shrinks to fit the slide' }), () => t.size ?? 1, v => { t.size = v; tplBuild(s); }))));
  if (tplPhoto(t)) out.push(sec('Photo',
    h('div', { class: 'irow' }, h('label', {}, 'Photo'), h('div', { class: 'inline' }, h('button', { class: 'small-btn', onclick: () => tplChoosePhoto(s, apply) }, 'Choose photo…'),
      t.photo ? h('button', { class: 'small-btn', onclick: () => { delete t.photo; apply(); } }, 'Use the original') : null)),
    t.photo ? [['x', 'Left / right', 50], ['y', 'Up / down', 35]].map(([k, l, d]) => irow(l, bindInput(h('input', { type: 'range', min: 0, max: 100, step: 1 }), () => t.photo[k] ?? d, v => { t.photo[k] = v; tplBuild(s); }))) : null));
  const others = (curPres()?.slides || []).filter(x => x.tpl && x !== s), layout = h('select', {}, Object.entries(TEMPLATES).map(([k, d]) => h('option', { value: k, selected: k === t.id }, d.name)));
  layout.onchange = () => { tplLayout(s, layout.value); apply(); };
  out.push(sec('Design',
    irow('Layout', layout),
    t.id === 'quote' ? h('div', { class: 'hint-text' }, 'The quote slide is always navy, to match its photo.') : tplSwatches(t.set, k => { t.set = k; apply(); }),
    tplMark(t) ? null : irow('Branding', tplBranding(t.clean, v => { t.clean = v; apply(); })),
    t.clean && !tplMark(t) ? null : irow('Wordmark', centreSelect(t.centre, v => { t.centre = v; apply(); })),
    others.length ? h('button', { class: 'small-btn tpl-all', title: 'Gives every template slide in this presentation the same colour, branding and wordmark', onclick: () => {
      for (const x of others) { Object.assign(x.tpl, { set: t.set, centre: t.centre, clean: t.clean }); tplBuild(x); }
      edCommit(); toast(`Updated ${plural(others.length, 'other slide')}`);
    } }, `Use this design on ${plural(others.length, 'other slide')}`) : null));
  return out;
}
// Changing the layout keeps the words that were typed and fills the rest with the new layout's example words.
function tplLayout(s, id) {
  const t = s.tpl, was = TEMPLATES[t.id], def = TEMPLATES[id], v = clone(def.v);
  for (const k of Object.keys(v)) if (k !== 'items' && t.v[k] != null && t.v[k] !== was.v[k]) v[k] = t.v[k];
  if (v.items && t.v.items && JSON.stringify(t.v.items) !== JSON.stringify(was.v.items)) v.items = t.v.items.map(x => ({ ...clone(def.items.blank), ...x }));
  if (s.label === was.name) s.label = def.name;
  t.id = id; t.v = v;
  if (!tplPhoto(t)) delete t.photo;
}
function tplChoosePhoto(s, done) {
  pickFiles('image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp', async ([f]) => {
    if (!f) return;
    if (!isImageFile(f)) return toast('Choose a picture: PNG, JPG or WebP');
    try { s.tpl.photo = { mediaId: await storeBlob(f), name: f.name, x: 50, y: 35 }; done(); } catch (e) { toast('Could not add that photo: ' + e.message); }
  });
}
