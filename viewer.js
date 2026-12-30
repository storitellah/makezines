/* Written by tools/build-viewer.js. Change that file, or createFlipbook in index.html, and run it again. */
function createFlipbook(host,o){
  var STRIPS=9, src=o.pages.slice(), slots=src.map(function(_,i){return i;});
  if(slots.length%2) slots.splice(slots.length-1,0,-1);                      // a leaf has two sides: pad before the back cover
  var L=slots.length/2, cur=0, pos=0, zoom=1, panX=0, panY=0, single=false, w=0, h=0, cam=0, turning=null, raf=0, drag=null, pts={}, pinch=null, audio=null, dead=false;
  var opt={paper:o.paper||'#ffffff',mono:!!o.mono,sound:!!o.sound,single:o.single==null?'auto':o.single};
  if(!document.getElementById('fb-css')){ var st=document.createElement('style'); st.id='fb-css';
    st.textContent='.fb{position:absolute;inset:0;overflow:hidden;perspective:2400px;cursor:pointer;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline:none}'
      +'.fb.zoomed{cursor:grab;touch-action:none}.fb-bk{position:absolute;left:50%;top:50%;transform-style:preserve-3d;will-change:transform}'
      +'.fb-pg,.fb-face{position:absolute;top:0;background-color:#fff;background-repeat:no-repeat}.fb-pg{transition:opacity .16s}.fb-pg::after{content:"";position:absolute;inset:0}'
      +'.fb-pg.l::after{background:linear-gradient(270deg,rgba(0,0,0,.26),rgba(0,0,0,.07) 4%,transparent 13%)}.fb-pg.r::after{background:linear-gradient(90deg,rgba(0,0,0,.26),rgba(0,0,0,.07) 4%,transparent 13%)}'
      +'.fb-pg.solo::after{background:linear-gradient(90deg,rgba(0,0,0,.16),transparent 3%)}.fb-pg.l.solo::after{background:linear-gradient(270deg,rgba(0,0,0,.16),transparent 3%)}'
      +'.fb-cast{position:absolute;inset:0;z-index:1;background:#000;opacity:0;pointer-events:none}'
      +'.fb-floor{position:absolute;top:0;pointer-events:none;box-shadow:0 2px 5px rgba(0,0,0,.28),0 22px 46px -10px rgba(0,0,0,.5)}'
      +'.fb-st{position:absolute;top:0;height:100%;transform-origin:0 50%;transform-style:preserve-3d}.fb-face{left:0;height:100%;width:100%;backface-visibility:hidden;-webkit-backface-visibility:hidden}.fb-face.b{transform:rotateY(180deg)}'
      +'.fb-face i{position:absolute;inset:0;background:#000;opacity:0}.fb-pin{position:absolute;width:3px;margin-left:-1.5px;height:5.5%;border-radius:2px;background:linear-gradient(90deg,#6f7476,#eef1f2 45%,#8b9092);box-shadow:0 1px 2px rgba(0,0,0,.5);pointer-events:none}';
    document.head.appendChild(st); }
  function mk(c,p){ var d=document.createElement('div'); d.className=c; if(p)p.appendChild(d); return d; }
  var root=mk('fb'), book=mk('fb-bk',root), floor=mk('fb-floor',book), left=mk('fb-pg l',book), right=mk('fb-pg r',book), castL=mk('fb-cast',left), castR=mk('fb-cast',right), pins=[mk('fb-pin',book),mk('fb-pin',book)], leaf=null, strips=[];
  host.textContent=''; host.appendChild(root);
  var calm=function(){ return window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches; };

  function paint(n,slot,x){                                                   // paper colour multiplies over the ink, as real stock does
    var k=slots[slot], u=k>=0?src[k]:null;
    n.style.backgroundImage='linear-gradient('+opt.paper+','+opt.paper+')'+(u?',url("'+u+'")':'');
    n.style.backgroundBlendMode='multiply,'+(opt.mono?'luminosity':'normal');
    n.style.backgroundSize='100% 100%,'+w+'px '+h+'px'; n.style.backgroundPosition='0 0,'+(-(x||0))+'px 0'; }
  function edges(n,dir){ var a=[], c=Math.min(7,n); for(var i=1;i<=c;i++) a.push(dir*i+'px '+(i*.4)+'px 0 '+(i%2?'#c9ccca':'#f3f4f2')); return a.join(',')||'none'; }
  function base(node,slot,thick,dir){ var on=slot>=0&&slot<slots.length; node.style.display=on?'block':'none'; if(!on)return; paint(node,slot); node.style.width=w+'px'; node.style.height=h+'px'; node.style.left=(dir<0?-w:0)+'px'; node.style.boxShadow=edges(thick,dir); }
  function camFor(i,p){ if(single) return i%2?w/2:-w/2; return p===0?-w/2:p===L?w/2:0; }
  function place(){ book.style.transform='translate('+(cam+panX)+'px,'+panY+'px)'; }
  function measure(){
    var pad=o.pad==null?28:o.pad, W=Math.max(80,host.clientWidth-pad*2), H=Math.max(80,host.clientHeight-pad*2);
    single=opt.single==='auto'?W<H*o.ar*1.25:opt.single;
    h=Math.min(H,(single?W:W/2)/o.ar)*zoom; w=h*o.ar; book.style.height=h+'px'; book.style.marginTop=(-h/2)+'px'; }
  function rest(){                                                            // the book lying still
    base(left,2*pos-1,pos-1,-1); base(right,2*pos,L-pos-1,1);
    left.classList.toggle('solo',pos===L); right.classList.toggle('solo',pos===0);
    castL.style.opacity=castR.style.opacity=0; both(!single); shade(pos>0&&(!single||cur%2),pos<L&&(!single||!(cur%2))); cam=camFor(cur,pos); place();
    var mid=o.staple&&pos===L/2&&!single; pins.forEach(function(p,i){ p.style.display=mid?'block':'none'; p.style.top=(i?70:24)+'%'; }); }
  function both(on){ left.style.opacity=on||cur%2?1:0; right.style.opacity=on||!(cur%2)?1:0; }
  function shade(l,r){ floor.style.left=(-w*l)+'px'; floor.style.width=(w*l+w*r)+'px'; floor.style.height=h+'px'; }
  function draw(){ if(dead)return; stop(); drop(); measure(); rest(); }
  function drop(){ if(leaf){ leaf.remove(); leaf=null; strips=[]; } turning=null; }
  function lift(from,to){                                                     // start a turn between two resting positions
    var lo=Math.min(from,to), hi=Math.max(from,to), sw=w/STRIPS; drop(); both(true);
    turning={from:from,to:to,p:from<to?0:1,camA:0,camB:0};
    base(left,2*lo-1,lo-1,-1); base(right,2*hi,L-hi-1,1); left.classList.remove('solo'); right.classList.remove('solo'); pins.forEach(function(p){ p.style.display='none'; });
    leaf=mk('fb-st',book); leaf.style.width='0'; leaf.style.left='0'; var parent=leaf;
    for(var i=0;i<STRIPS;i++){ var s=mk('fb-st',parent); s.style.width=(sw+2)+'px'; s.style.left=(i?sw:0)+'px';
      var f=mk('fb-face',s), b=mk('fb-face b',s); paint(f,2*lo,i*sw); paint(b,2*hi-1,w-(i+1)*sw-2); f.appendChild(document.createElement('i')); b.appendChild(document.createElement('i')); strips.push({n:s,f:f.firstChild,b:b.firstChild}); parent=s; }
    if(opt.sound) rustle(); }
  function bend(p){                                                           // p: 0 lying on the right, 1 lying on the left
    turning.p=p; var T=52*Math.sin(2*Math.PI*p), a=-(180*p-T/2), step=-T/(STRIPS-1), ang=a;
    strips.forEach(function(s,i){ if(i)ang+=step; s.n.style.transform='rotateY('+(i?step:a)+'deg)'; var t=Math.abs(Math.sin(ang*Math.PI/180)); s.f.style.opacity=(t*.2).toFixed(3); s.b.style.opacity=(t*.26).toFixed(3); });
    var up=Math.sin(Math.PI*p); castR.style.opacity=(p<.5?up*.2:up*.1).toFixed(3); castL.style.opacity=(p>.5?up*.2:up*.1).toFixed(3);
    var lo=Math.min(turning.from,turning.to), hi=Math.max(turning.from,turning.to); var open=-Math.cos(Math.PI*p); shade(lo>0?1:Math.max(0,open),hi<L?1:Math.max(0,-open));   // the shadow follows the paper
    var q=turning.from<turning.to?p:1-p; cam=turning.camA+(turning.camB-turning.camA)*q; place(); }
  function stop(){ if(raf)cancelAnimationFrame(raf); raf=0; }
  function tween(a,b,ms,step,done){ stop(); if(calm()||ms<20){ step(b); done(); return; } var t0=null;
    (function f(t){ if(dead)return; if(t0===null)t0=t; var k=Math.min(1,(t-t0)/ms), e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2; step(a+(b-a)*e); if(k<1)raf=requestAnimationFrame(f); else { raf=0; done(); } })(performance.now()); }
  function settle(ok,next){ var t=turning, end=ok?t.to:t.from; tween(t.p,ok===(t.from<t.to)?1:0,Math.max(120,680*Math.abs((ok===(t.from<t.to)?1:0)-t.p)),bend,function(){ pos=end; if(ok)cur=next; drop(); rest(); tell(); }); }
  function finish(){ if(turning&&raf){ stop(); pos=turning.goal; cur=turning.next; drop(); rest(); tell(); } else if(raf){ stop(); rest(); tell(); } }
  function posOf(i){ return Math.ceil(i/2); }
  function norm(i){ i=Math.max(0,Math.min(slots.length-1,i)); if(single)return i; var p=posOf(i); return p===0?0:2*p-1; }
  function target(d){ if(single)return Math.max(0,Math.min(slots.length-1,cur+d)); return norm(d>0?2*(pos+1)-1:pos-1<=0?0:2*(pos-1)-1); }
  function begin(n){ var p=posOf(n); lift(pos,p); turning.camA=cam; turning.camB=camFor(n,p); turning.goal=p; turning.next=n; bend(turning.p); }
  function to(n){ finish(); n=norm(n); if(n===cur&&posOf(n)===pos)return false; if(zoom>1){ panX=panY=0; }
    if(posOf(n)===pos){ var a=cam; cur=n; both(true); shade(pos>0,pos<L); tween(a,camFor(n,pos),260,function(v){ cam=v; place(); },function(){ rest(); tell(); }); return true; }
    begin(n); settle(true,n); return true; }
  function go(d){ finish(); return to(target(d)); }
  function rustle(){ try{ audio=audio||new (window.AudioContext||window.webkitAudioContext)(); if(audio.resume)audio.resume(); var n=audio.sampleRate*.34|0, buf=audio.createBuffer(1,n,audio.sampleRate), c=buf.getChannelData(0);
      for(var i=0;i<n;i++){ var t=i/n; c[i]=(Math.random()*2-1)*Math.pow(Math.sin(Math.PI*Math.pow(t,.6)),2)*(.55+.45*Math.sin(t*46)); }
      var s=audio.createBufferSource(), f=audio.createBiquadFilter(), g=audio.createGain(); s.buffer=buf; f.type='bandpass'; f.frequency.value=3100; f.Q.value=.6; g.gain.value=.16; s.connect(f); f.connect(g); g.connect(audio.destination); s.start(); }catch(e){} }
  function seen(){ var a=[]; if(single)a=[slots[cur]]; else a=[slots[2*pos-1],slots[2*pos]]; return a.filter(function(k){ return k!=null&&k>=0; }); }
  function tell(){ var v=seen(); root.setAttribute('aria-label',v.length>1?'Pages '+(v[0]+1)+' and '+(v[1]+1):v.length?'Page '+(v[0]+1):'Blank page'); if(o.onChange)o.onChange(api.info()); }

  if(o.pinch)root.style.touchAction='none';
  function two(){ var k=Object.keys(pts); if(k.length<2)return null; var a=pts[k[0]], b=pts[k[1]], r=root.getBoundingClientRect(); return {d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2-r.left-r.width/2,y:(a.y+b.y)/2-r.top-r.height/2}; }
  function hold(){ var W=host.clientWidth, H=host.clientHeight, bw=single?w:2*w, mx=Math.max(0,(bw-W)/2+30), my=Math.max(0,(h-H)/2+30); if(zoom===1)mx=my=0; panX=Math.max(-mx,Math.min(mx,panX)); panY=Math.max(-my,Math.min(my,panY)); }
  function zoomAt(z,fx,fy){ var was=zoom; zoom=Math.max(1,Math.min(5,z)); if(zoom<1.03)zoom=1; var k=zoom/was; panX=fx*(1-k)+panX*k; panY=fy*(1-k)+panY*k; root.classList.toggle('zoomed',zoom>1); measure(); hold(); rest(); }
  root.addEventListener('pointerdown',function(e){ if(e.button)return; pts[e.pointerId]={x:e.clientX,y:e.clientY}; if(o.pinch&&two()){ if(turning){ stop(); pos=turning.from; drop(); rest(); } drag=null; pinch=two(); pinch.z=zoom; return; } finish(); var r=root.getBoundingClientRect(), x=e.clientX-r.left-r.width/2-cam-panX;
    drag={x:e.clientX,y:e.clientY,t:e.timeStamp,d:0,side:single?(e.clientX-r.left>r.width/2?1:-1):(x>0?1:-1),live:false,px:panX,py:panY}; try{ root.setPointerCapture(e.pointerId); }catch(_){} });
  root.addEventListener('pointermove',function(e){ if(pts[e.pointerId])pts[e.pointerId]={x:e.clientX,y:e.clientY};
    if(pinch){ var t=two(); if(t){ zoomAt(pinch.z*t.d/pinch.d,t.x,t.y); panX+=t.x-pinch.x; panY+=t.y-pinch.y; pinch.x=t.x; pinch.y=t.y; hold(); place(); } return; } if(!drag)return; var dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(zoom>1){ panX=drag.px+dx; panY=drag.py+dy; hold(); drag.d=Math.max(drag.d,Math.abs(dx)+Math.abs(dy)); place(); return; }
    if(!drag.live){ if(Math.abs(dx)<7||Math.abs(dy)>Math.abs(dx))return; var d=dx<0?1:-1, n=target(d); drag.live=true; drag.dir=d; if(n!==cur&&posOf(n)!==pos)begin(n); }
    if(turning){ var k=Math.max(0,Math.min(1,(drag.dir>0?-dx:dx)/(w*(single?1:1.7)))); drag.k=k; bend(drag.dir>0?k:1-k); } });
  function up(e){ delete pts[e.pointerId]; if(pinch){ if(!Object.keys(pts).length){ pinch=null; tell(); } return; } if(!drag)return; var g=drag, dx=e.clientX-g.x, quick=e.timeStamp-g.t<260; drag=null;
    if(zoom>1){ if(g.d<6)go(g.side); return; }
    if(!g.live){ if(e.type==='pointerup')go(g.side); return; }
    if(turning)settle(e.type==='pointerup'&&(g.k>.32||quick&&g.k>.03),turning.next); else if(Math.abs(dx)>36)go(g.dir); }
  root.addEventListener('pointerup',up); root.addEventListener('pointercancel',up);
  root.addEventListener('wheel',function(e){ if(!e.ctrlKey)return; e.preventDefault(); api.zoom(zoom*(e.deltaY<0?1.12:.89)); },{passive:false});
  var ro=window.ResizeObserver?new ResizeObserver(function(){ draw(); tell(); }):null; if(ro)ro.observe(host); else window.addEventListener('resize',draw);
  var api={ next:function(){ return go(1); }, prev:function(){ return go(-1); }, goTo:function(page){ return to(Math.max(0,slots.indexOf(page))); },
    setPage:function(i,u){ src[i]=u; if(!turning&&!raf&&seen().indexOf(i)>=0)rest(); },
    set:function(k,v){ opt[k]=v; if(k==='single'){ draw(); cur=norm(cur); pos=posOf(cur); draw(); tell(); } else if(k!=='sound'&&!turning)rest(); },
    zoom:function(z){ zoom=Math.max(1,Math.min(4,z)); if(zoom<1.02)zoom=1; if(zoom===1)panX=panY=0; root.classList.toggle('zoomed',zoom>1); draw(); tell(); return zoom; },
    info:function(){ return {pages:seen(),total:src.length,first:pos===0&&cur===0,last:single?cur===slots.length-1:pos===L,step:single?cur:pos,steps:single?slots.length-1:L,zoom:zoom,single:single}; },
    step:function(s){ return to(single?s:s<=0?0:2*s-1); }, busy:function(){ return !!(raf||turning); }, destroy:function(){ dead=true; stop(); if(ro)ro.disconnect(); root.remove(); } };
  draw(); tell(); return api;
}
(function () {
  var $ = function (i) { return document.getElementById(i); }, id = (/^\/z\/(\w+)\/?$/.exec(location.pathname) || [])[1], one = false, book;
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
      $('n').textContent = (i.pages.length > 1 ? (i.pages[0] + 1) + '\u2013' + (i.pages[1] + 1) : i.pages.length ? i.pages[0] + 1 : '\u2013') + ' of ' + i.total; $('p').disabled = i.first; $('x').disabled = i.last; } });
    $('v').onclick = function () { book.set('single', !one); }; $('p').onclick = book.prev; $('x').onclick = book.next;
    onkeydown = function (e) { if ($('rd').open) return; if (e.key === 'ArrowRight') book.next(); if (e.key === 'ArrowLeft') book.prev(); };
    var next = 0, bad = null; function lane() { if (next >= z.pages) return; var n = next++; return get('/' + n, 2).then(function (r) { return r.blob(); }).then(function (b) { book.setPage(n, URL.createObjectURL(b)); }).catch(function (e) { bad = e; }).then(lane); }
    return Promise.all([lane(), lane(), lane(), lane()]).then(function () { if (bad) { book.destroy(); $('m').querySelectorAll('.fb').forEach(function (x) { x.remove(); }); fail(bad); } });
  }).catch(fail);
})();
