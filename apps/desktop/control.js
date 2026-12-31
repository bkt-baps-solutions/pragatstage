'use strict';
/* WebPresenter control window: data model, live engine, Show mode, library, playlists, bins. */

// ---------- Defaults ----------
const GROUP_COLORS = [['pre', '#e67e22'], ['verse', '#2f6fdb'], ['chorus', '#d6336c'], ['bridge', '#8e44ad'], ['intro', '#16a085'], ['outro', '#7f8c8d'], ['tag', '#c0392b'], ['ending', '#5d6d7e'], ['interlude', '#27ae60']];
const groupColorFor = n => (GROUP_COLORS.find(([k]) => n.toLowerCase().startsWith(k)) || [0, '#5a6b7d'])[1];
const FONTS = ['Poppins', 'Mukta Vaani', 'Hind Vadodara', 'Noto Sans Gujarati', 'Noto Sans', 'Helvetica Neue', 'Arial', 'Arial Black', 'Montserrat', 'Oswald', 'Bebas Neue', 'Lato', 'Playfair Display', 'Georgia', 'Times New Roman', 'Futura', 'Avenir Next', 'Gill Sans', 'Courier New'];

function baseTheme(over) {
  return { font: 'Helvetica Neue', size: 100, color: '#ffffff', bold: true, italic: false, uppercase: false, align: 'center', valign: 'middle', lineHeight: 1.2, shadow: true, outlineW: 0, outlineC: '#000000', fill: null, fillAlpha: 0.6, box: { x: 140, y: 120, w: 1640, h: 840 }, slideBg: null, ...over };
}
function textElFromTheme(text, th) {
  return { id: uid(), type: 'text', text, ...th.box, font: th.font, size: th.size, weight: th.weight || null, color: th.color, bold: th.bold, italic: th.italic, underline: false, uppercase: th.uppercase, align: th.align, valign: th.valign, lineHeight: th.lineHeight, shadow: th.shadow, outlineW: th.outlineW, outlineC: th.outlineC, fill: th.fill, fillAlpha: th.fillAlpha, opacity: 1, padding: 20, autofit: true, tracking: 0, radius: 0 };
}
// Theme "extras" are background elements (e.g. a bottom gradient) placed behind the text.
const themeExtras = th => (th.extras || []).map(e => ({ ...clone(e), id: uid(), fromTheme: true }));
function newSlide(text, th, groupId = null) {
  return { id: uid(), groupId, label: '', elements: [...themeExtras(th), textElFromTheme(text, th)], bg: th.slideBg || null, notes: '', disabled: false, autoAdvance: 0, mediaCue: null, transition: null };
}
// Lyric alpha: white text in the lower third over a black gradient rising from the bottom.
const ALPHA_THEME = {
  id: 'th-alpha', name: 'Lyric Alpha (Bottom Gradient)',
  ...baseTheme({ font: 'Noto Sans', size: 62, bold: true, lineHeight: 1.2, box: { x: 120, y: 870, w: 1680, h: 170 },
    extras: [{ type: 'shape', x: 0, y: 640, w: 1920, h: 440, fill: '#000000', fillAlpha: 0.85, gradient: true, radius: 0, opacity: 1 }] }),
};
// Kirtan alpha: the Gujarati line on top and its English transliteration beneath, over the bottom gradient.
// Themes with "roles" style each role's text box separately (role is stored on the element).
const KIRTAN_THEME = {
  id: 'th-kirtan', name: 'Kirtan Alpha (Gujarati + English)',
  ...baseTheme({ font: 'Mukta Vaani', weight: 600, size: 68, lineHeight: 1.25, valign: 'bottom', box: { x: 100, y: 794, w: 1720, h: 160 },
    extras: [{ type: 'shape', x: 0, y: 560, w: 1920, h: 520, fill: '#000000', fillAlpha: 0.9, gradient: true, radius: 0, opacity: 1 }] }),
  roles: {
    gu: { font: 'Mukta Vaani', weight: 600, size: 68, lineHeight: 1.25, valign: 'bottom', box: { x: 100, y: 794, w: 1720, h: 160 } },
    en: { font: 'Poppins', weight: 300, size: 44, lineHeight: 1.25, valign: 'top', bold: false, box: { x: 100, y: 932, w: 1720, h: 118 } },
  },
};
// A text element for one role of a theme; themes without that role stack the roles inside their single box.
function roleEl(text, th, role) {
  const r = th.roles?.[role];
  if (r) return { ...textElFromTheme(text, { ...th, ...r, box: r.box }), role };
  const b = th.box, top = (role !== 'en') !== !!data.settings.lipiTop;
  const box = top ? { x: b.x, y: b.y, w: b.w, h: Math.round(b.h * 0.6) } : { x: b.x, y: b.y + Math.round(b.h * 0.6), w: b.w, h: Math.round(b.h * 0.4) };
  return { ...textElFromTheme(text, { ...th, box, valign: top ? 'bottom' : 'top', ...(top ? {} : { size: Math.round(th.size * 0.62), weight: 300, bold: false }) }), role };
}
function parseLyrics(text) {
  const out = []; let cur = null, buf = [];
  const flush = () => { if (buf.length) { out.push({ group: cur, text: buf.join('\n') }); buf = []; } };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const m = line.match(/^\[(.+)\]$/) || line.match(/^((?:verse|chorus|bridge|pre-chorus|prechorus|intro|outro|tag|ending|interlude)\s*\d*)\s*:?$/i);
    if (m) { flush(); cur = m[1].trim(); continue; }
    if (!line) { flush(); continue; }
    buf.push(line);
  }
  flush();
  return out;
}
function buildSlides(text, th, groups, baseSlides = []) {
  const parsed = parseLyrics(text);
  const slides = parsed.map((s, i) => {
    let gid = null;
    if (s.group) {
      let g = groups.find(x => x.name.toLowerCase() === s.group.toLowerCase());
      if (!g) { g = { id: uid(), name: s.group, color: groupColorFor(s.group), hotkey: s.group[0].toLowerCase() }; groups.push(g); }
      gid = g.id;
    }
    const base = baseSlides[i] || baseSlides[baseSlides.length - 1];
    if (base) {
      const ns = clone(base); ns.id = base === baseSlides[i] ? base.id : uid(); ns.groupId = gid;
      ns.elements.forEach(e => (e.id = e.id || uid()));
      const t = ns.elements.find(e => e.type === 'text');
      if (t) ns.elements.filter(e => e === t || (t.splitOf && e.splitOf === t.splitOf)).forEach(e => (e.text = s.text)); else ns.elements.push(textElFromTheme(s.text, th));
      if (base !== baseSlides[i]) { ns.label = ''; ns.notes = ''; ns.mediaCue = null; ns.disabled = false; ns.builds = []; ns.elements.forEach(e => (e.id = uid())); }
      return ns;
    }
    return newSlide(s.text, th, gid);
  });
  return slides.length ? slides : [newSlide('', th)];
}
function makePres(name, text, th, category = 'Songs') {
  const groups = [];
  const slides = buildSlides(text, th, groups);
  return { id: uid(), name, category, groups, slides, arrangements: [], activeArr: null, loop: false, themeId: th.id };
}

function defaultData() {
  const themes = [
    { id: 'th-white', name: 'Classic White', ...baseTheme() },
    { id: 'th-lower', name: 'Lower Third', ...baseTheme({ font: 'Montserrat', size: 62, fill: '#000000', fillAlpha: 0.6, box: { x: 0, y: 790, w: 1920, h: 250 }, shadow: false }) },
    { id: 'th-caps', name: 'Bold Caps', ...baseTheme({ font: 'Oswald', size: 124, uppercase: true, lineHeight: 1.1 }) },
    { id: 'th-serif', name: 'Serif Gold', ...baseTheme({ font: 'Playfair Display', size: 96, color: '#f3d27a', italic: true, bold: false }) },
    { id: 'th-left', name: 'Clean Left', ...baseTheme({ font: 'Lato', size: 84, align: 'left', valign: 'bottom', box: { x: 140, y: 480, w: 1640, h: 480 } }) },
    { id: 'th-black', name: 'Black on White', ...baseTheme({ color: '#111111', shadow: false, slideBg: '#ffffff' }) },
    clone(ALPHA_THEME),
  ];
  const media = [{ id: 'm-black', name: 'Black', type: 'color', css: '#000' }];
  const presentations = {};
  return {
    version: 1, themes, presentations, media, audio: [],
    playlists: [{ id: uid(), name: 'Programme', items: [
      { id: uid(), type: 'header', name: 'Before the Programme' },
      { id: uid(), type: 'header', name: 'Kirtans' },
    ] }],
    props: [
      { id: uid(), name: 'Corner Logo', elements: [
        { id: uid(), type: 'shape', x: 1620, y: 40, w: 260, h: 84, fill: '#000000', fillAlpha: 0.5, radius: 14 },
        { ...textElFromTheme('YOUR LOGO', baseTheme({ font: 'Montserrat', size: 30, shadow: false })), x: 1620, y: 40, w: 260, h: 84, padding: 6, autofit: true } ] },
      { id: uid(), name: 'Speaker’s Name', kind: 'l3', l3: { name: 'Speaker Name', title: 'Title', hold: 4, w: 820, accent: '#ffffff' }, elements: [] },
      { id: uid(), name: 'Corner Countdown', elements: [
        { ...textElFromTheme('{timer1}', baseTheme({ font: 'Oswald', size: 80 })), x: 1480, y: 900, w: 400, h: 140 } ] },
    ],
    messages: [
      { id: uid(), name: 'Parent Pager', text: 'Parent of child #{Number}, please come to the front desk' },
      { id: uid(), name: 'Countdown', text: 'Starting in {timer1}' },
      { id: uid(), name: 'Wi-Fi', text: 'Guest Wi-Fi: Network Name' },
    ],
    timers: [
      { id: uid(), name: 'Countdown', type: 'countdown', duration: 300, target: '10:00', running: false, startedAt: 0, elapsed: 0, overrun: true },
      { id: uid(), name: 'Talk', type: 'countup', duration: 0, target: '10:00', running: false, startedAt: 0, elapsed: 0 },
      { id: uid(), name: 'Programme Start', type: 'totime', duration: 0, target: '10:00', running: false, startedAt: 0, elapsed: 0 },
    ],
    settings: { transition: 'dissolve', transDur: 0.7, stageLayout: 'current-next', stageTimer: null, defaultTheme: 'th-white', audioContinue: false, volume: 0.9 },
  };
}

// ---------- State, persistence, undo ----------
const STORE_KEY = 'webpresenter.v1';
let data;
let lastJSON = '';
const undoStack = [], redoStack = [];
let ui = { mode: 'show', presId: null, plId: null, plIdx: null, plOpen: {}, selSlide: 0, selEl: null, binTab: 'media', zoom: innerWidth < 1400 ? 170 : 210, filter: '' };
let live = { propStarts: {}, presId: null, seq: -1, slideId: null, slideOn: false, build: 0, plId: null, plIdx: null, mediaId: null, mediaStart: 0, props: [], message: null, audioId: null, stageMsg: '', stageMsgOn: false, stamp: 0, logo: false, mediaTake: 0, mediaPaused: false, mediaPausedPos: 0, overlayId: null, overlayStart: 0, overlayTake: 0 };
let autoTimer = null;
let preview, nextHost, stagePrev;
const audio = new Audio();

const desktop = !!window.lumen?.desktop;
async function loadData() {
  let j = null;
  if (desktop) j = await lumen.loadLibrary().catch(() => null);
  j ||= localStorage.getItem(STORE_KEY); // first run of the desktop library: carry over what the browser had
  try { data = j ? JSON.parse(j) : defaultData(); } catch { data = defaultData(); }
  // The first launch of this version tidies older libraries (see migrate), so keep the untouched copy as a backup.
  if (desktop && j && !data.noBible) await lumen.saveBackup(j).catch(() => {});
  migrate();
  lastJSON = JSON.stringify(data);
  tokenTimers = () => data.timers;
}
// Kirtan alphas: Gujarati or the English transliteration (lipi) on top. The top line is always the big bold one and
// the bottom line the thin one, so switching swaps the two lines' places and styles (each keeps its own font) in the
// kirtan theme and every kirtan slide.
function setLipiTop(on) {
  if (!!data.settings.lipiTop === on) return;
  data.settings.lipiTop = on;
  const K = ['valign', 'size', 'weight', 'bold', 'lineHeight'], swap = (a, b, keys) => keys.forEach(k => { [a[k], b[k]] = [b[k], a[k]]; });
  for (const t of data.themes) if (t.roles?.gu && t.roles?.en) { swap(t.roles.gu, t.roles.en, K); swap(t.roles.gu.box, t.roles.en.box, ['y', 'h']); }
  for (const p of Object.values(data.presentations)) for (const sl of p.slides) {
    const gu = sl.elements.filter(e => e.role === 'gu'), en = sl.elements.filter(e => e.role === 'en');
    if (gu.length === 1 && en.length === 1) swap(gu[0], en[0], [...K, 'y', 'h']);
  }
  commit(); renderAll(); broadcast();
}
// Bring libraries saved by older versions up to date.
function migrate() {
  for (const t of [ALPHA_THEME, KIRTAN_THEME]) if (!data.themes.some(x => x.id === t.id)) data.themes.push(clone(t));
  // Kirtan alphas: the Gujarati line moved 24 px lower (closer to the English). Existing kirtan slides and the saved
  // theme follow, unless their Gujarati box was moved by hand.
  if (!data.settings.kirtanGuLower) {
    const kt = data.themes.find(x => x.id === 'th-kirtan');
    if (kt?.roles?.gu?.box?.y === 770) kt.roles.gu.box.y = 794;
    if (kt?.box?.y === 770) kt.box.y = 794;
    for (const p of Object.values(data.presentations)) for (const s of p.slides) for (const e of s.elements) if (e.role === 'gu' && e.y === 770 && e.h === 160) e.y = 794;
    data.settings.kirtanGuLower = true;
  }
  delete data.settings.stingers; delete data.settings.stingerId; // stingers were removed
  data.settings.output ||= { w: 1920, h: 1080 };
  if (!data.l3v1) {
    for (const pr of data.props) {
      const t = pr.elements?.find(e => e.type === 'text');
      if (pr.kind || pr.name !== 'Speaker Lower Third' || !t || pr.elements.length !== 3) continue;
      const [nm, ...rest] = String(t.text || '').split('\n');
      pr.kind = 'l3'; pr.l3 = { name: nm || 'Speaker Name', title: rest.join(' ') || 'Title', hold: 4, w: 820, accent: '#ffffff' }; pr.elements = [];
    }
    data.l3v1 = true;
  }
  if (!data.noBible) {
    const SAMPLE = /^(Amazing Grace|Holy, Holy, Holy|Doxology)$/, BIBLE = /\((KJV|WEB|ASV|BBE|YLT|DARBY)\)$/i;
    const gone = new Set(Object.values(data.presentations).filter(p => p.category === 'Bible' || BIBLE.test(p.name) || SAMPLE.test(p.name)).map(p => p.id));
    gone.forEach(id => delete data.presentations[id]);
    for (const pl of data.playlists) {
      pl.items = pl.items.filter(i => !gone.has(i.presId));
      if (pl.name === 'Sunday Service') pl.name = 'Programme';
      pl.items.forEach(i => { if (i.type === 'header' && i.name === 'Worship') i.name = 'Kirtans'; if (i.type === 'header' && i.name === 'Pre-Service') i.name = 'Before the Programme'; });
    }
    const fix = { 'GRACE CHURCH': 'YOUR LOGO', 'Speaker Name\nSenior Pastor': 'Speaker Name\nTitle' };
    data.props.forEach(pr => pr.elements.forEach(e => { if (fix[e.text]) e.text = fix[e.text]; }));
    data.messages.forEach(m => { m.text = m.text.replace('come to the nursery', 'come to the front desk').replace('GraceGuest', 'Network Name').replace(/^Service begins in/, 'Starting in'); if (m.name === 'Service Countdown') m.name = 'Countdown'; });
    data.timers.forEach(t => { if (t.name === 'Sermon') t.name = 'Talk'; if (t.name === 'Service Start') t.name = 'Programme Start'; });
    data.noBible = true;
  }
  if (!data.propNames2) {
    const ren = { 'Logo Bug': 'Corner Logo', 'Speaker Lower Third': 'Speaker’s Name' };
    data.props.forEach(pr => { if (ren[pr.name]) pr.name = ren[pr.name]; });
    data.propNames2 = true;
  }
  data.kirtanRecent ||= [];
  // The old auto-added dhun pack is gone: kirtans and dhuns are now searched for (Find Kirtan) and added on demand.
  if (data.packs) {
    const packIds = new Set(Object.values(data.presentations).filter(p => p.pack).map(p => p.id));
    for (const id of packIds) delete data.presentations[id];
    data.playlists = data.playlists.filter(pl => !pl.pack);
    data.playlists.forEach(pl => (pl.items = pl.items.filter(i => !packIds.has(i.presId))));
    delete data.packs;
  }
  try { localStorage.setItem(OUT_KEY, JSON.stringify(data.settings.output)); } catch {}
}

let saveT;
let dirtySinceBackup = false;
function save() {
  dirtySinceBackup = true;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    const text = JSON.stringify(data);
    if (desktop) lumen.saveLibrary(text).catch(e => toast('Could not save the library: ' + e.message));
    else try { localStorage.setItem(STORE_KEY, text); } catch (e) { toast('Could not save: ' + e.message); }
  }, 200);
}
function saveNow() {
  clearTimeout(saveT);
  const text = JSON.stringify(data);
  if (desktop) lumen.saveLibrarySync(text); else try { localStorage.setItem(STORE_KEY, text); } catch {}
}
function commit() {
  const now = JSON.stringify(data);
  syncLive();
  if (now !== lastJSON) { undoStack.push(lastJSON); if (undoStack.length > 150) undoStack.shift(); redoStack.length = 0; lastJSON = now; }
  save();
  if (typeof sendRemoteState === 'function') sendRemoteState(); // phones and presenter links show the change too
}
function undo() { if (!undoStack.length) return toast('Nothing to undo'); redoStack.push(lastJSON); lastJSON = undoStack.pop(); data = JSON.parse(lastJSON); afterHistory(); }
function redo() { if (!redoStack.length) return toast('Nothing to redo'); undoStack.push(lastJSON); lastJSON = redoStack.pop(); data = JSON.parse(lastJSON); afterHistory(); }
function afterHistory() {
  if (ui.presId && !data.presentations[ui.presId]) ui.presId = null;
  syncLive(); save(); renderAll(); broadcast();
}

// ---------- Helpers ----------
const curPres = () => data.presentations[ui.presId] || null;
const groupOf = (p, gid) => p?.groups.find(g => g.id === gid) || null;
const themeById = id => data.themes.find(t => t.id === id) || data.themes[0];
function seqOf(p) {
  const arr = p.arrangements.find(a => a.id === p.activeArr);
  if (!arr) return p.slides.map((s, i) => i);
  const out = [];
  for (const gid of arr.order) p.slides.forEach((s, i) => { if (s.groupId === gid) out.push(i); });
  return out;
}
function toast(msg, { action, onClick } = {}) {
  const t = h('div', { class: 'toast' }, msg, action ? h('button', { class: 'small-btn', onclick: () => { t.remove(); onClick(); } }, action) : null);
  document.body.append(t);
  setTimeout(() => t.remove(), action ? 6000 : 2600);
}
const inField = e => e.target.closest('input, textarea, select, [contenteditable=true]');

// ---------- Live engine ----------
function liveSlide() {
  const p = data.presentations[live.presId];
  if (!p) return null;
  return p.slides.find(s => s.id === live.slideId) || null;
}
function nextSeqIndex(p, from, dir) {
  const seq = seqOf(p);
  for (let i = from + dir; i >= 0 && i < seq.length; i += dir) if (!p.slides[seq[i]].disabled) return i;
  return -1;
}
// Slides were added, removed or moved: find the live slide's new place, so Next carries on from it and never skips one.
function syncLive() {
  const p = data.presentations[live.presId]; if (!p) return;
  const seq = seqOf(p), isLive = i => p.slides[seq[i]]?.id === live.slideId;
  if (isLive(live.seq)) return;
  let best = -1;
  seq.forEach((_, i) => { if (isLive(i) && (best < 0 || Math.abs(i - live.seq) < Math.abs(best - live.seq))) best = i; });
  if (best >= 0) live.seq = best;
}
// A different presentation is open in Show, so Next starts that one.
const browsing = () => ui.mode === 'show' && !!ui.presId && ui.presId !== live.presId && !!curPres();
function armAuto(s) { clearTimeout(autoTimer); if (s?.autoAdvance > 0) autoTimer = setTimeout(() => { if (liveSlide()?.autoAdvance > 0) next({ direct: true, stay: true }); }, s.autoAdvance * 1000); } // still on when it's time, so Undo stops it too

// ---------- Preview, then Take ----------
// With "Preview first" on, clicks and arrow keys only cue a slide (or media) in the Preview monitor;
// Take (Space / Enter / the Take button) sends it live and cues the slide after it.
let cuePreview = null;
const previewOn = () => !!data.settings.previewMode;
function setCue(presId, seq) { ui.cue = { presId, seq }; ui.cueMedia = null; renderCue(); }
function moveCue(dir) {
  const p = curPres(); if (!p) return;
  const base = ui.cue?.presId === p.id ? ui.cue.seq : live.presId === p.id ? live.seq : (dir > 0 ? -1 : seqOf(p).length);
  let i = nextSeqIndex(p, base, dir);
  if (i < 0 && p.loop) i = nextSeqIndex(p, dir > 0 ? -1 : seqOf(p).length, dir);
  if (i >= 0) setCue(p.id, i);
}
function take() {
  if (ui.cueMedia) { setMedia(ui.cueMedia); ui.cueMedia = null; }
  const c = ui.cue, p = c && data.presentations[c.presId];
  if (p) {
    goLive(p.id, c.seq, p.id === ui.presId ? {} : { plId: null, plIdx: null });
    let i = nextSeqIndex(p, c.seq, 1);
    if (i < 0 && p.loop) i = nextSeqIndex(p, -1, 1);
    ui.cue = i >= 0 ? { presId: p.id, seq: i } : null;
  }
  renderCue();
}
// Media clicked in the bin: cued in Preview mode, otherwise straight to the output.
function armOrSetMedia(id) {
  // Overlays (alpha videos) play on top of whatever is in the background, so they go straight to air.
  if (data.media.find(m => m.id === id)?.overlay) return toggleOverlay(id);
  if (previewOn()) { ui.cueMedia = id; renderCue(); } else setMedia(id);
}
function toggleOverlay(id, doBroadcast = true) {
  if (live.overlayId === id) live.overlayId = null;
  else { live.overlayId = id; live.overlayStart = Date.now(); live.overlayTake++; live.logo = false; endCommence(); if (timerMode() === 'full') hideTimer(); live.lastTrigger = { kind: 'media', id }; }
  if (doBroadcast) broadcast();
}
function renderCue() {
  const wrap = $('#cue-wrap'); if (!wrap) return;
  wrap.hidden = !previewOn();
  $('#pv-mode').checked = previewOn();
  $$('.tile.cued').forEach(t => t.classList.remove('cued'));
  if (!previewOn()) return;
  const p = data.presentations[ui.cue?.presId], s = p && p.slides[seqOf(p)[ui.cue.seq]];
  if (s && ui.cue.presId === ui.presId) $(`.tile[data-sid="${s.id}"]`)?.classList.add('cued');
  cuePreview ||= new Output($('#cue-preview'), { muted: true });
  const mId = ui.cueMedia || s?.mediaCue || live.mediaId, m = data.media.find(x => x.id === mId);
  cuePreview.update({ slide: s || null, slideKey: s ? s.id + ':' + ui.cue.seq : '', media: m || null, mediaStart: m?.id === live.mediaId ? live.mediaStart : Date.now(), mediaTake: m?.id === live.mediaId ? live.mediaTake : 'cue',
    props: [], timers: data.timers, transition: { type: 'cut', dur: 0 } });
  $('#cue-label').textContent = s ? `${p.name}, ${ui.cue.seq + 1} of ${seqOf(p).length}` : ui.cueMedia ? (m?.name || '') : 'Nothing cued';
}
function goLive(presId, seqIdx, { plId = ui.plId, plIdx = ui.plIdx, build = 0 } = {}) {
  const p = data.presentations[presId];
  if (!p) return;
  const seq = seqOf(p);
  if (seqIdx < 0 || seqIdx >= seq.length) return;
  const s = p.slides[seq[seqIdx]];
  live.presId = presId; live.seq = seqIdx; live.slideId = s.id; live.slideOn = true; live.stamp++; live.logo = false; endCommence(); if (timerMode() === 'full') hideTimer();
  live.build = build === 'end' ? buildSteps(s) : build;
  if (presId === ui.presId) { live.plId = plId; live.plIdx = plIdx; }
  if (s.mediaCue && s.mediaCue !== live.mediaId) setMedia(s.mediaCue, false);
  live.lastTrigger = { kind: 'slide' };
  armAuto(s);
  broadcast();
}
// `stay`: keep to the live presentation even if another one is open. In Edit and Reflow it always does.
function next({ direct = false, stay = false } = {}) {
  if (previewOn() && !direct) return moveCue(1);
  // Cue To: the live item says what comes next (a slide's builds play first).
  const ls0 = liveSlide();
  if (!(ls0 && live.slideOn && live.build < buildSteps(ls0) && (!live.lastTrigger || live.lastTrigger.kind === 'slide'))) { const cue = activeCue(); if (cue) return runCue(cue); }
  const p = data.presentations[live.presId];
  if (!p) { const cp = curPres(); if (cp) { const i = nextSeqIndex(cp, -1, 1); if (i >= 0) goLive(cp.id, i); } return; }
  // If the operator opened a different presentation, start it.
  if (!stay && browsing()) { const i = nextSeqIndex(curPres(), -1, 1); if (i >= 0) return goLive(ui.presId, i); }
  // Play the live slide's remaining builds before moving on, one click at a time.
  const ls = liveSlide();
  if (ls && live.slideOn && live.build < buildSteps(ls)) { live.build++; armAuto(ls); broadcast(); return; }
  const i = nextSeqIndex(p, live.seq, 1);
  if (i >= 0) return goLive(p.id, i);
  if (p.loop) { const f = nextSeqIndex(p, -1, 1); if (f >= 0) return goLive(p.id, f); }
  // The presentation has ended: its playlist item's Cue To, if it has one.
  const pc = playlistItemCue(); if (pc) return runCue(pc);
  const pl = data.playlists.find(x => x.id === live.plId);
  if (pl && live.plIdx != null) {
    for (let k = live.plIdx + 1; k < pl.items.length; k++) {
      const it = pl.items[k];
      if (it.type === 'pres' && data.presentations[it.presId]) {
        openPres(it.presId, pl.id, k);
        const f = nextSeqIndex(data.presentations[it.presId], -1, 1);
        if (f >= 0) goLive(it.presId, f, { plId: pl.id, plIdx: k });
        return;
      }
    }
  }
}
// What the next press will put on screen, worked out in the same order as next().
function comingNext() {
  const first = (p, more) => { const i = p ? nextSeqIndex(p, -1, 1) : -1; return i < 0 ? null : { slide: slideAtStep(p.slides[seqOf(p)[i]], 0), label: 'Starts ' + p.name, starts: p.name, ...more }; };
  const p = data.presentations[live.presId], s = liveSlide(), none = { slide: null, label: '' };
  const steps = s ? buildSteps(s) : 0, building = !!s && live.slideOn && live.build < steps;
  const cue = building && (!live.lastTrigger || live.lastTrigger.kind === 'slide') ? null : activeCue();
  const viaCue = c => {
    const cp = data.presentations[c.presId], k = c.kind === 'slide' ? c.seq : c.kind === 'pres' && cp ? nextSeqIndex(cp, -1, 1) : -1;
    return { slide: cp && k >= 0 ? slideAtStep(cp.slides[seqOf(cp)[k]], 0) : null, label: 'Cue: ' + cueLabel(c), cue: cueLabel(c) };
  };
  if (cue) return viaCue(cue);
  if (!p) return first(curPres(), { starts: null, idle: true }) || none;
  const other = !previewOn() && browsing() && first(curPres()); if (other) return other;
  // Animations still to come on this slide: Next plays the next one, so that's what the preview shows.
  if (building && !s.html) return { slide: slideAtStep(s, live.build + 1), label: `Animation ${live.build + 1} of ${steps}`, anim: true };
  let i = nextSeqIndex(p, live.seq, 1); if (i < 0 && p.loop) i = nextSeqIndex(p, -1, 1);
  if (i >= 0) { const n = p.slides[seqOf(p)[i]]; return { slide: slideAtStep(n, 0), label: groupOf(p, n.groupId)?.name || '' }; }
  const pc = playlistItemCue(); if (pc) return viaCue(pc);
  const pl = data.playlists.find(x => x.id === live.plId);
  const it = pl && live.plIdx != null && pl.items.find((x, k) => k > live.plIdx && x.type === 'pres' && data.presentations[x.presId]);
  return (it && first(data.presentations[it.presId])) || none;
}
function prev() {
  if (previewOn()) return moveCue(-1);
  const p = data.presentations[live.presId];
  if (!p) return;
  if (live.slideOn && live.build > 0) { live.build--; armAuto(liveSlide()); broadcast(); return; }
  const i = nextSeqIndex(p, liveSlide() ? live.seq : live.seq + 1, -1); // the live slide was deleted: the one before the gap
  if (i >= 0) return goLive(p.id, i, { build: 'end' });
  if (p.loop) { const l = nextSeqIndex(p, seqOf(p).length, -1); if (l >= 0) goLive(p.id, l, { build: 'end' }); }
}
function setMedia(id, doBroadcast = true) {
  live.mediaId = id; live.mediaStart = Date.now(); live.mediaTake++; live.mediaPaused = false; live.logo = false; endCommence(); if (timerMode() === 'full') hideTimer();
  live.lastTrigger = { kind: 'media', id };
  if (doBroadcast) broadcast();
}
function clearLayer(l) {
  if (l === 'slide') { live.slideOn = false; clearTimeout(autoTimer); }
  if (l === 'media') { live.mediaId = null; live.overlayId = null; }
  if (l === 'overlay') live.overlayId = null;
  if (l === 'props') live.props = [];
  if (l === 'messages') live.message = null;
  if (l === 'audio') { if (live.audioId) stopAudio(); renderTransport(); if (live.soundTest) soundTest(false); }
  if (l === 'logo') live.logo = false;
  if (l === 'commence') endCommence();
  if (l === 'announce') hideAnnounce();
  if (l === 'timer') hideTimer();
  if (l === 'all') ['slide', 'media', 'props', 'messages', 'audio', 'logo', 'commence', 'announce', 'timer'].forEach(clearLayer);
  broadcast();
}
// ---------- Audio: in/out points and fades ----------
// Fades run on a timer (not animation frames) so they finish even while the window is hidden.
let fadeTimer = 0, fadingOut = false;
const fadeIn = a => +(a?.fadeIn ?? data.settings.audioFadeIn ?? 0.5);
const fadeOut = a => +(a?.fadeOut ?? data.settings.audioFadeOut ?? 2);
const vol = () => data.settings.volume ?? 0.9;
function fadeTo(target, secs, then) {
  clearInterval(fadeTimer);
  const from = audio.volume, t0 = Date.now();
  if (!(secs > 0)) { audio.volume = clamp(target, 0, 1); then?.(); return; }
  fadeTimer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / (secs * 1000));
    audio.volume = clamp(from + (target - from) * k, 0, 1);
    if (k >= 1) { clearInterval(fadeTimer); then?.(); }
  }, 30);
}
function playAudioEl(a) {
  fadingOut = false;
  audio.volume = fadeIn(a) > 0 ? 0 : vol();
  audio.play().then(() => fadeTo(vol(), fadeIn(a))).catch(() => {});
}
async function playAudio(id) {
  const a = data.audio.find(x => x.id === id);
  const u = await mediaSrc(a || { id });
  if (!u) return toast('Audio file is missing');
  clearInterval(fadeTimer);
  audio.src = u;
  live.audioId = id;
  live.lastTrigger = { kind: 'audio', id };
  const [inPt] = trimOf(a);
  audio.addEventListener('loadedmetadata', () => { if (inPt) audio.currentTime = inPt; playAudioEl(a); }, { once: true });
  renderTransport(); broadcast();
}
function stopAudio({ fade = true } = {}) {
  const a = data.audio.find(x => x.id === live.audioId), secs = fade && !audio.paused ? fadeOut(a) : 0;
  live.audioId = null;
  fadingOut = true;
  fadeTo(0, secs, () => { audio.pause(); fadingOut = false; renderTransport(); broadcast(); });
}
function audioFinished() {
  const i = data.audio.findIndex(a => a.id === live.audioId);
  // Loop: straight back to the in point, without fading.
  const cur = data.audio[i];
  // Cue To: a track with a cue plays once, then goes to it by itself.
  if (cur && cueValid(cur.cueTo)) { audio.pause(); live.audioId = null; renderTransport(); runCue(cur.cueTo); broadcast(); return; }
  if (cur?.loop) { audio.currentTime = trimOf(cur)[0] || 0; audio.play().catch(() => {}); return; }
  if (data.settings.audioContinue && i >= 0 && i < data.audio.length - 1) playAudio(data.audio[i + 1].id);
  else { audio.pause(); live.audioId = null; renderTransport(); broadcast(); }
}
audio.addEventListener('ended', audioFinished);
// Out point and automatic fade-out before it.
audio.addEventListener('timeupdate', () => {
  const a = data.audio.find(x => x.id === live.audioId);
  if (!a || audio.paused) return;
  const [, outPt] = trimOf(a), end = outPt ?? audio.duration;
  if (!isFinite(end)) return;
  if ((!a.loop || a.cueTo) && !fadingOut && fadeOut(a) > 0 && end - audio.currentTime <= fadeOut(a)) { fadingOut = true; fadeTo(0, Math.max(0.1, end - audio.currentTime)); }
  if (a.loop && outPt == null && audio.duration - audio.currentTime < 0.08) { audioFinished(); return; } // loop just before the end, so there's no gap
  if (outPt && audio.currentTime >= outPt) audioFinished();
});
audio.addEventListener('timeupdate', () => updateTransportTime());

function buildPayload() {
  const s = liveSlide();
  const p = data.presentations[live.presId];
  const up = comingNext(), nextS = up.idle ? null : up.slide, nextLabel = up.idle ? '' : up.label;
  const curLabel = (p && s && groupOf(p, s.groupId)?.name) || '';
  return {
    slide: s && live.slideOn ? s : null,
    slideKey: live.slideId + ':' + live.stamp,
    buildStep: live.build,
    media: live.mediaId ? data.media.find(m => m.id === live.mediaId) || null : null,
    mediaStart: live.mediaStart, mediaTake: live.mediaTake, mediaPaused: live.mediaPaused, mediaPausedPos: live.mediaPausedPos,
    overlay: live.overlayId ? data.media.find(m => m.id === live.overlayId) || null : null, overlayStart: live.overlayStart, overlayTake: live.overlayTake,
    // Videos on the live slide — PowerPoint or HTML (Slide Video panel); only valid for the slide they were set on.
    slideVideo: live.slideVideo && live.slideVideo.slideId === live.slideId && live.slideVideo.stamp === live.stamp ? live.slideVideo : null,
    // Laser pointer from a presenter's phone.
    laser: live.laser || null,
    props: live.props.map(id => data.props.find(x => x.id === id)).filter(Boolean).map(pr => (pr.kind === 'l3' ? { ...pr, startedAt: live.propStarts?.[pr.id] || 0 } : pr)),
    message: live.message,
    timers: data.timers, timer: timerPayload(),
    transition: { type: data.settings.transition, dur: data.settings.transDur },
    output: data.settings.output,
    logo: live.logo && data.settings.logo ? data.settings.logo : null,
    commence: live.commence ? commencePayload() : null,
    announce: live.announce ? announcePayload() : null,
    test: live.soundTest ? 'sound' : !!live.testPattern,
    stage: { audience: data.settings.stageAudience !== false, layout: data.settings.stageLayout, timerId: data.settings.stageTimer, msg: live.stageMsgOn ? live.stageMsg : '', next: nextS, nextLabel, curLabel, notes: s?.notes || '', presName: p?.name || '' },
  };
}
let bcPending = false;
function broadcast() {
  if (bcPending) return;
  bcPending = true;
  queueMicrotask(() => {
    bcPending = false;
    const payload = buildPayload();
    preview.update(payload);
    if (stagePrev && stagePrev.c.isConnected) stagePrev.update(payload);
    bc.postMessage({ type: 'state', payload: JSON.parse(JSON.stringify(payload)) });
    renderLiveUI(payload);
    saveSession();
    sendRemoteState();
  });
}

// ---------- Generic UI: modal & context menu ----------
let modalStack = [];
// Escape, and a click outside the window, do what its Cancel, Close or Done button does.
const dismiss = m => (m.buttons.find(b => /^(Cancel|Close|Done|Not now|Later|Skip Setup)$/.test(b.label))?.onClick || m.close)();
function openModal(title, body, buttons = [], { wide = false, cls = '' } = {}) {
  const back = h('div', { class: 'modal-back' });
  const foot = h('div', { class: 'modal-foot' });
  const close = () => { back.remove(); modalStack = modalStack.filter(m => m !== entry); };
  buttons.forEach(b => foot.append(h('button', { class: 'small-btn' + (b.primary ? ' primary' : '') + (b.danger ? ' danger' : ''), onclick: b.onClick }, b.label)));
  back.append(h('div', { class: 'modal' + (wide ? ' wide' : '') + (cls ? ' ' + cls : '') }, h('div', { class: 'modal-head' }, title), h('div', { class: 'modal-body' }, body), buttons.length ? foot : null));
  back.addEventListener('mousedown', e => { if (e.target === back) dismiss(entry); });
  document.body.append(back);
  const entry = { close, buttons };
  modalStack.push(entry);
  return close;
}
// "Are you sure?", for things that would change what people can see. Enter doesn't say yes.
function confirmBox(title, text, okLabel) {
  return new Promise(res => {
    const close = openModal(title, h('p', {}, text), [
      { label: 'Cancel', onClick: () => { close(); res(false); } },
      { label: okLabel, danger: true, onClick: () => { close(); res(true); } },
    ]);
  });
}
function ask(title, fields, okLabel = 'OK') {
  return new Promise(res => {
    const form = h('div', { class: 'form' }); const inputs = {};
    for (const f of fields) {
      let inp;
      if (f.type === 'textarea') { inp = h('textarea', { rows: f.rows || 10, placeholder: f.placeholder || '' }); inp.value = f.value || ''; }
      else if (f.type === 'select') { inp = h('select', {}, f.options.map(o => h('option', { value: o.value, selected: o.value === f.value }, o.label))); }
      else { inp = h('input', { type: f.type || 'text', placeholder: f.placeholder || '' }); inp.value = f.value ?? ''; }
      inputs[f.key] = inp;
      form.append(h('label', { class: 'field' }, h('span', {}, f.label), inp));
    }
    const close = openModal(title, form, [
      { label: 'Cancel', onClick: () => { close(); res(null); } },
      { label: okLabel, primary: true, onClick: () => { const o = {}; for (const k in inputs) o[k] = inputs[k].value; close(); res(o); } },
    ]);
    setTimeout(() => Object.values(inputs)[0]?.focus(), 30);
  });
}
function hideMenu() { $$('body > .ctx').forEach(m => m.remove()); }
// Keep a submenu inside the window: move it up (or to the other side) if it would run off, and scroll a very long one.
function placeSub(row, sm) {
  sm.style.top = sm.style.left = ''; sm.style.maxHeight = innerHeight - 12 + 'px';
  if (!sm.querySelector('.sub')) sm.style.overflowY = 'auto'; // a scrolling menu would cut off its own submenus
  const b = sm.getBoundingClientRect();
  if (b.bottom > innerHeight - 6) sm.style.top = Math.max(6, innerHeight - 6 - b.height) - row.getBoundingClientRect().top + 'px';
  if (b.right > innerWidth - 6) sm.style.left = 2 - b.width + 'px';
}
function showMenu(x, y, items) {
  hideMenu();
  const build = (list, m) => {
    for (const it of list) {
      if (!it) continue;
      if (it === '-') { m.append(h('div', { class: 'ctx-sep' })); continue; }
      const row = h('div', { class: 'ctx-item' + (it.disabled ? ' disabled' : '') + (it.sub ? ' has-sub' : '') },
        h('span', { class: 'ctx-check' }, it.checked ? '✓' : ''),
        it.color ? h('span', { class: 'swatch', style: { background: it.color } }) : null,
        h('span', { class: 'ctx-label' }, it.label), it.sub ? h('span', { class: 'ctx-arrow' }, '›') : null);
      if (it.sub) { const sm = h('div', { class: 'ctx sub' }); build(it.sub, sm); row.append(sm); row.addEventListener('mouseenter', () => placeSub(row, sm)); }
      else if (!it.disabled) row.addEventListener('click', () => { hideMenu(); it.onClick(); });
      m.append(row);
    }
  };
  const m = h('div', { class: 'ctx' }); build(items, m); document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 6) + 'px';
  m.style.top = Math.min(y, innerHeight - r.height - 6) + 'px';
}
document.addEventListener('mousedown', e => { if (!e.target.closest('.ctx')) hideMenu(); });

// ---------- Rendering: top level ----------
function renderAll() {
  $$('#modes button').forEach(b => b.classList.toggle('active', b.dataset.mode === ui.mode));
  renderSidebar(); renderPresBar(); renderCenter(); renderBin(); renderTransport(); renderQuickTimers(); renderMediaTransport();
  broadcast();
}
function renderCenter() {
  $('#bin').classList.toggle('hidden', ui.mode !== 'show');
  if (ui.mode === 'edit') { rememberEditStart(); renderEditor(); return; }
  editStarts.clear();
  if (ui.mode === 'reflow') renderReflow();
  else renderShow();
}
function setMode(m) {
  if (ui.mode === 'reflow' && m !== 'reflow') applyReflow();
  ui.mode = m; ui.selEl = null;
  if (m !== 'edit') ui.editProp = null;
  renderAll();
}
function openPres(id, plId = null, plIdx = null) {
  if (ui.mode === 'reflow') applyReflow();
  ui.presId = id; ui.plId = plId; ui.plIdx = plIdx; ui.selSlide = 0; ui.selEl = null;
  renderSidebar(); renderPresBar(); renderCenter();
  broadcast(); // Next Slide may now be this one's first
}

// ---------- Sidebar ----------
function renderSidebar() {
  const lib = $('#lib-list'); lib.innerHTML = '';
  const list = libList();
  for (const p of list) {
    const row = h('div', { class: 'row' + (ui.presId === p.id && !ui.plId ? ' active' : '') + (isSel('lib', p.id) ? ' sel' : ''), 'data-pid': p.id, draggable: 'true' }, icon('doc'), h('span', { class: 'name' }, p.name), live.presId === p.id ? h('span', { class: 'live-dot' }) : null);
    row.onclick = e => { if (selClick(e, 'lib', p.id, libList().map(x => x.id))) return; openPres(p.id); };
    row.ondragstart = e => e.dataTransfer.setData('text/pres', p.id);
    row.oncontextmenu = e => { e.preventDefault(); const sel = selFor('lib', p.id, Object.values(data.presentations)); sel.length > 1 ? presMultiMenu(e, sel) : presMenu(e, p); };
    lib.append(row);
  }
  if (!list.length) lib.append(h('div', { class: 'row empty-row' }, ui.filter ? 'No matches' : 'No presentations'));

  const pll = $('#pl-list'); pll.innerHTML = '';
  for (const pl of data.playlists) {
    const open = ui.plOpen[pl.id] !== false;
    const row = h('div', { class: 'row' }, h('span', { class: 'caret' + (open ? ' open' : '') }, icon('next')), h('span', { class: 'name' }, pl.name), h('span', { class: 'count' }, String(pl.items.filter(i => i.type !== 'header').length)));
    row.onclick = () => { ui.plOpen[pl.id] = !open; renderSidebar(); };
    row.oncontextmenu = e => { e.preventDefault(); playlistMenu(e, pl); };
    dropTarget(row, e => {
      const pid = e.dataTransfer.getData('text/pres');
      if (pid) { pl.items.push({ id: uid(), type: 'pres', presId: pid }); commit(); renderSidebar(); }
    });
    pll.append(row);
    if (!open) continue;
    pl.items.forEach((it, idx) => {
      let r;
      if (it.type === 'header') r = h('div', { class: 'row indent header-item' }, h('span', { class: 'name' }, it.name));
      else if (it.type === 'media') { const m = data.media.find(x => x.id === it.mediaId); r = h('div', { class: 'row indent' + (live.mediaId === it.mediaId ? ' active' : '') }, icon('media'), h('span', { class: 'name' }, m?.name || 'Missing media'), it.cueTo ? cueTag(it.cueTo, 18) : null); r.onclick = () => m && setMedia(m.id); }
      else {
        const p = data.presentations[it.presId];
        r = h('div', { class: 'row indent' + (ui.plId === pl.id && ui.plIdx === idx ? ' active' : '') }, icon('doc'), h('span', { class: 'name' }, p ? p.name : 'Missing presentation'), it.cueTo ? cueTag(it.cueTo, 18) : null, p && live.presId === p.id && live.plIdx === idx ? h('span', { class: 'live-dot' }) : null);
        r.onclick = () => p && openPres(p.id, pl.id, idx);
      }
      r.draggable = true;
      r.ondragstart = e => e.dataTransfer.setData('text/plitem', pl.id + ':' + idx);
      r.oncontextmenu = e => { e.preventDefault(); showMenu(e.clientX, e.clientY, [
        it.type === 'header' ? { label: 'Rename Header…', onClick: async () => { const v = await ask('Rename Header', [{ key: 'n', label: 'Name', value: it.name }]); if (v) { it.name = v.n; commit(); renderSidebar(); } } } : null,
        it.type !== 'header' ? cueMenuItem(it, plItemName(it)) : null,
        { label: 'Remove from Playlist', onClick: () => { pl.items.splice(idx, 1); if (ui.plId === pl.id) ui.plIdx = null; commit(); renderSidebar(); } },
      ]); };
      dropTarget(r, e => {
        const pid = e.dataTransfer.getData('text/pres');
        const pli = e.dataTransfer.getData('text/plitem');
        const mid = e.dataTransfer.getData('text/media');
        if (pid) pl.items.splice(idx, 0, { id: uid(), type: 'pres', presId: pid });
        else if (mid) pl.items.splice(idx, 0, { id: uid(), type: 'media', mediaId: mid });
        else if (pli) {
          const [fromPl, fromIdx] = pli.split(':'); const src = data.playlists.find(x => x.id === fromPl);
          if (!src) return;
          const [moved] = src.items.splice(+fromIdx, 1);
          const to = src === pl && +fromIdx < idx ? idx - 1 : idx;
          pl.items.splice(to, 0, moved);
        } else return;
        ui.plIdx = null; commit(); renderSidebar();
      }, 'drop-before');
      pll.append(r);
    });
  }
}
function dropTarget(node, onDrop, cls = 'drop-target') {
  node.addEventListener('dragover', e => { e.preventDefault(); node.classList.add(cls); });
  node.addEventListener('dragleave', () => node.classList.remove(cls));
  node.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); node.classList.remove(cls); onDrop(e); });
}
function presMenu(e, p) {
  showMenu(e.clientX, e.clientY, [
    { label: 'Rename…', onClick: async () => { const v = await ask('Rename Presentation', [{ key: 'n', label: 'Name', value: p.name }]); if (v?.n) { p.name = v.n; commit(); renderAll(); } } },
    { label: 'Duplicate', onClick: () => { const c = clone(p); c.id = uid(); c.name += ' copy'; c.slides.forEach(s => (s.id = uid())); data.presentations[c.id] = c; commit(); renderSidebar(); } },
    p.source?.path ? { label: 'Refresh from PowerPoint', onClick: () => refreshFromPowerPoint(p) } : null,
    { label: 'Add to Playlist', sub: data.playlists.length ? data.playlists.map(pl => ({ label: pl.name, onClick: () => { pl.items.push({ id: uid(), type: 'pres', presId: p.id }); commit(); renderSidebar(); } })) : [{ label: 'No playlists', disabled: true }] },
    { label: 'Apply Theme', sub: data.themes.map(t => ({ label: t.name, onClick: () => { applyTheme(p, t); } })) },
    p.htmlDeck ? { label: 'Reload HTML Slides', onClick: () => importHtmlDeck(p.htmlDeck.src, p).catch(err => toast('Could not reload: ' + err.message + '. Is the file still at ' + p.htmlDeck.src + '?')) } : null,
    p.htmlDeck ? { label: 'Reload HTML Slides From…', onClick: async () => { const src = await lumen.pickDeck(); if (src) importHtmlDeck(src, p).catch(err => toast('Could not reload: ' + err.message)); } } : null,
    '-',
    { label: 'Delete', onClick: () => deletePresAsking([p]) },
  ]);
}
// The Library's presentations, in the order shown (search applied).
function libList() {
  const f = ui.filter.toLowerCase();
  return Object.values(data.presentations).filter(p => !f || p.name.toLowerCase().includes(f) || p.slides.some(s => slideText(s).toLowerCase().includes(f))).sort((a, b) => a.name.localeCompare(b.name));
}
async function deletePresAsking(list) {
  const on = live.slideOn && list.find(p => p.id === live.presId);
  if (on && !(await confirmBox('Delete the presentation on screen?', `A slide from “${on.name}” is on screen now. Deleting the presentation takes it off the screen.`, 'Delete'))) return;
  list.forEach(deletePres); commit(); renderAll();
  toast(list.length === 1 ? `Deleted “${list[0].name}”` : `Deleted ${plural(list.length, 'presentation')}`, { action: 'Undo', onClick: undo });
}
function deletePres(p) {
  delete data.presentations[p.id];
  // An HTML deck's files go the next time PragatStage opens (clearDeckTrash), so Undo can still bring it back.
  if (p.htmlDeck) (data.deckTrash ||= []).push(p.htmlDeck.id);
  data.playlists.forEach(pl => (pl.items = pl.items.filter(i => i.presId !== p.id)));
  if (ui.presId === p.id) ui.presId = null;
  if (live.presId === p.id) { live.presId = null; live.slideId = null; }
  ui.sel.ids = ui.sel.ids.filter(x => x !== p.id);
}
// Files of HTML decks deleted last time, unless another presentation (a duplicate) still uses them.
function clearDeckTrash() {
  if (!desktop || !data.deckTrash?.length) return;
  const used = new Set(Object.values(data.presentations).map(p => p.htmlDeck?.id));
  new Set(data.deckTrash).forEach(id => { if (!used.has(id)) lumen.deleteDeck(id); });
  delete data.deckTrash; lastJSON = JSON.stringify(data); save();
}
function presMultiMenu(e, list) {
  showMenu(e.clientX, e.clientY, [
    { label: `${plural(list.length, 'presentation')} selected`, disabled: true },
    '-',
    { label: 'Add to Playlist', sub: data.playlists.length ? data.playlists.map(pl => ({ label: pl.name, onClick: () => { list.forEach(p => pl.items.push({ id: uid(), type: 'pres', presId: p.id })); commit(); renderSidebar(); } })) : [{ label: 'No playlists', disabled: true }] },
    { label: 'Apply Theme', sub: data.themes.map(t => ({ label: t.name, onClick: () => list.forEach(p => applyTheme(p, t)) })) },
    '-',
    { label: `Delete ${plural(list.length, 'Presentation')}`, onClick: () => deletePresAsking(list) },
  ]);
}
function playlistMenu(e, pl) {
  showMenu(e.clientX, e.clientY, [
    { label: 'Rename…', onClick: async () => { const v = await ask('Rename Playlist', [{ key: 'n', label: 'Name', value: pl.name }]); if (v?.n) { pl.name = v.n; commit(); renderSidebar(); } } },
    { label: 'Add Header…', onClick: async () => { const v = await ask('New Header', [{ key: 'n', label: 'Header name', value: 'Section' }]); if (v?.n) { pl.items.push({ id: uid(), type: 'header', name: v.n }); commit(); renderSidebar(); } } },
    { label: 'Add Presentation', sub: Object.values(data.presentations).map(p => ({ label: p.name, onClick: () => { pl.items.push({ id: uid(), type: 'pres', presId: p.id }); commit(); renderSidebar(); } })) },
    '-',
    { label: 'Delete Playlist', onClick: () => { data.playlists = data.playlists.filter(x => x !== pl); if (ui.plId === pl.id) { ui.plId = null; ui.plIdx = null; } commit(); renderSidebar(); } },
  ]);
}
async function newPresentation() {
  const v = await ask('New Presentation', [
    { key: 'name', label: 'Name', value: 'Untitled' },
    { key: 'theme', label: 'Theme', type: 'select', value: data.settings.defaultTheme, options: data.themes.map(t => ({ value: t.id, label: t.name })) },
    { key: 'text', label: 'Lyrics / text – blank line = new slide, [Verse 1] = new group', type: 'textarea', rows: 12, placeholder: '[Verse 1]\nFirst line\nSecond line\n\nNext slide…\n\n[Chorus]\n…' },
  ], 'Create');
  if (!v) return;
  const p = makePres(v.name || 'Untitled', v.text, themeById(v.theme));
  data.presentations[p.id] = p; commit(); openPres(p.id);
}
function applyTheme(p, t) {
  p.themeId = t.id;
  for (const s of p.slides) {
    if (s.tpl) continue; // template slides keep their own design
    s.bg = t.slideBg || null;
    const rest = s.elements.filter(e => !e.fromTheme).map(e => e.type !== 'text' ? e : e.role ? { ...roleEl(e.text, t, e.role), id: e.id } : { ...textElFromTheme(e.text, t), id: e.id });
    s.elements = [...themeExtras(t), ...rest];
  }
  commit(); renderAll(); toast(`Applied “${t.name}” to ${p.name}`);
}

// ---------- Presentation bar ----------
function renderPresBar() {
  const p = curPres();
  $('#pres-title').innerHTML = '';
  $('#pres-bar').style.visibility = p ? 'visible' : 'hidden';
  if (!p) return;
  const pl = data.playlists.find(x => x.id === ui.plId);
  $('#pres-title').append(p.name);
  if (pl) $('#pres-title').append(h('small', {}, 'in ' + pl.name));
  const sel = $('#arr-sel'); sel.innerHTML = '';
  sel.append(h('option', { value: '' }, 'Master'));
  p.arrangements.forEach(a => sel.append(h('option', { value: a.id, selected: a.id === p.activeArr }, a.name)));
  $('#pres-loop').checked = !!p.loop;
  $('#zoom').value = ui.zoom;
  // Refresh from PowerPoint: shown for imported decks; lit up when the file has been saved since.
  const rb = $('#pres-refresh');
  rb.hidden = !(desktop && p.source?.path);
  rb.classList.remove('changed'); rb.replaceChildren(icon('refresh'), 'Refresh from PowerPoint');
  rb.onclick = () => refreshFromPowerPoint(p);
  if (!rb.hidden) lumen.sourceStat(p.source.path).then(st => {
    if (curPres() !== p) return;
    if (!st) { rb.replaceChildren(icon('refresh'), 'PowerPoint file not found'); return; }
    if (st.mtime > (p.source.mtime || 0) + 1000) { rb.classList.add('changed'); rb.replaceChildren(icon('refresh'), 'Changed in PowerPoint – Refresh'); }
  }).catch(() => {});
}

// ---------- Show mode grid ----------
// Slides with a video on them (PowerPoint videos, or HTML slides whose page has a <video>).
// Slides with a video on them: PowerPoint videos, a Media bin video dropped on the slide, or HTML slides with a <video>.
const slideVideoCount = s => !s ? 0 : (s.elements?.filter(e => e.type === 'video').length || 0) + (data.media.find(m => m.id === s.mediaCue)?.type === 'video' ? 1 : 0) + (s.html?.videos || 0);
const slideHasVideo = s => slideVideoCount(s) > 0;
function slideTile(p, si, seqIdx, { compact = false } = {}) {
  const s = p.slides[si], g = groupOf(p, s.groupId);
  const tile = h('div', { class: 'tile' + (s.disabled ? ' disabled' : '') + (ui.selSlide === si ? ' selected' : ''), 'data-si': si, 'data-seq': seqIdx, 'data-sid': s.id, draggable: 'true' });
  const th = h('div', { class: 'thumb' });
  const c = makeScreen(th);
  if (s.mediaCue) { const m = data.media.find(x => x.id === s.mediaCue); if (m) c.append(mediaNode(m, { play: false })); }
  c.append(slideNode(s));
  // Hover over a video on a slide: scrub through it, in its place (each video on its own when there are several).
  const vEls = (s.elements || []).filter(e => e.type === 'video' && e.video?.file);
  for (const vEl of vEls) {
    const box = [...c.querySelectorAll('.el')].find(n => n._el === vEl);
    if (box) hoverScrub(vEls.length > 1 ? box : th, () => mediaSrc({ file: vEl.video.file }), { into: box, fit: 'fill', range: d => [vEl.trimSt || 0, vEl.trimEnd || d] });
  }
  const cueM = data.media.find(m => m.id === s.mediaCue);
  if (!vEls.length && cueM?.type === 'video') hoverScrub(th, () => mediaSrc(cueM), { range: d => { const [a, b] = trimOf(cueM); return [a || 0, b ?? d]; }, fit: cueM.fit === 'contain' ? 'contain' : 'cover' });
  const badges = [];
  if (s.mediaCue) badges.push(h('span', { class: 'badge', title: 'Media cue' }, icon('media')));
  if (s.autoAdvance) badges.push(h('span', { class: 'badge', title: 'Auto-advance' }, +s.autoAdvance.toFixed(1) + 's'));
  if (s.elements?.some(e => e.type === 'video' && e.loop)) badges.push(h('span', { class: 'badge', title: 'The video on this slide loops' }, icon('loop')));
  if (s.builds?.length) badges.push(h('span', { class: 'badge', title: `${s.builds.length} animation${s.builds.length > 1 ? 's' : ''} over ${buildSteps(s)} click${buildSteps(s) === 1 ? '' : 's'}` }, icon('anim'), buildSteps(s) || ''));
  if (s.cueTo && cueValid(s.cueTo)) badges.push(cueTag(s.cueTo, 22));
  if (s.transition && s.transition !== 'dissolve') badges.push(h('span', { class: 'badge', title: 'Transition: ' + (TRANSITIONS.find(t => t[0] === s.transition)?.[1] || s.transition) }, icon('trans')));
  tile.append(th, h('div', { class: 'tile-label' },
    h('span', { class: 'num' }, String(seqIdx + 1)), g ? h('span', { class: 'gdot', title: g.name, style: { background: g.color } }) : null, slideHasVideo(s) ? h('span', { class: 'vid-tag', title: slideVideoCount(s) > 1 ? `This slide has ${slideVideoCount(s)} videos` : 'This slide has a video' }, h('span', { html: I.video }), slideVideoCount(s) > 1 ? String(slideVideoCount(s)) : null) : null,
    h('span', { class: 'gname' }, s.label || (g ? g.name : '')), compact ? null : badges, h('span', { class: 'live-tag' }, 'Live')));
  return tile;
}
function renderShow() {
  const body = $('#center-body'); clearNode(body);
  const p = curPres();
  if (!p) { body.append(h('div', { class: 'empty' }, 'Select a presentation from the Library or a Playlist,\nor press ⌘N to create one.')); return; }
  const grid = h('div', { class: 'slide-grid' });
  grid.style.setProperty('--tile', ui.zoom + 'px');
  seqOf(p).forEach((si, i) => grid.append(slideTile(p, si, i)));
  const add = h('div', { class: 'add-tile', title: 'Add slide' }, icon('plus'));
  add.onclick = () => { const t = themeById(p.themeId); p.slides.push(newSlide('', t)); commit(); ui.selSlide = p.slides.length - 1; ui.mode = 'edit'; renderAll(); };
  const tadd = h('button', { class: 'add-tile tpl-tile', title: 'Add ready-made branded slides' }, h('span', { html: I.templates }), 'Templates');
  tadd.onclick = () => openTemplates();
  grid.append(add, tadd);
  grid.addEventListener('click', e => {
    const t = e.target.closest('.tile'); if (!t) return;
    ui.selSlide = +t.dataset.si;
    if (previewOn()) { setCue(p.id, +t.dataset.seq); return; }
    if (ui.presId !== live.presId || live.plIdx !== ui.plIdx) { live.plId = ui.plId; live.plIdx = ui.plIdx; }
    goLive(p.id, +t.dataset.seq);
    $$('.tile.selected', grid).forEach(x => x.classList.remove('selected')); t.classList.add('selected');
  });
  grid.addEventListener('dblclick', e => { const t = e.target.closest('.tile'); if (t) { ui.selSlide = +t.dataset.si; setMode('edit'); } });
  grid.addEventListener('contextmenu', e => { const t = e.target.closest('.tile'); if (!t) return; e.preventDefault(); slideMenu(e, p, +t.dataset.si); });
  grid.addEventListener('dragstart', e => { const t = e.target.closest('.tile'); if (t) e.dataTransfer.setData('text/slide', t.dataset.si); });
  // Media dragged from the bin onto the empty space (or the + tile) makes a new slide with it.
  grid.addEventListener('dragover', e => {
    const t = e.target.closest('.tile');
    if (!t) { if (e.dataTransfer.types.includes('text/media')) { e.preventDefault(); add.classList.add('media-over'); } return; }
    e.preventDefault(); add.classList.toggle('media-over', false);
    $$('.drop-before,.media-over', grid).forEach(x => x.classList.remove('drop-before', 'media-over'));
    t.classList.add(e.dataTransfer.types.includes('text/media') ? 'media-over' : 'drop-before');
  });
  grid.addEventListener('dragleave', e => { if (!grid.contains(e.relatedTarget)) $$('.drop-before,.media-over', grid).forEach(x => x.classList.remove('drop-before', 'media-over')); });
  grid.addEventListener('drop', e => {
    const t = e.target.closest('.tile'); add.classList.toggle('media-over', false);
    if (!t) {
      const mid = e.dataTransfer.getData('text/media'); if (!mid) return; e.preventDefault();
      if (p.activeArr) { toast('Switch to the Master arrangement to add slides'); return; }
      const ns = newSlide('', themeById(p.themeId)); ns.mediaCue = mid; ns.label = data.media.find(m => m.id === mid)?.name || '';
      p.slides.push(ns); commit(); renderShow(); return;
    }
    e.preventDefault();
    const to = +t.dataset.si, mid = e.dataTransfer.getData('text/media'), from = e.dataTransfer.getData('text/slide');
    if (mid) p.slides[to].mediaCue = mid;
    else if (from !== '') {
      if (p.activeArr) { toast('Switch to the Master arrangement to reorder slides'); renderShow(); return; }
      const [m] = p.slides.splice(+from, 1); p.slides.splice(+from < to ? to - 1 : to, 0, m);
    }
    commit(); renderShow();
  });
  body.append(grid);
  markLive();
  renderCue();
}
// A slide's transition and auto-advance, for the right-click menu.
const TRANSITION_KEYS = ['transition', 'transitionDur', 'transitionDir', 'transitionOpt'];
const transitionName = s => (s.transition ? TRANSITIONS.find(t => t[0] === s.transition)?.[1] || s.transition : 'Default');
const secondsName = n => (n ? `${+(+n).toFixed(2)} second${+n === 1 ? '' : 's'}` : 'Off');
function toAllSlides(p, s, keys, done) {
  for (const o of p.slides) if (o !== s) for (const k of keys) { if (s[k] == null) delete o[k]; else o[k] = clone(s[k]); }
  commit(); renderCenter(); broadcast();
  toast(`${done} on all ${p.slides.length} slides`, { action: 'Undo', onClick: undo });
}
// A new time on the slide that is on screen counts from now; Off stops the one already counting.
function autoChanged(p) { if (live.slideOn && live.presId === p.id) armAuto(liveSlide()); }
function setAuto(p, s, n) { s.autoAdvance = n; commit(); renderCenter(); if (s.id === live.slideId) autoChanged(p); }
async function customAuto(p, s) {
  const v = await ask('Auto-Advance', [{ key: 'n', label: 'Seconds before the next slide', type: 'number', value: s.autoAdvance || '' }], 'Set Time');
  if (!v || v.n === '') return;
  const n = +v.n; if (!(n >= 0 && n <= 86400)) return toast('Type the number of seconds, such as 20');
  setAuto(p, s, n);
}
function slideMenu(e, p, si) {
  const s = p.slides[si], one = p.slides.length < 2, auto = s.autoAdvance || 0, times = [...new Set([0, 3, 5, 8, 10, 15, 30, auto])].sort((a, b) => a - b);
  showMenu(e.clientX, e.clientY, [
    cueMenuItem(s, 'this slide'),
    '-',
    { label: 'Group', sub: [
      ...p.groups.map(g => ({ label: g.name, color: g.color, checked: s.groupId === g.id, onClick: () => { s.groupId = g.id; commit(); renderCenter(); } })),
      '-',
      { label: 'New Group…', onClick: async () => {
        const v = await ask('New Group', [{ key: 'n', label: 'Name', value: 'Chorus' }, { key: 'c', label: 'Colour', type: 'color', value: '#d6336c' }, { key: 'k', label: 'Hotkey (one letter)', value: 'c' }]);
        if (!v?.n) return;
        const g = { id: uid(), name: v.n, color: v.c, hotkey: (v.k || v.n[0]).toLowerCase()[0] }; p.groups.push(g); s.groupId = g.id; commit(); renderCenter();
      } },
      { label: 'Remove from Group', disabled: !s.groupId, onClick: () => { s.groupId = null; commit(); renderCenter(); } },
      { label: 'Edit Groups…', onClick: () => editGroups(p) },
    ] },
    { label: 'Media Cue', sub: [
      { label: 'None', checked: !s.mediaCue, onClick: () => { s.mediaCue = null; commit(); renderCenter(); } },
      ...data.media.map(m => ({ label: m.name, checked: s.mediaCue === m.id, onClick: () => { s.mediaCue = m.id; commit(); renderCenter(); } })),
    ] },
    { label: 'Auto-Advance', sub: [
      { label: `Apply to All Slides (${secondsName(auto)})`, disabled: one, onClick: () => { toAllSlides(p, s, ['autoAdvance'], auto ? `Auto-advance after ${secondsName(auto)}` : 'Auto-advance is off'); autoChanged(p); } },
      '-',
      ...times.map(n => ({ label: secondsName(n), checked: auto === n, onClick: () => setAuto(p, s, n) })),
      { label: 'Custom Time…', onClick: () => customAuto(p, s) },
    ] },
    { label: 'Transition', sub: [
      { label: `Apply to All Slides (${transitionName(s)})`, disabled: one, onClick: () => toAllSlides(p, s, TRANSITION_KEYS, s.transition ? `“${transitionName(s)}” transition` : 'The default transition is') },
      '-',
      ...[[null, 'Use Default'], ...TRANSITIONS].map(([t, l]) => ({ label: l, checked: (s.transition || null) === t, onClick: () => { s.transition = t; commit(); renderCenter(); } })),
    ] },
    s.builds?.length ? { label: `Remove ${s.builds.length} Animation${s.builds.length > 1 ? 's' : ''}`, onClick: () => { s.builds = []; commit(); renderCenter(); broadcast(); } } : null,
    '-',
    { label: 'Edit Slide', onClick: () => { ui.selSlide = si; setMode('edit'); } },
    { label: 'Label…', onClick: async () => { const v = await ask('Slide Label', [{ key: 'l', label: 'Label (shown instead of group name)', value: s.label }]); if (v) { s.label = v.l; commit(); renderCenter(); } } },
    { label: 'Insert New Slide After', onClick: () => { p.slides.splice(si + 1, 0, newSlide('', themeById(p.themeId), s.groupId)); commit(); renderCenter(); } },
    { label: 'Insert Templates After…', onClick: () => openTemplates({ after: si }) },
    { label: 'Duplicate', onClick: () => duplicateSlide(p, si) },
    { label: s.disabled ? 'Enable Slide' : 'Disable Slide', onClick: () => { s.disabled = !s.disabled; commit(); renderCenter(); } },
    '-',
    { label: 'Delete Slide', onClick: () => deleteSlide(p, si) },
  ]);
}
// New element ids for a copied slide, with its builds pointed at the copies.
function reidSlide(c) {
  const map = {};
  c.elements.forEach(e => { const n = uid(); map[e.id] = n; e.id = n; });
  (c.builds || []).forEach(b => { b.id = uid(); b.els = b.els.map(id => map[id]).filter(Boolean); });
}
function duplicateSlide(p, si) {
  const c = clone(p.slides[si]); c.id = uid(); reidSlide(c);
  p.slides.splice(si + 1, 0, c); ui.selSlide = si + 1; commit(); renderCenter();
}
async function deleteSlide(p, si) {
  const s = p.slides[si]; if (!s) return;
  if (p.slides.length <= 1) return toast('A presentation needs at least one slide');
  if (live.slideOn && live.slideId === s.id) {
    if (!(await confirmBox('Delete the slide on screen?', `“${slideTitle(s)}” is on screen now. Deleting it leaves the screen with no slide.`, 'Delete Slide'))) return;
    if (data.presentations[p.id] !== p) return;
    si = p.slides.indexOf(s); if (si < 0 || p.slides.length <= 1) return;
  }
  if (live.presId === p.id && live.slideId === s.id) {
    // Nothing is live now: Next goes to the slide that came after it, wherever that has moved to.
    live.slideOn = false; live.seq = seqOf(p).slice(0, live.seq).filter(i => i !== si).length - 1;
  }
  p.slides.splice(si, 1);
  ui.selSlide = Math.min(si, p.slides.length - 1); commit(); renderCenter(); broadcast();
  toast(`Deleted slide ${si + 1}, “${slideTitle(s)}”`, { action: 'Undo', onClick: undo });
}
function editGroups(p) {
  const body = h('div', { class: 'form' });
  const draw = () => {
    body.innerHTML = '';
    p.groups.forEach((g, i) => {
      const n = h('input', { type: 'text' }); n.value = g.name; n.oninput = () => (g.name = n.value);
      const c = h('input', { type: 'color' }); c.value = g.color; c.oninput = () => (g.color = c.value);
      const k = h('input', { type: 'text', maxlength: '1', style: { width: '36px', textAlign: 'center' } }); k.value = g.hotkey || ''; k.oninput = () => (g.hotkey = k.value.toLowerCase());
      const del = h('button', { class: 'icon-btn', title: 'Delete group', html: I.trash, onclick: () => { p.groups.splice(i, 1); p.slides.forEach(s => s.groupId === g.id && (s.groupId = null)); p.arrangements.forEach(a => (a.order = a.order.filter(x => x !== g.id))); draw(); } });
      body.append(h('div', { class: 'irow' }, c, n, k, del));
    });
    body.append(h('div', { class: 'hint-text' }, 'Colour, name and hotkey. Press a group’s hotkey in Show mode to jump to it.'));
  };
  draw();
  const close = openModal('Groups – ' + p.name, body, [{ label: 'Done', primary: true, onClick: () => { close(); commit(); renderAll(); } }]);
}
function markLive() {
  $$('.tile').forEach(t => t.classList.toggle('live', ui.presId === live.presId && t.dataset.sid === live.slideId && live.slideOn));
  const n = $('#ed-live'); if (n) n.hidden = ui.editProp ? !live.props.includes(ui.editProp) : !live.slideOn || editTarget()?.id !== live.slideId;
}

// ---------- Right panel live UI ----------
let lastLiveKey = '';
function renderLiveUI(payload) {
  markLive();
  const lk = live.presId + ':' + live.plIdx + ':' + live.mediaId + ':' + live.overlayId;
  if (lk !== lastLiveKey) { lastLiveKey = lk; renderSidebar(); renderMediaTransport(); }
  const act = { logo: !!payload.logo, slide: !!payload.slide, media: !!payload.media || !!payload.overlay, props: payload.props.length > 0, messages: !!payload.message, audio: !!live.audioId && !audio.paused };
  $$('.layers button').forEach(b => b.classList.toggle('active', !!act[b.dataset.layer]));
  const cm = payload.commence?.msg;
  $('#go-commence')?.classList.toggle('active', cm === 'commence'); $('#go-concluded')?.classList.toggle('active', cm === 'concluded');
  const p = data.presentations[live.presId];
  const s = liveSlide();
  const lbl = $('#live-label'); lbl.innerHTML = '';
  if (p && s) lbl.append(h('b', { title: p.name }, p.name), ' ', h('span', {}, `${live.seq + 1} of ${seqOf(p).length}` + (payload.stage.curLabel ? ' · ' + payload.stage.curLabel : '') + (buildSteps(s) ? ` · build ${live.build} of ${buildSteps(s)}` : '')));
  else lbl.textContent = 'Nothing live';
  // While the live slide has animations left, this box shows the next one (as PowerPoint's presenter view does).
  const up = comingNext();
  $('#next-title').textContent = up.anim ? 'Next Animation · ' + up.label.replace('Animation ', '') : 'Next Slide';
  const note = $('#next-note'); note.innerHTML = ''; note.hidden = !(up.starts || up.cue);
  if (up.starts) note.append(h('span', {}, 'The next press starts ', h('b', {}, up.starts)));
  if (up.starts && p && browsing()) note.append(h('button', { class: 'small-btn', id: 'next-back', title: 'Open the presentation that is on screen again', onclick: () => openPres(live.presId, live.plId, live.plIdx) }, 'Back to ' + p.name));
  if (up.cue) note.append(h('span', {}, 'Goes to ', h('b', {}, up.cue)));
  nextHost.innerHTML = '';
  const c = makeScreen(nextHost);
  if (up.slide) c.append(slideNode(up.slide));
  $('#live-notes').textContent = s?.notes || '';
  if (ui.binTab === 'media' || ui.binTab === 'props' || ui.binTab === 'messages' || ui.binTab === 'audio') markBinLive();
}

// Slides can be live while nobody sees them: say so whenever no Audience screen is open.
function showAudienceState(st) { $('#aud-off').hidden = !st || !!st.output; }

// ---------- Bin ----------
function renderBin() {
  $$('#bin-tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === ui.binTab));
  const body = $('#bin-body'); clearNode(body); body.oncontextmenu = null;
  ({ media: binMedia, audio: binAudio, props: binProps, messages: binMessages, timers: binTimers, stage: binStage, commence: binCommence, announce: binAnnounce })[ui.binTab](body);
  // The folder row stays pinned just under the button row, whatever height that row ends up.
  const bar = body.querySelector(':scope > .bin-toolbar');
  body.style.setProperty('--bin-bar-h', (bar ? bar.offsetHeight : 0) + 'px');
}
function pickFiles(accept, cb) {
  const fi = $('#file-input'); fi.accept = accept; fi.value = '';
  fi.onchange = () => cb([...fi.files]);
  fi.click();
}
async function importFiles(files, { folder = undefined, folderKind = undefined } = {}) {
  // The folder that's open in the bin (or the one dropped onto) is where new files of that kind go.
  if (folder === undefined) { folderKind = ui.binTab === 'audio' ? 'audio' : 'media'; folder = folderKind === 'audio' ? ui.audioFolder : ui.mediaFolder; }
  files = await importAny(files, { psdMode: 'media' });
  let n = 0;
  const toPrepare = [];
  for (const f of files) {
    const kind = f.type.startsWith('video') || VIDEO_EXT.test(f.name) ? 'video' : f.type.startsWith('image') ? 'image' : f.type.startsWith('audio') ? 'audio' : null;
    if (!kind) continue;
    const id = uid(), name = f.name.replace(/\.[^.]+$/, '');
    let file = null;
    try {
      const src = desktop && lumen.pathForFile(f);
      if (src) file = (await lumen.importMediaPath(src)).file;
      else if (desktop) file = await lumen.writeMedia(f.name || name + '.' + (f.type.split('/')[1] || 'bin'), await f.arrayBuffer());
      else await DB.put(id, f);
    } catch (e) { toast('Could not store ' + f.name + ': ' + e.message); continue; }
    const rec = file ? { id, name, file } : { id, name };
    if (folder && (kind === 'audio') === (folderKind === 'audio')) rec.folder = folder;
    if (kind === 'audio') data.audio.push(rec); else { const m = { ...rec, type: kind, loop: false }; data.media.push(m); if (kind === 'video') toPrepare.push(m); }
    n++;
  }
  if (n) { commit(); renderBin(); toast(`Imported ${n} file${n > 1 ? 's' : ''}`); }
  for (const m of toPrepare) prepareVideo(m);
}
// Video files: alpha (transparent) videos become overlays, and formats the player can't decode (ProRes, DNxHR,
// QuickTime Animation, PNG-in-MOV, HAP…) are converted once: WebM VP9 with alpha, or H.264 for opaque video.
const converting = new Map(); // media id → percent done
const convertJobs = new Map(); // job → media id
const VIDEO_EXT = /\.(mov|mp4|m4v|webm|mkv|mxf|avi|qt)$/i;
async function prepareVideo(m) {
  if (!desktop || !m.file) return;
  let info;
  try { info = await lumen.probeMedia(m.file); } catch { return; }
  if (!info?.tools) {
    if (/\.(mov|mxf|avi|mkv|qt)$/i.test(m.file)) toast(`To play ProRes and alpha videos, PragatStage needs its free video tools (ffmpeg)`, { action: 'Install', onClick: () => { const close = openModal('Video Tools', toolsInstallBox(() => { close(); prepareVideo(m); }), [{ label: 'Close', onClick: () => close() }]); } });
    return;
  }
  if (!info.video) return;
  if (info.alpha) { m.alpha = true; m.overlay = true; }
  if (info.duration) m.dur = info.duration;
  commit(); renderBin();
  if (info.playable) { if (info.alpha) toast(`${m.name} has transparency, so it plays over the background video`); return; }
  const job = uid();
  converting.set(m.id, 0); convertJobs.set(job, m.id); renderBin();
  const what = info.alpha ? 'transparent video' : (info.codec || 'video').toUpperCase();
  toast(`Converting ${m.name} (${what}) so it plays smoothly…`);
  try {
    const r = await lumen.convertMedia(m.file, info.alpha, job);
    m.file = r.file; delete m.thumb;
    toast(info.alpha ? `${m.name} is ready. Click it to play it over the background` : `${m.name} is ready`);
  } catch (e) { toast('Could not convert ' + m.name + ': ' + e.message); }
  finally { converting.delete(m.id); convertJobs.delete(job); commit(); renderBin(); broadcast(); }
}
if (desktop) lumen.onConvertProgress(({ job, pct }) => {
  const id = convertJobs.get(job); if (id == null) return;
  converting.set(id, pct);
  const k = $(`#bin-body .media-item[data-id="${CSS.escape(id)}"] .kind`); if (k) k.textContent = `converting ${Math.round(pct)}%`;
});
function binDropZone(body) {
  body.ondragover = e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); body.classList.add('bin-drop'); } };
  body.ondragleave = () => body.classList.remove('bin-drop');
  body.ondrop = e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); body.classList.remove('bin-drop'); importFiles([...e.dataTransfer.files]); };
}
// ---------- Bin folders & search (shared by the Media and Audio bins) ----------
const fmtClock = x => isFinite(x) ? `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}` : '';
function binFolders(kind) {
  const key = kind === 'audio' ? 'audioFolders' : 'mediaFolders', list = kind === 'audio' ? data.audio : data.media;
  data[key] ||= [];
  for (const m of list) if (m.folder && !data[key].includes(m.folder)) data[key].push(m.folder);
  return data[key];
}
function folderBar(kind, body) {
  const fk = kind === 'audio' ? 'audioFolder' : 'mediaFolder', sk = kind === 'audio' ? 'audioSearch' : 'mediaSearch';
  const folders = binFolders(kind);
  const bar = h('div', { class: 'bin-folders' });
  // Several folders can be open at once: ⌘/Ctrl-click adds or removes one, Shift-click picks a range.
  // ui.mediaFolder stays the last one clicked (where imports and pastes go).
  const mk = fk + 'Multi', multi = ui[mk] || null;
  const delFolders = vals => { (kind === 'audio' ? data.audio : data.media).forEach(m => vals.includes(m.folder) && delete m.folder); vals.forEach(v => folders.splice(folders.indexOf(v), 1)); if (vals.includes(ui[fk])) ui[fk] = null; ui[mk] = null; commit(); renderBin(); };
  const chip = (val, label, n) => {
    const on = multi ? multi.includes(val) : (ui[fk] ?? null) === val;
    const b = h('button', { class: 'folder-chip' + (on ? ' on' : '') + (multi && on ? ' multi' : '') }, label, n != null ? h('span', {}, String(n)) : null);
    b.onclick = e => {
      if (val && (e.metaKey || e.ctrlKey || e.shiftKey)) {
        let cur = multi || (ui[fk] ? [ui[fk]] : []);
        if (e.shiftKey && ui[fk] && folders.includes(ui[fk])) { const a = folders.indexOf(ui[fk]), z = folders.indexOf(val); cur = [...new Set([...cur, ...folders.slice(Math.min(a, z), Math.max(a, z) + 1)])]; }
        else cur = cur.includes(val) ? cur.filter(x => x !== val) : [...cur, val];
        ui[mk] = cur.length > 1 ? cur : null;
        ui[fk] = cur.includes(val) ? val : cur[cur.length - 1] ?? null;
      } else { ui[mk] = null; ui[fk] = val; }
      setSel(kind, []); renderBin();
    };
    if (val) {
      b.oncontextmenu = e => { e.preventDefault();
        if (multi?.includes(val)) return showMenu(e.clientX, e.clientY, [{ label: `${plural(multi.length, 'folder')} selected`, disabled: true }, '-', { label: `Delete ${plural(multi.length, 'Folder')} (keeps their items)`, onClick: () => delFolders([...multi]) }]);
        showMenu(e.clientX, e.clientY, [
        { label: 'Rename Folder…', onClick: async () => { const v = await ask('Rename Folder', [{ key: 'n', label: 'Name', value: val }]); if (!v?.n || v.n === val) return; (kind === 'audio' ? data.audio : data.media).forEach(m => m.folder === val && (m.folder = v.n)); folders[folders.indexOf(val)] = v.n; if (ui[fk] === val) ui[fk] = v.n; commit(); renderBin(); } },
        { label: 'Delete Folder (keeps its items)', onClick: () => delFolders([val]) },
      ]); };
      // Dropping an item that's part of a selection moves the whole selection.
      dropTarget(b, e => { if (e.dataTransfer.files?.length) return importFiles([...e.dataTransfer.files], { folder: val, folderKind: kind });
        const id = e.dataTransfer.getData('text/media') || e.dataTransfer.getData('text/audio'); const all = [...data.media, ...data.audio];
        const ids = ui.sel.ids.includes(id) ? ui.sel.ids : [id];
        const moved = ids.map(x => all.find(m => m.id === x)).filter(Boolean); if (moved.length) { moved.forEach(m => (m.folder = val)); commit(); renderBin(); if (moved.length > 1) toast(`Moved ${plural(moved.length, 'item')} to ${val}`); } });
    }
    return b;
  };
  const list = kind === 'audio' ? data.audio : data.media;
  bar.append(chip(null, 'All', list.length));
  folders.forEach(f => bar.append(chip(f, f, list.filter(m => m.folder === f).length)));
  bar.append(h('button', { class: 'folder-chip add', title: 'New folder', onclick: async () => { const v = await ask('New Folder', [{ key: 'n', label: 'Folder name', value: '' }]); if (v?.n && !folders.includes(v.n)) { folders.push(v.n); ui[fk] = v.n; commit(); renderBin(); } } }, icon('plus'), 'Folder'));
  const q = h('input', { type: 'search', class: 'bin-search', placeholder: 'Search ' + (kind === 'audio' ? 'audio' : 'media') });
  q.value = ui[sk] || '';
  q.oninput = () => { ui[sk] = q.value; const pos = q.selectionStart; renderBin(); const n = $('#bin-body .bin-search'); n?.focus(); n?.setSelectionRange(pos, pos); };
  bar.append(h('span', { class: 'spacer' }), q);
  return bar;
}
function binItems(kind) {
  const fk = kind === 'audio' ? 'audioFolder' : 'mediaFolder', sk = kind === 'audio' ? 'audioSearch' : 'mediaSearch';
  const f = fold(ui[sk] || '');
  const multi = ui[fk + 'Multi'];
  return (kind === 'audio' ? data.audio : data.media).filter(m => (multi ? multi.includes(m.folder) : !ui[fk] || m.folder === ui[fk]) && (!f || fold(m.name).includes(f)));
}
// Move one item, or several (an array), into a folder.
const moveMenu = (kind, m) => { const arr = [].concat(m), put = f => { arr.forEach(x => (f ? (x.folder = f) : delete x.folder)); commit(); renderBin(); };
  return { label: 'Move to Folder', sub: [
    { label: 'No folder', checked: arr.every(x => !x.folder), onClick: () => put(null) },
    ...binFolders(kind).map(f => ({ label: f, checked: arr.every(x => x.folder === f), onClick: () => put(f) })),
    '-', { label: 'New Folder…', onClick: async () => { const v = await ask('New Folder', [{ key: 'n', label: 'Folder name', value: '' }]); if (v?.n) { const fs = binFolders(kind); if (!fs.includes(v.n)) fs.push(v.n); put(v.n); } } },
  ] }; };

// ---------- Media box size: thumbnail slider and the drag handle on its top edge (both remembered) ----------
const thumbSize = () => clamp(+localStorage.getItem('ps.thumbSize') || 130, 80, 360);
function thumbSlider() {
  const r = h('input', { type: 'range', min: '80', max: '360', step: '10', title: 'Thumbnail size' }); r.value = thumbSize();
  r.oninput = () => { localStorage.setItem('ps.thumbSize', r.value); $$('#bin-body .media-grid').forEach(g => g.style.setProperty('--thumb', r.value + 'px')); };
  return h('label', { class: 'bar-field zoom thumb-size', title: 'Thumbnail size' }, icon('media'), r);
}
function initBinResize() {
  const bin = $('#bin'), grip = $('#bin-resize'); if (!bin || !grip) return;
  const maxH = () => Math.max(160, ($('#center')?.clientHeight || innerHeight) - 160);
  const set = px => { bin.style.height = clamp(px, 120, maxH()) + 'px'; };
  const saved = +localStorage.getItem('ps.binHeight'); if (saved) set(saved);
  grip.addEventListener('pointerdown', e => {
    e.preventDefault(); grip.setPointerCapture(e.pointerId); grip.classList.add('drag');
    const y0 = e.clientY, h0 = bin.offsetHeight;
    const move = ev => set(h0 + (y0 - ev.clientY));
    const up = () => { grip.classList.remove('drag'); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); localStorage.setItem('ps.binHeight', bin.offsetHeight); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up);
  });
  // Double-click the handle: back to the normal size.
  grip.ondblclick = () => { localStorage.setItem('ps.binHeight', ''); bin.style.height = ''; };
  addEventListener('resize', () => { const s = +localStorage.getItem('ps.binHeight'); if (s) set(s); });
}
initBinResize();

// ---------- Library and Output widths: drag the gap beside either one (both remembered) ----------
const SIDES = { left: { el: '#sidebar', key: 'ps.libraryWidth', min: 180, max: 480 }, right: { el: '#right', key: 'ps.outputWidth', min: 300, max: 640 } };
const MIDDLE_MIN = 540; // the slides always keep at least this much room
const sideRoom = () => $('#workspace').clientWidth - 40 - MIDDLE_MIN; // 40: the padding and gaps around the panels
// The saved widths, made to fit this window. A small window only borrows the space: the saved widths come back when it grows.
function fitSides() {
  if (!$('#workspace').clientWidth) return; // not drawn yet
  const want = {}, saved = {};
  for (const [k, s] of Object.entries(SIDES)) { const el = $(s.el); el.style.width = ''; saved[k] = +localStorage.getItem(s.key); want[k] = clamp(saved[k] || el.offsetWidth, s.min, s.max); }
  const right = Math.min(want.right, sideRoom() - SIDES.left.min), left = Math.min(want.left, sideRoom() - right);
  if (saved.right || right < want.right) $('#right').style.width = right + 'px';
  if (saved.left || left < want.left) $('#sidebar').style.width = left + 'px';
}
function initSideResize() {
  for (const grip of $$('.side-resize')) {
    const isLeft = grip.dataset.side === 'left', s = SIDES[isLeft ? 'left' : 'right'], el = $(s.el), other = $(SIDES[isLeft ? 'right' : 'left'].el), dir = isLeft ? 1 : -1;
    grip.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); grip.setPointerCapture(e.pointerId); grip.classList.add('drag');
      const x0 = e.clientX, w0 = el.offsetWidth, most = Math.min(s.max, sideRoom() - other.offsetWidth); let moved = false;
      const move = ev => { if (ev.clientX !== x0) moved = true; if (moved) el.style.width = clamp(w0 + (ev.clientX - x0) * dir, s.min, most) + 'px'; };
      const up = () => {
        grip.classList.remove('drag'); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
        if (moved) localStorage.setItem(s.key, el.offsetWidth);
      };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
    // Double-click the handle: back to the normal size.
    grip.ondblclick = () => { localStorage.setItem(s.key, ''); fitSides(); };
  }
  new ResizeObserver(fitSides).observe($('#workspace')); // runs once the window is drawn, and whenever its width changes
}
initSideResize();
// Settings, Reset Panel Sizes: the Library, Output and the box along the bottom go back to normal.
function resetPanels() {
  for (const k of [SIDES.left.key, SIDES.right.key, 'ps.binHeight']) localStorage.setItem(k, '');
  $('#bin').style.height = ''; fitSides();
}

// ---------- Selecting several items (Media, Audio, Library) ----------
// A click picks one item (and still plays or opens it, as before). ⌘/Ctrl-click adds or removes one, Shift-click
// picks a range, ⌘/Ctrl A picks everything shown. Right-clicking a selection acts on all of it.
ui.sel = { kind: null, ids: [], anchor: null };
ui.focusArea = null; // 'media' | 'audio' | 'lib' — where the last click was, so ⌘A / ⌘C / ⌘V know what they're for
let binClip = null;  // { kind, items } — copied Media or Audio items, ready to paste into another folder
const isSel = (kind, id) => ui.sel.kind === kind && ui.sel.ids.includes(id);
function setSel(kind, ids, anchor = ids[ids.length - 1] ?? null) { ui.sel = { kind, ids: [...new Set(ids)], anchor }; paintSel(); }
function paintSel() {
  $$('#bin-body .media-grid .media-item').forEach(n => n.classList.toggle('sel', isSel('media', n.dataset.id)));
  $$('#bin-body tr[data-aid]').forEach(n => n.classList.toggle('sel', isSel('audio', n.dataset.aid)));
  $$('#lib-list .row[data-pid]').forEach(n => n.classList.toggle('sel', isSel('lib', n.dataset.pid)));
}
// Handles ⌘/Ctrl- and Shift-clicks. Returns true when the click only changed the selection (so the item isn't played).
function selClick(e, kind, id, order) {
  ui.focusArea = kind;
  const mod = e.metaKey || e.ctrlKey;
  if (e.shiftKey && ui.sel.kind === kind && order.includes(ui.sel.anchor)) {
    const a = order.indexOf(ui.sel.anchor), b = order.indexOf(id), range = order.slice(Math.min(a, b), Math.max(a, b) + 1);
    setSel(kind, mod ? [...ui.sel.ids, ...range] : range, ui.sel.anchor); return true;
  }
  if (e.shiftKey) { setSel(kind, [id]); return true; }
  if (mod) { const ids = ui.sel.kind === kind ? ui.sel.ids : []; setSel(kind, ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id], id); return true; }
  setSel(kind, [id]); return false;
}
// What a right-click acts on: the whole selection when the clicked item is part of it, otherwise just that item.
function selFor(kind, id, list) {
  ui.focusArea = kind;
  if (!isSel(kind, id)) setSel(kind, [id]);
  return ui.sel.ids.map(x => list.find(m => m.id === x)).filter(Boolean);
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function copyItems(kind, items) {
  if (!items.length) return;
  binClip = { kind, items: items.map(clone) };
  toast(`Copied ${plural(items.length, 'item')}. Open another folder and paste (${desktop && navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl '}V)`);
}
// Pasting makes new bin entries that use the same files on disk, so nothing takes up extra space.
async function pasteItems(kind) {
  if (binClip?.kind !== kind) return toast('Nothing copied yet');
  const folder = kind === 'audio' ? ui.audioFolder : ui.mediaFolder, list = kind === 'audio' ? data.audio : data.media;
  const made = [];
  for (const m of binClip.items) {
    const c = clone(m); c.id = uid();
    if (folder) c.folder = folder; else delete c.folder;
    if (!c.file && !desktop && !['color', 'camera', 'web'].includes(c.type)) { const b = await DB.get(m.id).catch(() => null); if (b) await DB.put(c.id, b); }
    made.push(c);
  }
  list.push(...made); commit(); renderBin(); setSel(kind, made.map(m => m.id));
  toast(`Pasted ${plural(made.length, 'item')}${folder ? ' into ' + folder : ''}`);
}
function deleteMediaItems(items) {
  const ids = new Set(items.map(m => m.id));
  data.media = data.media.filter(x => !ids.has(x.id));
  Object.values(data.presentations).forEach(p => p.slides.forEach(s => ids.has(s.mediaCue) && (s.mediaCue = null)));
  if (ids.has(live.mediaId)) live.mediaId = null;
  if (ids.has(live.overlayId)) live.overlayId = null;
  // Files on disk stay until “Clean Up Media”, so ⌘Z brings the items back.
  for (const m of items) if (!m.file && !['color', 'camera', 'web'].includes(m.type)) DB.del(m.id);
  ui.sel.ids = ui.sel.ids.filter(x => !ids.has(x));
  commit(); renderAll();
  if (items.length > 1) toast(`Deleted ${plural(items.length, 'item')}`, { action: 'Undo', onClick: undo });
}
function deleteAudioItems(items) {
  const ids = new Set(items.map(a => a.id));
  if (ids.has(live.audioId)) clearLayer('audio');
  data.audio = data.audio.filter(a => !ids.has(a.id));
  for (const a of items) if (!a.file) DB.del(a.id);
  ui.sel.ids = ui.sel.ids.filter(x => !ids.has(x));
  commit(); renderBin();
  if (items.length > 1) toast(`Deleted ${plural(items.length, 'item')}`, { action: 'Undo', onClick: undo });
}
const FIT_OPTIONS = [['', 'Default (fill if it’s the screen’s shape, otherwise show it all)'], ['cover', 'Fill (crop)'], ['contain', 'Fit (letterbox)'], ['fill', 'Stretch']];
// Opens the folder a video, picture or track is kept in, with its file picked out.
const showFileItem = m => (desktop && m.file ? { label: navigator.platform.startsWith('Mac') ? 'Show in Finder' : 'Show in Explorer', onClick: async () => { if (!(await lumen.showMedia(m.file).catch(() => false))) toast(`“${m.name}” isn’t in the Media folder any more`); } } : null);
const pasteMenuItem = kind => ({ label: binClip?.kind === kind ? `Paste ${plural(binClip.items.length, 'item')}` : 'Paste', disabled: binClip?.kind !== kind, onClick: () => pasteItems(kind) });
function mediaMultiMenu(e, items) {
  const vids = items.filter(m => m.type === 'video'), fittable = items.filter(m => m.type !== 'color' && m.type !== 'web');
  const every = (arr, f) => arr.length > 0 && arr.every(f);
  const apply = (arr, f) => { arr.forEach(f); commit(); renderBin(); broadcast(); };
  showMenu(e.clientX, e.clientY, [
    { label: `${plural(items.length, 'item')} selected`, disabled: true },
    '-',
    fittable.length ? { label: 'Fit', sub: FIT_OPTIONS.map(([v, l]) => ({ label: l, checked: every(fittable, m => (m.fit || '') === v), onClick: () => apply(fittable, m => { m.fit = v; }) })) } : null,
    vids.length ? { label: 'Mute Sound', checked: every(vids, m => m.mute), onClick: () => { const on = !every(vids, m => m.mute); apply(vids, m => { m.mute = on; }); toast(on ? `${plural(vids.length, 'video')} will play with no sound` : `${plural(vids.length, 'video')} play with sound again`); } } : null,
    vids.length ? { label: 'Loop', checked: every(vids, m => m.loop !== false), onClick: () => { const on = !every(vids, m => m.loop !== false); apply(vids, m => { m.loop = on; }); } } : null,
    moveMenu('media', items),
    { label: 'Add to Playlist', sub: data.playlists.length ? data.playlists.map(pl => ({ label: pl.name, onClick: () => { items.forEach(m => pl.items.push({ id: uid(), type: 'media', mediaId: m.id })); commit(); renderSidebar(); } })) : [{ label: 'No playlists', disabled: true }] },
    '-',
    { label: 'Copy', onClick: () => copyItems('media', items) },
    pasteMenuItem('media'),
    '-',
    { label: `Delete ${plural(items.length, 'Item')}`, onClick: () => deleteMediaItems(items) },
  ]);
}
function audioMultiMenu(e, items) {
  const every = f => items.every(f);
  showMenu(e.clientX, e.clientY, [
    { label: `${plural(items.length, 'track')} selected`, disabled: true },
    '-',
    { label: 'Loop', checked: every(a => a.loop), onClick: () => { const on = !every(a => a.loop); items.forEach(a => { a.loop = on; }); commit(); renderBin(); renderTransport(); } },
    moveMenu('audio', items),
    '-',
    { label: 'Copy', onClick: () => copyItems('audio', items) },
    pasteMenuItem('audio'),
    '-',
    { label: `Delete ${plural(items.length, 'Track')}`, onClick: () => deleteAudioItems(items) },
  ]);
}
// Right-click on an empty part of the Media or Audio bin: paste.
function binBlankMenu(e, kind) {
  if (e.target.closest('.media-item, tr[data-aid], .bin-toolbar, .bin-folders')) return;
  e.preventDefault(); ui.focusArea = kind; setSel(kind, []);
  showMenu(e.clientX, e.clientY, [pasteMenuItem(kind), { label: 'Select All', onClick: () => { const ids = binItems(kind).map(m => m.id); setSel(kind, ids, ids[0]); } }]);
}
// ⌘/Ctrl A, C and V for the Media bin, Audio bin and Library (whichever was clicked last). Esc clears the selection.
function selectionKey(e, mod) {
  const kind = ui.focusArea; if (!kind) return false;
  if (kind !== 'lib' && ui.binTab !== kind) return false;
  const k = e.key.toLowerCase();
  if (mod && k === 'a') { e.preventDefault(); const ids = kind === 'lib' ? libList().map(p => p.id) : binItems(kind).map(m => m.id); setSel(kind, ids, ids[0]); return true; }
  if (kind === 'lib') return false;
  if (mod && k === 'c' && ui.sel.kind === kind && ui.sel.ids.length) { e.preventDefault(); copyItems(kind, ui.sel.ids.map(id => (kind === 'audio' ? data.audio : data.media).find(m => m.id === id)).filter(Boolean)); return true; }
  if (mod && k === 'v' && binClip?.kind === kind) { e.preventDefault(); pasteItems(kind); return true; }
  return false;
}
document.addEventListener('mousedown', e => {
  if (e.target.closest('.ctx, .modal-back')) return;
  ui.focusArea = e.target.closest('#bin-body') && (ui.binTab === 'media' || ui.binTab === 'audio') ? ui.binTab : e.target.closest('#lib-list') ? 'lib' : null;
}, true);

// A still frame for each video (taken once, at its in point or a second in), plus its length.
const thumbQueue = new Set();
// Hover-scrub, like DaVinci Resolve: moving the pointer across a video's thumbnail shows that moment of the clip
// (left edge = its in point, right edge = its out point). A muted video is loaded only while the pointer is over it.
function hoverScrub(host, getSrc, { into = host, range = d => [0, d], fit = 'cover' } = {}) {
  let v = null, bar = null, want = null, seeking = false, loading = false, inside = false;
  const go = () => {
    if (!v || !(v.duration > 0) || seeking || want == null) return;
    const [a, b] = range(v.duration), t = a + want * Math.max(0, b - a);
    want = null; seeking = true;
    v.currentTime = Math.max(0, Math.min(v.duration - 0.04, t));
  };
  const start = async () => {
    if (v || loading) return;
    loading = true;
    const u = await getSrc().catch(() => null);
    loading = false;
    if (!u || !inside || v) return;
    v = h('video', { class: 'scrub-video', playsinline: true, preload: 'auto', style: { objectFit: fit } });
    v.muted = true; v.src = u;
    v.addEventListener('loadedmetadata', go);
    v.addEventListener('seeked', () => { seeking = false; v?.classList.add('on'); go(); });
    bar = h('div', { class: 'scrub-bar' });
    into.append(v); host.append(bar);
  };
  host.addEventListener('mousemove', e => {
    const r = host.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    inside = true; want = f; start(); go();
    if (bar) bar.style.left = (f * 100) + '%';
  });
  host.addEventListener('mouseleave', () => {
    inside = false;
    if (v) { v.removeAttribute('src'); v.load(); v.remove(); }
    bar?.remove(); v = bar = null; want = null; seeking = false;
  });
}
async function makeVideoThumb(m) {
  if (thumbQueue.has(m.id) || missingMedia.has(m.id)) return;
  thumbQueue.add(m.id);
  try {
    const u = await mediaSrc(m); if (!u) return;
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = u;
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = rej; setTimeout(rej, 15000); });
    // Alpha overlays often start empty (a lower third animating in), so take their still from the middle.
    v.currentTime = m.overlay ? v.duration / 2 : Math.min(trimOf(m)[0] || 1, Math.max(0, v.duration - 0.1));
    await new Promise((res, rej) => { v.onseeked = res; setTimeout(rej, 15000); });
    const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * (v.videoHeight / v.videoWidth || 9 / 16));
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    m.thumb = m.overlay ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.72); m.dur = v.duration;
    v.removeAttribute('src'); v.load();
    save();
    const img = $(`#bin-body .media-item[data-id="${m.id}"] .mthumb`);
    if (img) { img.querySelector('.media-fill')?.replaceWith(h('div', { class: 'media-fill' }, h('img', { src: m.thumb, alt: '' }))); }
  } catch {} finally { thumbQueue.delete(m.id); }
}

function binMedia(body) {
  binDropZone(body);
  body.append(h('div', { class: 'bin-toolbar' },
    h('button', { class: 'small-btn', onclick: () => pickFiles('image/*,video/*,.mov,.mxf,.mkv,.webm,.avi,.psd,.pptx', importFiles) }, icon('plus'), h('span', {}, 'Import', h('span', { class: 'lbl-more' }, ' Media'))),
    h('button', { class: 'small-btn', title: 'Download from YouTube', onclick: () => openYouTube() }, icon('youtube'), h('span', { class: 'lbl-extra' }, 'YouTube')),
    h('button', { class: 'small-btn', title: 'Show a camera live', onclick: () => addCameraSource() }, icon('camera'), h('span', { class: 'lbl-extra' }, h('span', { class: 'lbl-more' }, 'Live '), 'Camera')),
    h('button', { class: 'small-btn', title: 'Show a web page', onclick: () => addWebSource() }, icon('web'), h('span', { class: 'lbl-extra' }, 'Web', h('span', { class: 'lbl-more' }, ' Source'))),
    h('button', { class: 'small-btn', onclick: async () => {
      const v = await ask('New Colour / Gradient', [{ key: 'n', label: 'Name', value: 'Solid' }, { key: 'c', label: 'Colour', type: 'color', value: '#1d3557' }, { key: 'css', label: 'Or CSS background (gradient)', placeholder: 'linear-gradient(135deg,#000,#333)' }]);
      if (v) { data.media.push({ id: uid(), name: v.n || 'Colour', type: 'color', css: v.css.trim() || v.c, folder: ui.mediaFolder || undefined }); commit(); renderBin(); }
    } }, icon('plus'), 'Colour'),
    missingMedia.size ? h('button', { class: 'small-btn danger', onclick: relinkDialog }, `Relink ${missingMedia.size} Missing…`) : null,
    h('span', { class: 'spacer' }), thumbSlider()),
    folderBar('media', body));
  const grid = h('div', { class: 'media-grid' });
  const items = binItems('media');
  for (const m of items) {
    const miss = missingMedia.has(m.id);
    const [inPt, outPt] = trimOf(m);
    const conv = converting.get(m.id);
    const kind = conv != null ? `converting ${Math.round(conv)}%` : miss ? 'missing' : m.overlay && m.type === 'video' ? ['alpha', m.dur ? fmtClock((outPt ?? m.dur) - inPt) : ''].filter(Boolean).join(' · ') : m.type === 'color' ? (m.animate ? 'motion' : 'colour') : m.type === 'camera' ? 'live camera' : m.type === 'web' ? 'web source'
      : m.type === 'video' ? [inPt || outPt ? 'trimmed' : 'video', m.mute ? 'muted' : '', rateOf(m) !== 1 ? fmtRate(m.rate) : '', m.dur ? fmtClock((outPt ?? m.dur) - inPt) : ''].filter(Boolean).join(' · ') : m.type;
    // Cameras (and VDO.Ninja feeds) show what they're capturing right now; videos show a still frame.
    const liveThumb = ui.mode === 'show' && (m.type === 'camera' || (m.type === 'web' && isNinjaURL(m.url)));
    const visual = m.type === 'video' && m.thumb ? h('div', { class: 'media-fill' }, h('img', { src: m.thumb, alt: '' })) : mediaNode(m, { play: liveThumb, muted: true });
    const th = h('div', { class: 'mthumb' + (liveThumb ? ' live-thumb' : '') + (miss ? ' missing' : '') + (m.overlay ? ' alpha-thumb' : '') }, visual, h('span', { class: 'kind' + (m.type === 'camera' || m.type === 'web' ? ' live-src' : '') + (miss ? ' miss' : '') + (m.overlay ? ' alpha' : '') + (conv != null ? ' conv' : '') }, kind));
    const it = h('div', { class: 'media-item' + (isSel('media', m.id) ? ' sel' : ''), 'data-id': m.id, draggable: 'true' }, th, h('div', { class: 'mname' }, m.name), m.cueTo ? cueTag(m.cueTo, 24) : null);
    if (m.type === 'video' && !m.thumb && !miss && conv == null) makeVideoThumb(m);
    if (m.type === 'video' && m.loop !== false && !m.cueTo) th.append(h('span', { class: 'loop-tag', title: 'This video loops (right-click › Loop to turn it off)' }, 'Loop'));
    if (m.type === 'video' && !miss && conv == null) hoverScrub(th, () => mediaSrc(m), { range: d => { const [a, b] = trimOf(m); return [a || 0, b ?? d]; }, fit: m.fit === 'contain' ? 'contain' : 'cover' });
    it.onclick = e => { if (selClick(e, 'media', m.id, binItems('media').map(x => x.id))) return; conv != null ? toast('Still converting ' + m.name + '…') : miss ? relinkDialog() : armOrSetMedia(m.id); };
    it.ondragstart = e => e.dataTransfer.setData('text/media', m.id);
    it.oncontextmenu = e => { e.preventDefault(); const sel = selFor('media', m.id, data.media); if (sel.length > 1) return mediaMultiMenu(e, sel); showMenu(e.clientX, e.clientY, [
      { label: 'Rename…', onClick: async () => { const v = await ask('Rename', [{ key: 'n', label: 'Name', value: m.name }]); if (v?.n) { m.name = v.n; commit(); renderBin(); } } },
      !miss ? cueMenuItem(m, m.name) : null,
      moveMenu('media', m),
      m.type === 'video' || m.type === 'image' ? { label: 'Play Over Background (Overlay)', checked: !!m.overlay, onClick: () => { m.overlay = !m.overlay; if (!m.overlay && live.overlayId === m.id) live.overlayId = null; if (m.overlay && live.mediaId === m.id) live.mediaId = null; commit(); renderBin(); broadcast(); } } : null,
      m.type === 'video' ? { label: 'Trim (In / Out Points)…', onClick: () => trimDialog(m) } : null,
      m.type === 'camera' ? { label: 'Camera Settings…', onClick: () => addCameraSource(m) } : null,
      m.type === 'web' ? { label: 'Edit URL…', onClick: () => addWebSource(m) } : null,
      m.type === 'video' ? speedMenu(m) : null,
      m.type === 'video' ? { label: 'Mute Sound', checked: !!m.mute, onClick: () => { m.mute = !m.mute; commit(); renderBin(); broadcast(); toast(m.mute ? `“${m.name}” will play with no sound` : `“${m.name}” plays with sound again`); } } : null,
      m.type === 'video' ? { label: m.cueTo ? 'Loop (off, plays once for its Cue To)' : 'Loop', checked: m.loop !== false && !m.cueTo, onClick: () => { m.loop = m.loop === false; commit(); broadcast(); } } : null,
      m.type !== 'color' && m.type !== 'web' ? { label: 'Fit', sub: FIT_OPTIONS.filter(([v]) => m.type === 'camera' ? v : true).map(([v, l]) => ({ label: l, checked: (m.fit || '') === v, onClick: () => { m.fit = v; commit(); renderBin(); broadcast(); } })) } : null,
      m.type === 'color' ? { label: 'Animate', checked: !!m.animate, onClick: () => { m.animate = !m.animate; commit(); renderBin(); broadcast(); } } : null,
      miss ? { label: 'Relink…', onClick: relinkDialog } : null,
      showFileItem(m),
      { label: 'Add to Playlist', sub: data.playlists.map(pl => ({ label: pl.name, onClick: () => { pl.items.push({ id: uid(), type: 'media', mediaId: m.id }); commit(); renderSidebar(); } })) },
      '-',
      { label: 'Copy', onClick: () => copyItems('media', [m]) },
      pasteMenuItem('media'),
      '-',
      { label: 'Delete', onClick: () => deleteMediaItems([m]) },
    ]); };
    grid.append(it);
  }
  // Thumbnail size (the slider in the toolbar); a click on empty space clears the selection.
  grid.style.setProperty('--thumb', thumbSize() + 'px');
  grid.addEventListener('click', e => { if (!e.target.closest('.media-item')) setSel('media', []); });
  body.oncontextmenu = e => binBlankMenu(e, 'media');
  body.append(grid);
  if (!items.length) body.append(h('div', { class: 'empty', style: { position: 'static', padding: '30px' } }, data.media.length ? 'Nothing matches.' : 'No media yet. Import, drop files here, or download from YouTube.'));
  markBinLive();
}

// ---------- Trim: in/out points for a video or audio file ----------
function trimDialog(m) {
  const isAudio = data.audio.includes(m);
  const el = h(isAudio ? 'audio' : 'video', { controls: true, preload: 'auto', class: 'trim-media' });
  mediaSrc(m).then(u => u && (el.src = u));
  const inI = h('input', { type: 'number', min: '0', step: '0.1' }), outI = h('input', { type: 'number', min: '0', step: '0.1', placeholder: 'end' });
  inI.value = m.in ? (+m.in).toFixed(1) : '0'; outI.value = m.out ? (+m.out).toFixed(1) : '';
  const now = h('span', { class: 'a-time' }, '0:00');
  el.ontimeupdate = () => {
    now.textContent = fmtClock(el.currentTime) + '.' + Math.floor((el.currentTime % 1) * 10);
    const o = +outI.value; if (o && el.currentTime >= o) { el.pause(); el.currentTime = o; }
  };
  const fi = h('input', { type: 'number', min: '0', max: '30', step: '0.5', placeholder: String(data.settings.audioFadeIn ?? 0.5) });
  const fo = h('input', { type: 'number', min: '0', max: '30', step: '0.5', placeholder: String(data.settings.audioFadeOut ?? 2) });
  fi.value = m.fadeIn ?? ''; fo.value = m.fadeOut ?? '';
  const body = h('div', { class: 'form trim' }, el,
    h('div', { class: 'irow' }, h('label', {}, 'Playhead'), h('div', { class: 'inline' }, now,
      h('button', { class: 'small-btn', onclick: () => { inI.value = el.currentTime.toFixed(1); } }, 'Set In Here'),
      h('button', { class: 'small-btn', onclick: () => { outI.value = el.currentTime.toFixed(1); } }, 'Set Out Here'),
      h('button', { class: 'small-btn', onclick: () => { el.currentTime = +inI.value || 0; el.play(); } }, 'Play from In'))),
    h('div', { class: 'irow' }, h('label', {}, 'In (s)'), inI),
    h('div', { class: 'irow' }, h('label', {}, 'Out (s)'), outI),
    isAudio ? h('div', { class: 'irow' }, h('label', {}, 'Fades (s)'), h('div', { class: 'inline' }, h('span', { class: 'hint-text' }, 'In'), fi, h('span', { class: 'hint-text' }, 'Out'), fo)) : null,
    h('div', { class: 'hint-text' }, isAudio ? 'The track plays from In to Out, fading in and out. Leave fades blank to use the Audio bin’s defaults.' : 'The video plays (and loops) between In and Out.'));
  const close = openModal('Trim – ' + m.name, body, [
    { label: 'Clear Points', onClick: () => { inI.value = '0'; outI.value = ''; } },
    { label: 'Cancel', onClick: () => { el.pause(); close(); } },
    { label: 'Save', primary: true, onClick: () => {
      const a = Math.max(0, +inI.value || 0), b = +outI.value || 0;
      if (b && b <= a) return toast('Out must be after In');
      m.in = a || undefined; m.out = b || undefined;
      if (isAudio) { m.fadeIn = fi.value === '' ? undefined : +fi.value; m.fadeOut = fo.value === '' ? undefined : +fo.value; }
      if (!isAudio) delete m.thumb; // retake the still at the new in point
      el.pause(); close(); commit(); renderBin(); broadcast();
    } },
  ], { wide: true });
}
function markBinLive() {
  $$('#bin-body .media-grid .media-item').forEach(n => n.classList.toggle('live', n.dataset.id === live.mediaId || n.dataset.id === live.overlayId));
  $$('#bin-body .prop-grid .media-item').forEach(n => n.classList.toggle('live', live.props.includes(n.dataset.id)));
  $$('#bin-body tr[data-aid]').forEach(n => n.classList.toggle('live', n.dataset.aid === live.audioId));
  $$('#bin-body [data-msg]').forEach(b => { const on = live.message?.id === b.dataset.msg; b.textContent = on ? 'Hide' : 'Show'; b.classList.toggle('on', on); });
}
function binAudio(body) {
  binDropZone(body);
  const cont = h('input', { type: 'checkbox' }); cont.checked = !!data.settings.audioContinue;
  cont.onchange = () => { data.settings.audioContinue = cont.checked; commit(); };
  const fi = h('input', { type: 'number', min: '0', max: '30', step: '0.5', class: 'num-sm', title: 'Default fade-in (seconds)' }); fi.value = data.settings.audioFadeIn ?? 0.5;
  const fo = h('input', { type: 'number', min: '0', max: '30', step: '0.5', class: 'num-sm', title: 'Default fade-out (seconds)' }); fo.value = data.settings.audioFadeOut ?? 2;
  fi.onchange = () => { data.settings.audioFadeIn = clamp(+fi.value || 0, 0, 30); commit(); };
  fo.onchange = () => { data.settings.audioFadeOut = clamp(+fo.value || 0, 0, 30); commit(); };
  body.append(h('div', { class: 'bin-toolbar' },
    h('button', { class: 'small-btn', onclick: () => pickFiles('audio/*', importFiles) }, icon('plus'), 'Import Audio'),
    h('button', { class: 'small-btn', onclick: () => openYouTube('audio') }, icon('youtube'), ' YouTube'),
    h('label', { class: 'bar-field chk' }, cont, 'Play next automatically'),
    h('label', { class: 'bar-field' }, 'Fade in', fi, 's'), h('label', { class: 'bar-field' }, 'out', fo, 's'),
    missingMedia.size ? h('button', { class: 'small-btn danger', onclick: relinkDialog }, `Relink ${missingMedia.size} Missing…`) : null),
    folderBar('audio', body));
  const tb = h('table', { class: 'bin-table' }, h('tr', {}, h('th', {}, '#'), h('th', { class: 'grow' }, 'Name'), h('th', {}, 'Length'), h('th', {}, 'Folder'), h('th', {}, '')));
  const items = binItems('audio');
  items.forEach((a, i) => {
    const miss = missingMedia.has(a.id), [inPt, outPt] = trimOf(a);
    const tr = h('tr', { class: 'clickable' + (miss ? ' missing' : '') + (isSel('audio', a.id) ? ' sel' : ''), 'data-aid': a.id, draggable: 'true' }, h('td', {}, String(i + 1)),
      h('td', {}, a.name, miss ? h('span', { class: 'ks-tag miss' }, 'Missing') : null, inPt || outPt ? h('span', { class: 'ks-tag' }, 'Trimmed') : null, a.loop ? h('span', { class: 'ks-tag' }, 'Loop') : null, a.cueTo ? cueTag(a.cueTo, 30) : null),
      h('td', { class: 'hint-text' }, a.dur ? fmtClock((outPt ?? a.dur) - inPt) : ''), h('td', { class: 'hint-text' }, a.folder || ''),
      h('td', {}, h('button', { class: 'icon-btn', html: I.trash, title: 'Delete', onclick: e => { e.stopPropagation(); deleteAudioItems([a]); } })));
    tr.onclick = e => { if (selClick(e, 'audio', a.id, binItems('audio').map(x => x.id))) return; miss ? relinkDialog() : playAudio(a.id); };
    tr.ondragstart = e => e.dataTransfer.setData('text/audio', a.id);
    tr.oncontextmenu = e => { e.preventDefault(); const sel = selFor('audio', a.id, data.audio); if (sel.length > 1) return audioMultiMenu(e, sel); showMenu(e.clientX, e.clientY, [
      { label: 'Rename…', onClick: async () => { const v = await ask('Rename', [{ key: 'n', label: 'Name', value: a.name }]); if (v?.n) { a.name = v.n; commit(); renderBin(); } } },
      { label: 'Loop', checked: !!a.loop, onClick: () => { a.loop = !a.loop; commit(); renderBin(); if (live.audioId === a.id) renderTransport(); } },
      cueMenuItem(a, a.name),
      moveMenu('audio', a),
      { label: 'Trim & Fades…', onClick: () => trimDialog(a) },
      miss ? { label: 'Relink…', onClick: relinkDialog } : null,
      showFileItem(a),
      '-',
      { label: 'Copy', onClick: () => copyItems('audio', [a]) },
      pasteMenuItem('audio'),
      { label: 'Delete', onClick: () => deleteAudioItems([a]) },
    ]); };
    if (!a.dur && !miss) mediaSrc(a).then(u => { if (!u) return; const t = new Audio(); t.preload = 'metadata'; t.src = u; t.onloadedmetadata = () => { a.dur = t.duration; save(); const c = tr.children[2]; if (c) c.textContent = fmtClock((trimOf(a)[1] ?? a.dur) - trimOf(a)[0]); }; });
    tb.append(tr);
  });
  tb.addEventListener('click', e => { if (!e.target.closest('tr[data-aid]')) setSel('audio', []); });
  body.oncontextmenu = e => binBlankMenu(e, 'audio');
  body.append(tb);
  if (!items.length) body.append(h('div', { class: 'empty', style: { position: 'static', padding: '30px' } }, data.audio.length ? 'Nothing matches.' : 'No audio yet. Import, drop audio files here, or download from YouTube.'));
  markBinLive();
}
function toggleProp(id) {
  const on = !live.props.includes(id);
  live.props = on ? [...live.props, id] : live.props.filter(x => x !== id);
  live.propStarts ||= {};
  if (on) {
    // The animated lower third plays in, holds, plays out — then switches itself off.
    const st = live.propStarts[id] = Date.now(), pr = data.props.find(x => x.id === id), total = pr?.kind === 'l3' ? l3Total(pr.l3 || {}) : 0;
    if (total) setTimeout(() => { if (live.propStarts[id] === st && live.props.includes(id)) { live.props = live.props.filter(x => x !== id); broadcast(); markBinLive(); } }, total * 1000 + 100);
  }
  broadcast();
}
// ---------- Colour picker (like Photoshop's): a saturation/brightness field, a rainbow hue strip, and exact values ----------
const hsvToRgb = (hh, ss, vv) => { const f = n => { const k = (n + hh / 60) % 6; return Math.round(255 * (vv - vv * ss * Math.max(0, Math.min(k, 4 - k, 1)))); }; return [f(5), f(3), f(1)]; };
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hh = 0;
  if (d) hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hh * 60 + 360) % 360, mx ? d / mx : 0, mx];
}
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
const hexToRgb = x => { const m = hexOk(x); return m ? [1, 3, 5].map(i => parseInt(m.slice(i, i + 2), 16)) : null; };
// A picker for one colour at a time: setHex() to show another colour, onChange(hex) while it's moved.
function colourPicker(onChange) {
  let H = 0, S = 0, V = 0, before = '#000000';
  const field = h('div', { class: 'cp-field' }, h('div', { class: 'cp-white' }), h('div', { class: 'cp-black' }), h('div', { class: 'cp-dot' }));
  const hue = h('div', { class: 'cp-hue' }, h('div', { class: 'cp-hue-mark' }));
  const now = h('div', { class: 'cp-now' }), was = h('div', { class: 'cp-was', title: 'Click to go back to this colour' });
  const num = (max, unit) => { const i = h('input', { type: 'number', min: 0, max, step: 1 }); return [i, h('span', { class: 'cp-unit' }, unit)]; };
  const [iH, uH] = num(360, '°'), [iS, uS] = num(100, '%'), [iB, uB] = num(100, '%'), [iR] = num(255, ''), [iG] = num(255, ''), [iBl] = num(255, '');
  const iHex = h('input', { type: 'text', class: 'cp-hex', maxlength: 7, spellcheck: 'false' });
  const row = (lbl, inp, unit) => h('label', { class: 'cp-row' }, h('span', {}, lbl), inp, unit || h('span', { class: 'cp-unit' }));
  const values = h('div', { class: 'cp-values' },
    h('div', { class: 'cp-swatches' }, h('div', { class: 'cp-sw-lbl' }, 'new'), now, was, h('div', { class: 'cp-sw-lbl' }, 'current')),
    h('div', { class: 'cp-cols' },
      h('div', {}, row('H', iH, uH), row('S', iS, uS), row('B', iB, uB)),
      h('div', {}, row('R', iR), row('G', iG), row('B', iBl))),
    h('label', { class: 'cp-row cp-hexrow' }, h('span', {}, '#'), iHex));
  const hex = () => rgbToHex(...hsvToRgb(H, S, V));
  const draw = (skip) => {
    const [r, g, b] = hsvToRgb(H, S, V), x = hex();
    field.style.background = `hsl(${H}, 100%, 50%)`;
    Object.assign($('.cp-dot', field).style, { left: S * 100 + '%', top: (1 - V) * 100 + '%', borderColor: V > 0.6 && S < 0.4 ? '#000' : '#fff' });
    $('.cp-hue-mark', hue).style.top = (1 - H / 360) * 100 + '%';
    now.style.background = x;
    if (skip !== 'hsb') { iH.value = Math.round(H); iS.value = Math.round(S * 100); iB.value = Math.round(V * 100); }
    if (skip !== 'rgb') { iR.value = r; iG.value = g; iBl.value = b; }
    if (skip !== 'hex') iHex.value = x.slice(1);
  };
  const changed = skip => { draw(skip); onChange?.(hex()); };
  const drag = (el, fn) => el.addEventListener('pointerdown', e => {
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    const move = ev => { const r = el.getBoundingClientRect(); fn(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))); changed(); };
    move(e); el.onpointermove = move; el.onpointerup = () => (el.onpointermove = null);
  });
  drag(field, (x, y) => { S = x; V = 1 - y; });
  drag(hue, (x, y) => { H = Math.min(359.9, (1 - y) * 360); });
  const clamp01 = (v, m) => Math.min(m, Math.max(0, +v || 0));
  [iH, iS, iB].forEach(i => (i.oninput = () => { H = clamp01(iH.value, 360) % 360; S = clamp01(iS.value, 100) / 100; V = clamp01(iB.value, 100) / 100; changed('hsb'); }));
  [iR, iG, iBl].forEach(i => (i.oninput = () => { [H, S, V] = rgbToHsv(clamp01(iR.value, 255), clamp01(iG.value, 255), clamp01(iBl.value, 255)); changed('rgb'); }));
  iHex.oninput = () => { const c = hexToRgb(iHex.value); if (c) { [H, S, V] = rgbToHsv(...c); changed('hex'); } };
  iHex.onblur = () => draw();
  was.onclick = () => { setHex(before); onChange?.(before); };
  const setHex = x => { const c = hexToRgb(x) || [0, 0, 0]; [H, S, V] = rgbToHsv(...c); before = rgbToHex(...c); was.style.background = before; draw(); };
  return { el: h('div', { class: 'cp' }, field, hue, values), setHex, get hex() { return hex(); } };
}
// Colours of the animated lower third: the line and the corner gradient, chosen with the picker.
function colourL3(pr) {
  const l = pr.l3 ||= {};
  const orig = { accent: hexOk(l.accent) || '#ffffff', glow: hexOk(l.glow) || '#000000' };
  const cur = { ...orig };
  let which = 'glow';
  const showLive = () => { if (live.props.includes(pr.id)) { live.propStarts[pr.id] = Date.now() - L3_IN * 1000; broadcast(); } }; // new colours without replaying the entrance
  const apply = () => { l.accent = cur.accent; l.glow = cur.glow; showLive(); };
  const picker = colourPicker(x => { cur[which] = x; tabs.forEach(t => t.dataset.k === which && ($('.cp-tab-sw', t).style.background = x)); apply(); });
  const tab = (k, label) => { const t = h('button', { class: 'cp-tab', 'data-k': k, onclick: () => select(k) }, h('span', { class: 'cp-tab-sw', style: { background: cur[k] } }), label); return t; };
  const tabs = [tab('glow', 'Corner gradient'), tab('accent', 'Line')];
  const select = k => { which = k; tabs.forEach(t => t.classList.toggle('on', t.dataset.k === k)); picker.setHex(cur[k]); };
  const body = h('div', { class: 'cp-wrap' }, h('div', { class: 'cp-tabs' }, tabs), picker.el,
    h('div', { class: 'hint-text' }, live.props.includes(pr.id) ? 'The lower third on screen changes as you go.' : 'Switch the lower third on to see the colours on screen as you choose them.'));
  select('glow');
  const close = openModal('Lower Third Colours', body, [
    { label: 'Cancel', onClick: () => { Object.assign(cur, orig); apply(); close(); } },
    { label: 'OK', primary: true, onClick: () => { apply(); commit(); renderBin(); close(); } },
  ], { cls: 'cp-modal' });
}
async function editL3(pr) {
  const l = pr.l3 ||= {};
  const v = await ask('Lower Third', [
    { key: 'name', label: 'Name', value: l.name ?? '' }, { key: 'title', label: 'Title', value: l.title ?? '' },
    { key: 'hold', label: 'Stays on for (seconds, 0 = until you click it off)', type: 'number', value: l.hold ?? 4 },
    { key: 'pname', label: 'Prop name (in the list)', value: pr.name }]);
  if (!v) return;
  Object.assign(l, { name: v.name, title: v.title, hold: Math.max(0, Math.min(600, parseFloat(v.hold) || 0)) });
  pr.name = v.pname || pr.name;
  commit(); renderBin();
  if (live.props.includes(pr.id)) broadcast();
}
function binProps(body) {
  body.append(h('div', { class: 'bin-toolbar' }, h('button', { class: 'small-btn', onclick: newProp }, icon('plus'), 'New Prop'), h('span', { class: 'hint' }, 'Click to toggle a prop on/off · right-click to edit')));
  const grid = h('div', { class: 'prop-grid' });
  for (const pr of data.props) {
    const th = h('div', { class: 'mthumb' }); const c = makeScreen(th);
    c.append(h('div', { class: 'media-fill', style: { background: 'linear-gradient(135deg,#2a2a2a,#151515)' } }));
    renderProp(c, pr, { still: true });
    const it = h('div', { class: 'media-item', 'data-id': pr.id }, th, h('div', { class: 'mname' }, pr.name));
    it.onclick = () => toggleProp(pr.id);
    it.oncontextmenu = e => { e.preventDefault(); showMenu(e.clientX, e.clientY, [
      { label: pr.kind === 'l3' ? 'Edit Name & Title…' : 'Edit Prop', onClick: () => (pr.kind === 'l3' ? editL3(pr) : editProp(pr)) },
      pr.kind === 'l3' ? { label: 'Colours…', onClick: () => colourL3(pr) } : null,
      { label: 'Rename…', onClick: async () => { const v = await ask('Rename Prop', [{ key: 'n', label: 'Name', value: pr.name }]); if (v?.n) { pr.name = v.n; commit(); renderBin(); } } },
      { label: 'Duplicate', onClick: () => { const c2 = clone(pr); c2.id = uid(); c2.name += ' copy'; data.props.push(c2); commit(); renderBin(); } },
      '-',
      { label: 'Delete', onClick: () => { data.props = data.props.filter(x => x !== pr); live.props = live.props.filter(x => x !== pr.id); commit(); renderBin(); broadcast(); } },
    ]); };
    grid.append(it);
  }
  body.append(grid);
  markBinLive();
}
async function newProp() {
  const v = await ask('New Prop', [{ key: 'n', label: 'Name', value: 'Prop' }, { key: 't', label: 'Text', value: 'Your text' }, { key: 's', label: 'Style', type: 'select', value: 'l3', options: [{ value: 'l3', label: 'Animated lower third – name & title' }, { value: 'lower', label: 'Lower third (box)' }, { value: 'bug', label: 'Corner bug' }, { value: 'banner', label: 'Top banner' }] }]);
  if (!v) return;
  if (v.s === 'l3') {
    const pr = { id: uid(), name: v.n || 'Lower Third', kind: 'l3', l3: { name: v.t || 'Speaker Name', title: 'Title', hold: 4, w: 820, accent: '#ffffff' }, elements: [] };
    data.props.push(pr); commit(); renderBin(); return editL3(pr);
  }
  const T = baseTheme({ font: 'Montserrat', shadow: false });
  const geo = { lower: [90, 850, 900, 140, 48, 'left'], bug: [1600, 40, 280, 90, 30, 'center'], banner: [0, 0, 1920, 120, 48, 'center'] }[v.s];
  const [x, y, w, hh, size, align] = geo;
  data.props.push({ id: uid(), name: v.n || 'Prop', elements: [
    { id: uid(), type: 'shape', x, y, w, h: hh, fill: '#000000', fillAlpha: 0.7, radius: v.s === 'banner' ? 0 : 10 },
    { ...textElFromTheme(v.t, { ...T, size, align }), x: x + 20, y, w: w - 40, h: hh, padding: 8 } ] });
  commit(); renderBin();
}
async function showMessage(m) {
  if (live.message?.id === m.id) { live.message = null; return broadcast(); }
  const custom = [...new Set([...m.text.matchAll(/\{([^{}]+)\}/g)].map(x => x[1]).filter(k => !TOKEN_RE.test('{' + k + '}')))];
  let text = m.text;
  if (custom.length) {
    const v = await ask('Show “' + m.name + '”', custom.map(k => ({ key: k, label: k, value: m.last?.[k] || '' })), 'Show');
    if (!v) return;
    m.last = v; save();
    for (const k of custom) text = text.split('{' + k + '}').join(v[k]);
  }
  live.message = { id: m.id, text }; broadcast();
}
function binMessages(body) {
  body.append(h('div', { class: 'bin-toolbar' }, h('button', { class: 'small-btn', onclick: () => { data.messages.push({ id: uid(), name: 'New Message', text: 'Message text' }); commit(); renderBin(); } }, icon('plus'), 'New Message'),
    h('span', { class: 'hint', title: 'For a named timer, type {timer:Name}' }, 'Type {clock}, {date} or {timer1} to show the time, date or a timer. Any other word in { } is asked for when shown')));
  const tb = h('table', { class: 'bin-table' }, h('tr', {}, h('th', {}, 'Name'), h('th', { class: 'grow' }, 'Text'), h('th', {}, ''), h('th', {}, '')));
  data.messages.forEach((m, i) => {
    const n = h('input', { type: 'text' }); n.value = m.name; n.onchange = () => { m.name = n.value; commit(); };
    const t = h('input', { type: 'text' }); t.value = m.text; t.onchange = () => { m.text = t.value; commit(); };
    tb.append(h('tr', {}, h('td', {}, h('div', { class: 'm-name' }, n)), h('td', {}, t),
      h('td', {}, h('button', { class: 'small-btn', 'data-msg': m.id, onclick: () => showMessage(m) }, 'Show')),
      h('td', {}, h('button', { class: 'icon-btn', html: I.trash, onclick: () => { if (live.message?.id === m.id) live.message = null; data.messages.splice(i, 1); commit(); renderBin(); broadcast(); } }))));
  });
  body.append(tb);
  markBinLive();
}
function timerStart(t) { if (t.running) return; t.running = true; t.startedAt = Date.now(); save(); broadcast(); renderTimersUI(); }
function timerStop(t) { if (!t.running) return; t.elapsed += (Date.now() - t.startedAt) / 1000; t.running = false; save(); broadcast(); renderTimersUI(); }
function timerReset(t) { t.elapsed = 0; t.startedAt = Date.now(); save(); broadcast(); renderTimersUI(); }
// ---------- A timer on the Audience screen ----------
// 'full' fills the screen in the colour and wordmark last chosen for template slides, and goes when a slide goes live;
// 'corner' sits over whatever is showing until it's hidden.
const timerMode = () => (data.settings.timerScreen === 'corner' ? 'corner' : 'full');
function timerPayload() {
  const t = live.timerId && data.timers.find(x => x.id === live.timerId); if (!t) return null;
  const pref = tplPrefs();
  return { id: t.id, name: t.name, mode: timerMode(), tpl: { id: 'timer', set: pref.set, clean: !!pref.clean, centre: commenceSet().centre } };
}
function showTimer(id) { live.timerId = live.timerId === id ? null : id; if (live.timerId && timerMode() === 'full') { live.logo = false; endCommence(); hideAnnounce(); } broadcast(); markTimers(); }
function hideTimer() { if (!live.timerId) return; live.timerId = null; broadcast(); markTimers(); }
function markTimers() {
  $$('[data-show-timer]').forEach(b => {
    const on = live.timerId === b.dataset.showTimer; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Take this timer off the big screen' : 'Show this timer on the big screen'; if (b.classList.contains('small-btn')) b.textContent = on ? 'Hide' : 'Show';
  });
}
const newTimer = (type, name) => { data.timers.push({ id: uid(), name, type, duration: 600, target: '10:00', running: false, startedAt: 0, elapsed: 0, overrun: true }); commit(); renderBin(); renderQuickTimers(); };
function binTimers(body) {
  const where = h('div', { class: 'toggle-group', id: 'timer-where', title: 'How a timer looks on the big screen' }, [['full', 'Full screen'], ['corner', 'Corner']].map(([v, l]) => h('button', { class: timerMode() === v ? 'on' : '', 'aria-pressed': String(timerMode() === v), onclick: () => { data.settings.timerScreen = v; commit(); broadcast(); renderBin(); } }, l)));
  body.append(h('div', { class: 'bin-toolbar' },
    h('button', { class: 'small-btn', onclick: () => newTimer('countdown', 'Timer ' + (data.timers.length + 1)) }, icon('plus'), 'New Timer'),
    h('button', { class: 'small-btn', title: 'Counts up from zero, for an activity or a quiz', onclick: () => newTimer('countup', 'Stopwatch') }, icon('plus'), 'New Stopwatch'),
    h('span', { class: 'spacer' }), h('span', { class: 'hint lbl-more' }, 'On the big screen'), where));
  const tb = h('table', { class: 'bin-table' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Name'), h('th', {}, 'Type'), h('th', {}, 'Setting'), h('th', {}, 'Time'), h('th', {}, ''), h('th', {}, ''), h('th', {}, '')));
  data.timers.forEach((t, i) => {
    const n = h('input', { type: 'text' }); n.value = t.name; n.onchange = () => { t.name = n.value; commit(); renderQuickTimers(); broadcast(); };
    const ty = h('select', {}, [['countdown', 'Countdown'], ['countup', 'Stopwatch'], ['totime', 'Countdown to time']].map(([v, l]) => h('option', { value: v, selected: t.type === v }, l)));
    ty.onchange = () => { t.type = ty.value; commit(); renderBin(); };
    let setting;
    if (t.type === 'countdown') { setting = h('input', { type: 'text', title: 'MM:SS or H:MM:SS' }); setting.value = fmtDur(t.duration); setting.onchange = () => { const parts = setting.value.split(':').map(Number).reverse(); t.duration = (parts[0] || 0) + (parts[1] || 0) * 60 + (parts[2] || 0) * 3600; commit(); broadcast(); }; }
    else if (t.type === 'totime') { setting = h('input', { type: 'time' }); setting.value = t.target; setting.onchange = () => { t.target = setting.value; commit(); broadcast(); }; }
    else setting = h('span', { class: 'empty-note' }, 'None');
    tb.append(h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, n), h('td', {}, ty), h('td', { style: { width: '110px' } }, setting),
      h('td', {}, h('span', { class: 'tval', 'data-timer': t.id }, fmtDur(timerValue(t)))),
      h('td', {}, h('span', { class: 'inline', style: { display: 'flex', gap: '4px' } },
        h('button', { class: 'icon-btn', title: t.running ? 'Stop' : 'Start', html: t.running ? I.pause : I.play, onclick: () => (t.running ? timerStop(t) : timerStart(t)) }),
        h('button', { class: 'icon-btn', title: 'Reset', html: I.reset, onclick: () => timerReset(t) }))),
      h('td', {}, h('button', { class: 'small-btn', 'data-show-timer': t.id, onclick: () => showTimer(t.id) }, 'Show')),
      h('td', {}, h('button', { class: 'icon-btn', title: 'Delete this timer', html: I.trash, onclick: () => { if (live.timerId === t.id) hideTimer(); data.timers.splice(i, 1); commit(); renderBin(); renderQuickTimers(); } }))));
  });
  body.append(tb, h('div', { class: 'hint-text tm-hint' }, 'You can also put a timer inside a slide, prop or message: type {timer1}, {timer2} or {timer:Name}.'));
  markTimers();
}
function binStage(body) {
  const lay = h('select', {}, [['current-next', 'Current / Next'], ['current-next-notes', 'Current / Next / Notes'], ['lyrics', 'Current Slide Only'], ['clock', 'Clock']].map(([v, l]) => h('option', { value: v, selected: data.settings.stageLayout === v }, l)));
  lay.onchange = () => { data.settings.stageLayout = lay.value; commit(); broadcast(); };
  const tm = h('select', {}, h('option', { value: '' }, 'First running timer'), data.timers.map(t => h('option', { value: t.id, selected: data.settings.stageTimer === t.id }, t.name)));
  tm.onchange = () => { data.settings.stageTimer = tm.value || null; commit(); broadcast(); };
  const msg = h('input', { type: 'text', placeholder: 'e.g. 5 minutes left' }); msg.value = live.stageMsg;
  const showBtn = h('button', { class: 'small-btn' + (live.stageMsgOn ? ' on' : ''), title: live.stageMsgOn ? 'Take the message off the stage screen' : 'Show this message on the stage screen' }, live.stageMsgOn ? 'Hide' : 'Show');
  showBtn.onclick = () => { live.stageMsg = msg.value; live.stageMsgOn = !live.stageMsgOn; broadcast(); renderBin(); };
  msg.onkeydown = e => { if (e.key === 'Enter') { live.stageMsg = msg.value; live.stageMsgOn = true; broadcast(); renderBin(); } };
  const prevHost = h('div', { class: 'stage-prev' });
  body.append(h('div', { class: 'stage-tab' }, h('div', { class: 'form' },
    h('div', { class: 'irow' }, h('label', {}, 'Layout'), lay),
    h('div', { class: 'irow' }, h('label', {}, 'Timer'), tm),
    h('div', { class: 'irow' }, h('label', {}, 'Message'), msg, showBtn),
    h('div', { class: 'irow' }, h('label', {}, 'Audience'), (() => { const c = h('input', { type: 'checkbox' }); c.checked = data.settings.stageAudience !== false;
      c.onchange = () => { data.settings.stageAudience = c.checked; commit(); broadcast(); renderBin(); };
      return h('label', { class: 'bar-field chk' }, c, 'Show a small picture of the Audience screen'); })()),
    ), h('div', { class: 'cm-preview st-col' }, prevHost, h('button', { class: 'take-btn cm-show', title: 'Open the stage display in its own window', onclick: () => openWin('stage') }, 'Open Stage Window'))));
  stagePrev = new StageView(prevHost);
  broadcast();
}

// ---------- Right panel: audio transport & timers ----------
function renderTransport() {
  const box = $('#audio-transport'); box.innerHTML = '';
  const a = data.audio.find(x => x.id === live.audioId);
  const play = h('button', { class: 'icon-btn', html: audio.paused ? I.play : I.pause, title: 'Play/Pause', onclick: () => { if (!a) return; if (audio.paused) playAudioEl(a); else fadeTo(0, 0.3, () => audio.pause()); setTimeout(renderTransport, 400); broadcast(); } });
  const stop = h('button', { class: 'icon-btn', html: I.stop, title: 'Stop', onclick: () => clearLayer('audio') });
  const seek = h('input', { type: 'range', min: '0', max: '1000', value: '0', id: 'a-seek' });
  seek.oninput = () => { if (audio.duration) audio.currentTime = (seek.value / 1000) * audio.duration; };
  const vol = h('input', { type: 'range', min: '0', max: '1', step: '0.01' }); vol.value = data.settings.volume ?? 0.9;
  const loop = h('input', { type: 'checkbox', disabled: !a }); loop.checked = !!a?.loop;
  loop.onchange = () => { if (!a) return; a.loop = loop.checked; commit(); if (ui.binTab === 'audio') renderBin(); };
  vol.oninput = () => { audio.volume = +vol.value; data.settings.volume = +vol.value; save(); };
  box.append(h('div', { class: 'audio-ui' }, h('div', { class: 'a-top' }, play, stop, h('span', { class: 'a-name' }, a ? a.name : 'No audio playing'), h('span', { class: 'a-time', id: 'a-time' }, '0:00')), seek, h('div', { class: 'a-vol' }, icon('audio'), vol, h('label', { class: 'bar-field chk a-loop', title: 'Play this track over and over' }, loop, 'Loop'))));
  updateTransportTime();
}
function updateTransportTime() {
  const t = $('#a-time'), s = $('#a-seek'); if (!t) return;
  const f = x => isFinite(x) ? `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}` : '0:00';
  t.textContent = live.audioId ? `${f(audio.currentTime)} / ${f(audio.duration)}` : '';
  if (audio.duration && document.activeElement !== s) s.value = (audio.currentTime / audio.duration) * 1000;
}
audio.addEventListener('play', () => { renderTransport(); broadcast(); });
audio.addEventListener('pause', () => { renderTransport(); broadcast(); });
function renderQuickTimers() {
  const box = $('#quick-timers'); box.innerHTML = '';
  data.timers.forEach(t => box.append(h('div', { class: 'qt-row' }, h('span', { class: 'n' }, t.name),
    h('span', { class: 'v', 'data-timer': t.id }, fmtDur(timerValue(t))),
    h('button', { class: 'icon-btn tm-show', html: I.audience, 'data-show-timer': t.id, onclick: () => showTimer(t.id) }),
    h('button', { class: 'icon-btn', title: t.running ? 'Stop' : 'Start', html: t.running ? I.pause : I.play, onclick: () => (t.running ? timerStop(t) : timerStart(t)) }),
    h('button', { class: 'icon-btn', title: 'Reset', html: I.reset, onclick: () => timerReset(t) }))));
  markTimers();
  if (!data.timers.length) box.append(h('div', { class: 'empty-note' }, 'No timers'));
}
function renderTimersUI() { renderQuickTimers(); if (ui.binTab === 'timers' && ui.mode === 'show') renderBin(); }
function tickTimers() {
  $$('[data-timer]').forEach(n => {
    const t = data.timers.find(x => x.id === n.dataset.timer); if (!t) return;
    const v = timerValue(t); n.textContent = fmtDur(v);
    n.classList.toggle('neg', v < 0); n.classList.toggle('run', !!t.running && v >= 0);
  });
}

// ---------- Windows ----------
// Audience / Stage Out: tick every screen it should be on — two audience screens, two stage monitors, any mix.
// Any screen other than this one is filled completely (full screen); this screen gets a window. PragatStage reopens
// them all next time.
async function screenMenu(kind, btn) {
  if (!desktop) return openWin(kind);
  const [screens, open] = await Promise.all([lumen.screens().catch(() => []), lumen.windowsState().catch(() => null)]);
  const what = kind === 'stage' ? 'Stage' : 'Audience';
  const on = open?.displays?.[kind] || [];
  const here = screens.find(s => s.control), others = screens.filter(s => !s.control);
  const toggle = (id, isOn) => (isOn ? lumen.closeWindow(kind, id) : lumen.openWindow(kind, id));
  const items = [
    ...others.map((s, i) => { const isOn = on.includes(s.id); return { label: `${s.label || 'Screen ' + (i + 2)} – ${s.width} × ${s.height} · full screen`, checked: isOn, onClick: () => toggle(s.id, isOn) }; }),
    others.length ? null : { label: 'No other screen. Plug in the projector or TV', disabled: true },
    '-',
    here ? (() => { const isOn = on.includes(here.id) || on.includes(null); return { label: 'This screen – in a window', checked: isOn, onClick: () => toggle(on.includes(null) ? null : here.id, isOn) }; })() : null,
    on.length ? '-' : null,
    on.length ? { label: on.length > 1 ? `Close All ${what} Screens` : `Close ${what}`, onClick: () => lumen.closeWindow(kind) } : null,
  ];
  const r = btn.getBoundingClientRect();
  showMenu(r.left, r.bottom + 4, items);
}
function openWin(kind) {
  if (desktop) return lumen.openWindow(kind === 'stage' ? 'stage' : 'output', null);
  const w = window.open(location.pathname + '?view=' + (kind === 'stage' ? 'stage' : 'output'), 'wp-' + kind, 'width=960,height=560');
  if (!w) toast('Pop-up blocked. Allow pop-ups for this page');
}
bc.onmessage = e => {
  if (e.data?.type === 'hello') { bcPending = false; broadcast(); }
  if (e.data?.type === 'key') handleKey({ key: e.data.key, shiftKey: e.data.shift, preventDefault() {}, target: document.body });
};

// ---------- Keyboard ----------
// A slider, tick box or the Arrangement list gives the keys back to the slides as soon as the mouse lets go of it.
document.addEventListener('pointerup', e => {
  if (!e.target.closest?.('#pres-bar, #bin, #right')) return;
  setTimeout(() => { const a = document.activeElement; if (a?.matches?.('input[type=range], input[type=checkbox]') && a.closest('#pres-bar, #bin, #right')) a.blur(); });
});
document.addEventListener('change', e => { if (e.target.id === 'arr-sel') e.target.blur(); });
function handleKey(e) {
  const mod = e.metaKey || e.ctrlKey;
  // Clear keys work everywhere, whatever is open.
  if (e.key === 'F7') { e.preventDefault(); toggleLogo(); return; }
  const fk = { F1: 'all', F2: 'slide', F3: 'media', F4: 'props', F5: 'messages', F6: 'audio' }[e.key];
  if (fk) { e.preventDefault(); clearLayer(fk); return; }
  // So do a clicker's two keys, in Edit, in Reflow and with a window open, once a slide is live. Long text boxes keep them.
  if ((e.key === 'PageDown' || e.key === 'PageUp') && !mod && !e.target.closest?.('textarea, [contenteditable=true]')) {
    const plain = ui.mode === 'show' && !modalStack.length;
    if (plain || (live.slideOn && liveSlide())) { e.preventDefault(); e.key === 'PageDown' ? next() : prev(); return; }
  }
  if (modalStack.length) {
    const top = modalStack[modalStack.length - 1];
    if (e.key === 'Escape') { e.preventDefault(); dismiss(top); }
    else if (e.key === 'Enter' && !e.target.closest?.('textarea')) { const p = top.buttons.find(b => b.primary); if (p) { e.preventDefault(); p.onClick(); } }
    return;
  }
  if (mod && e.key.toLowerCase() === 'z') { if (inField(e) && ui.mode !== 'edit') return; e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && ['1', '2', '3'].includes(e.key)) { e.preventDefault(); setMode(['show', 'edit', 'reflow'][+e.key - 1]); return; }
  if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); newPresentation(); return; }
  // The desktop app's File menu owns these shortcuts; the browser build handles them here.
  if (mod && !desktop) {
    const k = e.key.toLowerCase(), cmd = e.shiftKey ? { e: exportProjectDialog, y: openYouTube }[k] : { k: openKirtanSearch, s: saveProgramFile, o: openProgramOrProject }[k];
    if (cmd) { e.preventDefault(); cmd(); return; }
  }
  if (inField(e)) return;
  if (ui.mode === 'show' && selectionKey(e, mod)) return;
  if (!mod && (e.key === '[' || e.key === ']' || e.key === '\\')) { e.preventDefault(); nudgeLiveRate(e.key === '[' ? -0.25 : e.key === ']' ? 0.25 : 0); return; }
  if (ui.mode === 'edit') return editorKey(e);
  if (ui.mode !== 'show') return;
  if (previewOn() && (e.key === ' ' || e.key === 'Enter') && !e.shiftKey) { e.preventDefault(); take(); return; }
  if (['ArrowRight', 'ArrowDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey)) { e.preventDefault(); next(); return; }
  if (['ArrowLeft', 'ArrowUp'].includes(e.key) || (e.key === ' ' && e.shiftKey)) { e.preventDefault(); prev(); return; }
  if (mod && e.key.toLowerCase() === 'd') { const p = curPres(); if (p) { e.preventDefault(); duplicateSlide(p, ui.selSlide); } return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && curPres()) { e.preventDefault(); if (!e.repeat) deleteSlide(curPres(), ui.selSlide); return; }
  if (!mod && /^[a-z]$/i.test(e.key)) {
    const p = curPres();
    if (!p) return;
    const seq = seqOf(p), k = e.key.toLowerCase();
    const start = live.presId === p.id ? live.seq : -1;
    // Jump to the start of the next occurrence of a group with this hotkey (wrapping).
    const isStart = i => { const s = p.slides[seq[i]]; return i === 0 || p.slides[seq[i - 1]].groupId !== s.groupId; };
    for (let n = 1; n <= seq.length; n++) {
      const i = (start + n + seq.length) % seq.length, s = p.slides[seq[i]];
      if (groupOf(p, s.groupId)?.hotkey === k && !s.disabled && isStart(i)) { goLive(p.id, i); return; }
    }
  }
}
document.addEventListener('keydown', e => { if (VIEW === 'control') handleKey(e); });

// ---------- Ticker ----------
function tick() { tickTokens(); tickTimers(); updateScrub(); }
