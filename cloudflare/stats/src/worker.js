/* PragatStage usage map — a Cloudflare Worker.
   POST /ping        PragatStage says it's open: { id, v, os, ev }. Stores the rough city Cloudflare gives for the
                     connection (never the IP address), the PragatStage version and when it was last seen.
   GET  /            The private map page (asks for the password).
   GET  /api/stats   Totals and cities for the map; needs the password (Authorization: Bearer <ADMIN_PASSWORD>). */

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, '').slice(0, n);
// Rough position only: rounded to a tenth of a degree (about 10 km), so a dot marks a town, not a street.
const rough = v => (v == null || v === '' || isNaN(+v) ? null : Math.round(+v * 10) / 10);

async function ping(req, env) {
  let b;
  try { b = await req.json(); } catch { return json({ ok: false }, 400); }
  const id = clean(b.id, 40);
  if (!/^[a-f0-9-]{16,40}$/.test(id)) return json({ ok: false }, 400);
  const cf = req.cf || {}, now = Date.now();
  await env.DB.prepare(`INSERT INTO installs (id, first_seen, last_seen, launches, city, region, country, lat, lon, version, os)
      VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
      ON CONFLICT(id) DO UPDATE SET last_seen = ?2, launches = launches + ?3, city = COALESCE(?4, city), region = COALESCE(?5, region),
        country = COALESCE(?6, country), lat = COALESCE(?7, lat), lon = COALESCE(?8, lon), version = ?9, os = ?10`)
    .bind(id, now, b.ev === 'start' ? 1 : 0, cf.city || null, cf.region || null, cf.country || null, rough(cf.latitude), rough(cf.longitude),
      clean(b.v, 20), clean(b.os, 40))
    .run();
  return json({ ok: true });
}

// Constant-time password check.
async function authed(req, env) {
  const got = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!env.ADMIN_PASSWORD || !got) return false;
  const enc = new TextEncoder(), [a, b] = await Promise.all([got, env.ADMIN_PASSWORD].map(s => crypto.subtle.digest('SHA-256', enc.encode(s))));
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

async function stats(env) {
  const now = Date.now(), day = 864e5;
  const one = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()) || {};
  const [total, d7, d30, live, today] = await Promise.all([
    one('SELECT COUNT(*) n FROM installs'),
    one('SELECT COUNT(*) n FROM installs WHERE last_seen > ?', now - 7 * day),
    one('SELECT COUNT(*) n FROM installs WHERE last_seen > ?', now - 30 * day),
    one('SELECT COUNT(*) n FROM installs WHERE last_seen > ?', now - 75 * 60e3),
    one('SELECT COUNT(*) n FROM installs WHERE first_seen > ?', now - 30 * day),
  ]);
  const places = (await env.DB.prepare(`SELECT city, region, country, ROUND(AVG(lat), 1) lat, ROUND(AVG(lon), 1) lon, COUNT(*) users,
      SUM(last_seen > ?1) active30, SUM(last_seen > ?2) live, MAX(last_seen) last_seen
      FROM installs GROUP BY country, region, city ORDER BY users DESC`).bind(now - 30 * day, now - 75 * 60e3).all()).results;
  const versions = (await env.DB.prepare('SELECT version, COUNT(*) users FROM installs WHERE last_seen > ? GROUP BY version ORDER BY users DESC').bind(now - 30 * day).all()).results;
  return { total: total.n || 0, active7: d7.n || 0, active30: d30.n || 0, live: live.n || 0, new30: today.n || 0, places, versions };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/ping' && req.method === 'POST') return ping(req, env);
    if (url.pathname === '/api/stats') return (await authed(req, env)) ? json(await stats(env)) : json({ error: 'password' }, 401);
    if (url.pathname === '/' || url.pathname === '/index.html') return env.ASSETS.fetch(new Request(new URL('/index.html', url)));
    if (['/world.json', '/logo.png', '/favicon.png'].includes(url.pathname)) return env.ASSETS.fetch(req);
    return new Response('Not found', { status: 404 });
  },
};
