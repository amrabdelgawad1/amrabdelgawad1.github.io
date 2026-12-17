/* look2-hubside.js: Round 76, the portal's left sidebar on the Learning Hub (new look only).
   The portal saves a copy of the menu the signed-in person can see (look2-side.js, this device only), and this page draws
   it with the same look. With no copy for this person yet (first visit from a fresh sign-in), it shows Home and the
   Learning Hub only. Links are site paths only; icons are rebuilt from plain shapes, so nothing from storage runs.
   Wide screens: always open on the left. Phones and tablets: a Menu button in the top bar opens it over the page. */
(function(){
  'use strict';
  var root = document.documentElement, NS = 'http://www.w3.org/2000/svg';
  var SHAPES = { svg:1, g:1, path:1, rect:1, circle:1, ellipse:1, line:1, polyline:1, polygon:1 };
  var ATTRS = ['viewBox','d','x','y','width','height','rx','ry','cx','cy','r','x1','y1','x2','y2','points','fill','stroke','stroke-width','transform'];
  function el(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  // rebuild an icon from its shapes only (no scripts, no links, no styles)
  function icon(src){
    if (!src || typeof src !== 'string' || src.length > 4000) return null;
    var doc; try { doc = new DOMParser().parseFromString(src, 'image/svg+xml'); } catch (e) { return null; }
    var top = doc && doc.documentElement; if (!top || top.nodeName !== 'svg') return null;
    function copy(n){
      if (!SHAPES[n.nodeName]) return null;
      var o = document.createElementNS(NS, n.nodeName);
      ATTRS.forEach(function(a){ var v = n.getAttribute(a); if (v != null && /^[\w\s.,#%()\-]*$/.test(v)) o.setAttribute(a, v); });
      for (var i = 0; i < n.children.length; i++) { var c = copy(n.children[i]); if (c) o.appendChild(c); }
      return o;
    }
    var s = copy(top); if (!s) return null;
    s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); return s;
  }
  function href(h){
    if (typeof h !== 'string') return null;
    if (h.charAt(0) === '#') return '/app/' + h;
    return /^\/(?![\/\\])[\w\-./#?=&%]*$/.test(h) ? h : null;
  }
  function menuFor(uid){
    var base = [{ n:'Home', h:'#home' }, { n:'Learning Hub', h:'/app/learn/' }];
    try {
      var saved = JSON.parse(localStorage.getItem('l2sMenu') || 'null');
      if (saved && saved.u === uid && Array.isArray(saved.m) && saved.m.length) return saved.m;
    } catch (e) {}
    return base;
  }
  function build(uid){
    if (document.getElementById('l2hSide')) return;
    var side = el('nav', 'l2h-side'); side.id = 'l2hSide'; side.setAttribute('aria-label', 'Portal menu');
    var head = el('div', 'l2h-head');
    var logo = el('a', 'l2h-logo'); logo.href = '/app/#home'; logo.setAttribute('aria-label', 'Portal');
    logo.appendChild(document.createTextNode('AMR')); logo.appendChild(el('em', '', '.')); logo.appendChild(document.createTextNode('PORTAL'));
    var close = el('button', 'l2h-x', '×'); close.type = 'button'; close.setAttribute('aria-label', 'Close menu');
    close.addEventListener('click', function(){ toggle(false); });
    head.appendChild(logo); head.appendChild(close); side.appendChild(head);
    var here = location.pathname.replace(/index\.html$/, '');
    // Dec 17 2026: sections and groups fold like the portal's menu; the one holding this page starts open
    var sec = null, grp = null, rows = [], openSec = null, openGrp = null;
    function fold(tag, cls, txt, ico){
      var b = el(tag, cls); b.setAttribute('role', 'button'); b.tabIndex = 0;
      var ic = icon(ico); if (ic) b.appendChild(ic);
      var t = el('span', 'l2h-ft', txt); b.appendChild(t);
      var ch = document.createElementNS(NS, 'svg'); ch.setAttribute('viewBox', '0 0 24 24'); ch.setAttribute('class', 'l2h-chev'); ch.setAttribute('aria-hidden', 'true');
      var pa = document.createElementNS(NS, 'path'); pa.setAttribute('d', 'M9 6l6 6-6 6'); ch.appendChild(pa); b.appendChild(ch);
      return b;
    }
    menuFor(uid).forEach(function(it){
      if (it && typeof it.s === 'string') { sec = fold('p', 'l2h-sec', it.s.slice(0, 60), it.i); grp = null; side.appendChild(sec); rows.push({ e:sec, k:'s' }); return; }
      if (it && typeof it.g === 'string') { if (!sec) return; grp = fold('p', 'l2h-grp', it.g.slice(0, 60)); side.appendChild(grp); rows.push({ e:grp, k:'g', s:sec }); return; }
      var h = it && href(it.h); if (!h || typeof it.n !== 'string') return;
      var a = el('a', 'l2h-mi'); a.href = h;
      var ic = icon(it.i); if (ic) a.appendChild(ic);
      a.appendChild(document.createTextNode(it.n.slice(0, 80)));
      if (h === here) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); openSec = sec; openGrp = grp; }
      if (sec) a.classList.add('l2h-in'); if (grp) a.classList.add('l2h-ing');
      side.appendChild(a); rows.push({ e:a, k:'i', s:sec, g:grp });
    });
    function paint(){
      rows.forEach(function(r){
        if (r.k === 's') { r.e.classList.toggle('is-shut', r.e !== openSec); r.e.setAttribute('aria-expanded', r.e === openSec ? 'true' : 'false'); return; }
        if (r.k === 'g') { r.e.hidden = r.s !== openSec; r.e.classList.toggle('is-shut', r.e !== openGrp); r.e.setAttribute('aria-expanded', r.e === openGrp ? 'true' : 'false'); return; }
        r.e.hidden = !!r.s && (r.s !== openSec || (!!r.g && r.g !== openGrp));
      });
    }
    function pick(t){
      if (t.classList.contains('l2h-sec')) { openSec = openSec === t ? null : t; openGrp = null; }
      else { openGrp = openGrp === t ? null : t; }
      paint();
    }
    side.addEventListener('click', function(e){ var t = e.target.closest('.l2h-sec, .l2h-grp'); if (t) pick(t); });
    side.addEventListener('keydown', function(e){ var t = e.target.closest('.l2h-sec, .l2h-grp'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(t); } });
    paint();
    var shade = el('div', 'l2h-shade'); shade.addEventListener('click', function(){ toggle(false); });
    document.body.appendChild(shade); document.body.appendChild(side);
    // the Menu button for narrow screens sits at the start of the top bar
    var top = document.querySelector('.cp-top');
    if (top && !top.querySelector('.l2h-menu')) {
      var b = el('button', 'l2h-menu', 'Menu'); b.type = 'button'; b.setAttribute('aria-controls', 'l2hSide'); b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function(){ toggle(!root.classList.contains('l2h-open')); });
      top.insertBefore(b, top.firstChild);
    }
    root.classList.add('l2h-on');
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && root.classList.contains('l2h-open')) toggle(false); });
  }
  function toggle(on){
    root.classList.toggle('l2h-open', on);
    var b = document.querySelector('.l2h-menu'); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { var f = document.querySelector('#l2hSide a'); if (f) f.focus(); }
  }
  // wait for the hub to know who is signed in (hub.js), for up to 20 seconds
  var tries = 0;
  function wait(){
    var H = window.LearnHub;
    if (!root.classList.contains('look2')) { if (++tries < 40) setTimeout(wait, 500); return; }
    if (H && H.uid) { build(H.uid); return; }
    if (++tries < 40) setTimeout(wait, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wait); else wait();
})();
