/* Writes viewer.js, the script of the shared-zine page, around the page-turning code in index.html. Run after changing either: npm run viewer */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), a = html.indexOf('function createFlipbook('), b = html.indexOf('\n}\n', a) + 3;
const boot = `(function () {
  var $ = function (i) { return document.getElementById(i); }, id = (/^\\/z\\/(\\w+)\\/?$/.exec(location.pathname) || [])[1], one = false, book;
  function say(t) { $('s').textContent = t; $('s').hidden = !t; }
  function get(p, tries) { return fetch('/api/share/' + id + p).then(function (r) { if (r.status === 404) throw new Error('gone'); if (!r.ok) throw new Error('off'); return r; }).catch(function (e) { if (tries && e.message !== 'gone') return new Promise(function (ok) { setTimeout(ok, 900); }).then(function () { return get(p, tries - 1); }); throw e; }); }
  function picture(t) { var b = atob(t), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: 'image/jpeg' })); }
  function fail(e) { say(e.message === 'gone' ? 'This link does not work. The zine was deleted, the link is older than 90 days, or part of the address is missing.' : 'The zine could not be loaded. Check your connection and reload the page.'); }
  if (!id) return fail(new Error('gone'));
  get('', 2).then(function (r) { return r.json(); }).then(function (z) {
    $('t').textContent = z.title; say('');
    if (z.copy) { $('copy').href = '/#copy=' + id; $('copy').hidden = false; }
    $('r').href = 'mailto:hello@makezines.com?subject=' + encodeURIComponent('Report a shared zine') + '&body=' + encodeURIComponent(location.origin + '/z/' + id + '\\n\\nWhat is wrong with it?\\n'); $('r').hidden = false;
    book = createFlipbook($('m'), { pages: new Array(z.pages).fill(null), ar: z.ar, staple: z.staple, sound: true, pad: Math.min(22, innerWidth / 30), pinch: true, onChange: function (i) {
      one = i.single; $('v').hidden = false; $('v').textContent = one ? 'Two pages' : 'One page';
      $('n').textContent = (i.pages.length > 1 ? (i.pages[0] + 1) + '\\u2013' + (i.pages[1] + 1) : i.pages.length ? i.pages[0] + 1 : '\\u2013') + ' of ' + i.total; $('p').disabled = i.first; $('x').disabled = i.last; } });
    $('v').onclick = function () { book.set('single', !one); }; $('p').onclick = book.prev; $('x').onclick = book.next;
    onkeydown = function (e) { if (e.key === 'ArrowRight') book.next(); if (e.key === 'ArrowLeft') book.prev(); };
    var next = 0, bad = null; function lane() { if (next >= z.pages) return; var n = next++; return get('/' + n, 2).then(function (r) { return r.text(); }).then(function (t) { book.setPage(n, picture(t)); }).catch(function (e) { bad = e; }).then(lane); }
    return Promise.all([lane(), lane(), lane(), lane()]).then(function () { if (bad) { book.destroy(); $('m').querySelectorAll('.fb').forEach(function (x) { x.remove(); }); fail(bad); } });
  }).catch(fail);
})();
`;
const out = '/* Written by tools/build-viewer.js. Change that file, or createFlipbook in index.html, and run it again. */\n' + html.slice(a, b) + boot;
if (require.main === module) fs.writeFileSync(path.join(root, 'viewer.js'), out); module.exports = out;
