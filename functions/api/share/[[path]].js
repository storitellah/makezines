/* Share links. Page pictures (and, if the maker allows it, an editable copy) are files in R2 (ZINES). D1 (DB) holds the list of links.
   POST   /api/share              start a link       -> { id, key }
   PUT    /api/share/:id/:n       add file n         (0.. are pages, 1000.. are pieces of the copy)
   POST   /api/share/:id/done     open the link
   GET    /api/share/:id          what is in it
   GET    /api/share/:id/:n       one file
   GET    /api/share/:id/cover    the cover, for link previews
   DELETE /api/share/:id          remove it; needs the key that only the maker's browser has */
export const COPY = 1000;
const MAX = { share: 12e6, part: 1.2e6, pages: 120, copy: 24, tries: 6, ipCount: 10, ipBytes: 36e6, dayCount: 100, dayBytes: 3e8, total: 9e9 };   // R2 is free up to 10 GB

export const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } });
export const no = (error, status) => json({ error }, status);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const ABC = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';        // no 0 O 1 l I
function code(n) { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 224 && s.length < n) s += ABC[b % 56]; return s; }

/* The address is only used to count links per day. It is stored mixed with a random value that is deleted the next day. */
export async function visitor(db, request, day) {
  let ip = request.headers.get('CF-Connecting-IP') || 'local'; if (ip.includes(':')) ip = ip.split(':').slice(0, 4).join(':');
  await db.batch([db.prepare('DELETE FROM salts WHERE day<>?').bind(day), db.prepare('INSERT OR IGNORE INTO salts VALUES(?,?)').bind(day, code(24))]);
  return (await hash(await db.prepare('SELECT v FROM salts WHERE day=?').bind(day).first('v') + ip)).slice(0, 24);
}
export const today = now => new Date(now).toISOString().slice(0, 10);
/* Files go first and the row last, so a failure half way is picked up by the next purge. */
async function wipe(env, id) {
  const { results } = await env.DB.prepare('SELECT n FROM parts WHERE id=?').bind(id).all();
  if (results.length) await env.ZINES.delete(results.map(p => id + '/' + p.n));
  await env.DB.prepare('DELETE FROM shares WHERE id=? AND ready<>1').bind(id).run();
}
/* Clears uploads that never finished, links that were removed, and address codes from earlier days. */
export async function purge(env, now = Date.now()) {
  if (!env.DB || !env.ZINES) return;
  const { results } = await env.DB.prepare('SELECT id FROM shares WHERE ready IN (0,-1) AND at<? LIMIT 10').bind(now - 36e5).all();
  for (const s of results) { await env.DB.prepare('UPDATE shares SET ready=-1 WHERE id=? AND ready<>1').bind(s.id).run(); await wipe(env, s.id); }
  await env.DB.prepare("UPDATE shares SET ip='' WHERE ip<>'' AND day<?").bind(today(now)).run();
}
export const find = (db, id) => /^[\w]{8,20}$/.test(id || '') ? db.prepare('SELECT title,ar,staple,pages,copy FROM shares WHERE id=? AND ready=1').bind(id).first() : null;

async function start(request, env) {
  const db = env.DB, total = +env.SHARE_ROOM || MAX.total;
  let b; try { b = JSON.parse((await request.text()).slice(0, 4000)); } catch (e) { return no('bad', 400); }
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (!b || !int(b.pages, 1, MAX.pages) || !int(b.copy, 0, MAX.copy) || !(b.ar > .1 && b.ar < 10) || !int(b.bytes, 1, 1e9)) return no('bad', 400);
  if (b.bytes > MAX.share) return no('big', 413);
  const now = Date.now(), day = today(now), title = String(b.title || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 120) || 'Zine';
  await purge(env, now).catch(e => console.error(e));
  const ip = await visitor(db, request, day), id = code(12), key = code(32);
  // the limits are checked inside the insert, so two requests at once cannot both slip under them
  const r = await db.prepare(`INSERT INTO shares SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,0
    WHERE (SELECT COUNT(*) FROM shares WHERE day=?4 AND ip=?3)<?12 AND (SELECT COALESCE(SUM(bytes),0) FROM shares WHERE day=?4 AND ip=?3)+?11<=?13
      AND (SELECT COUNT(*) FROM shares WHERE day=?4)<?14 AND (SELECT COALESCE(SUM(bytes),0) FROM shares WHERE day=?4)+?11<=?16
      AND (SELECT bytes FROM room)+?11<=?15`)
    .bind(id, await hash(key), ip, day, now, title, b.ar, b.staple ? 1 : 0, b.pages, b.copy, b.bytes, MAX.ipCount, MAX.ipBytes, MAX.dayCount, total, MAX.dayBytes).run();
  if (r.meta.changes) return json({ id, key });
  return await db.prepare('SELECT bytes FROM room').first('bytes') + b.bytes > total ? no('full', 507) : no('busy', 429);
}
async function add(request, env, id, n, key) {
  const db = env.DB, k = await hash(key);
  if (+(request.headers.get('Content-Length') || 0) > MAX.part) return no('big', 413);
  const body = await request.arrayBuffer(), size = body.byteLength, b = new Uint8Array(body, 0, Math.min(3, size)); if (size > MAX.part) return no('big', 413);
  if (!size || (n < COPY && !(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) || (n === COPY && !(b[0] === 0x1f && b[1] === 0x8b))) return no('bad', 400);
  // the place is taken in the list first, so there is never a file the list does not know about
  const r = await db.prepare(`INSERT INTO parts SELECT id,?2,?3,1,0 FROM shares s WHERE id=?1 AND k=?4 AND ready=0
    AND ((?2<${COPY} AND ?2<s.pages) OR (?2>=${COPY} AND ?2<${COPY}+s.copy)) AND (SELECT COALESCE(SUM(size),0) FROM parts WHERE id=?1 AND n<>?2)+?3<=s.bytes
    ON CONFLICT(id,n) DO UPDATE SET tries=tries+1 WHERE tries<${MAX.tries} AND size=excluded.size`).bind(id, n, size, k).run();
  if (!r.meta.changes) return no('refused', 403);
  await env.ZINES.put(id + '/' + n, body, { httpMetadata: { contentType: n < COPY ? 'image/jpeg' : 'application/octet-stream' } });
  const kept = await db.prepare('UPDATE parts SET ok=1 WHERE id=?1 AND n=?2 AND EXISTS(SELECT 1 FROM shares WHERE id=?1 AND ready>=0)').bind(id, n).run();
  if (kept.meta.changes) return json({ ok: true });
  await env.ZINES.delete(id + '/' + n); return no('gone', 404);   // removed while this file was on its way
}
async function done(db, id, key) {
  const r = await db.prepare('UPDATE shares SET ready=1 WHERE id=? AND k=? AND ready>=0 AND pages+copy=(SELECT COUNT(*) FROM parts WHERE parts.id=shares.id AND ok=1)').bind(id, await hash(key)).run();
  return r.meta.changes ? json({ ok: true }) : no('refused', 403);
}
async function remove(env, id, key) {
  const r = await env.DB.prepare('UPDATE shares SET ready=-1,at=0 WHERE id=? AND k=? AND ready>=0').bind(id, await hash(key)).run();
  if (!r.meta.changes) return await env.DB.prepare('SELECT 1 x FROM shares WHERE id=? AND ready>=0').bind(id).first() ? no('refused', 403) : no('gone', 404);
  await wipe(env, id).catch(e => console.error(e)); return json({ ok: true });   // the link is closed already; purge tries again if this failed
}
export async function onRequest({ request, env, params }) {
  const db = env.DB, [id, what, extra] = params.path || [], m = request.method === 'HEAD' ? 'GET' : request.method, key = request.headers.get('X-Key') || '';
  if (!db || !env.ZINES) return no('off', 503);
  if (extra != null || (id && !/^\w{8,20}$/.test(id))) return no('gone', 404);
  if (m !== 'GET' && request.headers.get('Origin') !== new URL(request.url).origin) return no('refused', 403);
  try {
    if (m === 'POST' && !id) return await start(request, env);
    if (m === 'POST' && what === 'done') return await done(db, id, key);
    if (m === 'PUT' && /^\d{1,4}$/.test(what || '')) return await add(request, env, id, +what, key);
    if (m === 'DELETE' && id && !what) return await remove(env, id, key);
    if (m !== 'GET' || !id) return no('refused', 405);
    const s = await find(db, id); if (!s) return no('gone', 404);
    if (!what) return json({ title: s.title, ar: s.ar, staple: !!s.staple, pages: s.pages, copy: s.copy });
    const cover = what === 'cover'; if (!cover && !/^\d{1,4}$/.test(what)) return no('gone', 404);
    const page = cover || +what < COPY, file = await env.ZINES.get(id + '/' + (cover ? 0 : +what)); if (!file) return no('gone', 404);
    return new Response(file.body, { headers: { 'Content-Type': page ? 'image/jpeg' : 'application/octet-stream', 'Content-Length': String(file.size), 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex',
      'Cache-Control': 'private, max-age=600', 'Content-Security-Policy': "default-src 'none'; sandbox", ...(cover ? {} : { 'Cross-Origin-Resource-Policy': 'same-origin' }) } });
  } catch (e) { console.error(e); return no('off', 503); }
}
