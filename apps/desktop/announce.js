'use strict';
/* Announcements tab: the operator types an announcement and shows it on a branded slide (Shri Akshar-Purushottam
   Maharaj and the centre's wordmark at the top, the brand footer at the bottom) that sits over everything else on the
   output until it's hidden. Same four backgrounds as the Commencing screen, and the same centre. */

const announceSet = () => (data.settings.announce ||= { text: '', bg: 'white', recent: [] });
function announcePayload() { const a = announceSet(); return { text: a.text, bg: a.bg, centre: commenceSet().centre }; }

function showAnnounce() {
  const a = announceSet();
  if (!a.text.trim()) return toast('Type the announcement first');
  // Keep the last few announcements so they can be shown again with one click.
  a.recent = [a.text.trim(), ...(a.recent || []).filter(t => t !== a.text.trim())].slice(0, 8);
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
  const text = h('textarea', { class: 'an-text', rows: 4, placeholder: 'Type the announcement…\ne.g. Mahaprasad will be served in the hall after the arti', spellcheck: 'true' });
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
  const showBtn = h('button', { class: 'take-btn cm-show' + (on ? ' live' : ''), onclick: () => { a.text = text.value; on ? hideAnnounce() : showAnnounce(); } }, on ? 'Hide Announcement' : 'Show Announcement');
  const recent = (a.recent || []).filter(r => r !== a.text.trim());
  const left = h('div', { class: 'cm-col an-edit' },
    h('div', { class: 'cm-row' }, h('label', {}, 'Announcement')),
    text,
    h('div', { class: 'cm-row' }, showBtn, on ? h('span', { class: 'cm-live-tag' }, 'On screen') : h('span', { class: 'hint-text' }, 'Shows over everything until you hide it · ⌘Enter')));
  const right = h('div', { class: 'cm-col an-look' },
    h('div', { class: 'cm-row' }, h('label', {}, 'Centre'), centre),
    h('div', { class: 'cm-row' }, h('label', {}, 'Background'), swatches, h('span', { class: 'hint-text' }, COMMENCE_BG_LABEL[a.bg])),
    recent.length ? h('div', { class: 'cm-row' }, h('label', {}, 'Recent')) : null,
    recent.length ? h('div', { class: 'an-recent' }, ...recent.map(r => h('button', { class: 'an-recent-item', title: r, onclick: () => setAnnounce('text', r) }, r.replace(/\s+/g, ' ')))) : null);
  paintMini();
  body.append(h('div', { class: 'cm-wrap' }, left, mini, right));
}
