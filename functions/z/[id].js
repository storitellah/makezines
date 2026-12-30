/* A shared zine: the fixed viewer page, with the zine's name and cover filled in for link previews. Nothing a visitor uploads is ever run. */
import { find, purge } from '../api/share/[[path]].js';
import { flush } from '../api/report.js';
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
export async function onRequestGet({ request, env, params, waitUntil }) {
  const url = new URL(request.url); let s = null;
  try { if (env.DB) { s = await find(env.DB, params.id); waitUntil(purge(env).catch(() => {})); waitUntil(flush(env).catch(e => console.error(e))); } } catch (e) { console.error(e); }
  const page = await env.ASSETS.fetch(new URL('/viewer', url)); let html = await page.text();
  const title = s ? esc(s.title) : 'This link does not work', at = `${url.origin}/z/${esc(params.id)}`;
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title} | MakeZines</title>` + (s ? `\n<meta property="og:type" content="article">\n<meta property="og:site_name" content="MakeZines">\n<meta property="og:title" content="${title}">\n<meta property="og:description" content="A zine of ${s.pages} pages. Open it and turn the pages.">\n<meta property="og:url" content="${at}">\n<meta property="og:image" content="${url.origin}/api/share/${esc(params.id)}/cover">\n<meta name="twitter:card" content="summary_large_image">` : ''));
  return new Response(html, { status: s ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP, 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff' } });
}
