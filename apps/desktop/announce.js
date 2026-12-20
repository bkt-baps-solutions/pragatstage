'use strict';
/* Announcements tab: the operator types an announcement and shows it on a branded slide (Shri Akshar-Purushottam
   Maharaj and the centre's wordmark at the top, the brand footer at the bottom) that sits over everything else on the
   output until it's hidden. Same four backgrounds as the Commencing screen, and the same centre. */

const announceSet = () => (data.settings.announce ||= { text: '', bg: 'white', recent: [] });
function announcePayload() { const a = announceSet(); return { text: a.text, bg: a.bg, centre: commenceSet().centre, image: a.image || null }; }

// The optional picture: saved into the library like any media, with its size and whether it has transparency
// (a PNG icon or logo), which the slide uses to fit it and to decide whether to frame it.
function chooseAnnounceImage() {
  pickFiles('image/*', async ([f]) => {
    if (!f) return;
    try {
      const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode();
      let alpha = false;
      if (!/jpe?g$/i.test(f.type)) {
        const c = document.createElement('canvas'), k = Math.min(1, 400 / Math.max(im.naturalWidth, im.naturalHeight));
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break; }
      }
      URL.revokeObjectURL(url);
      const rec = { id: uid(), name: f.name.replace(/\.[^.]+$/, ''), w: im.naturalWidth, h: im.naturalHeight, alpha };
      const src = desktop && lumen.pathForFile(f);
      const file = src ? (await lumen.importMediaPath(src)).file : desktop ? await lumen.writeMedia(f.name, await f.arrayBuffer()) : null;
      if (file) rec.file = file; else await DB.put(rec.id, f);
      setAnnounce('image', rec);
    } catch (e) { toast('Could not add the image: ' + e.message); }
  });
}

function showAnnounce() {
  const a = announceSet();
  if (!a.text.trim() && !a.image) return toast('Type the announcement or choose an image first');
  // Keep the last few announcements so they can be shown again with one click.
  if (a.text.trim()) a.recent = [a.text.trim(), ...(a.recent || []).filter(t => t !== a.text.trim())].slice(0, 8);
  live.announce = true; commit(); broadcast(); refreshAnnounce();
}
function hideAnnounce() {
  if (!live.announce) return;
  live.announce = false; broadcast(); refreshAnnounce();
}
function setAnnounce(key, val) {
  announceSet()[key] = val; commit();
  if (live.announce) broadcast();
  refreshAnnounce();
}
function refreshAnnounce() { if (ui.mode === 'show' && ui.binTab === 'announce') renderBin(); }

function binAnnounce(body) {
  const a = announceSet(), c = commenceSet(), on = !!live.announce;
  const mini = h('div', { class: 'cm-mini' + (on ? ' live' : '') });
  const paintMini = () => { clearNode(mini); mini.append(h('div', { class: 'cm-mini-canvas' }, announceNode(announcePayload()))); };
  const text = h('textarea', { class: 'an-text', rows: 3, placeholder: 'Type the announcement…\ne.g. Mahaprasad will be served in the hall after the arti', spellcheck: 'true' });
  text.value = a.text || '';
  // While it's on screen, the output follows the typing (after a short pause, so it doesn't flicker on every key).
  let t = 0;
  text.oninput = () => {
    a.text = text.value; paintMini();
    clearTimeout(t); t = setTimeout(() => { save(); if (live.announce) broadcast(); }, 350);
  };
  text.onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); a.text = text.value; on ? broadcast() : showAnnounce(); } };
  const centre = centreSelect(c.centre, v => { c.centre = v; commit(); if (live.announce || live.commence) broadcast(); refreshAnnounce(); }, 'The same centre is used on the Commencing screen');
  const swatches = h('div', { class: 'cm-swatches' }, ...Object.keys(COMMENCE_BG).map(k =>
    h('button', { class: 'cm-swatch' + (a.bg === k ? ' on' : ''), title: COMMENCE_BG_LABEL[k], style: { background: COMMENCE_BG[k] }, onclick: () => setAnnounce('bg', k) })));
  const showBtn = h('button', { class: 'take-btn cm-show' + (on ? ' live' : ''), title: on ? '' : 'It shows over everything until you hide it', onclick: () => { a.text = text.value; on ? hideAnnounce() : showAnnounce(); } }, on ? 'Hide Announcement' : 'Show Announcement');
  const recent = (a.recent || []).filter(r => r !== a.text.trim());
  const thumb = a.image ? h('img', { class: 'an-thumb', alt: '' }) : null;
  if (thumb) mediaSrc(a.image).then(u => { if (u) thumb.src = u; });
  const imageRow = h('div', { class: 'an-image-box' + (a.image ? ' has' : '') },
    thumb,
    a.image ? h('span', { class: 'an-image-name', title: a.image.name }, a.image.name + (a.image.alpha ? ' · transparent' : '')) : h('span', { class: 'hint-text an-image-name' }, 'Picture (optional)'),
    h('button', { class: 'small-btn', title: 'A photo, or a PNG icon or logo', onclick: chooseAnnounceImage }, a.image ? 'Change…' : 'Add Image…'),
    a.image ? h('button', { class: 'icon-btn', html: I.trash, title: 'Remove the picture', onclick: () => setAnnounce('image', null) }) : null);
  const key = navigator.platform.startsWith('Mac') ? '⌘Enter' : 'Ctrl+Enter';
  const left = h('div', { class: 'cm-col an-edit' },
    h('div', { class: 'cm-music-head' }, h('span', {}, 'Announcement'),
      on ? h('span', { class: 'cm-live-tag' }, 'On screen') : h('span', { class: 'hint-text', title: 'It shows over everything until you hide it' }, key + ' shows it')),
    text,
    imageRow);
  const right = h('div', { class: 'cm-col an-look' },
    h('div', { class: 'cm-row' }, h('label', {}, 'Centre'), centre),
    h('div', { class: 'cm-row' }, h('label', {}, 'Background'), swatches, h('span', { class: 'hint-text' }, COMMENCE_BG_LABEL[a.bg])),
    recent.length ? h('div', { class: 'cm-row' }, h('label', {}, 'Recent')) : null,
    recent.length ? h('div', { class: 'an-recent' }, ...recent.map(r => h('button', { class: 'an-recent-item', title: r, onclick: () => setAnnounce('text', r) }, r.replace(/\s+/g, ' ')))) : null);
  paintMini();
  body.append(h('div', { class: 'cm-wrap' }, left, h('div', { class: 'cm-preview' }, mini, showBtn), right));
}
