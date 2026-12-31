'use strict';
/* WebPresenter core — shared by the control window, audience output and stage display. */
const VIEW = new URLSearchParams(location.search).get('view') || 'control';
// Dark, light, or the same as the computer (Settings › Appearance). Only the control window changes: the Audience and
// Stage screens and the phone pages are always dark.
const LOOK_KEY = 'ps.look', lightNow = matchMedia('(prefers-color-scheme: light)');
const lookSetting = () => { try { return localStorage.getItem(LOOK_KEY) || 'dark'; } catch { return 'dark'; } };
function applyLook(look) {
  if (look) try { localStorage.setItem(LOOK_KEY, look); } catch {}
  const l = lookSetting();
  if (document.getElementById('app')) document.documentElement.dataset.theme = l === 'light' || (l === 'auto' && lightNow.matches) ? 'light' : 'dark';
}
if (VIEW === 'control') { applyLook(); lightNow.addEventListener('change', () => applyLook()); }
// Slides are laid out on a canvas 1920 px wide; its height follows the output's aspect ratio (Settings › Output).
// The real output size (e.g. 3840 × 2160) only changes how sharply windows render, never the layout.
const OUT_KEY = 'lumen.output';
const outputSize = () => { try { const o = JSON.parse(localStorage.getItem(OUT_KEY)); if (o?.w > 0 && o?.h > 0) return o; } catch {} return { w: 1920, h: 1080 }; };
const W = 1920, H = Math.round(W * outputSize().h / outputSize().w);
const uid = () => Math.random().toString(36).slice(2, 10);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const bc = new BroadcastChannel('webpresenter');

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}

// Icons: Lucide (lucide.dev), ISC licence.
const I = {
  show: '<svg viewBox="0 0 24 24"><path d="M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56z"/><path d="M12 17v4"/><path d="M8 21h8"/><rect x="2" y="3" width="20" height="14" rx="2"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
  reflow: '<svg viewBox="0 0 24 24"><path d="M21 5H3"/><path d="M15 12H3"/><path d="M17 19H3"/></svg>',
  templates: '<svg viewBox="0 0 24 24"><rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/></svg>',
  themes: '<svg viewBox="0 0 24 24"><path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/></svg>',
  audience: '<svg viewBox="0 0 24 24"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>',
  stage: '<svg viewBox="0 0 24 24"><path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/></svg>',
  stageout: '<svg viewBox="0 0 24 24"><path d="m9 10 3-3 3 3"/><path d="M12 13V7"/><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/></svg>',
  redo: '<svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/></svg>',
  guide: '<svg viewBox="0 0 24 24"><path d="M12 5v16"/><path d="M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z"/></svg>',
  help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>',
  video: '<svg viewBox="0 0 24 24"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>',
  media: '<svg viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
  audio: '<svg viewBox="0 0 24 24"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>',
  slide: '<svg viewBox="0 0 24 24"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',
  props: '<svg viewBox="0 0 24 24"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/></svg>',
  messages: '<svg viewBox="0 0 24 24"><path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/></svg>',
  timer: '<svg viewBox="0 0 24 24"><line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/></svg>',
  announce: '<svg viewBox="0 0 24 24"><path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"/><path d="M8 6v8"/></svg>',
  commence: '<svg viewBox="0 0 24 24"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="3" rx="2"/></svg>',
  reset: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',
  playlist: '<svg viewBox="0 0 24 24"><path d="M21 5H3"/><path d="M10 12H3"/><path d="M10 19H3"/><path d="M15 12.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997a1 1 0 0 1-1.517-.86z"/></svg>',
  text: '<svg viewBox="0 0 24 24"><path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/></svg>',
  shape: '<svg viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="3" rx="2"/></svg>',
  image: '<svg viewBox="0 0 24 24"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>',
  web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
  import: '<svg viewBox="0 0 24 24"><path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg>',
  youtube: '<svg viewBox="0 0 24 24"><path d="M9 9.003a1 1 0 0 1 1.517-.859l4.997 2.997a1 1 0 0 1 0 1.718l-4.997 2.997A1 1 0 0 1 9 14.996z"/><circle cx="12" cy="12" r="10"/></svg>',
  kirtan: '<svg viewBox="0 0 24 24"><path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><circle cx="18" cy="16" r="3"/><circle cx="6" cy="19" r="3"/></svg>',
  logo: '<svg viewBox="0 0 24 24"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m16 9-5.5 5.5L8 12"/></svg>',
  presenter: '<svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
  loop: '<svg viewBox="0 0 24 24"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  anim: '<svg viewBox="0 0 24 24"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/></svg>',
  trans: '<svg viewBox="0 0 24 24"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><circle cx="18" cy="16" r="3"/><circle cx="6" cy="19" r="3"/></svg>',
};
function hydrateIcons(root = document) { $$('i[data-icon]', root).forEach(i => { if (!i.innerHTML) i.innerHTML = I[i.dataset.icon] || ''; }); }
const icon = name => h('i', { 'data-icon': name, html: I[name] || '' });

// ---------- IndexedDB blob store (media + audio files) ----------
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('webpresenter', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('blobs');
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  store(mode) { return this.db.transaction('blobs', mode).objectStore('blobs'); },
  put(id, blob) { return new Promise((res, rej) => { const r = this.store('readwrite').put(blob, id); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  get(id) { return new Promise(res => { if (!this.db) return res(null); const r = this.store('readonly').get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); },
  del(id) { return new Promise(res => { const r = this.store('readwrite').delete(id); r.onsuccess = r.onerror = () => res(); }); },
};
const urlCache = new Map(), urlNow = new Map(); // urlNow: addresses already known, so pictures can be set at once
// Files in the desktop library are served by the app itself; older imports live in IndexedDB.
let mediaSrc = m => (m?.file ? Promise.resolve(location.origin + '/library/' + encodeURIComponent(m.file)) : mediaURL(m?.id));
function mediaURL(id) {
  if (!urlCache.has(id)) urlCache.set(id, DB.get(id).then(b => { const u = b ? URL.createObjectURL(b) : null; if (u) urlNow.set(id, u); return u; }));
  return urlCache.get(id);
}
// Sets a picture's address straight away when it's already known (no blank frame at the start of a transition).
function setImgSrc(img, id) { const u = urlNow.get(id); if (u) img.src = u; else mediaURL(id).then(x => x && (img.src = x)); }

// ---------- Timers & tokens ----------
let tokenTimers = () => [];
function timerValue(t) {
  const now = Date.now();
  const elapsed = (t.elapsed || 0) + (t.running ? (now - t.startedAt) / 1000 : 0);
  if (t.type === 'countup') return Math.floor(elapsed);
  if (t.type === 'totime') {
    const [hh, mm] = (t.target || '00:00').split(':').map(Number);
    const d = new Date(); d.setHours(hh, mm, 0, 0);
    return Math.max(0, Math.ceil((d - now) / 1000)); // stops at 00:00 once the time has passed
  }
  const v = Math.ceil((t.duration || 0) - elapsed);
  return t.overrun === false ? Math.max(0, v) : v;
}
function fmtDur(v) {
  const neg = v < 0; let a = Math.abs(v);
  const hh = Math.floor(a / 3600); a -= hh * 3600;
  const mm = Math.floor(a / 60), ss = a % 60;
  const p = n => String(n).padStart(2, '0');
  return (neg ? '-' : '') + (hh ? `${hh}:${p(mm)}:${p(ss)}` : `${p(mm)}:${p(ss)}`);
}
const TOKEN_RE = /\{(clock(:s)?|time|date|timer\d+|timer:[^}]+|tid:[^}]+|tshow:[^}]+)\}/i;
const hasTokens = s => !!s && TOKEN_RE.test(s);
function fmtTokens(s) {
  if (!s || s.indexOf('{') < 0) return s;
  const timers = tokenTimers();
  return s.replace(/\{([^{}]+)\}/g, (m, k) => {
    const key = k.trim(), lk = key.toLowerCase();
    if (lk === 'clock' || lk === 'time') return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (lk === 'clock:s') return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
    if (lk === 'date') return new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    let t = null; const mm = lk.match(/^timer(\d+)$/);
    if (mm) t = timers[+mm[1] - 1];
    else if (lk.startsWith('timer:')) t = timers.find(x => x.name.toLowerCase() === lk.slice(6).trim());
    else if (lk.startsWith('tid:')) t = timers.find(x => x.id === key.slice(4));
    // On the big screen a countdown stops at 00:00; only the operator sees how far over it has run.
    else if (lk.startsWith('tshow:')) { t = timers.find(x => x.id === key.slice(6)); return t ? fmtDur(Math.max(0, timerValue(t))) : ''; }
    return t ? fmtDur(timerValue(t)) : m;
  });
}
function tickTokens() { $$('[data-tpl]').forEach(n => { const v = fmtTokens(n.dataset.tpl); if (n.textContent !== v) n.textContent = v; }); }

// ---------- Screens (scaled 1920x1080 canvases) ----------
const RO = new ResizeObserver(es => { for (const e of es) e.target._onResize && e.target._onResize(e.contentRect); });
function makeScreen(host) {
  host.classList.add('screen');
  const c = h('div', { class: 'canvas', style: { width: W + 'px', height: H + 'px' } });
  host.append(c);
  c._scale = 0.1;
  host._onResize = r => {
    if (!r.width) return;
    const s = Math.min(r.width / W, r.height / H);
    c._scale = s;
    c.style.transform = `translate(${(r.width - W * s) / 2}px,${(r.height - H * s) / 2}px) scale(${s})`;
  };
  // A reused host that's already attached may not get a fresh RO callback, so size it now.
  if (host.isConnected && host.clientWidth) host._onResize({ width: host.clientWidth, height: host.clientHeight });
  RO.unobserve(host);
  RO.observe(host);
  return c;
}
function clearNode(n) {
  $$('.screen', n).forEach(s => RO.unobserve(s));
  $$('.media-fill', n).forEach(d => d._dispose?.()); // release live camera thumbnails
  n.innerHTML = '';
}

function hexA(hex, a = 1) {
  if (!hex) return 'transparent';
  const m = hex.replace('#', '').match(/.{2}/g);
  if (!m) return hex;
  const [r, g, b] = m.map(x => parseInt(x, 16));
  return `rgba(${r},${g},${b},${a})`;
}

// Auto-shrink text that overflows its box ("Scale to fit").
let fitQueue = [];
function queueFit(box, txt, size) {
  fitQueue.push([box, txt, size]);
  if (fitQueue.length === 1) requestAnimationFrame(() => {
    const q = fitQueue; fitQueue = [];
    for (const [box, txt, size] of q) {
      if (!box.isConnected) continue;
      let s = size, n = 0;
      txt.style.fontSize = s + 'px';
      while (txt.scrollHeight > box.clientHeight + 2 && s > 14 && n++ < 40) { s = Math.floor(s * 0.93); txt.style.fontSize = s + 'px'; }
    }
  });
}

// ---------- Fonts used by imported decks: fetched from Google Fonts in every window ----------
const FONT_KEY = 'webpresenter.fonts';
const SYSTEM_FONTS = /^(arial|arial black|helvetica|helvetica neue|times|times new roman|georgia|verdana|tahoma|courier new|futura|avenir|avenir next|gill sans|segoe ui|system-ui)$/i;
// Metric-compatible open stand-ins for the Office fonts most decks use.
const FONT_ALIAS = { Calibri: 'Carlito', 'Calibri Light': 'Carlito', Cambria: 'Caladea' };
function loadWebFonts(list = JSON.parse(localStorage.getItem(FONT_KEY) || '[]')) {
  for (const f of list) {
    if (document.querySelector(`link[data-font="${CSS.escape(f)}"]`)) continue;
    const fam = encodeURIComponent(f).replace(/%20/g, '+');
    // Separate requests, because Google rejects a whole request when one weight or style is missing.
    // Every weight, so PowerPoint text set in e.g. "Overpass SemiBold" or "Lato Black" finds its face.
    for (const axis of ['', ':wght@700', ':ital@1', ':wght@100', ':wght@200', ':wght@300', ':wght@500', ':wght@600', ':wght@800', ':wght@900']) document.head.append(h('link', { rel: 'stylesheet', 'data-font': f, href: `https://fonts.googleapis.com/css2?family=${fam}${axis}&display=swap` }));
  }
}
function rememberFonts(families) {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(FONT_KEY) || '[]'); } catch {}
  for (let f of families) { f = FONT_ALIAS[f] || f; if (f && !SYSTEM_FONTS.test(f) && !list.includes(f)) list.push(f); }
  try { localStorage.setItem(FONT_KEY, JSON.stringify(list)); } catch {}
  loadWebFonts(list);
}
addEventListener('storage', e => { if (e.key === FONT_KEY) loadWebFonts(); });

document.fonts?.addEventListener('loadingdone', () => $$('.el-text').forEach(d => d._fit && queueFit(d, ...d._fit)));
function styleText(t, el) {
  Object.assign(t.style, {
    fontFamily: `"${el.font}", ${el.font2 ? `"${el.font2}", ` : ''}${FONT_ALIAS[el.font] ? `"${FONT_ALIAS[el.font]}", ` : ''}"Helvetica Neue", Arial, sans-serif`,
    fontSize: el.size + 'px', color: el.color,
    fontWeight: String(el.weight || (el.bold ? 700 : 400)), fontStyle: el.italic ? 'italic' : 'normal',
    textDecoration: el.underline ? 'underline' : 'none', textAlign: el.align,
    lineHeight: el.lineHeight, textTransform: el.uppercase ? 'uppercase' : 'none',
    letterSpacing: (el.tracking || 0) + 'px',
    textShadow: el.shadow ? '0 4px 14px rgba(0,0,0,.85), 0 2px 3px rgba(0,0,0,.9)' : 'none',
    webkitTextStroke: el.outlineW ? `${el.outlineW}px ${el.outlineC}` : '',
    padding: (el.padding ?? 20) + 'px',
  });
}

// ---------- Formatted text (PowerPoint) ----------
// Imported text keeps PowerPoint's formatting: paragraphs with their own alignment, indents, spacing and bullets,
// made of runs that each have a font, weight, size, colour and effects. Sizes are in em of the box's font size,
// so "Fit" and the Size field still scale everything together. Editing the words falls back to one plain style.
const richPlain = paras => paras.map(p => p.runs.map(r => r.t).join('')).join('\n');
const hasRich = el => !!el.paras?.length;
// After the words are edited, keep PowerPoint's formatting: unchanged paragraphs stay as they were; a changed one
// takes the style of its first run; added lines take the style of the paragraph they follow.
function richParas(el) {
  if (richPlain(el.paras) === el.text) return el.paras;
  const lines = String(el.text ?? '').split('\n');
  const groups = el.paras.map(p => p.runs.map(r => r.t).join('').split('\n').length);
  const sameShape = groups.reduce((a, b) => a + b, 0) === lines.length;
  const out = [];
  let li = 0;
  const restyle = (p, t) => ({ ...p, runs: [{ ...(p.runs.find(r => r.t.trim()) || p.runs[0] || { f: el.font, s: 1 }), t }] });
  if (sameShape) el.paras.forEach((p, i) => {
    const t = lines.slice(li, li + groups[i]).join('\n'); li += groups[i];
    out.push(t === p.runs.map(r => r.t).join('') ? p : restyle(p, t));
  });
  else lines.forEach((t, i) => {
    const p = el.paras[Math.min(i, el.paras.length - 1)];
    out.push(t === p.runs.map(r => r.t).join('') ? p : restyle(p, t));
  });
  return out;
}
const WEIGHT_WORDS = [[/\b(thin|hairline)$/i, 100], [/\b(extra|ultra)[ -]?light$/i, 200], [/\blight$/i, 300], [/[ -](regular|book)$/i, 400], [/\bmedium$/i, 500], [/\b(semi|demi)[ -]?bold$/i, 600], [/\b(extra|ultra)[ -]?bold$/i, 800], [/\b(black|heavy)$/i, 900], [/\bbold$/i, 700]];
// "Overpass SemiBold" → stack "Overpass SemiBold", "Overpass" at weight 600, so it works whether the font is installed
// under its full name or as a family with weights (e.g. from Google Fonts).
// Downloaded fonts (electron/webfonts.js): fetch the list again after new ones arrive.
function reloadWebFonts() { const l = document.getElementById('webfonts'); if (l) l.href = 'webfonts.css?' + Date.now(); }
// Is a font installed on this Mac? Text set in it measures differently from the fallback (checked against two fallbacks).
function fontInstalled(name) {
  const c = (fontInstalled.c ||= document.createElement('canvas').getContext('2d')), t = 'mmmmmmmmmlli10OQ@#WwgjyÅ';
  return ['monospace', 'serif'].some(fb => { c.font = `72px ${fb}`; const a = c.measureText(t).width; c.font = `72px "${name}", ${fb}`; return c.measureText(t).width !== a; });
}
function fontFace(name, bold) {
  name = String(name || '').trim();
  let fam = name, w = 0;
  for (const [re, v] of WEIGHT_WORDS) if (re.test(name)) { fam = name.replace(re, '').replace(/[ -]+$/, '').trim(); w = v; break; }
  const weight = Math.max(w || 400, bold ? 700 : 0);
  const list = [...new Set([name, fam, FONT_ALIAS[name], FONT_ALIAS[fam]].filter(Boolean))];
  return { stack: list.map(f => `"${f}"`).join(', '), weight, family: fam || name };
}
function richText(t, el, opts) {
  t.classList.add('rich');
  const k = el.size || 40;
  const lines = el.lines ? new Set(el.lines) : null;
  let line = 0;
  for (const p of richParas(el)) {
    const ps = p.runs.find(r => r.t.replace(/\n/g, ''))?.s || p.es || 1; // the paragraph's own size, in em of the box
    const d = h('div', { class: 'rp' });
    const st = d.style;
    st.fontSize = ps + 'em';
    st.textAlign = p.a || 'left';
    if (p.tab) st.tabSize = (p.tab / ps) + 'em';
    if (p.lhPx) st.lineHeight = (p.lhPx / ps) + 'em'; else st.lineHeight = String(1.2 * (p.lh || 1));
    // Tighter than single spacing, PowerPoint takes the whole reduction from above each line; a browser takes half from
    // above and half from below. Moving the paragraph up by the other half puts every line where PowerPoint draws it.
    if (!p.lhPx && p.lh && p.lh < 1) { st.position = 'relative'; st.top = (0.6 * (p.lh - 1)) + 'em'; }
    if (p.sb) st.marginTop = (p.sb / ps) + 'em';
    if (p.sa) st.marginBottom = (p.sa / ps) + 'em';
    if (p.ml) st.paddingLeft = (p.ml / ps) + 'em';
    if (p.ind) st.textIndent = (p.ind / ps) + 'em';
    if (p.bu && p.runs.some(r => r.t.trim())) {
      const bw = p.ind < 0 ? -p.ind / ps : 0;
      const b = h('span', { class: 'rb', style: { width: bw ? bw + 'em' : 'auto', paddingRight: bw ? 0 : '0.5em', textIndent: 0 } }, p.bu.t);
      const f = p.bu.f ? fontFace(p.bu.f) : null;
      Object.assign(b.style, { fontFamily: f ? f.stack + ', sans-serif' : '', color: p.bu.c || p.runs[0]?.c || '', fontSize: (p.bu.s || 1) * 100 + '%', fontWeight: 400, fontStyle: 'normal' });
      d.append(b);
    }
    if (!p.runs.length || !p.runs.some(r => r.t)) d.append('​');
    for (const r of p.runs) {
      const sp = h('span', {}, r.t);
      const f = fontFace(r.f || el.font, r.b);
      const ss = sp.style;
      ss.fontFamily = f.stack + (r.f2 ? `, "${r.f2}"` : '') + ', "Helvetica Neue", Arial, sans-serif';
      ss.fontWeight = String(r.w || f.weight);
      if (r.i) ss.fontStyle = 'italic';
      if (r.s && r.s !== ps) ss.fontSize = (r.s / ps) + 'em';
      if (r.c) ss.color = r.c;
      if (r.u || r.st) ss.textDecoration = [r.u ? 'underline' : '', r.st ? 'line-through' : ''].filter(Boolean).join(' ');
      if (r.cap === 'all') ss.textTransform = 'uppercase'; else if (r.cap === 'small') ss.fontVariant = 'small-caps';
      if (r.sp) ss.letterSpacing = (r.sp / (r.s || ps)) + 'em';
      if (r.bl) { ss.verticalAlign = (r.bl * 0.01) + 'em'; ss.fontSize = ((r.s || ps) * 0.66 / ps) + 'em'; }
      if (r.hl) ss.background = r.hl;
      if (r.sh) ss.textShadow = r.sh;
      if (r.ol) ss.webkitTextStroke = r.ol;
      d.append(sp);
    }
    const n = 1 + p.runs.reduce((a, r) => a + (r.t.match(/\n/g) || []).length, 0);
    if (lines) {
      let on = false; for (let i = line; i < line + n; i++) if (lines.has(i)) on = true;
      if (!on) d.classList.add(opts.editor ? 'ln-dim' : 'ln-off');
    }
    line += n;
    t.append(d);
  }
}

// ---------- Shapes (PowerPoint geometry) ----------
// A shape with a "path" is drawn as SVG scaled to its box, so it keeps its outline when resized or morphed.
function gradCss(g) {
  const stops = g.stops.map(([pos, c]) => `${c} ${Math.round(pos * 1000) / 10}%`).join(', ');
  return g.type === 'radial' ? `radial-gradient(ellipse at ${g.cx ?? 50}% ${g.cy ?? 50}%, ${stops})` : `linear-gradient(${(g.ang || 0) + 90}deg, ${stops})`;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function svgShape(el) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', `0 0 ${el.pw || el.w} ${el.ph || el.h}`);
  s.setAttribute('preserveAspectRatio', 'none');
  Object.assign(s.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' });
  const path = document.createElementNS(SVGNS, 'path');
  path.setAttribute('d', el.path);
  if (el.grad) {
    const id = 'g' + uid();
    const g = document.createElementNS(SVGNS, el.grad.type === 'radial' ? 'radialGradient' : 'linearGradient');
    g.id = id;
    if (el.grad.type !== 'radial') {
      const a = (el.grad.ang || 0) * Math.PI / 180, c = Math.cos(a) / 2, sn = Math.sin(a) / 2;
      [['x1', 0.5 - c], ['y1', 0.5 - sn], ['x2', 0.5 + c], ['y2', 0.5 + sn]].forEach(([k, v]) => g.setAttribute(k, v));
    }
    for (const [pos, col] of el.grad.stops) { const st = document.createElementNS(SVGNS, 'stop'); st.setAttribute('offset', pos); st.setAttribute('stop-color', col); g.append(st); }
    const defs = document.createElementNS(SVGNS, 'defs'); defs.append(g); s.append(defs);
    path.setAttribute('fill', `url(#${id})`);
  } else path.setAttribute('fill', el.fillAlpha === 0 ? 'none' : hexA(el.fill || '#ffffff', el.fillAlpha ?? 1));
  if (el.borderW) {
    path.setAttribute('stroke', el.borderC || '#ffffff');
    path.setAttribute('stroke-width', el.borderW);
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    if (el.dash) path.setAttribute('stroke-dasharray', el.dash.map(x => x * el.borderW).join(' '));
  }
  s.append(path);
  return s;
}

function elNode(el, opts = {}) {
  const d = h('div', { class: 'el el-' + el.type, 'data-id': el.id, 'data-mk': el.morphKey || null, 'data-media': el.type === 'image' ? el.mediaId || el.asset : null });
  const tf = [el.rot ? `rotate(${el.rot}deg)` : '', el.flipH || el.flipV ? `scale(${el.flipH ? -1 : 1}, ${el.flipV ? -1 : 1})` : ''].filter(Boolean).join(' ');
  Object.assign(d.style, { left: el.x + 'px', top: el.y + 'px', width: el.w + 'px', height: el.h + 'px', opacity: el.opacity ?? 1, transform: tf });
  if (el.dropShadow) d.style.filter = el.dropShadow;
  if (el.type === 'text') {
    d.style.justifyContent = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[el.valign] || 'center';
    if (el.grad) d.style.background = gradCss(el.grad);
    else if (el.fill) d.style.background = hexA(el.fill, el.fillAlpha ?? 1);
    d.style.borderRadius = el.ellipse ? '50%' : (el.radius || 0) + 'px';
    if (el.borderW) d.style.border = `${el.borderW}px ${el.dash ? 'dashed' : 'solid'} ${el.borderC || '#fff'}`;
    const t = h('div', { class: 'txt' });
    styleText(t, el);
    if (el.pad) t.style.padding = el.pad.map(v => v + 'px').join(' ');
    if (hasRich(el)) {
      richText(t, el, opts);
      if (el.nowrap) { t.style.whiteSpace = 'pre'; t.style.width = 'max-content'; t.style.alignSelf = { center: 'center', right: 'flex-end' }[el.align] || 'flex-start'; }
      // Text in columns fills the first column before the next, as in PowerPoint.
      if (el.cols > 1) Object.assign(t.style, { columnCount: el.cols, columnGap: (el.colGap || 0) + 'px', columnFill: 'auto', maxHeight: '100%' });
    } else if (el.lines) {
      // A copy of a text box that shows only some of its lines (PowerPoint "by paragraph" builds); the hidden
      // lines keep their space so every copy lays out identically.
      el.text.split('\n').forEach((ln, i) => t.append(h('div', { class: el.lines.includes(i) ? '' : opts.editor ? 'ln-dim' : 'ln-off' }, (opts.editor ? ln : fmtTokens(ln)) || '​')));
    } else if (!opts.editor && hasTokens(el.text)) { t.dataset.tpl = el.text; t.textContent = fmtTokens(el.text); }
    else t.textContent = el.text;
    d.append(t);
    if (el.autofit !== false && !opts.editing) { queueFit(d, t, el.size); d._fit = [t, el.size]; }
  } else if (el.type === 'shape') {
    if (el.path) d.append(svgShape(el));
    else {
      const fill = el.fill || '#ffffff', a = el.fillAlpha ?? 1;
      // gradient: solid at the bottom edge, fading to transparent at the top
      const stops = [[1, 0], [0.85, 25], [0.55, 50], [0.25, 72], [0.08, 88], [0, 100]]; // eased fade, no visible top edge
      d.style.background = el.grad ? gradCss(el.grad) : el.gradient ? `linear-gradient(to top, ${stops.map(([m, p]) => `${hexA(fill, a * m)} ${p}%`).join(', ')})` : hexA(fill, a);
      d.style.borderRadius = el.ellipse ? '50%' : (el.radius || 0) + 'px';
      if (el.borderW) d.style.border = `${el.borderW}px ${el.dash ? 'dashed' : 'solid'} ${el.borderC || '#fff'}`;
    }
  } else if (el.type === 'video') {
    // A video on a slide (from PowerPoint). Here it's just its still picture; the live outputs add the playing video.
    const img = h('img', { class: 'v-poster', alt: '', style: { objectFit: 'fill' } });
    if (el.poster) setImgSrc(img, el.poster);
    d.append(img);
    d._el = el;
    if (el.radius || el.ellipse) { d.style.borderRadius = el.ellipse ? '50%' : el.radius + 'px'; d.style.overflow = 'hidden'; }
    if (el.hideStopped && !el.auto && !opts.editor) img.style.visibility = 'hidden';
  } else if (el.type === 'image') {
    const img = h('img', { style: { objectFit: el.fit || 'contain' } });
    if (el.radius || el.ellipse) { img.style.borderRadius = el.ellipse ? '50%' : el.radius + 'px'; }
    if (el.pos) img.style.objectPosition = el.pos;
    if (el.pan) { d.style.overflow = 'hidden'; panPhoto(img, el); }
    // A photo that melts into the backdrop on its left: fade = where that starts and finishes, from the photo's left edge.
    if (el.fade) { const [a, z] = el.fade, k = z - a; d.style.webkitMaskImage = `linear-gradient(90deg, transparent ${a}px, rgba(0,0,0,.18) ${a + k * 0.3}px, rgba(0,0,0,.78) ${a + k * 0.7}px, #000 ${z}px)`; }
    if (el.mediaId) setImgSrc(img, el.mediaId); else if (el.asset) img.src = tplAsset(el.asset);
    d.append(img);
  }
  return d;
}
// Your own photo fills its space, and x and y (0 to 100) choose which part shows. A tall photo has nothing to spare at the
// sides and a wide one nothing above or below, so the photo grows a little as it's moved: both directions always work.
const photoShapes = new Map(); // width ÷ height of each photo, so it's placed at once the next time it's drawn
function panPhoto(img, el) {
  const { x, y } = el.pan, put = r => {
    const need = (v, rest) => 0.3 * Math.abs(v - rest) / Math.max(rest, 100 - rest);
    const cw = Math.max(el.w, el.h * r), ch = cw / r, z = Math.max(1, el.w * (1 + need(x, 50)) / cw, el.h * (1 + need(y, 35)) / ch), w = cw * z, hh = ch * z;
    Object.assign(img.style, { position: 'absolute', objectFit: 'fill', maxWidth: 'none', width: w + 'px', height: hh + 'px', left: (el.w - w) * x / 100 + 'px', top: (el.h - hh) * y / 100 + 'px' });
  };
  const known = photoShapes.get(el.mediaId); if (known) return put(known);
  img.style.visibility = 'hidden';
  img.addEventListener('load', () => { const r = img.naturalWidth / img.naturalHeight; if (r) { photoShapes.set(el.mediaId, r); put(r); } img.style.visibility = ''; }, { once: true });
}
function renderElements(container, elements, opts) { for (const el of elements || []) container.append(elNode(el, opts)); }

// A prop: either ordinary elements, or the animated lower third (kind 'l3').
function renderProp(container, pr, opts = {}) {
  if (pr.kind === 'l3') container.append(l3Node(pr.l3 || {}, pr.startedAt, opts));
  else renderElements(container, pr.elements, opts);
}
// Animated lower third: a soft shadow rises from the bottom-left corner, a line draws in from left to right, the
// speaker's name rises out of the line (Poppins Bold) and their title drops down beneath it (Poppins Light). After
// the hold time it all goes back out the same way. Every screen times it from the same start, so a window opened
// halfway through shows the same moment. hold 0 = stays until it's switched off.
const L3_IN = 1.5, L3_OUT = 1.2;
const l3Total = l => (+l.hold > 0 ? L3_IN + +l.hold + L3_OUT : 0);
const hexOk = c => (/^#?[0-9a-f]{6}$/i.test(String(c || '').trim()) ? '#' + String(c).trim().replace('#', '').toLowerCase() : null);
function l3Node(l, startedAt, { still = false } = {}) {
  const x = 64, y = H - 150, w = l.w ?? 820, accent = hexOk(l.accent) || '#ffffff', shade = hexOk(l.glow) || '#000000';
  const name = String(l.name ?? 'Speaker Name'), title = String(l.title ?? '');
  const nameSize = Math.max(30, Math.min(64, Math.floor(w / (Math.max(name.length, 1) * 0.62))));
  const titleSize = Math.max(22, Math.min(36, Math.floor(w / (Math.max(title.length, 1) * 0.5))));
  const fade = [[0.78, 0], [0.66, 14], [0.52, 27], [0.38, 40], [0.25, 52], [0.15, 63], [0.08, 73], [0.035, 82], [0.01, 90], [0, 97]];
  const glow = h('div', { class: 'l3-glow', style: { background: `radial-gradient(ellipse 100% 100% at 0% 100%, ${fade.map(([a, p]) => hexA(shade, a) + ' ' + p + '%').join(', ')})` } });
  const nameT = h('div', { class: 'l3-name', style: { fontSize: nameSize + 'px' } }, name);
  const titleT = h('div', { class: 'l3-title', style: { fontSize: titleSize + 'px' } }, title);
  const line = h('div', { class: 'l3-line', style: { background: accent, boxShadow: `0 0 18px ${hexA(accent, 0.45)}, 0 2px 8px rgba(0,0,0,.5)` } });
  const box = h('div', { class: 'l3', style: { left: x + 'px', top: y + 'px', width: w + 'px' } },
    h('div', { class: 'l3-clip l3-up' }, nameT), line, h('div', { class: 'l3-clip l3-down' }, title ? titleT : null));
  const node = h('div', { class: 'l3-wrap' }, glow, box);
  const hold = +l.hold > 0 ? +l.hold : 0, o = L3_IN + hold, total = hold ? o + L3_OUT : L3_IN;
  const IN = 'cubic-bezier(.16,1,.3,1)', OUT = 'cubic-bezier(.7,0,.84,0)', BOTH = 'cubic-bezier(.65,0,.35,1)';
  // [seconds, style, easing of the move that starts here] on one shared timeline, so every screen is in step.
  const run = (el, frames) => {
    const kf = frames.map(([t, v, e]) => ({ offset: Math.min(1, t / total), easing: e || 'linear', ...v }));
    if (kf[0].offset > 0) kf.unshift({ ...frames[0][1], offset: 0 });
    if (kf[kf.length - 1].offset < 1) kf.push({ ...frames[frames.length - 1][1], offset: 1 });
    const a = el.animate(kf, { duration: total * 1000, fill: 'both' });
    if (still) { a.pause(); a.currentTime = (L3_IN + 0.05) * 1000; }
    else a.currentTime = Math.max(0, Date.now() - (startedAt || Date.now()));
  };
  const show = { opacity: 1 }, hide = { opacity: 0 };
  const lineIn = { clipPath: 'inset(0 100% 0 0)' }, lineOn = { clipPath: 'inset(0 0 0 0)' }, lineOut = { clipPath: 'inset(0 0 0 100%)' };
  const at = { transform: 'translateY(0)', opacity: 1 };
  const nUp = { transform: 'translateY(calc(100% + 26px))', opacity: 0 }, tDown = { transform: 'translateY(calc(-100% - 22px))', opacity: 0 };
  // In: the shadow fades up, the line sweeps in from the left, the name rises out of it, the title settles beneath.
  const glowF = [[0, hide, 'ease-out'], [0.9, show]], lineF = [[0.1, lineIn, IN], [1.1, lineOn]];
  const nameF = [[0.5, nUp, IN], [1.3, at]], titleF = [[0.7, tDown, IN], [1.5, at]];
  // Out (after the hold): the words slip back behind the line, the line sweeps off to the right, the shadow fades.
  if (hold) {
    titleF.push([o, at, OUT], [o + 0.5, tDown]);
    nameF.push([o + 0.08, at, OUT], [o + 0.6, nUp]);
    lineF.push([o + 0.35, lineOn, BOTH], [o + 1.05, lineOut]);
    glowF.push([o + 0.45, show, 'ease-in-out'], [o + 1.2, hide]);
  }
  run(glow, glowF); run(line, lineF); run(nameT, nameF); run(titleT, titleF);
  return node;
}

// ---------- Live inputs (cameras / capture cards) ----------
// One MediaStream per device per window, shared by every node showing it and stopped shortly after the last one goes.
const LiveInputs = {
  streams: new Map(),
  key: m => (m.deviceId || 'default') + '|' + (m.audio ? m.audioId || 'mic' : ''),
  acquire(m) {
    const k = this.key(m);
    let e = this.streams.get(k);
    if (!e) {
      const video = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
      if (m.deviceId) video.deviceId = { exact: m.deviceId };
      const audio = m.audio ? (m.audioId ? { deviceId: { exact: m.audioId } } : true) : false;
      e = { refs: 0, p: navigator.mediaDevices.getUserMedia({ video, audio }) };
      e.p.catch(() => this.streams.delete(k));
      this.streams.set(k, e);
    }
    e.refs++; clearTimeout(e.stopT);
    return e.p;
  },
  release(m) {
    const k = this.key(m), e = this.streams.get(k);
    if (!e || --e.refs > 0) return;
    e.stopT = setTimeout(() => { this.streams.delete(k); e.p.then(s => s.getTracks().forEach(t => t.stop())).catch(() => {}); }, 3000);
  },
};
// VDO.Ninja (formerly OBS.Ninja) links get a clean, chrome-free view; muted outputs drop the audio track.
const isNinjaURL = url => { try { return /(^|\.)(vdo|obs)\.ninja$/i.test(new URL(url).hostname); } catch { return false; } };
function webSourceURL(m, muted) {
  let u;
  try { u = new URL(m.url); } catch { return m.url; }
  if (isNinjaURL(m.url)) {
    if (!u.searchParams.has('cleanoutput')) u.searchParams.set('cleanoutput', '');
    if (muted && !u.searchParams.has('noaudio')) u.searchParams.set('noaudio', '');
    return u.toString().replace(/=(?=&|$)/g, '');
  }
  return m.url;
}
// Settings that need the media layer rebuilt when they change (playback speed is applied in place instead).
const mediaSig = m => m.type === 'camera' ? [m.deviceId, m.audio, m.audioId, m.mirror, m.fit].join('|') : m.type === 'web' ? m.url : m.fit || '';
const rateOf = m => clamp(+m.rate || 1, 0.1, 4);
// In/out points: play from `in` to `out` (seconds); no out means the end of the file.
const trimOf = m => { const a = Math.max(0, +m?.in || 0), b = +m?.out > a ? +m.out : null; return [a, b]; };
// The start time that makes a video be at `pos` seconds now (outputs work out their position from it).
const startForPos = (m, pos) => Date.now() - Math.max(0, pos - trimOf(m)[0]) / rateOf(m) * 1000;
// Where a live video should be right now, given when it started (or where it was paused).
function videoPosAt(m, start, dur, paused, pausedPos) {
  const [a, b] = trimOf(m), end = Math.min(b ?? dur, dur || Infinity), len = Math.max(0.1, end - a);
  if (paused) return clamp(pausedPos ?? a, a, end);
  const t = Math.max(0, (Date.now() - start) / 1000 * rateOf(m));
  return a + (m.loop !== false ? t % len : Math.min(t, len));
}
function inputPlaceholder(m) {
  const host = m.type === 'web' ? (() => { try { return new URL(m.url).hostname; } catch { return m.url; } })() : m.deviceLabel || 'Camera';
  return h('div', { class: 'input-ph' }, icon(m.type === 'web' ? 'web' : 'camera'), h('span', {}, host));
}

// "Default" fit: something the same shape as the screen fills it exactly; anything wider or taller (a cinema-wide
// video, a 4:3 picture) is scaled evenly so the whole frame shows, with black bars, instead of having its sides cut off.
function autoFit(el, w, hh) {
  if (!w || !hh) return;
  const same = Math.abs(w / hh - W / H) / (W / H) < 0.03;
  el.style.objectFit = same ? 'cover' : 'contain';
}
// ---------- Video sound never stops dead ----------
// Fades a video's sound to `to` over ms, then calls then().
function fadeVideoAudio(v, to, ms, then) {
  clearInterval(v._fadeT);
  const from = v.volume, t0 = performance.now();
  if (v.muted || v.paused || !(ms > 0) || from === to) { v.volume = to; then?.(); return; }
  v._fadeT = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    v.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) { clearInterval(v._fadeT); then?.(); }
  }, 30);
}
// A video leaving the screen: its picture may be gone at once, but its sound fades out over ms (kept playing,
// out of sight, until the fade ends), then it stops.
let soundTail = null;
function stopVideoSoftly(v, ms = 700) {
  const end = () => { clearInterval(v._fadeT); v.pause(); v.srcObject = null; v.removeAttribute('src'); v.load(); v.remove(); };
  if (v.muted || v.paused || !v.volume) return end();
  soundTail ||= document.body.appendChild(h('div', { class: 'sound-tail', style: { display: 'none' } }));
  soundTail.append(v); // still in the page, so it keeps playing while it fades
  fadeVideoAudio(v, 0, ms, end);
}
function mediaNode(m, opts = {}) {
  const { muted = true, play = true, start = 0 } = opts;
  const d = h('div', { class: 'media-fill' });
  const fit = m.fit || '';
  if (m.type === 'color') { d.style.background = m.css; if (m.animate) d.classList.add('animated'); }
  else if (m.type === 'image') {
    const img = h('img', { style: { objectFit: fit } });
    if (!fit) img.addEventListener('load', () => autoFit(img, img.naturalWidth, img.naturalHeight));
    mediaSrc(m).then(u => u && (img.src = u)); d.append(img);
  }
  else if (m.type === 'video') {
    const v = h('video', { playsinline: true, preload: play ? 'auto' : 'metadata', style: { objectFit: fit } });
    if (!fit) v.addEventListener('loadedmetadata', () => autoFit(v, v.videoWidth, v.videoHeight));
    v.muted = muted || !!m.mute;
    const [a] = trimOf(m);
    mediaSrc(m).then(u => {
      if (!u) return;
      if (!play) { v.src = u + '#t=' + (a || 0.5); return; }
      v.src = u;
      v.addEventListener('loadedmetadata', () => {
        v.defaultPlaybackRate = v.playbackRate = rateOf(m);
        const pos = videoPosAt(m, start || Date.now(), v.duration, opts.paused, opts.pausedPos);
        if (pos > 0.05) v.currentTime = pos;
        if (!opts.paused) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
      }, { once: true });
    });
    // Loop between the in and out points ourselves: the browser's own loop always restarts at 0.
    // A video with a Cue To plays once: at its end the live window tells the operator's PragatStage, which goes to the cue.
    const atEnd = () => {
      const mm = v._m || m, [a2, b2] = trimOf(mm);
      if (mm.loop !== false && !mm.cueTo) { v.currentTime = a2; v.play().catch(() => {}); return; }
      v.pause(); if (b2) v.currentTime = b2;
      if (!v._ended) { v._ended = true; d.dispatchEvent(new CustomEvent('media-end')); }
    };
    v.addEventListener('playing', () => { v._ended = false; });
    v.addEventListener('timeupdate', () => { const [, b2] = trimOf(v._m || m); if (b2 && v.currentTime >= b2 - 0.04 && !v.paused) atEnd(); });
    v.addEventListener('ended', atEnd);
    v._m = m;
    d.append(v);
  } else if (m.type === 'camera') {
    if (!play) { d.append(inputPlaceholder(m)); return d; }
    const v = h('video', { playsinline: true, autoplay: true, style: { objectFit: fit || 'cover', transform: m.mirror ? 'scaleX(-1)' : '' } });
    // The control window never plays camera audio: monitoring a live mic through the laptop speakers feeds back.
    v.muted = VIEW === 'control' || muted;
    d.append(v);
    let gone = false;
    LiveInputs.acquire(m).then(s => { if (!gone) { v.srcObject = s; v.play().catch(() => {}); } })
      .catch(err => d.append(h('div', { class: 'input-err' }, 'Camera unavailable: ' + (err.name === 'NotAllowedError' ? 'allow camera access for this page' : err.name === 'OverconstrainedError' || err.name === 'NotFoundError' ? 'is it plugged in?' : err.message))));
    d._dispose = () => { gone = true; v.srcObject = null; LiveInputs.release(m); };
  } else if (m.type === 'web') {
    if (!play) { d.append(inputPlaceholder(m)); return d; }
    d.append(h('iframe', { src: webSourceURL(m, muted), allow: 'autoplay; camera; microphone; fullscreen; display-capture', referrerpolicy: 'no-referrer-when-downgrade', class: 'web-src' }));
  }
  return d;
}

// Clear to Logo: the uploaded logo centred over a solid background (or over the live media when transparent).
// fit: 'full' shows the whole image edge to edge, 'fill' covers the screen (cropping), otherwise `scale` % of the width.
function logoNode(L) {
  const d = h('div', { class: 'layer-node logo-node', style: { background: L.transparent ? 'transparent' : L.bg || '#000000' } });
  const full = L.fit === 'full' || L.fit === 'fill';
  const img = h('img', { alt: '', style: full ? { width: '100%', height: '100%', maxHeight: 'none', objectFit: L.fit === 'fill' ? 'cover' : 'contain' }
    : { width: clamp(+L.scale || 40, 5, 100) + '%', maxHeight: '100%' } });
  mediaSrc(L).then(u => u && (img.src = u));
  d.append(img);
  return d;
}
// Commencing / Concluded screen: the chosen centre's wordmark with one line of text under it, on one of four
// backgrounds. Navy and black use the white wordmark.
const COMMENCE_BG = { white: '#f9f8f6', cream: '#f9dfc8', navy: '#1f2e51', black: '#151514' };
const COMMENCE_TEXT = { commence: 'The Sabha will Commence Soon', concluded: 'The Sabha has Concluded' };
const commenceDark = bg => bg === 'navy' || bg === 'black';
// The moving background: the colour darkens a little towards the edges, and one wide, soft glow drifts across on a 45°
// diagonal, once every 18 s. It starts and ends fully off screen, so the loop has no visible jump, and only transform is
// animated, so it stays smooth on the output.
// The glow is a single tint that fades to nothing along a smooth curve in every direction: straight gradient stops, or a
// second colour along its edge, show up as hard bands moving across. The tint differs from the background in colour and
// not only in brightness, so it still shows on monitors that flatten near-white or crush dark greys (common over HDMI).
const GLOW_FADE = Array.from({ length: 17 }, (_, i) => [(1 + Math.cos(Math.PI * i / 16)) / 2, i / 16 * 100]);
const softGlow = (rgb, strength) => `radial-gradient(closest-side, ${GLOW_FADE.map(([a, at]) => `rgba(${rgb},${(a * strength).toFixed(4)}) ${at}%`).join(', ')})`;
const COMMENCE_GLOW = {
  white: { glow: ['248,206,146', .42], deep: '#f0e9dc' },
  cream: { glow: ['255,247,232', .85], deep: '#f2cfae' },
  navy: { glow: ['104,124,186', .4], deep: '#162240' },
  black: { glow: ['122,104,74', .38], deep: '#0b0b0a' },
};
function commenceBg(bg) {
  const base = COMMENCE_BG[bg] || COMMENCE_BG.white, g = COMMENCE_GLOW[bg] || COMMENCE_GLOW.white;
  return h('div', { class: 'commence-bg', style: { background: `linear-gradient(115deg, ${g.deep} 0%, ${base} 35%, ${base} 65%, ${g.deep} 100%)` } },
    h('div', { class: 'commence-ray', style: { background: softGlow(...g.glow) } }));
}
function commenceNode(c) {
  if (c.slide) return slideNode(c.slide); // the Bold and Photo styles are template slides (commencing.js)
  const dark = commenceDark(c.bg), centre = c.centre || 'uk-europe';
  const d = h('div', { class: 'layer-node commence-node', style: { background: COMMENCE_BG[c.bg] || COMMENCE_BG.white, color: dark ? '#ffffff' : '#1d1d1b' } });
  // A centre with only one version (e.g. only white) falls back to the UK & Europe wordmark rather than vanishing.
  const img = h('img', { alt: '', class: 'commence-wm', src: `assets/commencing/wordmarks/${centre}-${dark ? 'white' : 'black'}.png` });
  img.onerror = () => { img.onerror = null; img.src = `assets/commencing/wordmarks/uk-europe-${dark ? 'white' : 'black'}.png`; };
  // Wordmark files are shown 1120 wide including their blank margin, which makes the lettering about 100 tall in a box 167
  // tall. A file with hardly any margin (Deutschland) would come out far bigger, so it's scaled to match the others.
  const fit = () => {
    const k = WM_INK?.[`${centre}-${dark ? 'white' : 'black'}`]; if (!k) return;
    const [w, hgt, , top, , bottom] = k, s = 100 / (bottom - top);
    if ((bottom - top) * 1120 / w > 110) Object.assign(img.style, { width: w * s + 'px', margin: (167 - hgt * s) / 2 + 'px 0' });
  };
  if (WM_INK) fit(); else WM_READY.then(fit);
  d.append(commenceBg(c.bg), h('div', { class: 'commence-inner' }, img, h('div', { class: 'commence-text' }, COMMENCE_TEXT[c.msg] || COMMENCE_TEXT.commence)));
  return d;
}
// Announcement slide, laid out to the brand site's 16:9 template (Layout and templates → Spacing), in pixels on the
// 1920×1080 canvas: 36 edge → header (Shri Akshar-Purushottam Maharaj with its label) 90 tall → 25 gap → wordmark 51
// tall → 36 clear; at the bottom 36 clear → footer 76 tall → 36 to the edge. The announcement is centred in the safe
// area between. Sizes are of the visible artwork: the header and footer files are cropped to it, and the wordmarks'
// visible boxes are in wordmarks/ink.json ([file w, h, left, top, right, bottom]). Same four backgrounds as the
// Commencing screen; on navy and black every piece switches to its white version.
const ANN = { top: 36, head: 90, gap: 25, wm: 51, clear: 36, foot: 76, bottom: 36 };
let WM_INK = null;
const WM_READY = fetch('assets/commencing/wordmarks/ink.json').then(r => r.json()).then(j => { WM_INK = j; }).catch(() => {});
function inkWordmark(file, height) {
  // Unknown file (ink.json not loaded yet): assume the usual margins of the brand-site wordmarks.
  const [w, hgt, l, t, r, b] = WM_INK?.[file] || [100, 15, 11.5, 3, 88.5, 12];
  const s = height / (b - t);
  const box = h('div', { class: 'announce-wm', style: { width: (r - l) * s + 'px', height: height + 'px' } });
  box.append(h('img', { alt: '', src: `assets/commencing/wordmarks/${file}.png`, style: { width: w * s + 'px', height: hgt * s + 'px', left: -l * s + 'px', top: -t * s + 'px' } }));
  return box;
}
// The middle of the announcement: the text, or an optional image above it. The image has a fixed area (up to
// ANN_IMG wide and tall) and is scaled to fit it keeping its shape; a photo gets a soft frame the size of the picture,
// a PNG with transparency (an icon or logo) is shown as it is. Image and text are centred together in the safe area.
const ANN_IMG = { w: 760, h: 330, gap: 40, maxUp: 3 };
function announceBody(img, text, size, top, bottom) {
  const box = h('div', { class: 'announce-text', style: { top: top + 'px', height: bottom - top + 'px', fontSize: size + 'px' } });
  if (!img) { box.append(h('div', {}, text)); return box; }
  const s = Math.min(ANN_IMG.w / img.w, ANN_IMG.h / img.h, ANN_IMG.maxUp), w = Math.round(img.w * s), hh = Math.round(img.h * s);
  const pic = h('img', { alt: '', class: 'announce-img' + (img.alpha ? ' icon' : ''), style: { width: w + 'px', height: hh + 'px' } });
  mediaSrc(img).then(u => { if (u) pic.src = u; });
  // Less room for the text when there's an image: keep it a size smaller.
  if (text) box.style.fontSize = Math.min(size, text.length <= 40 ? 64 : text.length <= 90 ? 52 : 42) + 'px';
  box.classList.add('with-img');
  box.append(h('div', { class: 'announce-stack' }, pic, text ? h('div', {}, text) : null));
  return box;
}
function announceNode(a) {
  const dark = commenceDark(a.bg), tone = dark ? 'white' : 'black';
  let centre = a.centre || 'uk-europe';
  if (WM_INK && !WM_INK[`${centre}-${tone}`]) centre = 'uk-europe';
  const d = h('div', { class: 'layer-node announce-node', style: { background: COMMENCE_BG[a.bg] || COMMENCE_BG.white, color: dark ? '#ffffff' : '#1d1d1b' } });
  const wmTop = ANN.top + ANN.head + ANN.gap, safeTop = wmTop + ANN.wm + ANN.clear, safeBottom = 1080 - ANN.bottom - ANN.foot - ANN.clear;
  const text = String(a.text || '').trim();
  // Shrink the text as it gets longer so it always fits the safe area.
  const lines = text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 38)), 0), len = text.length;
  let size = len <= 40 && lines <= 2 ? 84 : lines <= 3 ? 72 : lines <= 5 ? 60 : lines <= 7 ? 48 : 40;
  const wm = inkWordmark(`${centre}-${tone}`, ANN.wm); wm.style.top = wmTop + 'px';
  d.append(
    h('img', { alt: '', class: 'announce-murti', src: `assets/announce/header-${tone}.png`, style: { top: ANN.top + 'px', height: ANN.head + 'px' } }),
    wm,
    announceBody(a.image, text, size, safeTop, safeBottom),
    h('img', { alt: '', class: 'announce-foot', src: `assets/announce/footer-${tone}.png`, style: { bottom: ANN.bottom + 'px', height: ANN.foot + 'px' } }));
  return d;
}
// Test pattern for lining up a projector: grid, centre circle, corner markers, colour bars and the output size.
function testPatternNode(out) {
  const g = [];
  for (let x = 0; x <= W; x += 120) g.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`);
  for (let y = 0; y <= H; y += 120) g.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`);
  const bars = ['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f', '#000'].map((c, i) => `<rect x="${W / 2 - 480 + i * 120}" y="${H / 2 + 170}" width="120" height="90" fill="${c}"/>`).join('');
  const label = `${out?.w || W} × ${out?.h || H}`;
  return h('div', { class: 'layer-node', html: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="position:absolute;inset:0;width:100%;height:100%;background:#2b2b2b">
    <g stroke="#6a6a6a" stroke-width="2">${g.join('')}</g>
    <rect x="3" y="3" width="${W - 6}" height="${H - 6}" fill="none" stroke="#f5a623" stroke-width="6"/>
    <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="#888" stroke-width="2"/><line x1="${W}" y1="0" x2="0" y2="${H}" stroke="#888" stroke-width="2"/>
    <circle cx="${W / 2}" cy="${H / 2}" r="${H * 0.42}" fill="none" stroke="#fff" stroke-width="4"/>
    <rect x="${W / 2 - 300}" y="${H / 2 - 110}" width="600" height="220" rx="16" fill="#111"/>
    <text x="${W / 2}" y="${H / 2 - 20}" fill="#fff" font-size="64" font-family="Helvetica Neue, Arial" font-weight="700" text-anchor="middle">PragatStage</text>
    <text x="${W / 2}" y="${H / 2 + 60}" fill="#f5a623" font-size="52" font-family="Helvetica Neue, Arial" text-anchor="middle">${label}</text>${bars}
    ${['TL', 'TR', 'BL', 'BR'].map((c, i) => `<text x="${i % 2 ? W - 40 : 40}" y="${i < 2 ? 80 : H - 40}" fill="#f5a623" font-size="44" font-family="Helvetica Neue, Arial" text-anchor="${i % 2 ? 'end' : 'start'}">${c}</text>`).join('')}
  </svg>` });
}
// Sound test: a marker crosses 0 on a ruler of seconds as a beep plays, so late sound (Bluetooth speakers, some TVs) can be seen
// and measured. Every window works from the computer's clock, so the picture on the big screen and the beep from this
// window start together, and any gap people notice comes from the speakers or the screen. The ruler runs from 1 second
// before to 3 after, because some wireless speakers are about 2 seconds late.
const SOUND_CYCLE = 4000, SOUND_ZERO = 1000;
function soundTestNode(muted = true) {
  const L = 160, SEC = 400, zero = L + SEC, y = 655;
  const ticks = Array.from({ length: 41 }, (_, i) => { const x = L + i * SEC / 10, n = i % 10 ? (i % 5 ? 26 : 40) : 60; return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + n}" stroke="${x === zero ? '#fff' : '#f5a623'}" stroke-width="${i % 10 ? 4 : 7}"/>`; }).join('');
  const num = (n, x, fill, cls = 'snd-num') => `<text class="${cls}" stroke="none" x="${x}" y="${y + (n ? 143 : 148)}" fill="${fill}" font-size="${n ? 52 : 68}" font-weight="700" text-anchor="middle">${n < 0 ? '−' + -n : n}</text>`;
  const badge = fill => `<rect x="${zero - 60}" y="${y + 76}" width="120" height="96" rx="24" ${fill}/>`;
  // The words are centred over the ruler, and the 0 itself lights up with the beep.
  const d = h('div', { class: 'layer-node sound-test', 'data-zero': SOUND_ZERO, html: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="position:absolute;inset:0;width:100%;height:100%;background:#1b1b1b" font-family="Helvetica Neue, Arial">
    <g fill="#fff" stroke="none" text-anchor="middle"><text x="${W / 2}" y="230" font-size="84" font-weight="700">Sound test</text>
    <text x="${W / 2}" y="322" font-size="44">You should hear the beep as the marker crosses 0.</text>
    <text x="${W / 2}" y="386" font-size="44">Hear it later? The marker shows how late it is.</text>
    <text x="${W / 2}" y="925" font-size="40" fill="#cfcfcf">Seconds, marked in tenths</text></g>
    ${ticks}${[-1, 1, 2, 3].map(n => num(n, zero + n * SEC, '#f5a623')).join('')}
    ${badge('fill="none" stroke="#fff" stroke-width="5"')}${num(0, zero, '#fff')}
    <g class="snd-flash" opacity="0">${badge('fill="#fff" stroke="#fff" stroke-width="5"')}${num(0, zero, '#1b1b1b', '')}</g>
    <rect class="snd-mark" x="${L - 7}" y="${y - 150}" width="14" height="140" rx="7" fill="#fff" stroke="none"/></svg>` });
  const loop = { duration: SOUND_CYCLE, iterations: Infinity }, z = SOUND_ZERO / SOUND_CYCLE;
  const anims = [d.querySelector('.snd-mark').animate([{ transform: 'translateX(0)' }, { transform: `translateX(${SEC * SOUND_CYCLE / 1000}px)` }], loop),
    d.querySelector('.snd-flash').animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: z }, { opacity: 1, offset: z }, { opacity: 1, offset: z + 0.025 }, { opacity: 0, offset: z + 0.09 }, { opacity: 0, offset: 1 }], loop)];
  let ctx = null, last = 0;
  const tick = () => {
    const now = Date.now(), at = now % SOUND_CYCLE;
    // Set when the marker started, not where it is now: "now" for an animation is the last picture drawn, which is old on a slow computer.
    const start = performance.now() - at;
    for (const a of anims) { const off = Math.abs(a.startTime - start) % SOUND_CYCLE; if (a.startTime === null || Math.min(off, SOUND_CYCLE - off) > 4) a.startTime = start; }
    const beat = now - at + SOUND_ZERO + (at >= SOUND_ZERO ? SOUND_CYCLE : 0); // the next time the marker is at 0
    if (!ctx || ctx.state !== 'running' || beat === last || beat - now > 1200) return;
    last = beat;
    const t = ctx.currentTime + (beat - now) / 1000, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 1000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.002); g.gain.setValueAtTime(0.4, t + 0.08); g.gain.linearRampToValueAtTime(0, t + 0.1);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.12);
  };
  const sound = on => {
    if (on && !ctx) { ctx = new AudioContext(); ctx.resume().catch(() => {}); }
    else if (!on && ctx) { ctx.close().catch(() => {}); ctx = null; last = 0; }
  };
  d._setMuted = m => sound(!m);
  sound(!muted); tick();
  const timer = setInterval(tick, 250);
  d._dispose = () => { clearInterval(timer); sound(false); };
  return d;
}
// An HTML slide deck playing live: the deck runs in a frame on its own origin and PragatStage tells it which slide and
// step to show. Until the deck has loaded, the slide's thumbnail stands in for it.
// Shared by slide videos and HTML-deck videos: { playing, from, startedAt, pos, loop, rate } → this video element.
function applyVideoState(v, st, lo = 0, hi = null) {
  const rate = st.rate || 1, end = hi ?? (isFinite(v.duration) ? v.duration : null);
  v._loop = !!st.loop; v.loop = !!st.loop && hi == null;
  if (v.playbackRate !== rate) v.defaultPlaybackRate = v.playbackRate = rate;
  if (st.playing) {
    let want = (st.from ?? lo) + Math.max(0, (Date.now() - st.startedAt) / 1000) * rate;
    if (end && want > end) want = st.loop ? lo + ((want - lo) % Math.max(0.1, end - lo)) : end;
    if (Math.abs(v.currentTime - want) > 0.25) v.currentTime = want;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  } else { v.pause(); const at = st.pos ?? lo; if (Math.abs(v.currentTime - at) > 0.05) v.currentTime = at; }
}
function deckNode(s, muted = true) {
  const hd = s.html;
  const d = h('div', { class: 'layer-node deck-node' });
  d.append(slideNode({ ...s, html: null }));
  const f = h('iframe', { src: `app://decks/${hd.deck}/${hd.entry.split('/').map(encodeURIComponent).join('/')}`, allow: 'autoplay; fullscreen', tabindex: '-1',
    style: { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px', border: 0, background: 'transparent', opacity: 0, pointerEvents: 'none' } });
  d.append(f);
  d._deck = hd.deck; d._muted = muted;
  let ready = false, want = null, shown = false;
  const send = () => {
    if (!ready || !want) return;
    f.contentWindow?.postMessage({ lumen: 'go', ...want, muted: d._muted }, '*');
    want = null;
    if (!shown) { shown = true; setTimeout(() => { f.style.transition = 'opacity .15s'; f.style.opacity = 1; }, 120); }
  };
  const onMsg = e => { if (e.source === f.contentWindow && e.data?.lumen === 'ready') { ready = true; send(); } };
  addEventListener('message', onMsg);
  d._go = (index, step, instant = false) => { want = { index, step, instant: instant || !shown }; send(); };
  d._setMuted = m => { d._muted = m; if (ready) f.contentWindow?.postMessage({ lumen: 'go', index: d._idx ?? hd.index, step: d._step ?? 0, muted: m }, '*'); };
  // Slide videos: PragatStage's state for them, sent once the deck is ready (and whenever it changes).
  let vstate;
  const sendVideo = () => { if (ready && vstate !== undefined) f.contentWindow?.postMessage({ lumen: 'video', state: vstate, report: !!d._report }, '*'); };
  d._video = st => { vstate = st; sendVideo(); };
  d._iframe = f;
  const onReady = e => { if (e.source === f.contentWindow && e.data?.lumen === 'ready') setTimeout(sendVideo, 30); };
  addEventListener('message', onReady);
  d._dispose = () => { removeEventListener('message', onMsg); removeEventListener('message', onReady); };
  return d;
}
// ---------- Template slides ----------
// Branded, ready-made slides (templates.js makes them). A template slide's words and photo are ordinary elements; the
// moving or still backdrop and the header, wordmark and footer are drawn from slide.tpl, so they can't be moved, restyled
// or deleted by accident. tpl = { id: layout, set: colour set, centre: wordmark, clean: no header and footer, markY }.
// Each colour set is one official photo and a backdrop made from that photo's own background. ray: the light that crosses
// the Commencing and Concluded slides.
const TPL_SETS = {
  teal: { name: 'Teal', tone: 'white', ink: '#fffaf2', soft: '#f7c98b', back: 'b-teal.jpg', swatch: '#1f5a60', ray: ['92,178,180', .4], photo: 'M12.jpg', box: [410, 0, 1700, 1134], fade: [640, 1040], second: 'M61.jpg' },
  maroon: { name: 'Maroon', tone: 'white', ink: '#fffaf2', soft: '#ffc57d', back: 'b-maroon.jpg', swatch: '#6d1a1e', ray: ['214,84,72', .36], photo: 'D38.jpg', box: [480, 0, 1620, 1080], fade: [860, 1240], second: 'M61.jpg' },
  navy: { name: 'Navy', tone: 'white', ink: '#fffaf2', soft: '#ffc08a', back: 'b-navy.jpg', swatch: '#23265f', ray: ['96,120,235', .4], photo: 'P34.jpg', box: [640, 0, 1640, 1093], fade: [800, 1130], second: 'M61.jpg' },
  candle: { name: 'Candlelight', tone: 'white', ink: '#fff8ea', soft: '#ffc46b', back: 'b-candle.jpg', swatch: '#4a2408', ray: ['236,156,76', .3], photo: 'D10.jpg', box: [520, 0, 1640, 1093], fade: [620, 1060], second: 'D38.jpg' },
  sky: { name: 'Daylight', tone: 'black', ink: '#17233a', soft: '#8a4b12', back: 'b-sky.jpg', swatch: '#dfe8f2', ray: ['255,255,255', .85], photo: 'SK.jpg', box: [1010, -70, 1010, 1347], fade: [1010, 1500], second: 'M61.jpg' },
};
// The quote layout always goes with Pramukh Swami Maharaj's photo, which belongs to the navy set.
const tplSet = t => TPL_SETS[t.id === 'quote' ? 'navy' : t.set] || TPL_SETS.teal;
// Where the header, wordmark and footer are centred: over the words when a photo fills the right of the slide.
const TPL_CX = { commence: 498, welcome: 498, quote: 498, event: 498, closing: 498, phototext: 480 };
const tplMoves = t => /^(commence|concluded)/.test(t.id);
const tplMark = t => /wm$/.test(t.id); // the wordmark sits directly above the words, with no header or footer
const tplAsset = f => (/^[\w-]+\.jpg$/.test(f || '') ? 'assets/templates/' + f : '');
function tplBack(t) {
  const c = tplSet(t), url = `url("${tplAsset(c.back)}")`;
  const bk = h('div', { class: 'tpl-bk', style: { backgroundImage: url } });
  const d = h('div', { class: 'sbg tpl-back' + (tplMoves(t) ? ' moves' : ''), style: { backgroundImage: url } }, bk);
  if (tplMoves(t)) {
    // Timed from the clock, so the movement carries on unbroken when the slide is redrawn and matches on every screen.
    const now = Date.now() / 1000, ray = h('div', { class: 'tpl-ray', style: { background: softGlow(...c.ray) } });
    bk.style.animationDelay = -(now % 40) + 's'; ray.style.animationDelay = -(now % 18) + 's';
    d.append(ray);
  }
  return d;
}
function tplBrand(t) {
  const d = h('div', { class: 'tpl-brand' }), tone = t.id === 'photo' ? 'white' : tplSet(t).tone, cx = TPL_CX[t.id] || 960;
  if (t.id === 'photo' && !t.clean) d.append(h('div', { class: 'tpl-shade' }));
  if (t.clean && !tplMark(t)) return d;
  const mark = h('div', { class: 'tpl-mark' }); d.append(mark);
  const put = () => {
    let centre = t.centre || 'uk-europe';
    if (WM_INK && !WM_INK[`${centre}-${tone}`]) centre = 'uk-europe';
    const wm = inkWordmark(`${centre}-${tone}`, tplMark(t) ? 96 : ANN.wm);
    wm.style.left = cx + 'px'; wm.style.top = (tplMark(t) ? t.markY ?? 392 : ANN.top + ANN.head + ANN.gap) + 'px';
    mark.append(wm);
  };
  if (WM_INK) put(); else WM_READY.then(put);
  if (tplMark(t)) return d;
  // The footer is centred on its middle circle, which is a touch right of the middle of the file.
  d.append(h('img', { alt: '', src: `assets/announce/header-${tone}.png`, style: { left: cx - ANN.head * 547 / 576 + 'px', top: ANN.top + 'px', height: ANN.head + 'px' } }),
    h('img', { alt: '', src: `assets/announce/footer-${tone}.png`, style: { left: cx - ANN.foot * 978 / 250 + 'px', top: H - ANN.bottom - ANN.foot + 'px', height: ANN.foot + 'px' } }));
  return d;
}
// Pictures a template slide needs, fetched before it's shown so it never appears half drawn.
const tplKept = new Map();
function tplPreload(s) {
  if (!s?.tpl) return;
  for (const u of [tplAsset(tplSet(s.tpl).back), ...(s.elements || []).map(e => tplAsset(e.asset))]) if (u && !tplKept.has(u)) { const i = new Image(); i.src = u; tplKept.set(u, i); }
}
function slideNode(s) {
  const d = h('div', { class: 'layer-node' });
  if (s.tpl) { d.style.overflow = 'hidden'; d.append(tplBack(s.tpl)); }
  // The background is its own layer so Morph can cross-fade it separately from the objects.
  if (s.bg) d.append(h('div', { class: 'sbg', style: { position: 'absolute', inset: 0, background: s.bg } }));
  renderElements(d, s.elements, {});
  if (s.tpl) d.append(tplBrand(s.tpl));
  return d;
}

// A timer on the Audience screen: filling it, on the same backdrop as the template slides, or small in a corner over
// whatever is showing. The numbers tick by themselves (tickTokens), so starting or resetting never redraws the screen.
function timerNode(t) {
  const d = h('div', { class: 'layer-node' }), key = `{tshow:${t.id}}`, c = tplSet(t.tpl);
  const num = h('div', { class: 'tm-num', 'data-tpl': key }, fmtTokens(key)), name = h('div', { class: 'tm-name' }, t.name);
  if (t.mode === 'corner') { d.append(h('div', { class: 'tm-corner' }, name, num)); return d; }
  d.style.overflow = 'hidden';
  name.style.color = c.soft; num.style.color = c.ink;
  d.append(tplBack(t.tpl), h('div', { class: 'tm-full' + (t.tpl.clean ? ' clean' : '') }, name, num), tplBrand(t.tpl));
  return d;
}

// ---------- Transitions ----------
// Every PowerPoint transition (in PowerPoint's order), plus PragatStage's own Iris and Zoom.
const TRANSITIONS = [['cut', 'Cut'], ['cut-black', 'Cut Through Black'], ['dissolve', 'Fade'], ['fade-black', 'Fade Through Black'], ['morph', 'Morph'],
  ['push', 'Push'], ['wipe', 'Wipe'], ['split', 'Split'], ['reveal', 'Reveal'], ['random-bars', 'Random Bars'], ['shape-circle', 'Shape: Circle'],
  ['shape-diamond', 'Shape: Diamond'], ['shape-plus', 'Shape: Plus'], ['shape-zoom', 'Shape: Box'], ['uncover', 'Uncover'], ['cover', 'Cover'], ['flash', 'Flash'],
  ['fall-over', 'Fall Over'], ['drape', 'Drape'], ['curtains', 'Curtains'], ['wind', 'Wind'], ['prestige', 'Prestige'], ['fracture', 'Fracture'], ['crush', 'Crush'],
  ['peel-off', 'Peel Off'], ['page-curl', 'Page Curl'], ['page-curl-single', 'Page Curl (Single)'], ['airplane', 'Airplane'], ['origami', 'Origami'], ['pixels', 'Dissolve'],
  ['checkerboard', 'Checkerboard'], ['blinds', 'Blinds'], ['clock', 'Clock'], ['wedge', 'Wedge'], ['ripple', 'Ripple'], ['honeycomb', 'Honeycomb'], ['glitter', 'Glitter'],
  ['vortex', 'Vortex'], ['shred', 'Shred'], ['switch', 'Switch'], ['flip', 'Flip'], ['gallery', 'Gallery'], ['cube', 'Cube'], ['doors', 'Doors'], ['comb', 'Comb'],
  ['newsflash', 'Newsflash'], ['strips', 'Strips'], ['pan', 'Pan'], ['ferris', 'Ferris Wheel'], ['conveyor', 'Conveyor'], ['window', 'Window'], ['fly-through', 'Fly Through'],
  ['warp', 'Warp'], ['iris', 'Iris'], ['zoom', 'Zoom']];
// The directions each transition offers (PowerPoint's names for them).
const D4 = [['l', 'From Right'], ['r', 'From Left'], ['u', 'From Bottom'], ['d', 'From Top']];
const D8 = [...D4, ['lu', 'From Bottom-Right'], ['ru', 'From Bottom-Left'], ['ld', 'From Top-Right'], ['rd', 'From Top-Left']];
const DLR = [['l', 'From Right'], ['r', 'From Left']];
const TRANSITION_DIRS = { push: D4, wipe: D4, cover: D8, uncover: D8, reveal: DLR, 'random-bars': [['horz', 'Horizontal'], ['vert', 'Vertical']], blinds: [['horz', 'Horizontal'], ['vert', 'Vertical']],
  checkerboard: [['horz', 'From Left'], ['vert', 'From Top']], comb: [['horz', 'Horizontal'], ['vert', 'Vertical']], split: [['out', 'Out'], ['in', 'In']], 'shape-zoom': [['out', 'Out'], ['in', 'In']],
  strips: [['ld', 'Left Down'], ['lu', 'Left Up'], ['rd', 'Right Down'], ['ru', 'Right Up']], switch: DLR, flip: DLR, gallery: DLR, cube: D4, glitter: D4, vortex: D4, doors: [['vert', 'Vertical'], ['horz', 'Horizontal']],
  window: [['vert', 'Vertical'], ['horz', 'Horizontal']], pan: D4, conveyor: DLR, ferris: DLR };
const DIRECTIONAL = Object.keys(TRANSITION_DIRS);
const DIRS = [['l', 'Left'], ['r', 'Right'], ['u', 'Up'], ['d', 'Down']];
const dirVec = d => ({ l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] }[d] || [-1, 0]);
const pct = (x, y) => `translate(${x * 100}%, ${y * 100}%)`;
// Directions name the way the motion travels: a wipe "r" reveals from the left edge towards the right.
const wipeFrom = d => ({ r: 'inset(0% 100% 0% 0%)', l: 'inset(0% 0% 0% 100%)', d: 'inset(0% 0% 100% 0%)', u: 'inset(100% 0% 0% 0%)' }[d] || 'inset(0% 0% 0% 100%)');
const CLIP_SHOWN = 'inset(0% 0% 0% 0%)';
function transitionFrames(type, dir) {
  const [x, y] = dirVec(dir), fade = { inn: [{ opacity: 0 }, { opacity: 1 }], out: [{ opacity: 1 }, { opacity: 0 }] };
  switch (type) {
    case 'push': return { inn: [{ transform: pct(-x, -y) }, { transform: 'none' }], out: [{ transform: 'none' }, { transform: pct(x, y) }] };
    case 'cover': return { inn: [{ transform: pct(-x, -y) }, { transform: 'none' }] };
    case 'uncover': return { out: [{ transform: 'none' }, { transform: pct(x, y) }], under: true };
    case 'wipe': return { inn: [{ clipPath: wipeFrom(dir) }, { clipPath: CLIP_SHOWN }] };
    case 'split': return { inn: [{ clipPath: dir === 'u' || dir === 'd' ? 'inset(50% 0% 50% 0%)' : 'inset(0% 50% 0% 50%)' }, { clipPath: CLIP_SHOWN }] };
    case 'iris': return { inn: [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }] };
    case 'zoom': return { inn: [{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 1, transform: 'none' }], out: fade.out };
    case 'fade-black': return { inn: [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], out: [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }] };
    default: return fade;
  }
}
// A cross dissolve exactly like Premiere's: the picture at each moment is old × (1 − t) + new × t. The two are added
// together (plus-lighter) inside the layer, so anything identical on both stays perfectly still, and nothing behind
// (white, black, the background video) ever shows through half-way.
function crossDissolve(layer, old, node, ms) {
  layer.style.isolation = 'isolate'; // stays: the adding happens only inside this layer
  const op = n => parseFloat(getComputedStyle(n).opacity);
  const opts = { duration: ms, easing: 'linear', fill: 'both' };
  const anims = [];
  if (old) anims.push(old.animate([{ opacity: op(old) }, { opacity: 0 }], opts));
  if (node) { node.style.mixBlendMode = old ? 'plus-lighter' : ''; anims.push(node.animate([{ opacity: 0 }, { opacity: 1 }], opts)); }
  return () => { if (node) node.style.mixBlendMode = ''; anims.forEach(a => a.cancel()); };
}
const slideTransition = (s, tr) => ({ ...(s?.transition ? { type: s.transition === 'iris' ? 'shape-circle' : s.transition, dur: s.transitionDur ?? tr.dur, dir: s.transitionDir || null, opt: s.transitionOpt || null } : tr), slide: true });

// ---------- Builds: click-by-click element animations (from PowerPoint, or added in the editor) ----------
// A build is { els: [element ids], kind: 'in' | 'out' | 'emph', fx, dur, delay, step }. Step 0 plays as the
// slide appears; step n plays on the nth click. fx describes the hidden end of the motion:
// { opacity: 0, from: 'l'|'r'|'t'|'b' (off that edge), dx, dy (px), scale, rot (deg), clip: 'wipe:r'|'split:h'|'iris' }.
// HTML slides have their own build steps (elements with data-step), played by the deck itself.
const buildSteps = s => (s?.html ? s.html.steps || 0 : (s?.builds || []).reduce((m, b) => Math.max(m, b.step || 0), 0));
function buildVisible(builds, id, step) {
  const mine = builds.filter(b => b.kind !== 'emph' && b.els.includes(id)).sort((a, b) => a.step - b.step || (a.delay || 0) - (b.delay || 0));
  if (!mine.length) return true;
  const done = mine.filter(b => b.step <= step);
  return done.length ? done[done.length - 1].kind === 'in' : mine[0].kind !== 'in';
}
// A slide as it looks after `step` clicks of its animations, as a plain slide (for previews: the Next Slide box,
// the stage screen and presenters' phones), the way PowerPoint's presenter view shows the next animation.
function slideAtStep(s, step) {
  if (!s || s.html || !s.builds?.length) return s;
  return { ...s, elements: s.elements.filter(e => buildVisible(s.builds, e.id, step)), builds: undefined };
}
function buildFrames(b, el) {
  const fx = b.fx || {}, r0 = el.rot || 0;
  if (b.kind === 'emph') {
    if (fx.rot) return [{ transform: `rotate(${r0}deg)` }, { transform: `rotate(${r0 + fx.rot}deg)` }];
    const k = fx.scale || 1.12;
    return [{ transform: `scale(1) rotate(${r0}deg)` }, { transform: `scale(${k}) rotate(${r0}deg)` }, { transform: `scale(1) rotate(${r0}deg)` }];
  }
  const vis = b.kind === 'in' ? ['hidden', 'visible'] : ['visible', 'hidden'];
  if (!b.dur) return vis.map(v => ({ visibility: v })); // Appear / Disappear
  let dx = fx.dx || 0, dy = fx.dy || 0;
  if (fx.from === 'l') dx = -(el.x + el.w) - 40;
  else if (fx.from === 'r') dx = W - el.x + 40;
  else if (fx.from === 't') dy = -(el.y + el.h) - 40;
  else if (fx.from === 'b') dy = H - el.y + 40;
  const hidden = { transform: `translate(${dx}px, ${dy}px) scale(${fx.scale ?? 1}) rotate(${r0 + (fx.rot || 0)}deg)` };
  const shown = { transform: `translate(0px, 0px) scale(1) rotate(${r0}deg)` };
  if (fx.opacity === 0) { hidden.opacity = 0; shown.opacity = el.opacity ?? 1; }
  if (fx.clip) {
    const [kind, d] = fx.clip.split(':');
    hidden.clipPath = kind === 'iris' ? 'circle(0% at 50% 50%)' : kind === 'split' ? (d === 'v' ? 'inset(50% 0% 50% 0%)' : 'inset(0% 50% 0% 50%)') : wipeFrom(d);
    shown.clipPath = kind === 'iris' ? 'circle(75% at 50% 50%)' : CLIP_SHOWN;
  }
  return b.kind === 'in' ? [hidden, shown] : [shown, hidden];
}
// Puts a rendered slide into the state of build step `step`; plays that step's animations when `animate`.
function applyBuilds(node, s, step, { animate = false, startDelay = 0 } = {}) {
  const builds = s?.builds || [];
  if (!node || !builds.length) return;
  const els = new Map(s.elements.map(e => [e.id, e]));
  const ids = new Set(builds.flatMap(b => b.els));
  const els$ = new Map($$('.el', node).filter(n => ids.has(n.dataset.id)).map(n => [n.dataset.id, n]));
  // Only touch animated elements, so a Morph transition still moving the others keeps running.
  for (const [id, n] of els$) { n.getAnimations().forEach(a => a.cancel()); n.style.visibility = buildVisible(builds, id, step) ? '' : 'hidden'; }
  if (!animate) return;
  for (const b of builds.filter(x => (x.step || 0) === step)) {
    for (const id of b.els) {
      const n = els$.get(id), el = els.get(id);
      if (!n || !el) continue;
      if (b.kind !== 'emph') n.style.visibility = '';
      const a = n.animate(buildFrames(b, el), {
        duration: b.dur ? b.dur * 1000 : 1, delay: (startDelay + (b.delay || 0)) * 1000,
        easing: b.kind === 'emph' ? 'ease-in-out' : b.kind === 'in' ? 'cubic-bezier(.2,.7,.2,1)' : 'cubic-bezier(.6,0,.8,.3)',
        fill: b.kind === 'out' ? 'forwards' : 'backwards',
      });
      if (b.kind === 'out') a.onfinish = () => { if (!buildVisible(builds, id, step)) n.style.visibility = 'hidden'; a.cancel(); };
    }
  }
}

// ---------- Audience output renderer ----------
class Output {
  constructor(host, { muted = true } = {}) {
    this.c = makeScreen(host);
    this.muted = muted;
    this.layers = {};
    // overlay: transparent (alpha) videos and pictures playing on top of the background media, under the slides.
    for (const n of ['media', 'overlay', 'slide', 'timer', 'props', 'messages', 'commence', 'announce', 'logo', 'laser', 'test']) { this.layers[n] = h('div', { class: 'layer layer-' + n }); this.c.append(this.layers[n]); }
    this.k = {};
  }
  // Tells whoever is listening (the operator's window) that this video reached its end.
  ends(node, layer, id, take) { node?.addEventListener('media-end', () => this.onMediaEnd?.(layer, id, take)); return node; }
  // Decode the next slide's pictures ahead of time so its transition never starts with gaps.
  preload(s) {
    this.warm ||= new Map();
    for (const e of s?.elements || []) {
      if (e.type !== 'image' || !e.mediaId || this.warm.has(e.mediaId)) continue;
      this.warm.set(e.mediaId, mediaURL(e.mediaId).then(u => { if (!u) return; const i = new Image(); i.src = u; return i.decode().catch(() => {}).then(() => i); }));
      if (this.warm.size > 80) this.warm.delete(this.warm.keys().next().value);
    }
  }
  update(p) {
    const tr = p.transition || { type: 'dissolve', dur: 0.5 };
    this.preload(p.stage?.next); tplPreload(p.slide); tplPreload(p.stage?.next); tplPreload(p.commence?.slide);
    const mk = p.media ? p.media.id + ':' + (p.mediaTake ?? p.mediaStart) + ':' + mediaSig(p.media) : '';
    if (mk !== this.k.media) { this.k.media = mk; this.swap(this.layers.media, p.media ? this.ends(mediaNode(p.media, { muted: this.muted, start: p.mediaStart, paused: p.mediaPaused, pausedPos: p.mediaPausedPos }), 'media', p.media.id, p.mediaTake) : null, tr); }
    else if (p.media?.type === 'video') {
      // Same video still live: follow speed, loop, trim, pause and scrubbing without restarting it.
      const v = this.layers.media.lastElementChild?.querySelector('video');
      if (v) v.muted = this.muted || !!p.media.mute;
      if (v && v.readyState >= 1) {
        v._m = p.media;
        if (v.playbackRate !== rateOf(p.media)) v.defaultPlaybackRate = v.playbackRate = rateOf(p.media);
        const want = videoPosAt(p.media, p.mediaStart, v.duration, p.mediaPaused, p.mediaPausedPos);
        if (Math.abs(v.currentTime - want) > 1) v.currentTime = want;
        // Pausing fades the sound out first; playing again fades it back in.
        if (p.mediaPaused && !v.paused && !v._pausing) { v._pausing = true; fadeVideoAudio(v, 0, 400, () => { if (v._pausing) { v._pausing = false; v.pause(); } }); }
        else if (!p.mediaPaused && (v.paused || v._pausing)) { v._pausing = false; clearInterval(v._fadeT); v.volume = 0; v.play().then(() => fadeVideoAudio(v, 1, 300)).catch(() => { v.volume = 1; }); }
      }
    }
    const ok = p.overlay ? p.overlay.id + ':' + p.overlayTake + ':' + mediaSig(p.overlay) : '';
    if (ok !== this.k.overlay) { this.k.overlay = ok; this.swap(this.layers.overlay, p.overlay ? this.ends(mediaNode(p.overlay, { muted: this.muted, start: p.overlayStart }), 'overlay', p.overlay.id, p.overlayTake) : null, { type: 'dissolve', dur: 0.3 }); }
    else if (p.overlay?.type === 'video') { const v = this.layers.overlay.lastElementChild?.querySelector('video'); if (v) { v._m = p.overlay; v.muted = this.muted || !!p.overlay.mute; } }
    const sk = p.slide ? p.slideKey : '', sj = p.slide ? JSON.stringify(p.slide) : '', step = p.buildStep || 0;
    const curNode = this.layers.slide.lastElementChild;
    if (p.slide?.html) {
      // HTML slides: within the same deck, the deck animates from slide to slide itself; PragatStage only says where to go.
      if (sk !== this.k.slide || step !== this.k.step || sj !== this.k.slideJ) {
        if (curNode?._deck === p.slide.html.deck && curNode.isConnected) curNode._go(p.slide.html.index, step);
        else {
          const node = deckNode(p.slide, this.muted), st = slideTransition(p.slide, tr);
          this.swap(this.layers.slide, node, ['cut', 'dissolve', 'fade-black'].includes(st.type) ? st : { ...st, type: 'dissolve' });
          node._go(p.slide.html.index, step, true);
        }
        Object.assign(curNode?._deck === p.slide.html.deck ? curNode : this.layers.slide.lastElementChild, { _idx: p.slide.html.index, _step: step });
        this.k.slide = sk; this.k.slideJ = sj; this.k.step = step;
      }
      const dn = this.layers.slide.lastElementChild;
      if (dn?._deck) {
        if (this.reportVideos && !dn._report) { dn._report = true; dn._video(p.slideVideo || null); }
        const vk = JSON.stringify(p.slideVideo || null) + '|' + sk;
        if (vk !== this.k.dv) { this.k.dv = vk; dn._video(p.slideVideo || null); }
      }
    } else if (sk !== this.k.slide && curNode?._deck) {
      // Leaving a deck: a plain fade (the fancier effects would copy the live deck).
      this.k.slide = sk; this.k.slideJ = sj; this.k.step = step;
      const st = slideTransition(p.slide, tr), node = p.slide ? slideNode(p.slide) : null;
      this.swap(this.layers.slide, node, ['cut', 'dissolve', 'fade-black'].includes(st.type) ? st : { ...st, type: 'dissolve' });
      applyBuilds(node, p.slide, step, { animate: step === 0, startDelay: st.type === 'cut' ? 0 : st.dur ?? 0.5 });
    } else if (sk !== this.k.slide) {
      this.k.slide = sk; this.k.slideJ = sj; this.k.step = step;
      const st = slideTransition(p.slide, tr), node = p.slide ? slideNode(p.slide) : null;
      if (st.type === 'morph') this.morph(this.layers.slide, node, st.dur ?? 0.5); else this.swap(this.layers.slide, node, st);
      // Builds start once the transition has finished, as in PowerPoint; a window joining mid-slide just shows the state.
      applyBuilds(node, p.slide, step, { animate: step === 0, startDelay: st.type === 'cut' ? 0 : st.dur ?? 0.5 });
    } else if (sj !== this.k.slideJ) {
      this.k.slideJ = sj; this.k.step = step;
      const node = p.slide ? slideNode(p.slide) : null;
      this.swap(this.layers.slide, node, { type: 'cut', dur: 0 });
      applyBuilds(node, p.slide, step);
    } else if (p.slide && step !== this.k.step) {
      applyBuilds(this.layers.slide.lastElementChild, p.slide, step, { animate: step > this.k.step });
      this.k.step = step;
    }
    if (!p.slide?.html) {
      const node = this.layers.slide.lastElementChild;
      const vk = (p.slide ? sk : '') + '|' + JSON.stringify(p.slideVideo || null);
      if (node && p.slide && node !== this.svNode) { this.svNode = node; this.k.sv = vk; this.slideVideos(node, p, true); }
      else if (vk !== this.k.sv) { this.k.sv = vk; if (node && p.slide) this.slideVideos(node, p, false); }
    }
    // Laser pointer from a presenter's phone.
    if (p.laser) {
      if (!this.laserDot) { this.laserDot = h('div', { class: 'laser-dot' }); this.layers.laser.append(this.laserDot); }
      Object.assign(this.laserDot.style, { left: p.laser.x * W + 'px', top: p.laser.y * H + 'px', opacity: 1 });
    } else if (this.laserDot) this.laserDot.style.opacity = 0;
    const pk = JSON.stringify(p.props || []);
    if (pk !== this.k.props) {
      this.k.props = pk;
      let node = null;
      if (p.props?.length) { node = h('div', { class: 'layer-node' }); p.props.forEach(pr => renderProp(node, pr, {})); }
      this.swap(this.layers.props, node, { type: 'dissolve', dur: 0.4 });
    }
    const tk = p.test ? p.test + ':' + JSON.stringify(p.output || {}) : '';
    if (tk !== this.k.test) { this.k.test = tk; this.swap(this.layers.test, p.test === 'sound' ? soundTestNode(this.muted) : p.test ? testPatternNode(p.output) : null, { type: 'cut', dur: 0 }); }
    const tmk = p.timer ? JSON.stringify(p.timer) : '';
    if (tmk !== this.k.timer) { this.k.timer = tmk; this.swap(this.layers.timer, p.timer ? timerNode(p.timer) : null, { type: 'dissolve', dur: 0.4 }); }
    const ck = p.commence ? JSON.stringify(p.commence) : '';
    if (ck !== this.k.commence) { this.k.commence = ck; this.swap(this.layers.commence, p.commence ? commenceNode(p.commence) : null, { type: 'dissolve', dur: 0.8 }); }
    const ak = p.announce ? JSON.stringify(p.announce) : '';
    if (ak !== this.k.announce) { const was = this.k.announce; this.k.announce = ak; this.swap(this.layers.announce, p.announce ? announceNode(p.announce) : null, { type: 'dissolve', dur: was && ak ? 0.3 : 0.8 }); }
    const lk = p.logo ? JSON.stringify(p.logo) : '';
    if (lk !== this.k.logo) { this.k.logo = lk; this.swap(this.layers.logo, p.logo ? logoNode(p.logo) : null, { type: 'dissolve', dur: 0.5 }); }
    const msk = p.message ? p.message.text : '';
    if (msk !== this.k.msg) {
      this.k.msg = msk;
      let node = null;
      if (p.message) { const b = h('div', { class: 'msg-banner' }); if (hasTokens(msk)) b.dataset.tpl = msk; b.textContent = fmtTokens(msk); node = h('div', { class: 'layer-node' }, b); }
      this.swap(this.layers.messages, node, { type: 'dissolve', dur: 0.4 });
    }
  }
  // Morph, as PowerPoint does it by object: objects with the same name (PowerPoint's "!!name" forces a match) or the
  // same picture glide from where they were to where they are now, changing size, rotation, corners and colour on
  // the way; if their content changed (another picture, other words) the new one fades in over the old. Objects
  // only on the old slide fade out, objects only on the new slide fade in. A morph started mid-morph starts from
  // where everything is at that moment.
  morph(layer, node, dur) {
    const old = layer.lastElementChild;
    if (!old || !node || !dur) return this.swap(layer, node, { type: old && node ? 'dissolve' : 'cut', dur });
    [...layer.children].forEach(o => { if (o !== old) { o._dispose?.(); o.remove(); } });
    // Easing measured from PowerPoint's own Morph: a short start, then a long, soft landing.
    const ms = dur * 1000, ease = 'cubic-bezier(.25,.05,.4,1)';
    const geo = n => {
      const cs = getComputedStyle(n);
      return { left: cs.left, top: cs.top, width: cs.width, height: cs.height, transform: cs.transform === 'none' ? 'none' : cs.transform, opacity: cs.opacity, backgroundColor: cs.backgroundColor, borderRadius: cs.borderRadius, filter: cs.filter };
    };
    // Freeze the old slide where it is right now (it may itself be mid-morph).
    const pool = $$('.el', old).filter(o => o.style.visibility !== 'hidden' && getComputedStyle(o).visibility !== 'hidden');
    const was = new Map(pool.map(o => [o, geo(o)]));
    for (const [o, g] of was) { o.getAnimations().forEach(a => a.cancel()); Object.assign(o.style, { left: g.left, top: g.top, width: g.width, height: g.height, transform: g.transform, opacity: g.opacity }); }
    const oldBg = $('.sbg', old);
    const oldBgVal = oldBg ? getComputedStyle(oldBg).backgroundImage + getComputedStyle(oldBg).backgroundColor : '';
    layer.append(node);
    const take = test => { const i = pool.findIndex(test); return i < 0 ? null : pool.splice(i, 1)[0]; };
    const order = [...pool];
    const txtSize = n => parseFloat(getComputedStyle($('.txt', n) || n).fontSize) || 0;
    const pairs = new Map(); // new element → old element
    for (const n of $$('.el', node)) {
      const mk = n.dataset.mk, md = n.dataset.media;
      const o = (mk && take(x => x.dataset.mk === mk)) || (md && take(x => x.dataset.media === md)) || (!mk && !md && take(x => !x.dataset.mk && x.innerHTML === n.innerHTML));
      if (o) pairs.set(n, o);
    }
    const oldToNew = new Map([...pairs].map(([n, o]) => [o, n]));
    // One scene, as in PowerPoint: old objects that are still visible during the morph (fading out, or the old
    // content under a cross-fade) move into the new slide at their place in the stacking order, so a new full-screen
    // picture doesn't cover them.
    const moved = [];
    const placeOld = (o, anchor) => { if (anchor) anchor.before(o); else node.append(o); moved.push(o); };
    for (const n of $$('.el', node)) {
      const mk = n.dataset.mk, md = n.dataset.media;
      const o = pairs.get(n);
      if (!o) { n.animate([{ opacity: 0 }, {}], { duration: ms, easing: ease }); continue; }
      const a = was.get(o), b = geo(n);
      const from = { left: a.left, top: a.top, width: a.width, height: a.height, transform: a.transform, borderRadius: a.borderRadius, filter: a.filter };
      const to = { left: b.left, top: b.top, width: b.width, height: b.height, transform: b.transform, borderRadius: b.borderRadius, filter: b.filter };
      if (o.classList.contains('el-text') || o.classList.contains('el-shape')) { from.backgroundColor = a.backgroundColor; to.backgroundColor = b.backgroundColor; }
      n.animate([{ ...from, opacity: a.opacity }, { ...to, opacity: b.opacity }], { duration: ms, easing: ease });
      // Text that changes size scales smoothly instead of jumping.
      const fa = txtSize(o), fb = txtSize(n);
      if (n.classList.contains('el-text') && fa && fb && Math.abs(fa - fb) > 0.5) {
        const t = $('.txt', n);
        t.animate([{ transform: `scale(${fa / fb})`, transformOrigin: 'left top' }, { transform: 'none', transformOrigin: 'left top' }], { duration: ms, easing: ease });
      }
      // Pictures are the same if they show the same file (their img may not have loaded yet); text and shapes compare their markup.
      const same = md ? o.dataset.media === md : o.innerHTML === n.innerHTML;
      if (same) { o.style.visibility = 'hidden'; continue; }
      // Different content: the new one fades in on top while the old one follows the same path just beneath it and
      // only fades in the second half, so nothing goes see-through in the middle.
      placeOld(o, n);
      // As in PowerPoint, the new content takes over around the middle of the move.
      n.animate([{ opacity: 0 }, { opacity: 0, offset: 0.08 }, { opacity: b.opacity, offset: 0.5 }, { opacity: b.opacity }], { duration: ms, composite: 'replace' });
      o.animate([from, to], { duration: ms, easing: ease, fill: 'forwards' });
      o.animate([{ opacity: a.opacity }, { opacity: a.opacity, offset: 0.5 }, { opacity: 0, offset: 0.65 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
    }
    // Objects only on the old slide fade out where they were in the stack: just above the new counterpart of the
    // object that was below them.
    for (const o of pool) {
      let anchor = null;
      for (let i = order.indexOf(o) - 1; i >= 0 && !anchor; i--) { const n = oldToNew.get(order[i]); if (n) anchor = n.nextSibling; }
      if (!anchor) anchor = $('.el', node);
      placeOld(o, anchor);
      o.animate([{}, { opacity: 0 }], { duration: ms, easing: ease, fill: 'forwards' });
    }
    const newBg = $('.sbg', node);
    if (newBg) {
      const same = oldBg && getComputedStyle(newBg).backgroundImage + getComputedStyle(newBg).backgroundColor === oldBgVal;
      // An unchanged background stays put (the old one shows until the end); a new one fades in.
      newBg.animate([{ opacity: 0 }, same ? { opacity: 0 } : { opacity: 1 }], { duration: ms, easing: ease });
    }
    // Remove the old slide when the morph ends (an animation, not a timer, so pausing or seeking stays in step).
    node.animate([{}, {}], { duration: ms + 30 }).onfinish = () => { moved.forEach(o => o.remove()); old._dispose?.(); old.remove(); };
  }
  // Videos on a PowerPoint slide: loaded when the slide is on this screen; "automatically" videos start with the
  // slide, others wait for Play in the Slide Video panel (whose state every screen follows).
  slideVideos(node, p, fresh) {
    $$('.el-video', node).forEach((d, i) => {
      const el = d._el; if (!el?.video) return;
      let v = d._v;
      if (!v) {
        v = d._v = h('video', { playsinline: true, preload: 'auto', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', display: 'block' } });
        d.append(v);
        const lo = el.trimSt || 0, hi = el.trimEnd || null;
        v.addEventListener('timeupdate', () => { if (hi && v.currentTime >= hi - 0.03) { if (v._loop) v.currentTime = lo; else v.pause(); } });
        v.addEventListener('play', () => { const img = $('.v-poster', d); if (img) img.style.visibility = ''; v.style.visibility = ''; });
        if (el.hideStopped && !el.auto) v.style.visibility = 'hidden';
        mediaSrc(el.video.file ? { file: el.video.file } : { id: el.video.id }).then(u => {
          if (!u) return;
          v.src = u;
          v.addEventListener('loadedmetadata', () => { if (lo && v.currentTime < lo) v.currentTime = lo; d._ready?.(); }, { once: true });
        });
      }
      v.muted = this.muted || !!el.mute; v.volume = clamp(el.vol ?? 1, 0, 1);
      const st = p.slideVideo && p.slideVideo.i === i ? p.slideVideo : null;
      const lo = el.trimSt || 0, hi = el.trimEnd || null;
      const run = () => {
        if (st) applyVideoState(v, st, lo, hi);
        else if (fresh) { v._loop = !!el.loop; v.loop = !!el.loop && !hi; if (el.auto) { v.currentTime = lo; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); } }
      };
      if (v.readyState >= 1) run(); else d._ready = run;
    });
  }
  swap(layer, node, tr) {
    const old = [...layer.children];
    const dur = tr.type === 'cut' ? 0 : (tr.dur ?? 0.5);
    const kill = o => { o._dispose?.(); $$('video', o).forEach(v => stopVideoSoftly(v, Math.max(500, v._fadeLeft ?? 700))); o.remove(); };
    // The sound of what's leaving fades with its picture (and finishes fading after a cut).
    if (old.length) { const ms = Math.max(600, (tr.type === 'cut' ? 0 : (tr.dur ?? 0.5)) * 1000); old.forEach(o => $$('video', o).forEach(v => { v._fadeLeft = ms; fadeVideoAudio(v, 0, ms); })); }
    if (!dur) { old.forEach(kill); if (node) layer.append(node); return; }
    // Slides use the full PowerPoint set (transitions.js); other layers keep the simple fades below.
    if (tr.slide && typeof runTransition === 'function' && old.length && node) {
      old.slice(0, -1).forEach(kill);
      if (runTransition(layer, old[old.length - 1], node, { ...tr, dur }, kill)) return;
    }
    // Plain fades (videos, overlays, logo, messages…): the same exact cross dissolve.
    if (!['push', 'cover', 'uncover', 'wipe', 'split', 'iris', 'zoom', 'fade-black'].includes(tr.type)) {
      old.slice(0, -1).forEach(kill);
      const o = old[old.length - 1] || null;
      if (node) layer.append(node);
      const done = crossDissolve(layer, o, node, dur * 1000);
      setTimeout(() => { if (o) kill(o); done(); }, dur * 1000 + 60);
      return;
    }
    // Web Animations run on time, not on frames, so they also finish in hidden or covered windows.
    const fr = transitionFrames(tr.type, tr.dir), opts = { duration: dur * 1000, easing: 'ease-in-out' };
    const out = fr.out || (node ? null : transitionFrames('dissolve').out);
    old.forEach(o => { if (out) o.animate(out, { ...opts, fill: 'forwards' }); setTimeout(() => kill(o), dur * 1000 + 60); });
    if (!node) return;
    if (fr.under && old.length) layer.insertBefore(node, old[0]); else layer.append(node);
    if (fr.inn) node.animate(fr.inn, opts);
  }
}

// ---------- Stage display renderer ----------
// Copies of one text box split for paragraph builds (same splitOf) count once.
const slideText = s => (s?.elements || []).filter((e, i, a) => e.type === 'text' && (!e.splitOf || a.findIndex(x => x.splitOf === e.splitOf) === i)).map(e => fmtTokens(e.text)).join('\n');
class StageView {
  // The text parts are redrawn on every change; the small Audience picture (this.mini) is kept, so its videos
  // keep playing. Whoever owns the stage view fills this.miniScreen (see initOutputWindow, remote.js).
  constructor(host) {
    this.c = makeScreen(host); this.c.classList.add('stage-canvas');
    this.body = h('div', { class: 'layer-node' });
    this.miniScreen = h('div', { class: 'st-mini-screen' });
    this.mini = h('div', { class: 'st-mini', hidden: true }, h('div', { class: 'st-lbl' }, h('span', { class: 'st-live-dot' }), 'Audience'), this.miniScreen);
    this.c.append(this.body, this.mini);
  }
  update(p) {
    const st = p.stage || {}, c = this.body;
    c.innerHTML = '';
    // Where the Audience picture goes in each layout (x, y, width), and how much room the text boxes give it.
    const L0 = st.layout || 'current-next', showMini = st.audience !== false;
    // A stage message takes the bottom 150px, so everything else moves up to stay clear of it.
    const msgOn = !!st.msg, cnH = (msgOn ? 905 : 1050) - 190, cnCur = Math.round(cnH * 520 / 860), cnNextTop = 170 + cnCur + 20, cnNextH = cnH - cnCur;
    const cnMini = Math.min(490, Math.floor((cnNextH - 40) * 16 / 9));
    const spot = { 'current-next': [1860 - cnMini, cnNextTop, cnMini], 'current-next-notes': [1260, 170, 600], lyrics: [1440, 170, 420], clock: [720, msgOn ? 595 : 690, 480] }[L0] || [1860 - cnMini, cnNextTop, cnMini];
    this.mini.hidden = !showMini;
    if (showMini) Object.assign(this.mini.style, { left: spot[0] + 'px', top: spot[1] + 'px', width: spot[2] + 'px' });
    const mw = showMini ? spot[2] + 40 : 0;
    const timer = (p.timers || []).find(t => t.id === st.timerId) || (p.timers || []).find(t => t.running);
    const top = h('div', { class: 'st-top' },
      h('div', { class: 'st-clock', 'data-tpl': '{clock:s}' }, fmtTokens('{clock:s}')),
      h('div', {}, st.presName ? h('span', { class: 'st-tname' }, st.presName) : null),
      timer ? h('div', {}, h('span', { class: 'st-tname' }, timer.name), h('span', { class: 'st-timer', 'data-tpl': `{tid:${timer.id}}` }, fmtTokens(`{tid:${timer.id}}`))) : h('div'));
    c.append(top);
    // A PowerPoint (or any slide with pictures or shapes) is shown as the slide itself; a kirtan or other text
    // slide is shown as big text, easiest to read from the stage.
    const pics = this.pics ||= new Map(), keep = new Set();
    const picOf = s => {
      const k = JSON.stringify([s.bg, s.elements, s.tpl]); keep.add(k);
      if (!pics.has(k)) { const host = h('div', { class: 'st-pic' }); makeScreen(host).append(slideNode({ ...s, html: null })); pics.set(k, host); }
      return pics.get(k);
    };
    const box = (x, y, w, hh, lbl, s, size, color = '#fff') => {
      const pic = s && (s.bg || s.tpl || (s.elements || []).some(e => e.type !== 'text'));
      return h('div', { class: 'st-box', style: { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' } },
        h('div', { class: 'st-lbl' }, lbl),
        pic ? h('div', { class: 'st-picwrap', style: { height: hh - 50 + 'px' } }, picOf(s))
          : h('div', { class: 'st-txt', style: { fontSize: size + 'px', color } }, s ? slideText(s) : ''));
    };
    const cur = p.slide || null;
    const nxt = st.next || null;
    const L = st.layout || 'current-next';
    if (L === 'clock') c.append(h('div', { class: 'st-box', style: { left: 0, top: (msgOn ? 200 : 300) + 'px', width: W + 'px', textAlign: 'center' } }, h('div', { class: 'st-txt', style: { fontSize: '300px' }, 'data-tpl': '{clock}' }, fmtTokens('{clock}'))));
    else if (L === 'lyrics') c.append(box(60, 170, 1800 - mw, msgOn ? 735 : 860, st.curLabel || 'Current', cur, 120));
    else if (L === 'current-next-notes') {
      const end = msgOn ? 905 : 1040, nH = end - 190, nCur = Math.round(nH * 470 / 850);
      c.append(box(60, 170, 1150, nCur, st.curLabel || 'Current', cur, 72));
      c.append(box(60, 190 + nCur, 1150, nH - nCur, 'Next' + (st.nextLabel ? ' · ' + st.nextLabel : ''), nxt, 54, '#9ad'));
      const top = showMini ? 170 + Math.round(600 * H / W) + 70 : 170;
      c.append(h('div', { class: 'st-box', style: { left: '1260px', top: top + 'px', width: '600px', height: end - top + 'px' } }, h('div', { class: 'st-lbl' }, 'Notes'), h('div', { class: 'st-txt', style: { fontSize: '40px', color: '#f6d58b' } }, st.notes || '')));
    } else {
      c.append(box(60, 170, 1800, cnCur, st.curLabel || 'Current', cur, 86));
      c.append(box(60, cnNextTop, 1800 - mw, cnNextH, 'Next' + (st.nextLabel ? ' · ' + st.nextLabel : ''), nxt, 60, '#9ad'));
    }
    if (st.msg) c.append(h('div', { class: 'st-msg' }, st.msg));
    for (const k of [...pics.keys()]) if (!keep.has(k)) pics.delete(k);
  }
}

// ---------- Output / Stage window boot ----------
async function initOutputWindow() {
  document.body.classList.add(VIEW === 'stage' ? 'view-stage' : 'view-output');
  document.title = VIEW === 'stage' ? 'PragatStage – Stage' : 'PragatStage – Audience';
  await DB.open().catch(() => {});
  loadWebFonts();
  const root = $('#output-root'); root.hidden = false;
  const host = h('div'); root.append(host);
  const view = VIEW === 'stage' ? new StageView(host) : new Output(host, { muted: true });
  const mini = VIEW === 'stage' ? new Output(view.miniScreen, { muted: true }) : null;
  let last = null;
  tokenTimers = () => last?.timers || [];
  bc.onmessage = e => {
    if (e.data?.type === 'state') { last = e.data.payload; view.update(last); if (mini && last.stage?.audience !== false) mini.update(last); }
    else if (e.data?.type === 'fonts') reloadWebFonts();
  };
  bc.postMessage({ type: 'hello' });
  const hint = h('div', { class: 'out-hint' }, 'Double-click for full screen' + (VIEW === 'output' ? ' · press M to unmute video' : ''));
  document.body.append(hint);
  setTimeout(() => (hint.style.opacity = 0), 3500);
  document.addEventListener('dblclick', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
  let idle;
  document.addEventListener('mousemove', () => { document.body.classList.add('cursor'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.remove('cursor'), 2000); });
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'm' && view instanceof Output) { view.muted = !view.muted; $$('video', root).forEach(v => (v.muted = view.muted || !!v._m?.mute)); $$('.deck-node, .sound-test', root).forEach(d => d._setMuted?.(view.muted)); }
    else bc.postMessage({ type: 'key', key: e.key, shift: e.shiftKey });
  });
  setInterval(tickTokens, 250);
}
