/* Share links. Page pictures (and, if the maker allows it, an editable copy) are kept as base64 text in D1.
   POST   /api/share              start a link       -> { id, key }
   PUT    /api/share/:id/:n       add part n         (0.. are pages, 1000.. are pieces of the copy)
   POST   /api/share/:id/done     open the link
   GET    /api/share/:id          what is in it
   GET    /api/share/:id/:n       one part, as text
   GET    /api/share/:id/cover    the cover as a JPEG, for link previews
   DELETE /api/share/:id          remove it; needs the key that only the maker's browser has */
export const DAY = 864e5, KEEP = 90 * DAY, COPY = 1000;
const MAX = { share: 16e6, part: 1.4e6, pages: 120, copy: 24, ipCount: 10, ipBytes: 48e6, dayCount: 100, total: 420e6 };

const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } });
const no = (error, status) => json({ error }, status);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const ABC = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';        // no 0 O 1 l I
function code(n) { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 224 && s.length < n) s += ABC[b % 56]; return s; }

/* The address is only used to count links per day. It is stored mixed with a random value that is deleted the next day. */
async function visitor(db, request, day) {
  let ip = request.headers.get('CF-Connecting-IP') || 'local'; if (ip.includes(':')) ip = ip.split(':').slice(0, 4).join(':');
  await db.batch([db.prepare('DELETE FROM salts WHERE day<>?').bind(day), db.prepare('INSERT OR IGNORE INTO salts VALUES(?,?)').bind(day, code(24))]);
  return (await hash(await db.prepare('SELECT v FROM salts WHERE day=?').bind(day).first('v') + ip)).slice(0, 24);
}
export const purge = (db, now = Date.now()) => db.prepare('DELETE FROM shares WHERE at<? OR (ready=0 AND at<?)').bind(now - KEEP, now - 36e5).run();
export const find = (db, id) => /^[\w]{8,20}$/.test(id || '') ? db.prepare('SELECT title,ar,staple,pages,copy,at FROM shares WHERE id=? AND ready=1 AND at>?').bind(id, Date.now() - KEEP).first() : null;

async function start(request, db) {
  let b; try { b = JSON.parse((await request.text()).slice(0, 4000)); } catch (e) { return no('bad', 400); }
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (!b || !int(b.pages, 1, MAX.pages) || !int(b.copy, 0, MAX.copy) || !(b.ar > .1 && b.ar < 10) || !int(b.bytes, 1, 1e9)) return no('bad', 400);
  if (b.bytes > MAX.share) return no('big', 413);
  const now = Date.now(), day = new Date(now).toISOString().slice(0, 10), title = String(b.title || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 120) || 'Zine';
  await purge(db, now);
  const ip = await visitor(db, request, day), id = code(12), key = code(32);
  // the limits are checked inside the insert, so two requests at once cannot both slip under them
  const r = await db.prepare(`INSERT INTO shares SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,0
    WHERE (SELECT COUNT(*) FROM shares WHERE day=?4 AND ip=?3)<?12 AND (SELECT COALESCE(SUM(bytes),0) FROM shares WHERE day=?4 AND ip=?3)+?11<=?13
      AND (SELECT COUNT(*) FROM shares WHERE day=?4)<?14 AND (SELECT COALESCE(SUM(bytes),0) FROM shares)+?11<=?15`)
    .bind(id, await hash(key), ip, day, now, title, b.ar, b.staple ? 1 : 0, b.pages, b.copy, b.bytes, MAX.ipCount, MAX.ipBytes, MAX.dayCount, MAX.total).run();
  if (r.meta.changes) return json({ id, key, until: now + KEEP });
  const all = await db.prepare('SELECT COALESCE(SUM(bytes),0) s FROM shares').first('s');
  return all + b.bytes > MAX.total ? no('full', 507) : no('busy', 429);
}
async function add(request, db, id, n, key) {
  if (+(request.headers.get('Content-Length') || 0) > MAX.part) return no('big', 413);
  const body = await request.text(); if (body.length > MAX.part) return no('big', 413);
  if (!body || !/^[A-Za-z0-9+/]+={0,2}$/.test(body) || (n < COPY && !body.startsWith('/9j/'))) return no('bad', 400);
  const r = await db.prepare(`INSERT OR IGNORE INTO parts SELECT id,?2,?3,?4 FROM shares s WHERE id=?1 AND k=?5 AND ready=0
    AND ((?2<${COPY} AND ?2<s.pages) OR (?2>=${COPY} AND ?2<${COPY}+s.copy)) AND (SELECT COALESCE(SUM(size),0) FROM parts WHERE id=?1)+?3<=s.bytes`)
    .bind(id, n, body.length, body, await hash(key)).run();
  if (r.meta.changes) return json({ ok: true });
  return await db.prepare('SELECT 1 x FROM parts p JOIN shares s ON s.id=p.id WHERE p.id=? AND p.n=? AND s.k=?').bind(id, n, await hash(key)).first() ? json({ ok: true }) : no('refused', 403);   // sent twice after a lost answer
}
async function done(db, id, key) {
  const r = await db.prepare('UPDATE shares SET ready=1 WHERE id=? AND k=? AND pages+copy=(SELECT COUNT(*) FROM parts WHERE parts.id=shares.id)').bind(id, await hash(key)).run();
  return r.meta.changes ? json({ ok: true }) : no('refused', 403);
}
export async function onRequest({ request, env, params }) {
  const db = env.DB, [id, what, extra] = params.path || [], m = request.method === 'HEAD' ? 'GET' : request.method, key = request.headers.get('X-Key') || '';
  if (!db) return no('off', 503);
  if (extra != null || (id && !/^\w{8,20}$/.test(id))) return no('gone', 404);
  if (m !== 'GET' && request.headers.get('Origin') !== new URL(request.url).origin) return no('refused', 403);
  try {
    if (m === 'POST' && !id) return await start(request, db);
    if (m === 'POST' && what === 'done') return await done(db, id, key);
    if (m === 'PUT' && /^\d{1,4}$/.test(what || '')) return await add(request, db, id, +what, key);
    if (m === 'DELETE' && id && !what) { const r = await db.prepare('DELETE FROM shares WHERE id=? AND k=?').bind(id, await hash(key)).run(); return r.meta.changes ? json({ ok: true }) : await db.prepare('SELECT 1 x FROM shares WHERE id=?').bind(id).first() ? no('refused', 403) : no('gone', 404); }
    if (m !== 'GET' || !id) return no('refused', 405);
    const s = await find(db, id); if (!s) return no('gone', 404);
    if (!what) return json({ title: s.title, ar: s.ar, staple: !!s.staple, pages: s.pages, copy: s.copy, until: s.at + KEEP });
    const cover = what === 'cover'; if (!cover && !/^\d{1,4}$/.test(what)) return no('gone', 404);
    const body = await db.prepare('SELECT body FROM parts WHERE id=? AND n=?').bind(id, cover ? 0 : +what).first('body'); if (body == null) return no('gone', 404);
    const head = { 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'private, max-age=600', 'Content-Security-Policy': "default-src 'none'; sandbox" };
    if (!cover) return new Response(body, { headers: { ...head, 'Content-Type': 'text/plain; charset=utf-8' } });
    return new Response(Uint8Array.from(atob(body), c => c.charCodeAt(0)), { headers: { ...head, 'Content-Type': 'image/jpeg' } });
  } catch (e) { console.error(e); return no('off', 503); }
}
