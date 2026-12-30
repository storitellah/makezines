/* Report a shared zine: POST /api/report { id, text, from } -> { ok }
   Report a bug in the app: POST /api/report { kind: 'bug', text, from, info } -> { ok }   (kept with an empty zine, and info as the title)
   The report is written to D1 (DB) first and then emailed with Resend (RESEND_KEY). If the email fails it stays in the
   list and is tried again when somebody opens a shared zine. Once it is sent, its words and the address in it are deleted. */
import { find, visitor, today, json, no } from './share/[[path]].js';
const MAX = { text: 2000, from: 200, ipCount: 5, dayCount: 60, tries: 40 };      // Resend is free up to 100 emails a day
const TO = 'hello@makezines.com', FROM = 'MakeZines <reports@makezines.com>', WAIT = 6e5;

const zineText = r =>
`Someone reported a shared zine.

Zine: ${r.title}
Link: https://makezines.com/z/${r.zine}
Their email: ${r.sender || 'not given'}

What they wrote:
${r.text}

----
To remove this zine, open the makezines-share database in the Cloudflare dashboard, go to Console and run:
UPDATE shares SET ready = -1, at = 0 WHERE id = '${r.zine}';
`;
const bugText = r =>
`Someone reported a bug in MakeZines.

Their email: ${r.sender || 'not given'}

What they wrote:
${r.text}

----
${r.title || 'No details of the device were sent.'}
`;
async function send(env, r) {
  const body = { from: FROM, to: [TO], subject: r.zine ? 'Report: ' + r.title : 'Bug: ' + r.text.replace(/\s+/g, ' ').slice(0, 70), text: r.zine ? zineText(r) : bugText(r) };
  if (r.sender) body.reply_to = r.sender;
  const a = await fetch(env.MAIL_URL || 'https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(8000), body: JSON.stringify(body),
    headers: { Authorization: 'Bearer ' + env.RESEND_KEY, 'Content-Type': 'application/json', 'Idempotency-Key': 'report-' + r.zine + '-' + r.n + '-' + r.at } });
  if (!a.ok) throw new Error('mail ' + a.status + ' ' + (await a.text()).slice(0, 300));
  await env.DB.prepare("UPDATE reports SET sent=1,title='',text='',sender='' WHERE n=?").bind(r.n).run();
}
/* Sends what is still waiting and forgets what was sent on earlier days. */
export async function flush(env, now = Date.now()) {
  if (!env.DB || !env.RESEND_KEY) return;
  const db = env.DB, day = today(now);
  await db.batch([db.prepare('DELETE FROM reports WHERE sent=1 AND day<?').bind(day), db.prepare("UPDATE reports SET ip='' WHERE ip<>'' AND day<?").bind(day)]);
  const { results } = await db.prepare('SELECT * FROM reports WHERE sent=0 AND tries<? AND tried<? LIMIT 5').bind(MAX.tries, now - WAIT).all();
  for (const r of results) {
    const mine = await db.prepare('UPDATE reports SET tried=?,tries=tries+1 WHERE n=? AND sent=0 AND tried=?').bind(now, r.n, r.tried).run();     // only one visitor's request sends it
    if (mine.meta.changes) await send(env, r).catch(e => console.error(e));
  }
}
export async function onRequestPost({ request, env, waitUntil }) {
  const db = env.DB;
  if (!db || !env.RESEND_KEY) return no('off', 503);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return no('refused', 403);
  if (+(request.headers.get('Content-Length') || 0) > 2e4) return no('big', 413);
  let b; try { b = JSON.parse((await request.text()).slice(0, 2e4)); } catch (e) { return no('bad', 400); }
  const tidy = s => typeof s === 'string' ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim() : '';
  const text = tidy(b && b.text).slice(0, MAX.text), from = tidy(b && b.from);
  if (!text) return no('text', 400);
  const bug = b.kind === 'bug';
  if (from && (from.length > MAX.from || !/^[^\s@<>,;:"()\\]+@[^\s@<>,;:"()\\]+\.[^\s@<>,;:"()\\]+$/.test(from))) return no('from', 400);
  try {
    const s = bug ? { title: tidy(b.info).replace(/\n/g, ' ').slice(0, 400) } : await find(db, typeof b.id === 'string' ? b.id : ''); if (!s) return no('gone', 404);
    const now = Date.now(), day = today(now), ip = await visitor(db, request, day);
    const r = await db.prepare(`INSERT INTO reports (day,ip,at,tried,zine,title,text,sender) SELECT ?1,?2,?3,?3,?4,?5,?6,?7
      WHERE (SELECT COUNT(*) FROM reports WHERE day=?1 AND ip=?2)<?8 AND (SELECT COUNT(*) FROM reports WHERE day=?1)<?9 RETURNING *`)
      .bind(day, ip, now, bug ? '' : b.id, s.title, text, from, MAX.ipCount, MAX.dayCount).first();
    if (!r) return no('busy', 429);
    await send(env, r).catch(e => console.error(e));      // it is in the list, so a failed email is tried again
    waitUntil(flush(env, now).catch(e => console.error(e)));
    return json({ ok: true });
  } catch (e) { console.error(e); return no('off', 503); }
}
