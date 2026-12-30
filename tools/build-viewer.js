/* Writes viewer.js, the script of the shared-zine page, around the page-turning code in index.html. Run after changing either: npm run viewer */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), a = html.indexOf('function createFlipbook('), b = html.indexOf('\n}\n', a) + 3;
const boot = `(function () {
  var $ = function (i) { return document.getElementById(i); }, id = (/^\\/z\\/(\\w+)\\/?$/.exec(location.pathname) || [])[1], one = false, book;
  function say(t) { $('s').textContent = t; $('s').hidden = !t; }
  function get(p, tries) { return fetch('/api/share/' + id + p).then(function (r) { if (r.status === 404) throw new Error('gone'); if (!r.ok) throw new Error('off'); return r; }).catch(function (e) { if (tries && e.message !== 'gone') return new Promise(function (ok) { setTimeout(ok, 900); }).then(function () { return get(p, tries - 1); }); throw e; }); }
  function fail(e) { say(e.message === 'gone' ? 'This link does not work. The zine was removed, or part of the address is missing.' : 'The zine could not be loaded. Check your connection and reload the page.'); }
  if (!id) return fail(new Error('gone'));
  get('', 2).then(function (r) { return r.json(); }).then(function (z) {
    $('t').textContent = z.title; say('');
    if (z.copy) { $('copy').href = '/#copy=' + id; $('copy').hidden = false; }
    $('r').hidden = false;
    $('r').onclick = function () { $('rf').hidden = false; $('rk').hidden = true; $('rm').textContent = ''; $('rd').showModal(); $('rx').focus(); };
    $('rc').onclick = $('ro').onclick = function () { $('rd').close(); };
    $('rf').onsubmit = function (e) {
      e.preventDefault(); if ($('rs').disabled) return;
      function stop(t, f) { $('rm').textContent = t; if (f) f.focus(); }
      if (!$('rx').value.trim()) return stop('Write a few words about what is wrong.', $('rx'));
      if (!$('re').checkValidity()) return stop('Check the email address, or leave it empty.', $('re'));
      $('rs').disabled = true; $('rs').textContent = 'Sending'; $('rm').textContent = '';
      fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id, text: $('rx').value, from: $('re').value.trim() }) })
        .then(function (r) { return r.ok ? null : r.json().then(function (j) { return j.error; }, function () { return 'off'; }); }, function () { return 'net'; })
        .then(function (bad) {
          $('rs').disabled = false; $('rs').textContent = 'Send report';
          if (!bad) { $('rx').value = ''; $('rf').hidden = true; $('rk').hidden = false; $('rk').querySelector('h1').focus(); return; }
          if (bad === 'from') return stop('Check the email address, or leave it empty.', $('re'));
          stop(bad === 'net' ? 'Not sent. Check your connection and try again.' : bad === 'gone' ? 'This zine has already been removed.' : bad === 'busy' ? 'Too many reports were sent today. Email hello@makezines.com with the link to this page.' : 'Not sent. Email hello@makezines.com with the link to this page.');
        });
    };
    book = createFlipbook($('m'), { pages: new Array(z.pages).fill(null), ar: z.ar, staple: z.staple, sound: true, pad: Math.min(22, innerWidth / 30), pinch: true, onChange: function (i) {
      one = i.single; $('v').hidden = false; $('v').textContent = one ? 'Two pages' : 'One page';
      $('n').textContent = (i.pages.length > 1 ? (i.pages[0] + 1) + '\\u2013' + (i.pages[1] + 1) : i.pages.length ? i.pages[0] + 1 : '\\u2013') + ' of ' + i.total; $('p').disabled = i.first; $('x').disabled = i.last; } });
    $('v').onclick = function () { book.set('single', !one); }; $('p').onclick = book.prev; $('x').onclick = book.next;
    onkeydown = function (e) { if ($('rd').open) return; if (e.key === 'ArrowRight') book.next(); if (e.key === 'ArrowLeft') book.prev(); };
    var next = 0, bad = null; function lane() { if (next >= z.pages) return; var n = next++; return get('/' + n, 2).then(function (r) { return r.blob(); }).then(function (b) { book.setPage(n, URL.createObjectURL(b)); }).catch(function (e) { bad = e; }).then(lane); }
    return Promise.all([lane(), lane(), lane(), lane()]).then(function () { if (bad) { book.destroy(); $('m').querySelectorAll('.fb').forEach(function (x) { x.remove(); }); fail(bad); } });
  }).catch(fail);
})();
`;
const out = '/* Written by tools/build-viewer.js. Change that file, or createFlipbook in index.html, and run it again. */\n' + html.slice(a, b) + boot;

/* Browsers may keep viewer.js and viewer.css for hours, so viewer.html asks for them by content: a changed file has a new address. */
const crypto = require('crypto'), tag = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 10);
const page = fs.readFileSync(path.join(root, 'viewer.html'), 'utf8').replace(/\/viewer\.js(\?v=\w+)?/, '/viewer.js?v=' + tag(out)).replace(/\/viewer\.css(\?v=\w+)?/, '/viewer.css?v=' + tag(fs.readFileSync(path.join(root, 'viewer.css'), 'utf8')));
if (require.main === module) { fs.writeFileSync(path.join(root, 'viewer.js'), out); fs.writeFileSync(path.join(root, 'viewer.html'), page); }
module.exports = { out, page };
