'use strict';
/* PragatStage: the Guide (toolbar › Guide, or Help › PragatStage Guide). Two parts, both open at any time and both
   working without internet: "Show me around" points at the real buttons one after another, and "How do I…?" is a
   searchable list of short answers, each able to point at the button it talks about. Neither changes what's on screen,
   so it's safe to open during a sabha. New users are offered the walkthrough once, after the first-run setup.

   To keep it right: when a button is renamed or moves, change the words and the selector here. */

const GUIDE_SITE = 'https://pragatstage.baps.solutions/guide.html';

// Keys are written the Mac way below and shown the Windows way on Windows.
const guideKeys = s => /Mac/.test(navigator.platform) ? s : s.replace(/⇧⌘/g, 'Ctrl+Shift+').replace(/⌘/g, 'Ctrl+');

// What "Show me around" points at, in the order you'd do things for a sabha.
const TOUR = [
  { at: '#sidebar', title: 'Your presentations', text: 'Everything you show lives here. The Library holds every presentation; a Playlist is today’s running order. Use + to make a new one, or the arrow beside it to bring in a PowerPoint.' },
  { at: '#tb-templates', title: 'Ready-made slides', text: 'Templates gives you finished slides with the header, wordmark and footer already in place. Pick one slide or a full sabha, then just type your words.' },
  { at: '#tb-kirtan', title: 'Kirtans', text: 'Search by title or by any words in the kirtan. The slides are made for you, and it works without internet.' },
  { at: '#tb-audience', title: 'Choose the big screen', text: 'Plug in the projector or TV, then pick it here. No projector yet? Choose “This screen – in a window” to practise.' },
  { at: '#center-body', title: 'Show a slide', text: 'Click a slide to put it on the big screen. Press → or Space for the next one and ← to go back. A presentation clicker works too.' },
  { at: '.preview-wrap:not(.cue-wrap)', title: 'What everyone can see', text: 'This picture is exactly what’s on the big screen right now. Keep an eye on it while you work.' },
  { at: '.commence-quick', title: 'Before and after the sabha', text: 'One click shows “The Sabha will commence soon” or “has concluded”. Click again to take it off. To change the style, background or centre, open Commencing setup in the toolbar.' },
  { at: '#clear-all', title: 'If something goes wrong', text: 'Press F1 or Clear All to clear the big screen straight away, or F7 to show your logo. Then click a slide when you’re ready to carry on.' },
  { at: '#tb-guide', title: 'Come back any time', text: 'Open Guide whenever you’re unsure. You can replay this, or search for what you want to do.' },
];

// "How do I…?" — [section, [{ q, a: steps or sentences, at: what "Show me" points at, also: extra words to search by }]]
const GUIDE = [
  ['Getting ready', [
    { q: 'Make the slides for a sabha', at: '#tb-templates', also: 'template new presentation programme welcome start', a: ['Click Templates.', 'Click Select a full sabha, or click only the slides you want.', 'Choose a colour and your centre’s wordmark.', 'Click New presentation… and give it a name.', 'Click Edit to type your own words on each slide.'] },
    { q: 'Change the words on a template slide', at: '#modes [data-mode=edit]', also: 'edit text type modify', a: ['Click Edit and pick the slide on the left.', 'Type in the panel on the right, or double-click the words on the slide.', 'The words stay centred and get smaller if there are a lot of them.'] },
    { q: 'Add or remove announcements on a slide', at: '#tb-templates', also: 'columns notices number', a: ['Add an Announcements slide from Templates, then click Edit.', 'In the panel on the right, add or remove announcements. You can have up to eight.', 'The columns space themselves out again each time.'] },
    { q: 'Change the colour, wordmark or photo', at: '#modes [data-mode=edit]', also: 'centre mandir background design clean header footer picture', a: ['Click Edit and pick the slide.', 'In the panel on the right, choose the colour, Wordmark and Branding. Clean hides the header and footer.', 'On a slide with a photo, click Choose photo… to use your own.'] },
    { q: 'Add a kirtan', at: '#tb-kirtan', also: 'dhun lyrics gujarati bhajan song', a: ['Click Kirtans, or press ⌘K.', 'Type part of the title, or any words from the kirtan.', 'Click a kirtan to see its words.', 'Click Add to put it in your playlist, or Add & Show to put it on the big screen straight away.'] },
    { q: 'Bring in a PowerPoint', at: '#lib-import', also: 'pptx import powerpoint keynote slides', a: ['Click the arrow at the top of the Library and choose your .pptx file.', 'Changed the PowerPoint afterwards? Click Refresh from PowerPoint above the slides.'] },
    { q: 'Change the transition on every slide', at: '#center-body', also: 'transitions fade push all slides animation effect', a: ['Right-click a slide, choose Transition and pick one.', 'Right-click it again, choose Transition, then Apply to All Slides at the top.'] },
    { q: 'Make slides move on by themselves', at: '#center-body', also: 'timer auto advance automatic seconds loop slideshow next', a: ['Right-click a slide, choose Auto-Advance and pick a time. Custom Time… takes any number of seconds.', 'For every slide, right-click it again, choose Auto-Advance, then Apply to All Slides.', 'To go round and round, tick Loop above the slides.'] },
    { q: 'Put everything in order', at: '#pl-add', also: 'playlist running order programme', a: ['Click + beside Playlists and give it a name.', 'Drag presentations into it from the Library.', 'Drag them up or down to change the order.'] },
    { q: 'Make a panel bigger or smaller', at: '[data-side=right]', also: 'resize wider narrower width library output window size layout reset', a: ['Drag the small handle in the gap beside the Library or Output, or above the box along the bottom.', 'Double-click a handle to put that one back.', 'To put them all back, click Settings, then Reset Panel Sizes.'] },
  ]],
  ['During the sabha', [
    { q: 'Show slides on the projector or TV', at: '#tb-audience', also: 'big screen audience output display hdmi', a: ['Plug in the projector or TV.', 'Click Audience and pick it.', 'Click a slide to show it.'] },
    { q: 'Move to the next slide', at: '#go-next', also: 'forward back previous clicker arrow', a: ['Press → or Space for the next slide, and ← to go back.', 'You can also click any slide to jump to it.'] },
    { q: 'Show the Commencing or Concluded screen', at: '.commence-quick', also: 'start end soon music sabha before after', a: ['Click Commencing or Concluded on the right. This clears everything else first.', 'Click it again to take it off.'] },
    { q: 'Change the style of Commencing and Concluded', at: '#tb-commence', also: 'simple bold photo background centre wordmark music design', a: ['Click Commencing setup in the toolbar.', 'Choose a Style: Simple, Bold or Photo.', 'Choose the Background and your Centre. You can also add music here.', 'With the Photo style, click Choose photo… to use your own picture.'] },
    { q: 'Show a quick announcement', at: '#bin-tabs [data-tab=announce]', also: 'notice message urgent mahaprasad', a: ['Open the Announcements tab at the bottom.', 'Type it and click Show Announcement.', 'It stays over everything until you click Hide Announcement.'] },
    { q: 'Check a slide before everyone sees it', at: '.pv-toggle', also: 'preview cue take', a: ['Tick Preview first above the picture on the right.', 'Click a slide. Only you can see it.', 'Press Space, or click Take, to show it on the big screen.'] },
    { q: 'Clear the big screen', at: '#clear-all', also: 'blank black remove hide logo f1 f7', a: ['Press F1, or click Clear All, to clear everything.', 'Press F7 to show your logo instead. The first time, it asks you to choose one.', 'The small buttons under Clear All take off one thing at a time.'] },
    { q: 'Put a picture or video behind the words', at: '#bin-tabs [data-tab=media]', also: 'background media motion youtube', a: ['Open the Media tab at the bottom.', 'Click Import Media to add your own.', 'Click one to put it behind the words.'] },
    { q: 'Play music', at: '#bin-tabs [data-tab=audio]', also: 'audio sound song volume', a: ['Open the Audio tab at the bottom and click a song.', 'Volume and stop are on the right, under Audio. F6 fades it out.'] },
    { q: 'Show a countdown or a stopwatch', at: '#bin-tabs [data-tab=timers]', also: 'timer clock minutes time stopwatch activity quiz game', a: ['Open the Timers tab at the bottom and click New Timer, or New Stopwatch to count up.', 'Click Show to put it on the big screen. Choose Full screen or Corner at the top right of the tab.', 'Start, stop and reset it there, or under Timers on the right.', 'Click Hide to take it off. Showing a slide also takes off a full-screen timer.'] },
  ]],
  ['Speakers and the stage', [
    { q: 'Let a speaker see their slides on their phone', at: '#tb-presenters', also: 'presenter link qr code notes remote control', a: ['Click Presenters, then Add Presenter.', 'Type their name and choose their presentation.', 'Send them the link, or let them scan the QR code.', 'Decide whether they can change slides themselves.'] },
    { q: 'Set up a screen for the people on stage', at: '#tb-stagewin', also: 'stage display monitor confidence notes', a: ['Click Stage Out and pick the screen.', 'It shows the current slide, the next one, the time and your messages. The audience never sees it.', 'Open Stage in the toolbar to change what it shows.'] },
  ]],
  ['Saving and moving', [
    { q: 'Save my work', at: '#tb-project', also: 'save backup restore lost undo', a: ['You don’t need to. PragatStage saves everything as you go.', 'To go back to an earlier version, click Project, then Restore from Backup…'] },
    { q: 'Find a downloaded video or song', at: '#bin-tabs [data-tab=media]', also: 'youtube file folder finder explorer where saved download', a: [`Open the Media or Audio tab at the bottom, right-click it and choose ${navigator.platform.startsWith('Mac') ? 'Show in Finder' : 'Show in Explorer'}.`] },
    { q: 'Move everything to another computer', at: '#tb-project', also: 'export transfer usb laptop share copy', a: ['Click Project, then Export Project Folder…', 'Copy the folder to the other computer.', 'Open it there from Project.'] },
    { q: 'Undo a mistake', at: '#tb-undo', also: 'back wrong deleted accident all changes reset start over revert', a: ['Press ⌘Z, or click Undo. Press it again to go back further.', 'To undo everything since you clicked Edit, click Undo All above the slide.'] },
  ]],
  ['If something goes wrong', [
    { q: 'Nothing shows on the projector', at: '#tb-audience', also: 'blank black no picture screen not working', a: ['Click Audience and check the right screen is ticked.', 'Click a slide again, in case the screen was cleared.', 'Still nothing? Unplug the cable, plug it back in and pick the screen again in Audience.'] },
    { q: 'The picture is cut off or the wrong shape', at: '#tb-settings', also: 'resolution size stretched squashed test pattern', a: ['Click Settings. Under Output, pick the Resolution that matches your projector, often 1920 × 1080.', 'Click Show Test Pattern. You should see all four corners, and the circle should look round.'] },
    { q: 'A video has no sound', at: '#bin-tabs [data-tab=media]', also: 'mute muted audio silent', a: ['Right-click the video in the Media tab and check it isn’t muted.', 'Check the computer’s volume, and that the sound is going to the right speaker.'] },
    { q: 'The sound is behind the picture', at: '#tb-settings', also: 'late delay lag sync bluetooth speaker audio video lip test', a: ['Open the Audience screen, then click Settings and Show Sound Test.', 'You should hear the beep as the marker crosses 0. If it’s later, the marker shows how late.', 'Use a cable instead of Bluetooth, or turn on the TV’s Game Mode. Press F1 to stop the test.'] },
    { q: 'A speaker’s link won’t open', at: '#tb-presenters', also: 'phone wifi code presenter', a: ['Each link works on one phone only. Click Presenters, then New Code, and send the new link.', 'If it’s a Wi-Fi link, the phone has to be on the same Wi-Fi as this computer.'] },
    { q: 'Emails or messages pop up on the big screen', at: '#tb-settings', also: 'notifications silence do not disturb', a: ['Click Settings and find Notifications.', 'Tick “Silence notifications while an Audience screen is open”. A Mac needs a quick one-time setup, shown there.'] },
  ]],
];

let tourEnd = null; // closes the pointer if it's open

// Points at real parts of the window, one at a time. Nothing underneath can be clicked while it's open.
function pointAt(steps, { onDone } = {}) {
  tourEnd?.();
  if (ui.mode !== 'show' && steps.some(s => !guideBox(s.at))) setMode('show');
  const was = document.activeElement;
  let i = 0;
  const hole = h('div', { class: 'tour-hole' }), title = h('h3', { id: 'tour-title' }), text = h('p', { id: 'tour-text' });
  const count = h('span', { class: 'hint-text' });
  const back = h('button', { class: 'small-btn', onclick: () => go(i - 1) }, 'Back');
  const nextB = h('button', { class: 'small-btn primary', onclick: () => (i < steps.length - 1 ? go(i + 1) : end()) });
  const skip = h('button', { class: 'small-btn', onclick: () => end() }, 'Close');
  const card = h('div', { class: 'tour-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tour-title', 'aria-describedby': 'tour-text' },
    title, text, h('div', { class: 'tour-foot' }, count, skip, back, nextB));
  const layer = h('div', { class: 'tour' }, hole, card);
  const place = () => {
    const b = guideBox(steps[i].at), vw = innerWidth, vh = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, gap = 14;
    if (!b) { // not in this window right now: no highlight, card in the middle
      Object.assign(hole.style, { left: vw / 2 + 'px', top: vh / 2 + 'px', width: 0, height: 0 });
      Object.assign(card.style, { left: (vw - cw) / 2 + 'px', top: (vh - ch) / 2 + 'px' }); return;
    }
    const l = Math.max(4, b.left - 5), t = Math.max(4, b.top - 5), r = Math.min(vw - 4, b.right + 5), m = Math.min(vh - 4, b.bottom + 5);
    Object.assign(hole.style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: m - t + 'px' });
    const mid = (a, z, size, max) => clamp((a + z - size) / 2, 10, max - size - 10);
    const [x, y] = m + gap + ch < vh ? [mid(l, r, cw, vw), m + gap] : t - gap - ch > 0 ? [mid(l, r, cw, vw), t - gap - ch]
      : r + gap + cw < vw ? [r + gap, mid(t, m, ch, vh)] : l - gap - cw > 0 ? [l - gap - cw, mid(t, m, ch, vh)] : [(vw - cw) / 2, (vh - ch) / 2];
    Object.assign(card.style, { left: x + 'px', top: y + 'px' });
  };
  const go = n => {
    i = clamp(n, 0, steps.length - 1);
    title.textContent = steps[i].title; text.textContent = guideKeys(steps[i].text);
    count.textContent = steps.length > 1 ? `${i + 1} of ${steps.length}` : '';
    const last = i === steps.length - 1;
    back.hidden = i === 0; skip.hidden = last; nextB.textContent = last ? 'Done' : 'Next';
    place(); nextB.focus();
  };
  const end = () => {
    if (tourEnd !== end) return;
    tourEnd = null; layer.remove(); window.removeEventListener('keydown', keys, true); window.removeEventListener('resize', place);
    was?.focus?.(); onDone?.();
  };
  // F1–F7 and clickers still work, and with a slide on screen so do the arrow keys: the sabha comes first.
  const keys = e => {
    if (/^F\d+$/.test(e.key) || ['PageUp', 'PageDown'].includes(e.key)) return;
    const arrow = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (arrow && live.slideOn && live.presId) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); end(); }
    else if (arrow) { e.preventDefault(); go(i + arrow); }
    else if (e.key === 'Tab') { // stay inside the card
      const all = [skip, back, nextB].filter(b => !b.hidden), at = all.indexOf(document.activeElement);
      e.preventDefault(); all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    }
  };
  document.body.append(layer);
  window.addEventListener('keydown', keys, true); window.addEventListener('resize', place);
  tourEnd = end; go(0);
}
function guideBox(sel) {
  const b = $(sel)?.getBoundingClientRect();
  return b && b.width && b.height ? b : null;
}

function startTour() {
  if (ui.mode !== 'show') setMode('show'); // it describes the Show screen
  pointAt(TOUR);
}

function openGuide() {
  tourEnd?.();
  const list = h('div', { class: 'guide-list' });
  const q = h('input', { type: 'search', class: 'guide-search', placeholder: 'What do you want to do?', 'aria-label': 'Search the guide' });
  const site = () => h('button', { class: 'guide-link', onclick: () => window.open(GUIDE_SITE) }, 'Open the full guide online');
  const answer = (x, open) => h('details', { class: 'guide-q', open: open || null }, h('summary', {}, x.q),
    h('div', { class: 'guide-a' }, x.a.length > 1 ? h('ol', {}, x.a.map(s => h('li', {}, guideKeys(s)))) : h('p', {}, guideKeys(x.a[0])),
      x.at ? h('button', { class: 'small-btn', onclick: () => { close(); pointAt([{ at: x.at, title: x.q, text: 'It’s here.' }], { onDone: openGuide }); } }, 'Show me where') : null));
  const draw = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = x => { const t = [x.q, ...x.a, x.also || ''].join(' ').toLowerCase(); return words.every(w => t.includes(w)); };
    const found = GUIDE.map(([name, qs]) => [name, qs.filter(hit)]).filter(([, qs]) => qs.length), n = found.reduce((a, [, qs]) => a + qs.length, 0);
    list.replaceChildren(...found.map(([name, qs]) => h('section', {}, h('h4', {}, name), qs.map(x => answer(x, words.length && n <= 2)))));
    if (!n) list.append(h('p', { class: 'hint-text' }, 'Nothing matches that. Try one word, such as “projector” or “kirtan”.'));
    list.scrollTop = 0;
  };
  q.oninput = draw; draw();
  const body = h('div', { class: 'guide-body' },
    h('div', { class: 'guide-top' },
      h('div', {}, h('strong', {}, 'New here, or need a refresher?'), h('div', { class: 'hint-text' }, 'See where everything is in about a minute. Nothing on the big screen changes.')),
      h('button', { class: 'small-btn primary', onclick: () => { close(); startTour(); } }, 'Show me around')),
    h('h3', {}, 'How do I…?'), q, list,
    h('div', { class: 'guide-more' }, h('button', { class: 'guide-link', onclick: () => { close(); openHelp(); } }, 'Keyboard shortcuts'), site()));
  const close = openModal('Guide', body, [{ label: 'Close', onClick: () => close() }], { wide: true, cls: 'guide-modal' });
  setTimeout(() => q.focus(), 30);
}

// Once, after the first-run setup (setup.js).
function offerTour() {
  if (data.settings.tourOffered) return;
  data.settings.tourOffered = true; save();
  const close = openModal('New to PragatStage?', h('p', {}, 'Take a minute to see where everything is. You can do this any time from Guide, at the top right.'), [
    { label: 'Not now', onClick: () => close() },
    { label: 'Show me around', primary: true, onClick: () => { close(); startTour(); } },
  ]);
}
