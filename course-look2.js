/* course-look2.js: Round 78, the new portal look inside every course (new look only; Classic is untouched).
   Works beside each course's own player and never changes what it draws: it reads the course outline the player already
   built (#cpSide) and adds, while you are inside a module:
     - a module rail on the left: back to the course, the module's number, title and progress, its parts as numbered steps,
       a "Jump to module" grid and the course's tools (the full outline is one tap away)
     - a slim "Step 3 of 7" line with clickable progress segments above the lesson
     - the names of the parts that Previous and Next lead to, and Previous / Next cards where a course has none
     - the left and right arrow keys move between parts (right to left in Arabic), unless you are typing or using a widget
   It also draws the portal's own left menu, the same one as on the portal and the Learning Hub.
   Round 79: the sections of the part you are reading are listed under it in the rail, and the floating buttons sit above Previous / Next.
   Round 80: list items written as "Short lead: the explanation" get a bold lead, as in the Psychology course.
   Links come only from the outline on this page or the portal's saved menu (site paths only); nothing from storage runs. */
(function(){
  'use strict';
  var root = document.documentElement, NS = 'http://www.w3.org/2000/svg';
  try { if (localStorage.getItem('portalLook') === 'classic') return; } catch (e) {}
  if (/^\/course\//.test(location.pathname)) root.classList.add('cl-acq');
  if (/^\/app\/hts\//.test(location.pathname)) root.classList.add('cl-hts');

  var AR = {
    'Course home':'صفحة الدورة', 'Module':'الوحدة', 'All modules':'كل الوحدات', 'More':'المزيد', 'Light':'فاتح', 'Midnight':'ليلي', 'Jump to module':'انتقل إلى وحدة', 'More in this course':'المزيد في هذه الدورة',
    'Full course outline':'مخطط الدورة كاملًا', 'Back to this module':'العودة إلى هذه الوحدة', 'Step':'الخطوة', 'of':'من',
    'Parts in this module':'أجزاء هذه الوحدة', 'Previous':'السابق', 'Next':'التالي', 'Up next':'التالي', 'Done':'مكتمل', 'Locked':'مقفل',
    'Tip: the arrow keys move between parts.':'نصيحة: مفاتيح الأسهم تنقلك بين الأجزاء.', 'Menu':'القائمة', 'Close menu':'إغلاق القائمة',
    'Portal menu':'قائمة البوابة', 'Home':'الرئيسية', 'Learning Hub':'مركز التعلم', 'Module {}':'الوحدة {}',
    'On this page':'في هذه الصفحة',
    'All courses':'كل الدورات', 'Hide outline':'إخفاء المخطط', 'Show outline':'إظهار المخطط', 'Hide menu':'إخفاء القائمة'
  };
  function ar(){ return root.lang === 'ar'; }
  function t(s, n){ var o = ar() && AR[s] || s; return n == null ? o : o.replace('{}', n); }
  function el(tag, cls, txt){ var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function svg(d){ var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2');
    p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.appendChild(p); return s; }
  var CHECK = 'M5 12.5l4.2 4.2L19 7', BACK = 'M15 18l-6-6 6-6';
  // a link is used only when it is a hash route of this course or a path on this site
  function safeHref(h){ return typeof h === 'string' && (/^#\/[\w\-./]*$/.test(h) || /^\/(?![\/\\])[\w\-./#?=&%]*$/.test(h)) ? h : null; }
  // the words of an outline row, without hidden helper text and icons
  function label(a){
    var c = a.cloneNode(true);
    [].forEach.call(c.querySelectorAll('.vh, .st, svg'), function(x){ x.remove(); });
    var em = c.querySelector('em'), n = em ? em.textContent.trim() : '';
    if (em) em.remove();
    return { n:n, t:c.textContent.replace(/\s+/g, ' ').trim() };
  }

  // ---------- reading the outline the course player drew ----------
  function outline(side){
    var mods = [].slice.call(side.querySelectorAll(':scope > .cp-mod'));
    var on = side.querySelector(':scope > .cp-mod.on');
    var cur = on && on.querySelector('.cp-items .cp-item[aria-current="page"]');
    if (!on || !cur) return null;   // not inside a module: the course home, a tool or the admin pages keep the full outline
    function info(m){
      var b = m.querySelector(':scope > button, :scope > .cp-modbtn'), items = [].slice.call(m.querySelectorAll('.cp-items .cp-item'));
      var first = items[0], locked = m.classList.contains('locked') || (!!first && first.classList.contains('locked'));
      var done = items.filter(function(a){ var s = a.querySelector('.st'); return s && s.classList.contains('done'); }).length;
      return { el:m, n:(b && b.querySelector('.n') || {}).textContent || '', title:(b && b.querySelector('b') || {}).textContent || '',
        small:(b && b.querySelector('small') || {}).textContent || '', items:items, done:done, locked:locked,
        href:safeHref(first ? first.getAttribute('href') : b && b.getAttribute('href')) };
    }
    var tools = [].slice.call(side.querySelectorAll(':scope > a.cp-item, :scope > a.cp-tool'));
    return { mods:mods.map(info), on:info(on), cur:cur, tools:tools };
  }

  function railFor(side, o){
    var box = el('div', 'cl-rail'); box.id = 'clRail';
    var brand = document.querySelector('.cp-top .cp-brand'), home = safeHref(brand && brand.getAttribute('href')) || '#/';
    var back = el('a', 'cl-back'); back.href = home; back.appendChild(svg(BACK)); back.appendChild(document.createTextNode(t('Course home')));
    var all = el('a', 'cl-back cl-allrail', t('All courses')); all.href = '/app/learn/'; box.appendChild(all);
    var row = el('div', 'cl-backrow'); row.appendChild(back);
    var pm = el('button', 'cl-pmenu', t('Portal menu')); pm.type = 'button'; pm.setAttribute('aria-controls', 'clpSide');
    pm.addEventListener('click', function(){ document.body.classList.remove('side-open'); var sd = document.getElementById('cpSide'); if (sd) sd.classList.remove('open'); toggle(true); });
    row.appendChild(pm); box.appendChild(row);
    var m = o.on, head = el('div', 'cl-head');
    var num = el('span', 'cl-num', String(m.n).trim().padStart(2, '0')); num.setAttribute('aria-hidden', 'true');
    head.appendChild(num); head.appendChild(el('p', 'cl-kick', t('Module {}', String(m.n).trim()))); head.appendChild(el('h2', 'cl-title', m.title.trim()));
    box.appendChild(head);
    var total = m.items.length, pct = total ? Math.round(m.done / total * 100) : 0;
    var prog = el('div', 'cl-prog'), bar = el('span'), fill = el('i'); fill.style.width = pct + '%'; bar.appendChild(fill);
    prog.appendChild(bar); prog.appendChild(el('small', '', m.small.replace(/^Done · /, '').trim())); box.appendChild(prog);
    var ol = el('ol', 'cl-parts'); ol.setAttribute('aria-label', t('Parts in this module'));
    m.items.forEach(function(a, i){
      var h = safeHref(a.getAttribute('href')); if (!h) return;
      var st = a.querySelector('.st'), done = st && st.classList.contains('done'), lock = a.classList.contains('locked') || (st && st.classList.contains('lock'));
      var isCur = a === o.cur, L = label(a);
      var li = el('li'), r = el('a', 'cl-part' + (/^\s*(Quiz\b|Checkpoint quiz|اختبار)/i.test(L.t) ? ' sub' : '') + (done ? ' done' : '') + (isCur ? ' cur' : '') + (lock ? ' lock' : '')); r.href = h;
      if (isCur) r.setAttribute('aria-current', 'page');
      var dot = el('span', 'cl-dot'); if (done && !isCur) dot.appendChild(svg(CHECK));
      var tx = el('span', 'cl-pt'); if (L.n) tx.appendChild(el('em', '', L.n)); tx.appendChild(document.createTextNode(L.t));
      if (done) tx.appendChild(el('span', 'cl-vh', ' (' + t('Done') + ')'));
      if (lock) tx.appendChild(el('span', 'cl-vh', ' (' + t('Locked') + ')'));
      r.appendChild(dot); r.appendChild(tx); li.appendChild(r); ol.appendChild(li);
    });
    box.appendChild(ol);
    if (o.tools.length) {
      box.appendChild(el('p', 'cl-sec', t('More in this course')));
      var tl = el('div', 'cl-tools');
      o.tools.forEach(function(a){ var h = safeHref(a.getAttribute('href')); if (!h) return; var x = el('a', 'cl-tool', label(a).t); x.href = h; tl.appendChild(x); });
      box.appendChild(tl);
    }
    var sw = el('button', 'cl-swap', t('All modules')); sw.type = 'button';
    sw.addEventListener('click', function(){
      var full = !side.classList.contains('cl-full'); side.classList.toggle('cl-full', full);
      sw.textContent = full ? t('Back to this module') : t('All modules');
      try { sessionStorage.setItem('clOutline', full ? 'full' : 'module'); } catch (e) {}
    });
    box.appendChild(sw);
    return box;
  }

  // ---------- the order of parts, for Previous / Next and the arrow keys ----------
  function order(side){
    return [].slice.call(side.querySelectorAll(':scope > .cp-mod:not(.locked) .cp-items .cp-item'))
      .filter(function(a){ var s = a.querySelector('.st'); return !a.classList.contains('locked') && !(s && s.classList.contains('lock')) && safeHref(a.getAttribute('href')); });
  }
  function titleOf(side, href){
    var a = [].slice.call(side.querySelectorAll('.cp-item')).filter(function(x){ return x.getAttribute('href') === href; })[0];
    return a ? label(a).t : '';
  }

  function dotsFor(o){
    var m = o.on, i = m.items.indexOf(o.cur), nav = el('nav', 'cl-dots'); nav.id = 'clDots'; nav.setAttribute('aria-label', t('Parts in this module'));
    var dl = el('div', 'cl-dl'); dl.appendChild(el('span', '', t('Step') + ' ' + (i + 1) + ' ' + t('of') + ' ' + m.items.length)); dl.appendChild(el('b', '', label(o.cur).t));
    nav.appendChild(dl);
    var segs = el('div', 'cl-segs' + (m.items.length > 20 ? ' many' : ''));
    m.items.forEach(function(a, k){
      var h = safeHref(a.getAttribute('href')); if (!h) return;
      var st = a.querySelector('.st'), s = el('a', 'cl-seg' + (a === o.cur ? ' cur' : st && st.classList.contains('done') ? ' done' : '')); s.href = h;
      s.setAttribute('aria-label', t('Step') + ' ' + (k + 1) + ': ' + label(a).t); s.title = label(a).t;
      if (a === o.cur) s.setAttribute('aria-current', 'step');
      segs.appendChild(s);
    });
    nav.appendChild(segs);
    return nav;
  }

  // Acquisitions drew its back arrow and title in a second bar under the step strip, saying the same thing twice:
  // the arrow moves into the strip and that bar is hidden. A bar with something on its right (a quiz clock) stays.
  function backIntoStrip(main){
    if (!root.classList.contains('cl-acq')) return;
    var crumb = main.querySelector('.crumb'), back = crumb && crumb.querySelector('.crumb-back'), strip = main.querySelector('.cl-dots');
    if (!back || !strip || crumb.querySelector('.aside')) return;
    var h = safeHref(back.getAttribute('href')); if (!h) return;
    var a = el('a', 'cl-back', '\u2039'); a.href = h; a.setAttribute('aria-label', back.getAttribute('aria-label') || 'Back'); a.title = a.getAttribute('aria-label');
    strip.insertBefore(a, strip.firstChild); crumb.classList.add('cl-moved');
  }

  // Previous / Next: name where they lead (courses with a bottom bar), or add two cards (Acquisitions)
  function footer(side, main, o){
    var foot = main.querySelector('.cp-foot');
    if (foot) {
      [].forEach.call(foot.querySelectorAll(':scope > a.btn'), function(a){
        if (a.querySelector('small')) return;
        var name = titleOf(side, a.getAttribute('href')); if (!name) return;
        a.classList.add('cl-fb'); a.appendChild(el('small', '', name));
      });
      return;
    }
    if (!root.classList.contains('cl-acq') || main.querySelector('.cl-pn')) return;
    var list = order(side), i = list.indexOf(o.cur); if (i < 0) return;
    var pn = el('nav', 'cl-pn'); pn.setAttribute('aria-label', t('Parts in this module'));
    [[list[i - 1], 'pv', t('Previous')], [list[i + 1], 'nx', t('Up next')]].forEach(function(x){
      if (!x[0]) return;
      var a = el('a', x[1]); a.href = x[0].getAttribute('href'); a.appendChild(el('small', '', x[2])); a.appendChild(el('b', '', label(x[0]).t)); pn.appendChild(a);
    });
    if (!pn.children.length) return;
    var host = main.querySelector('main') || main, bf = host.querySelector(':scope > .bar-foot') || main.querySelector(':scope > .bar-foot');
    if (bf && bf.parentNode) bf.parentNode.insertBefore(pn, bf); else host.appendChild(pn);
  }

  // ---------- draw, and draw again whenever the player redraws ----------
  var lastSide = null, lastMain = null, lastLang = null, lastHash = null;
  function draw(){
    if (!root.classList.contains('look2')) return;
    var side = document.getElementById('cpSide'), main = document.getElementById('cpMain');
    if (!side || !main) return;
    var sFirst = side.querySelector(':scope > :not(.cl-rail)'), mFirst = main.querySelector(':scope > :not(.cl-dots)');
    if (sFirst === lastSide && mFirst === lastMain && root.lang === lastLang && location.hash === lastHash && (side.querySelector('.cl-rail') || !side.classList.contains('cl-has-rail'))) {
      if (main.querySelector('.cp-foot a.btn:not(.cl-fb)') || (root.classList.contains('cl-acq') && side.querySelector('.cl-rail') && !main.querySelector('.cl-pn'))) { var o0 = outline(side); if (o0) footer(side, main, o0); }
      return;
    }
    lastSide = sFirst; lastMain = mFirst; lastLang = root.lang; lastHash = location.hash;
    var old = side.querySelector(':scope > .cl-rail'); if (old) old.remove();
    var oldD = main.querySelector(':scope > .cl-dots'); if (oldD) oldD.remove();
    var o = outline(side);
    if (!o) { side.classList.remove('cl-has-rail', 'cl-full'); return; }
    var full = false; try { full = sessionStorage.getItem('clOutline') === 'full'; } catch (e) {}
    var rail = railFor(side, o);
    if (full) { side.classList.add('cl-full'); rail.querySelector('.cl-swap').textContent = t('Back to this module'); } else side.classList.remove('cl-full');
    side.insertBefore(rail, side.firstChild); side.classList.add('cl-has-rail');
    if (!full) side.scrollTop = 0;
    main.insertBefore(dotsFor(o), main.firstChild);
    backIntoStrip(main);
    footer(side, main, o);
  }
  var queued = false;
  function soon(){ if (queued) return; queued = true; requestAnimationFrame(function(){ queued = false; try { draw(); portal(); tools(); secs(); foot(); leads(); } catch (e) {} }); }

  // ---------- Round 80: "Short lead: the explanation" list items get a bold lead, as in the Psychology course ----------
  // Only when at least half the items in a list follow that pattern (or are already bold), so a list never looks half done.
  // The text itself is not changed: the lead and its colon move into a <strong class="rd-lead">. Each list is looked at once.
  var LISTS = '.cp-page > .cp-sec > ul, .cp-page > .cp-sec > ol, .cp-lesson .content > ul, .cp-lesson .content > ol, .lesson .prose > ul, .lesson .prose > ol, ' +
    ':is(.cp-lesson, .lesson) :is(.ds-box, .cp-box, .box) > ul, :is(.cp-lesson, .lesson) :is(.ds-box, .cp-box, .box) > ol';
  var LEAD = /^(\s*)([A-Za-z\u0600-\u06FF][^:.!?\n]{1,40}?):(\s+)(?=\S)/;
  function leadOf(li){
    var n = li.firstChild; while (n && n.nodeType === 3 && !n.nodeValue.trim()) n = n.nextSibling;
    if (!n) return null;
    if (n.nodeType === 1) return /^(STRONG|B)$/.test(n.tagName) ? 'done' : null;
    if (n.nodeType !== 3) return null;
    var m = LEAD.exec(n.nodeValue);
    return m && m[2].trim().split(/\s+/).length <= 6 ? { node:n, m:m } : null;
  }
  function leads(){
    if (!root.classList.contains('look2')) return;
    [].forEach.call(document.querySelectorAll(LISTS), function(list){
      if (list.hasAttribute('data-rdl')) return;
      list.setAttribute('data-rdl', '');
      var items = [].filter.call(list.children, function(x){ return x.tagName === 'LI'; });
      if (items.length < 2) return;
      var hits = items.map(leadOf);
      if (hits.filter(Boolean).length * 2 < items.length) return;
      hits.forEach(function(h){
        if (!h || h === 'done') return;
        var s = el('strong', 'rd-lead', h.m[2] + ':'), rest = h.node.nodeValue.slice(h.m[0].length);
        h.node.nodeValue = h.m[1];
        h.node.parentNode.insertBefore(s, h.node.nextSibling);
        s.parentNode.insertBefore(document.createTextNode(' ' + rest), s.nextSibling);
      });
    });
  }

  // ---------- Round 79: this part's sections under the current part in the rail, with the one you are reading marked ----------
  var SEC = '.cp-page > .cp-sec > h3, .lesson .prose > h2, .cp-lesson .content > h2', spy = null;
  function headText(h){ var c = h.cloneNode(true); [].forEach.call(c.querySelectorAll('.chip, .vh, .cl-vh'), function(x){ x.remove(); }); return c.textContent.replace(/\s+/g, ' ').trim(); }
  function secs(){
    var side = document.getElementById('cpSide'), main = document.getElementById('cpMain'); if (!side || !main) return;
    var cur = side.querySelector('.cl-rail .cl-part.cur');
    var hs = [].filter.call(main.querySelectorAll(SEC), function(h){ return headText(h); });
    var sig = hs.map(headText).join('|'), ex = side.querySelector('.cl-rail .cl-secs');
    if (ex && ex.dataset.sig === sig && cur && cur.parentNode === ex.parentNode) return;
    if (ex) ex.remove();
    if (spy) { spy.disconnect(); spy = null; }
    if (!cur || hs.length < 2) return;
    var ul = el('ul', 'cl-secs'); ul.dataset.sig = sig; ul.setAttribute('aria-label', t('On this page'));
    var btns = hs.map(function(h){
      var li = el('li'), b = el('button', '', headText(h).slice(0, 90)); b.type = 'button';
      b.addEventListener('click', function(){
        if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
        h.scrollIntoView({ behavior:'smooth', block:'start' }); try { h.focus({ preventScroll:true }); } catch (e) {}
      });
      li.appendChild(b); ul.appendChild(li); return b;
    });
    cur.parentNode.appendChild(ul);
    if (!('IntersectionObserver' in window)) return;
    var seen = new Map();
    spy = new IntersectionObserver(function(es){
      es.forEach(function(x){ seen.set(x.target, x.isIntersecting); });
      var at = -1; hs.forEach(function(h, i){ if (h.getBoundingClientRect().top < window.innerHeight * .4) at = i; });
      if (at < 0) at = 0;
      btns.forEach(function(b, i){ if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }, { rootMargin:'0px 0px -55% 0px', threshold:[0, 1] });
    hs.forEach(function(h){ spy.observe(h); });
  }

  // ---------- Round 79: keep the floating buttons above a pinned Previous / Next bar ----------
  function foot(){
    var f = document.querySelector('#cpMain .cp-foot, .lesson .bar-foot, .bar-foot');
    // a fixed bar has no offsetParent, so test its size instead
    var on = !!(f && f.getBoundingClientRect().height > 0 && getComputedStyle(f).visibility !== 'hidden' && /fixed|sticky/.test(getComputedStyle(f).position));
    if (root.classList.contains('cl-foot') !== on) root.classList.toggle('cl-foot', on);
    if (on) { var h = Math.round(f.getBoundingClientRect().height) + 'px'; if (root.style.getPropertyValue('--cl-foot-h') !== h) root.style.setProperty('--cl-foot-h', h); }
  }

  // ---------- the arrow keys ----------
  document.addEventListener('keydown', function(e){
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    if (!root.classList.contains('look2')) return;
    var f = document.activeElement;
    // only when nothing on the page is using the keys: no field, no widget, no video, no open dialog
    if (f && f !== document.body && f !== root && !(f.closest && f.closest('.cl-rail, .cl-dots, .cp-foot, .cl-pn, .cp-side'))) return;
    if (document.querySelector('dialog[open], .viewer:not([hidden]), body.side-open, .cp-side.open, html.clp-open')) return;
    var side = document.getElementById('cpSide'); if (!side || !side.classList.contains('cl-has-rail')) return;
    var o = outline(side); if (!o) return;
    var fwd = (e.key === 'ArrowRight') !== (root.dir === 'rtl');
    var foot = document.querySelector('#cpMain .cp-foot'), target = null;
    if (foot) {
      var as = foot.querySelectorAll(':scope > a.btn'), first = foot.firstElementChild, last = foot.lastElementChild;
      [].forEach.call(as, function(a){ if (fwd && a === last) target = a.getAttribute('href'); if (!fwd && a === first) target = a.getAttribute('href'); });
    } else {
      var list = order(side), i = list.indexOf(o.cur), n = list[i + (fwd ? 1 : -1)];
      if (i >= 0 && n) target = n.getAttribute('href');
    }
    target = safeHref(target);
    if (!target) return;
    e.preventDefault();
    if (target.charAt(0) === '#') location.hash = target.slice(1); else location.href = target;
  });

  // ---------- the portal's own left menu (as on the Learning Hub) ----------
  var SHAPES = { svg:1, g:1, path:1, rect:1, circle:1, ellipse:1, line:1, polyline:1, polygon:1 };
  var ATTRS = ['viewBox','d','x','y','width','height','rx','ry','cx','cy','r','x1','y1','x2','y2','points','fill','stroke','stroke-width','transform'];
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
  function menuHref(h){ if (typeof h !== 'string') return null; if (h.charAt(0) === '#') return '/app/' + h; return /^\/(?![\/\\])[\w\-./#?=&%]*$/.test(h) ? h : null; }
  // who is signed in on this device (the Supabase session the course already uses); only its id is read
  function uid(){
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^sb-[\w-]+-auth-token$/.test(k)) { var s = JSON.parse(localStorage.getItem(k) || 'null'); var u = s && (s.user || s.currentSession && s.currentSession.user); if (u && typeof u.id === 'string') return u.id; }
      }
    } catch (e) {}
    return null;
  }
  function menuFor(id){
    try {
      var saved = JSON.parse(localStorage.getItem('l2sMenu') || 'null');
      if (id && saved && saved.u === id && Array.isArray(saved.m) && saved.m.length) return saved.m;
    } catch (e) {}
    return [{ n:t('Home'), h:'#home' }, { n:t('Learning Hub'), h:'/app/learn/' }];
  }
  function portal(){
    if (!root.classList.contains('look2')) return;
    var top = document.querySelector('.cp-top'); if (!top) return;
    if (!document.getElementById('clpSide')) {
      var side = el('nav', 'clp-side'); side.id = 'clpSide'; side.setAttribute('aria-label', t('Portal menu'));
      var head = el('div', 'clp-head'), logo = el('a', 'clp-logo'); logo.href = '/app/#home';
      logo.appendChild(document.createTextNode('AMR')); logo.appendChild(el('em', '', '.')); logo.appendChild(document.createTextNode('PORTAL'));
      var x = el('button', 'clp-x', '×'); x.type = 'button'; x.setAttribute('aria-label', t('Hide menu')); x.title = t('Hide menu');
      x.addEventListener('click', function(){ if (window.matchMedia('(min-width:1280px)').matches && !root.classList.contains('cl-nomenu')) hideMenu(true); else toggle(false); });
      head.appendChild(logo); head.appendChild(x); side.appendChild(head);
      var path = location.pathname.replace(/index\.html$/, '');
      menuFor(uid()).forEach(function(it){
        if (it && typeof it.s === 'string') { side.appendChild(el('p', 'clp-sec', it.s.slice(0, 60))); return; }
        var h = it && menuHref(it.h); if (!h || typeof it.n !== 'string') return;
        var a = el('a', 'clp-mi'); a.href = h; var ic = icon(it.i); if (ic) a.appendChild(ic); a.appendChild(document.createTextNode(it.n.slice(0, 80)));
        if (h === path || (h === '/app/learn/' && path !== '/app/learn/')) { a.classList.add('on'); a.setAttribute('aria-current', h === path ? 'page' : 'true'); }
        side.appendChild(a);
      });
      var shade = el('div', 'clp-shade'); shade.addEventListener('click', function(){ toggle(false); });
      document.body.appendChild(shade); document.body.appendChild(side);
      root.classList.add('clp-on');
      document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && root.classList.contains('clp-open')) toggle(false); });
    }
    var b = top.querySelector('.clp-menu');
    if (!b) {
      b = el('button', 'clp-menu', t('Menu')); b.type = 'button'; b.setAttribute('aria-controls', 'clpSide'); b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function(){
        // on a wide screen Menu brings a hidden menu back to stay
        if (window.matchMedia('(min-width:1280px)').matches && root.classList.contains('cl-nomenu')) { hideMenu(false); return; }
        toggle(!root.classList.contains('clp-open'));
      });
      top.insertBefore(b, top.firstChild);
    } else if (b.textContent !== t('Menu')) b.textContent = t('Menu');
  }
  // ---------- the two left lists can be hidden (remembered on this device; course pages only) ----------
  var SIDE_KEY = 'clSideOff';
  function saved(k){ try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } }
  function keep(k, on){ try { if (on) localStorage.setItem(k, '1'); else localStorage.removeItem(k); } catch (e) {} }
  if (saved(SIDE_KEY)) root.classList.add('cl-noside');
  root.classList.add('cl-nomenu');
  function hideMenu(off){ root.classList.toggle('cl-nomenu', off); toggle(false); }
  function tools(){
    if (!root.classList.contains('look2')) return;
    var top = document.querySelector('.cp-top'); if (!top) return;
    var brand = top.querySelector('.cp-brand'); if (!brand) return;
    var sb = top.querySelector('.cl-sidebtn'), off = root.classList.contains('cl-noside');
    if (!sb) {
      sb = el('button', 'cl-topbtn cl-sidebtn'); sb.type = 'button'; sb.setAttribute('aria-controls', 'cpSide');
      sb.addEventListener('click', function(){ var now = !root.classList.contains('cl-noside'); root.classList.toggle('cl-noside', now); keep(SIDE_KEY, now); soon(); });
      brand.parentNode.insertBefore(sb, brand.nextSibling);
    }
    var words = off ? t('Show outline') : t('Hide outline');
    if (!sb.firstChild) sb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M9.5 4.5v15"/></svg>';
    if (sb.title !== words) { sb.title = words; sb.setAttribute('aria-label', words); }
    sb.hidden = !document.getElementById('cpSide');   // High-Ticket Sales has no outline column
    sb.setAttribute('aria-expanded', off ? 'false' : 'true');
    var all = top.querySelector('.cl-all');
    if (!all) { all = el('a', 'cl-topbtn cl-all'); all.href = '/app/learn/'; brand.parentNode.insertBefore(all, brand); }
    if (!all.firstChild) all.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7M6 9.5V20h4v-5h4v5h4V9.5"/></svg>';
    if (all.title !== t('Learning Hub')) { all.title = t('Learning Hub'); all.setAttribute('aria-label', t('Learning Hub')); }
    var brandAt = top.querySelector('.cp-brand'); if (all.nextSibling !== brandAt) brandAt.parentNode.insertBefore(all, brandAt);
    all.hidden = root.classList.contains('cl-hts');   // High-Ticket Sales keeps its own "All courses" link
    more();
  }
  // a calmer top bar on wide screens: the less used buttons live under one "⋯" button
  var wide = window.matchMedia('(min-width:1025px)'), EXTRA = '.p-apps-wrap, .cp-langs, .cp-view, .p-qadd, button.p-help:not(.p-qadd), .p-bell-wrap', marks = new Map();
  function more(){
    var top = document.querySelector('.cp-top'); if (!top || !root.classList.contains('look2')) return;
    var box = top.querySelector('.cl-more');
    if (!wide.matches) {   // phones and tablets keep their own header: put everything back
      var mb = top.querySelector('.cl-moodbtn'); if (mb) mb.remove();
      if (box) { marks.forEach(function(mark, n){ if (mark.parentNode) mark.parentNode.replaceChild(n, mark); }); marks.clear(); box.remove(); }
      return;
    }
    if (!box) {
      box = el('div', 'cl-more');
      var b = el('button', 'cl-morebtn', '⋯'); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', t('More')); b.title = t('More');
      var panel = el('div', 'cl-morepanel'); panel.hidden = true;
      b.addEventListener('click', function(){ panel.hidden = !panel.hidden; b.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true'); });
      var shut = function(){ panel.hidden = true; b.setAttribute('aria-expanded', 'false'); };
      document.addEventListener('click', function(e){ if (!box.contains(e.target)) shut(); });
      document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !panel.hidden) { shut(); b.focus(); } });
      box.appendChild(b); box.appendChild(panel);
      top.insertBefore(box, top.querySelector('.p-me-wrap'));
    }
    mood(top, box);
    var panel = box.querySelector('.cl-morepanel');
    [].forEach.call(top.querySelectorAll(EXTRA), function(n){
      if (panel.contains(n)) return;
      var mark = document.createComment('cl'); n.parentNode.insertBefore(mark, n); marks.set(n, mark); panel.appendChild(n);
    });
  }
  // Light / Midnight, one small icon next to "⋯". It uses the same saved choice as Display in the portal menu.
  var MOODICON = { sun:'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', moon:'M20 14.5A8.5 8.5 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z' };
  function mood(top, before){
    var b = top.querySelector('.cl-moodbtn'), dark = root.getAttribute('data-mood') === 'midnight';
    if (!b) {
      b = el('button', 'cl-moodbtn'); b.type = 'button';
      b.addEventListener('click', function(){
        var now = root.getAttribute('data-mood') || 'paper', next = 'midnight';
        try {
          if (now === 'midnight') next = localStorage.getItem('l5.lightmood') || 'paper'; else localStorage.setItem('l5.lightmood', now);
          localStorage.setItem('portalMood', next);
        } catch (e) { if (now === 'midnight') next = 'paper'; }
        if (next === 'paper') root.removeAttribute('data-mood'); else root.setAttribute('data-mood', next);
        mood(top, before);
      });
      top.insertBefore(b, before);
    }
    var name = dark ? 'sun' : 'moon', words = dark ? t('Light') : t('Midnight');
    if (b.getAttribute('data-i') !== name) {
      var ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
      g.setAttribute('viewBox', '0 0 24 24'); g.setAttribute('aria-hidden', 'true'); p.setAttribute('d', MOODICON[name]); g.appendChild(p);
      b.textContent = ''; b.appendChild(g); b.setAttribute('data-i', name);
    }
    if (b.title !== words) { b.title = words; b.setAttribute('aria-label', words); }
  }
  function toggle(on){
    root.classList.toggle('clp-open', on);
    var b = document.querySelector('.clp-menu'); if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on) { var f = document.querySelector('#clpSide a'); if (f) f.focus(); }
  }

  function start(){
    new MutationObserver(soon).observe(document.body, { childList:true, subtree:true });
    new MutationObserver(soon).observe(root, { attributes:true, attributeFilter:['lang', 'class'] });
    window.addEventListener('hashchange', soon);
    window.addEventListener('resize', soon);
    window.addEventListener('load', soon); // late stylesheets can pin the footer with no DOM change
    soon();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
