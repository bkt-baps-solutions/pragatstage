/* PragatStage relay — lets speakers' phones reach a PragatStage Mac over the internet, for venues without usable Wi-Fi.
   - PragatStage (the Mac) keeps a WebSocket open to /connect/<room>?key=<secret>. The first Mac to use a room claims it with
     its secret; only that Mac can connect to the room again.
   - A phone opens https://…/r/<room>/p#<code>. Every request under /r/<room>/ is passed, as it is, to that Mac over its
     WebSocket, and the Mac's answer is streamed back (so live updates — Server-Sent Events — work too).
   The relay keeps nothing: no slides, no pictures, no codes. PragatStage on the Mac decides what each phone may see. */
import { DurableObject } from 'cloudflare:workers';
// The newest PragatStage, what's new in it, and where to download it (PragatStage's "update available" message reads this).
import UPDATE from './update.json';

// The update message follows the newest GitHub release by itself: every release carries an update.json file
// (version, what's new, downloads with checksums), and this serves the one from the latest release.
// If GitHub can't be reached, the copy bundled here (src/update.json) is used.
const LATEST = 'https://github.com/bkt-baps-solutions/pragatstage/releases/latest/download/update.json';
const newer = (a, b) => { const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); return false; };
async function latestUpdate(ctx) {
  const key = new Request('https://cache.local/update-v3.json'), cache = caches.default;
  const hit = await cache.match(key); if (hit) return hit.json();
  try {
    const r = await fetch(LATEST, { headers: { 'User-Agent': 'pragatstage-update' } });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const u = await r.json();
    if (!/^\d+\.\d+\.\d+$/.test(u?.version || '') || newer(UPDATE.version, u.version)) throw new Error('bad update.json');
    // Check GitHub again at most every 5 minutes.
    ctx.waitUntil(cache.put(key, new Response(JSON.stringify(u), { headers: { 'Cache-Control': 'max-age=300' } })));
    return u;
  } catch { return UPDATE; }
}

const ROOM = '([a-f0-9]{32})';
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

const offlinePage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="5"><title>PragatStage</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0d12;color:#f5f5f7;
font:16px/1.5 -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif;text-align:center;padding:24px}.o{width:44px;height:44px;border-radius:50%;margin:0 auto 18px;
background:radial-gradient(circle at 50% 45%,#fff 0 25%,#e8e8ea 40%,#9a9aa0 65%,rgba(255,255,255,0) 100%);box-shadow:0 0 30px rgba(255,255,255,.45)}p{color:#a1a1a6;max-width:320px}</style></head>
<body><div><div class="o"></div><h2>Waiting for PragatStage…</h2><p>The operator's computer isn't connected to the internet right now. This page will open by itself as soon as it is.</p></div></body></html>`;

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const m = new RegExp(`^/(?:connect|r)/${ROOM}(?:/|$)`).exec(url.pathname);
    if (m) return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    if (url.pathname === '/update.json') return Response.json(await latestUpdate(ctx), { headers: { 'Cache-Control': 'no-store' } });
    if (url.pathname === '/') return new Response('PragatStage relay', { headers: { 'Content-Type': 'text/plain' } });
    return new Response('Not found', { status: 404 });
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.mac = null;          // the Mac's WebSocket
    this.pending = new Map(); // request id → { resolve, writer, timer }
    this.n = 0;
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/connect/')) return this.connect(req, url);
    return this.forward(req, url);
  }

  // ----- The Mac connects -----
  async connect(req, url) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const key = url.searchParams.get('key') || '';
    if (!/^[a-f0-9]{64}$/.test(key)) return new Response('Bad key', { status: 403 });
    const hash = hex(await crypto.subtle.digest('SHA-256', enc.encode(key)));
    const stored = await this.ctx.storage.get('keyHash');
    if (stored && stored !== hash) return new Response('This room belongs to another computer', { status: 403 });
    if (!stored) await this.ctx.storage.put('keyHash', hash);

    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    if (this.mac) { try { this.mac.close(4000, 'Replaced by a new connection'); } catch {} }
    this.failAll();
    this.mac = server;
    server.addEventListener('message', e => this.fromMac(e.data));
    const gone = () => { if (this.mac === server) { this.mac = null; this.failAll(); } };
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }

  // ----- A phone asks for something: pass it to the Mac -----
  async forward(req, url) {
    const path = url.pathname.replace(/^\/r\/[a-f0-9]{32}/, '') || '/';
    if (!this.mac) {
      if (path.startsWith('/api/')) return Response.json({ error: 'PragatStage isn’t connected right now' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
      return new Response(offlinePage, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    let body = '';
    if (req.method === 'POST') {
      const buf = new Uint8Array(await req.arrayBuffer());
      if (buf.length > 64 * 1024) return new Response('Too big', { status: 413 });
      body = b64(buf);
    }
    const headers = {};
    for (const h of ['cookie', 'content-type', 'user-agent', 'accept', 'accept-language', 'range']) { const v = req.headers.get(h); if (v) headers[h] = v; }
    headers['x-lumen-ip'] = req.headers.get('cf-connecting-ip') || '';
    const id = ++this.n;
    return new Promise(resolve => {
      const p = { resolve, writer: null };
      p.timer = setTimeout(() => {
        if (p.writer) return;
        this.pending.delete(id); this.toMac({ t: 'abort', id });
        resolve(new Response('PragatStage took too long to answer', { status: 504 }));
      }, 25000);
      this.pending.set(id, p);
      this.toMac({ t: 'req', id, method: req.method, path: path + url.search, headers, body });
    });
  }

  toMac(msg) { try { this.mac?.send(JSON.stringify(msg)); } catch {} }

  // ----- The Mac answers: a head, then pieces of the body, then the end -----
  fromMac(data) {
    let m; try { m = JSON.parse(data); } catch { return; }
    if (m.t === 'ping') return this.toMac({ t: 'pong' });
    const p = this.pending.get(m.id);
    if (!p) return;
    if (m.t === 'head') {
      clearTimeout(p.timer);
      const ts = new TransformStream();
      p.writer = ts.writable.getWriter();
      const headers = new Headers();
      for (const [k, v] of Object.entries(m.headers || {})) {
        if (!['content-type', 'cache-control', 'set-cookie', 'x-content-type-options'].includes(k.toLowerCase())) continue;
        for (const one of [].concat(v)) headers.append(k, one);
      }
      if (/text\/event-stream/.test(headers.get('content-type') || '')) headers.set('X-Accel-Buffering', 'no');
      p.resolve(new Response(ts.readable, { status: m.status || 200, headers }));
    } else if (m.t === 'data' && p.writer) {
      // A phone that has gone away (closed the page) makes the write fail: tell the Mac to stop.
      p.writer.write(unb64(m.b64)).catch(() => { this.pending.delete(m.id); this.toMac({ t: 'abort', id: m.id }); });
    } else if (m.t === 'end') {
      this.pending.delete(m.id);
      if (p.writer) p.writer.close().catch(() => {});
      else p.resolve(new Response('', { status: 502 }));
    }
  }

  failAll() {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      if (p.writer) p.writer.abort().catch(() => {});
      else p.resolve(Response.json({ error: 'PragatStage disconnected' }, { status: 503 }));
    }
    this.pending.clear();
  }
}
