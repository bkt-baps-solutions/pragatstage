'use strict';
/* Commencing tab: the screen shown before a sabha ("The Sabha will Commence Soon") and after it ("The Sabha has
   Concluded"). It shows the chosen centre's wordmark over one of four background colours, with a music track that
   loops quietly. Tracks are downloaded from YouTube (a suggested one, or any search) or added from the computer;
   several can be kept, but one is chosen to play. The screen sits above slides and media on the output, and taking
   a slide or video live takes it down (the music fades out). */

const COMMENCE_SUGGESTED = [
  { name: 'Purvana Punya Falya', url: 'https://www.youtube.com/watch?v=9vXh4X1exFA' },
];
// Wordmarks in assets/commencing/wordmarks/<id>-black.png and <id>-white.png: all from the BAPS UK & Europe brand
// guidelines' master files (3-colour black and 3-colour white), never redrawn here. Paris isn't listed because it has
// its own branding. Listed in the Centre menu under National, Europe and UK.
const COMMENCE_CENTRES = [
  ['uk-europe', 'UK & Europe', 'national', 'national'], ['deutschland', 'Deutschland', 'national', 'national'],
  // Europe
  ['amsterdam-centre', 'Amsterdam', 'centre', 'europe'], ['antwerp-mandir', 'Antwerp', 'mandir', 'europe'], ['basel-centre', 'Basel', 'centre', 'europe'],
  ['berlin-centre', 'Berlin', 'centre', 'europe'], ['brasov-centre', 'Brasov', 'centre', 'europe'], ['copenhagen-centre', 'Copenhagen', 'centre', 'europe'],
  ['dublin-centre', 'Dublin', 'centre', 'europe'], ['essen-centre', 'Essen', 'centre', 'europe'], ['frankfurt-centre', 'Frankfurt', 'centre', 'europe'],
  ['gothenburg-centre', 'Gothenburg', 'centre', 'europe'], ['hamburg-centre', 'Hamburg', 'centre', 'europe'], ['lisboa-mandir', 'Lisbon', 'mandir', 'europe'],
  ['milan-centre', 'Milan', 'centre', 'europe'], ['munich-centre', 'Munich', 'centre', 'europe'], ['oslo-centre', 'Oslo', 'centre', 'europe'],
  ['prague-centre', 'Prague', 'centre', 'europe'], ['stuttgart-centre', 'Stuttgart', 'centre', 'europe'],
  ['turku-centre', 'Turku', 'centre', 'europe'], ['ufa-centre', 'Ufa', 'centre', 'europe'], ['valencia-centre', 'Valencia', 'centre', 'europe'],
  ['valletta-centre', 'Valletta', 'centre', 'europe'], ['vienna-centre', 'Vienna', 'centre', 'europe'], ['warsaw-centre', 'Warsaw', 'centre', 'europe'],
  // UK
  ['aberdeen-centre', 'Aberdeen', 'centre', 'uk'], ['belfast-centre', 'Belfast', 'centre', 'uk'], ['birmingham-mandir', 'Birmingham', 'mandir', 'uk'],
  ['bolton-centre', 'Bolton', 'centre', 'uk'], ['brent-centre', 'Brent', 'centre', 'uk'], ['brighton-centre', 'Brighton', 'centre', 'uk'],
  ['bristol-centre', 'Bristol', 'centre', 'uk'], ['cambridge-centre', 'Cambridge', 'centre', 'uk'], ['cardiff-centre', 'Cardiff', 'centre', 'uk'],
  ['chigwell-mandir', 'Chigwell', 'mandir', 'uk'], ['chiltern-centre', 'Chiltern', 'centre', 'uk'], ['colchester-centre', 'Colchester', 'centre', 'uk'],
  ['coventry-mandir', 'Coventry', 'mandir', 'uk'], ['crawley-centre', 'Crawley', 'centre', 'uk'], ['derby-centre', 'Derby', 'centre', 'uk'],
  ['edinburgh-centre', 'Edinburgh', 'centre', 'uk'], ['enfield-centre', 'Enfield', 'centre', 'uk'], ['glasgow-centre', 'Glasgow', 'centre', 'uk'],
  ['harrow-centre', 'Harrow', 'centre', 'uk'], ['havant-mandir', 'Havant', 'mandir', 'uk'], ['hinckley-centre', 'Hinckley', 'centre', 'uk'],
  ['leeds-mandir', 'Leeds', 'mandir', 'uk'], ['leicester-mandir', 'Leicester', 'mandir', 'uk'], ['london-mandir', 'London', 'mandir', 'uk'],
  ['loughborough-mandir', 'Loughborough', 'mandir', 'uk'], ['luton-mandir', 'Luton', 'mandir', 'uk'], ['manchester-mandir', 'Manchester', 'mandir', 'uk'],
  ['milton-keynes-centre', 'Milton Keynes', 'centre', 'uk'], ['newcastle-centre', 'Newcastle', 'centre', 'uk'],
  ['north-london-barnet-centre', 'North London Barnet', 'centre', 'uk'], ['norwich-centre', 'Norwich', 'centre', 'uk'],
  ['nottingham-centre', 'Nottingham', 'centre', 'uk'], ['nottingham-mandir', 'Nottingham', 'mandir', 'uk'], ['preston-mandir', 'Preston', 'mandir', 'uk'],
  ['reading-centre', 'Reading', 'centre', 'uk'], ['ruislip-mandir', 'Ruislip', 'mandir', 'uk'], ['south-east-london-centre', 'South East London', 'centre', 'uk'],
  ['south-london-centre', 'South London', 'centre', 'uk'], ['south-oxhey-centre', 'South Oxhey', 'centre', 'uk'], ['south-end-on-sea-mandir', 'Southend-on-Sea', 'mandir', 'uk'], ['swindon-centre', 'Swindon', 'centre', 'uk'],
  ['watford-centre', 'Watford', 'centre', 'uk'], ['wel-hat-centre', 'WelHat', 'centre', 'uk'], ['wellingborough-mandir', 'Wellingborough', 'mandir', 'uk'],
  ['west-london-centre', 'West London', 'centre', 'uk'],
].map(([id, name, kind, region]) => ({ id, name, kind, region }));
// The Centre menu (used by the Commencing and Announcements tabs): National, then Europe, then UK.
function centreSelect(value, onchange, title) {
  const dup = new Set(COMMENCE_CENTRES.map(x => x.name).filter((n, i, a) => a.indexOf(n) !== i));
  const label = x => x.name + (dup.has(x.name) ? (x.kind === 'mandir' ? ' (Mandir)' : ' (Centre)') : '');
  const group = (region, title) => h('optgroup', { label: title }, COMMENCE_CENTRES.filter(x => x.region === region).map(x => h('option', { value: x.id, selected: x.id === value }, label(x))));
  const sel = h('select', { class: 'cm-centre', title: title || '' }, group('national', 'National'), group('europe', 'Europe'), group('uk', 'UK'));
  sel.onchange = () => onchange(sel.value);
  return sel;
}
const COMMENCE_BG_LABEL = { white: 'White', cream: 'Cream', navy: 'Navy', black: 'Black' };

function commenceSet() {
  const c = (data.settings.commence ||= { msg: 'commence', bg: 'white', centre: 'uk-europe', volume: 0.15, trackId: null, music: true });
  // A saved centre that's no longer listed shows as UK & Europe, in the menu as well as on screen.
  if (!COMMENCE_CENTRES.some(x => x.id === c.centre)) c.centre = 'uk-europe';
  return c;
}
// Styles: Simple is the original screen. Bold and Photo use the template designs, in their own colours.
const COMMENCE_STYLES = { simple: 'Simple', bold: 'Bold', photo: 'Photo' };
const COMMENCE_STYLE_HINT = { simple: 'The wordmark with light text', bold: 'The wordmark with large text', photo: 'Large text and a photo, with the header and footer' };
const commenceStyle = c => (COMMENCE_STYLES[c.style] ? c.style : 'simple');
let commenceFonts = false;
function commenceSlide(c) {
  // Placed again once the fonts have loaded, so the words are measured in the right one.
  if (!commenceFonts) tplFonts().then(() => { if (commenceFonts) return; commenceFonts = true; if (live.commence) broadcast(); refreshCommence(); });
  const photo = commenceStyle(c) === 'photo', done = c.msg === 'concluded';
  const s = tplSlide(photo ? 'commence' : done ? 'concludedwm' : 'commencewm', { set: TPL_SETS[c.set] ? c.set : 'teal', centre: c.centre });
  if (photo && done) s.tpl.v.title = 'The Sabha\nhas concluded';
  if (photo && c.photo) s.tpl.photo = c.photo;
  if (photo && (done || c.photo)) tplBuild(s);
  // The same ids each time, so the screen is only redrawn when something has really changed.
  return { id: 'commence', tpl: s.tpl, elements: s.elements.map(e => ({ ...e, id: e.tplEl })) };
}
const commenceTracks = () => (data.commenceTracks ||= []);
function commencePayload() { const c = commenceSet(); return { msg: c.msg, bg: c.bg, centre: c.centre, ...(commenceStyle(c) === 'simple' ? {} : { slide: commenceSlide(c) }) }; }

// ---------- Music: one chosen track, looping, quiet by default ----------
const cAudio = new Audio(); cAudio.loop = true; cAudio.preload = 'auto';
let cFadeTimer = 0, cTrackId = null;
function cFadeTo(target, secs, then) {
  clearInterval(cFadeTimer);
  const from = cAudio.volume, t0 = Date.now();
  if (!(secs > 0)) { cAudio.volume = clamp(target, 0, 1); then?.(); return; }
  cFadeTimer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / (secs * 1000));
    cAudio.volume = clamp(from + (target - from) * k, 0, 1);
    if (k >= 1) { clearInterval(cFadeTimer); then?.(); }
  }, 40);
}
const commenceMusicOn = () => !cAudio.paused && cTrackId != null;
async function startCommenceMusic() {
  const t = commenceTracks().find(x => x.id === commenceSet().trackId);
  if (!t) return toast('Choose a music track first');
  const u = await mediaSrc(t);
  if (!u) return toast(`Couldn’t find the file for “${t.name}”`);
  if (cTrackId !== t.id) { cAudio.src = u; cTrackId = t.id; cAudio.volume = 0; }
  try { await cAudio.play(); } catch (e) { return toast('Couldn’t play the music: ' + e.message); }
  cFadeTo(commenceSet().volume, 2);
  refreshCommence();
}
function stopCommenceMusic(secs = 2.5) {
  if (cAudio.paused) return;
  cFadeTo(0, secs, () => { cAudio.pause(); refreshCommence(); });
}
// A different track chosen while music is playing: fade the old one out, then the new one in.
function switchCommenceTrack() {
  if (cAudio.paused) return refreshCommence();
  cFadeTo(0, 1, () => { cAudio.pause(); cTrackId = null; startCommenceMusic(); });
}

// ---------- The screen ----------
function showCommence() {
  live.commence = true;
  broadcast();
  if (commenceSet().music && commenceSet().trackId) startCommenceMusic();
  refreshCommence();
}
// Called when a slide or video goes live, or on Clear All: the screen goes and the music fades out.
function endCommence() {
  if (!live.commence && cAudio.paused) return;
  live.commence = false;
  stopCommenceMusic();
  broadcast();
  refreshCommence();
}
// The two quick buttons under Clear All: clear everything, then show only this screen and its music.
// Pressing the one that's already showing takes it down.
function goCommence(msg) {
  if (live.commence && commenceSet().msg === msg) return endCommence();
  clearLayer('all');
  commenceSet().msg = msg; commit();
  showCommence();
  if (!commenceSet().trackId) toast('Showing the screen. Choose a music track in the Commencing tab to play music with it');
}
function setCommence(key, val) {
  commenceSet()[key] = val; commit();
  if (live.commence) broadcast();
  refreshCommence();
}
function refreshCommence() { if (ui.mode === 'show' && ui.binTab === 'commence') renderBin(); }

// ---------- Getting tracks ----------
function addCommenceTrack(rec) {
  commenceTracks().push(rec);
  if (!commenceSet().trackId) commenceSet().trackId = rec.id;
  commit(); refreshCommence();
}
const commenceDownloads = new Map(); // YouTube video id → % downloaded
async function downloadCommenceTrack(url, title) {
  if (!desktopOnly()) return;
  const vid = (/[?&]v=([\w-]{6,20})/.exec(url) || /youtu\.be\/([\w-]{6,20})/.exec(url) || [])[1] || null;
  const have = commenceTracks().find(t => t.source?.youtube && vid && t.source.youtube.includes(vid));
  if (have) { commenceSet().trackId = have.id; commit(); refreshCommence(); return toast(`“${have.name}” is already downloaded, and it’s now the chosen track`); }
  const tools = await lumen.ytCheck().catch(() => null);
  if (!tools?.ytdlp || !tools?.ffmpeg) {
    const close = openModal('YouTube Downloads', toolsInstallBox(() => { close(); downloadCommenceTrack(url, title); }), [{ label: 'Close', onClick: () => close() }]);
    return;
  }
  const job = uid(), key = vid || job;
  commenceDownloads.set(key, 0); refreshCommence();
  ytJobs.set(job, m => { if (m.stage === 'download') { commenceDownloads.set(key, m.pct); const el = $(`#bin-body [data-dl="${CSS.escape(key)}"]`); if (el) el.textContent = `Downloading ${Math.round(m.pct)}%`; } });
  try {
    if (!title) title = (await lumen.ytInfo(url).catch(() => null))?.title || 'YouTube track';
    const res = await lumen.ytDownload({ url, kind: 'audio', quality: 'mp3-320', job, id: vid, clip: null });
    addCommenceTrack({ id: uid(), name: title, file: res.file, source: { youtube: url } });
    toast(`“${title}” is ready`);
  } catch (e) { toast('Download failed: ' + e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
  finally { ytJobs.delete(job); commenceDownloads.delete(key); refreshCommence(); }
}
async function addCommenceFile() {
  pickFiles('audio/*', async files => {
    for (const f of files) {
      const name = f.name.replace(/\.[^.]+$/, '');
      try {
        const src = desktop && lumen.pathForFile(f);
        const file = src ? (await lumen.importMediaPath(src)).file : desktop ? await lumen.writeMedia(f.name, await f.arrayBuffer()) : null;
        const rec = { id: uid(), name };
        if (file) rec.file = file; else await DB.put(rec.id, f);
        addCommenceTrack(rec);
      } catch (e) { toast('Could not add ' + f.name + ': ' + e.message); }
    }
  });
}
// Search YouTube by words (or paste a link), then download a result.
function commenceSearch() {
  if (!desktopOnly()) return;
  const q = h('input', { type: 'search', class: 'cm-search-q', placeholder: 'Search YouTube, e.g. “BAPS instrumental”, or paste a link' });
  const go = h('button', { class: 'small-btn primary' }, 'Search');
  const list = h('div', { class: 'cm-results' }, h('div', { class: 'hint-text' }, 'Results appear here.'));
  const run = async () => {
    const text = q.value.trim(); if (!text) return;
    if (/^https?:\/\//i.test(text)) { close(); return downloadCommenceTrack(text); }
    const tools = await lumen.ytCheck().catch(() => null);
    if (!tools?.ytdlp) { clearNode(list); list.append(toolsInstallBox(run)); return; }
    go.disabled = true; go.textContent = 'Searching…'; clearNode(list);
    try {
      const res = await lumen.ytSearch(text);
      if (!res.length) list.append(h('div', { class: 'hint-text' }, 'Nothing found. Try other words.'));
      for (const r of res) list.append(h('div', { class: 'cm-result' },
        h('img', { src: `https://i.ytimg.com/vi/${r.id}/mqdefault.jpg`, alt: '' }),
        h('div', { class: 'cm-rtext' }, h('div', { class: 'cm-rtitle' }, r.title), h('div', { class: 'hint-text' }, [r.uploader, r.duration ? fmtClock(r.duration) : ''].filter(Boolean).join(' · '))),
        h('button', { class: 'small-btn', onclick: () => { close(); downloadCommenceTrack(r.url, r.title); } }, 'Download')));
    } catch (e) { list.append(h('div', { class: 'hint-text' }, 'Search failed: ' + e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))); }
    finally { go.disabled = false; go.textContent = 'Search'; }
  };
  go.onclick = run; q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); run(); } };
  const close = openModal('Find Music on YouTube', h('div', { class: 'form cm-search' }, h('div', { class: 'inline' }, q, go), list), [{ label: 'Close', onClick: () => close() }], { wide: true });
  setTimeout(() => q.focus(), 30);
}

function binCommence(body) {
  const c = commenceSet(), on = !!live.commence;
  // Screen: message, centre, background, Show / Hide.
  const msgSeg = h('div', { class: 'toggle-group cm-msg' }, ...[['commence', 'Commencing'], ['concluded', 'Concluded']].map(([v, l]) =>
    h('button', { class: c.msg === v ? 'on' : '', title: COMMENCE_TEXT[v], onclick: () => setCommence('msg', v) }, l)));
  const centre = centreSelect(c.centre, v => setCommence('centre', v));
  const swatches = h('div', { class: 'cm-swatches' }, ...Object.keys(COMMENCE_BG).map(k =>
    h('button', { class: 'cm-swatch' + (c.bg === k ? ' on' : ''), title: COMMENCE_BG_LABEL[k], style: { background: COMMENCE_BG[k] }, onclick: () => setCommence('bg', k) })));
  const style = commenceStyle(c);
  const styleSeg = h('div', { class: 'toggle-group cm-msg' }, ...Object.entries(COMMENCE_STYLES).map(([v, l]) =>
    h('button', { class: style === v ? 'on' : '', title: COMMENCE_STYLE_HINT[v], onclick: () => setCommence('style', v) }, l)));
  const colours = style === 'simple' ? [swatches, h('span', { class: 'hint-text' }, COMMENCE_BG_LABEL[c.bg])] : (() => {
    const set = TPL_SETS[c.set] ? c.set : 'teal';
    return [h('div', { class: 'cm-swatches' }, ...Object.entries(TPL_SETS).map(([k, x]) => h('button', { class: 'cm-swatch' + (set === k ? ' on' : ''), title: x.name, style: { background: x.swatch }, onclick: () => setCommence('set', k) }))), h('span', { class: 'hint-text' }, TPL_SETS[set].name)];
  })();
  // Photo style: your own picture in place of the one that comes with the colour, and which part of it shows.
  const photoRows = style !== 'photo' ? [] : [
    h('div', { class: 'cm-row' }, h('label', {}, 'Photo'),
      h('button', { class: 'small-btn', title: c.photo?.name || 'Use your own photo', onclick: () => tplChoosePhoto({ tpl: c }, () => setCommence('photo', c.photo)) }, c.photo ? 'Change photo…' : 'Choose photo…'),
      c.photo ? h('button', { class: 'small-btn', onclick: () => setCommence('photo', null) }, 'Use the original') : h('span', { class: 'hint-text' }, 'Or keep this one')),
    c.photo ? h('div', { class: 'cm-row cm-pos' }, h('label', {}, 'Position'), ...[['x', 'Left or right', '↔', 50], ['y', 'Up or down', '↕', 35]].map(([k, l, mark, d]) => {
      const r = h('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Photo position: ' + l.toLowerCase() }); r.value = c.photo[k] ?? d;
      r.oninput = () => { c.photo[k] = +r.value; mini.firstChild.replaceChildren(commenceNode(commencePayload())); };
      r.onchange = () => setCommence('photo', c.photo);
      return h('span', { title: l }, mark, r);
    })) : null];
  const showBtn = h('button', { class: 'take-btn cm-show' + (on ? ' live' : ''), onclick: () => (on ? endCommence() : showCommence()) }, on ? 'Hide Screen' : 'Show on Screen');
  const mini = h('div', { class: 'cm-mini' + (on ? ' live' : '') }, h('div', { class: 'cm-mini-canvas' }, commenceNode(commencePayload())));
  const screenCol = h('div', { class: 'cm-col cm-screen' },
    h('div', { class: 'cm-row' }, h('label', {}, 'Message'), msgSeg),
    h('div', { class: 'cm-row' }, h('label', {}, 'Centre'), centre),
    h('div', { class: 'cm-row' }, h('label', {}, 'Style'), styleSeg),
    h('div', { class: 'cm-row' }, h('label', {}, 'Background'), colours),
    ...photoRows,
    h('div', { class: 'cm-row cm-note' }, on ? h('span', { class: 'cm-live-tag' }, 'On screen') : h('span', { class: 'hint-text' }, 'Any slide or video replaces it')));

  // Music: the chosen track plays on loop while the screen is up.
  const tracks = commenceTracks();
  const rows = h('div', { class: 'cm-tracks' });
  for (const t of tracks) {
    const chosen = c.trackId === t.id, playing = chosen && commenceMusicOn();
    const r = h('label', { class: 'cm-track' + (chosen ? ' on' : '') },
      h('input', { type: 'radio', name: 'cm-track', checked: chosen, onchange: () => { c.trackId = t.id; commit(); switchCommenceTrack(); } }),
      h('span', { class: 'cm-tname' }, t.name), playing ? h('span', { class: 'cm-playing' }, 'Playing') : null,
      h('button', { class: 'icon-btn', html: I.trash, title: 'Remove this track', onclick: e => { e.preventDefault(); if (chosen) { stopCommenceMusic(0.5); c.trackId = null; } data.commenceTracks = tracks.filter(x => x !== t); if (!t.file) DB.del(t.id); commit(); refreshCommence(); } }));
    rows.append(r);
  }
  // Suggested tracks that aren't downloaded yet.
  for (const s of COMMENCE_SUGGESTED) {
    const vid = /[?&]v=([\w-]+)/.exec(s.url)[1];
    if (tracks.some(t => t.source?.youtube?.includes(vid))) continue;
    const pct = commenceDownloads.get(vid);
    rows.append(h('div', { class: 'cm-track suggested' }, h('span', { class: 'cm-tname' }, s.name), h('span', { class: 'ks-tag' }, 'Suggested'),
      pct != null ? h('span', { class: 'hint-text', 'data-dl': vid }, `Downloading ${Math.round(pct)}%`) : h('button', { class: 'small-btn', onclick: () => downloadCommenceTrack(s.url, s.name) }, 'Download')));
  }
  for (const [k, pct] of commenceDownloads) if (!COMMENCE_SUGGESTED.some(s => s.url.includes(k))) rows.append(h('div', { class: 'cm-track suggested' }, h('span', { class: 'cm-tname hint-text', 'data-dl': k }, `Downloading ${Math.round(pct)}%`)));
  const vol = h('input', { type: 'range', min: '0', max: '100', step: '1' }); vol.value = Math.round((c.volume ?? 0.15) * 100);
  const volText = h('span', { class: 'hint-text cm-vol-num' }, vol.value + '%');
  vol.oninput = () => { c.volume = vol.value / 100; volText.textContent = vol.value + '%'; if (!cAudio.paused) cFadeTo(c.volume, 0.15); };
  vol.onchange = () => commit();
  const playing = commenceMusicOn();
  // Four rows that share the same left and right edges: when it plays, which song, adding one, then play and volume.
  const musicCol = h('div', { class: 'cm-col cm-music' },
    h('div', { class: 'cm-music-head' }, h('span', {}, 'Music'),
      h('label', { class: 'bar-field chk', title: 'Start the chosen track when the screen is shown' }, 'Play with the screen', h('input', { type: 'checkbox', checked: c.music !== false, onchange: e => setCommence('music', e.target.checked) }))),
    rows.children.length ? rows : h('div', { class: 'cm-tracks hint-text cm-no-music' }, 'No music yet'),
    h('div', { class: 'cm-add' },
      h('button', { class: 'small-btn', title: 'Search YouTube for music', onclick: commenceSearch }, icon('youtube'), 'YouTube'),
      h('button', { class: 'small-btn', title: 'Add a song from this computer', onclick: addCommenceFile }, icon('plus'), 'Your Own File')),
    h('div', { class: 'cm-play' },
      h('button', { class: 'small-btn' + (playing ? ' on' : ''), disabled: !c.trackId, title: c.trackId ? '' : 'Download or add a song first', onclick: () => (playing ? stopCommenceMusic(1.5) : startCommenceMusic()) }, icon(playing ? 'stop' : 'play'), playing ? 'Stop' : 'Play'),
      h('label', { class: 'cm-vol', title: 'Music volume (starts low so it stays in the background)' }, icon('audio'), vol, volText)));

  body.append(h('div', { class: 'cm-wrap' }, screenCol, h('div', { class: 'cm-preview' }, mini, showBtn), musicCol));
}
