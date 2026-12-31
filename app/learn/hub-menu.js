// The menus at the top of the Learning Hub: Study, My learning, Learners and Course tools. A list opens when the mouse
// is on its name (a tap on phones) and floats over the page. The pages come from the copy of the menu the portal saves
// for the signed-in person (app/learn-tools.js, this device only), so each person sees only what they can open.
(function(){
  'use strict';
  const NAMES = [['study', 'Study'], ['mine', 'My learning'], ['people', 'Learners'], ['tools', 'Course tools']];
  const STAFF = ['people', 'tools'];          // hidden while "View as learner" is ticked
  const NS = 'http://www.w3.org/2000/svg';
  const SHAPES = { svg:1, g:1, path:1, rect:1, circle:1, ellipse:1, line:1, polyline:1, polygon:1 };
  const ATTRS = ['viewBox','d','x','y','width','height','rx','ry','cx','cy','r','x1','y1','x2','y2','points'];
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  // rebuild an icon from its shapes only (no scripts, links or styles from storage)
  function icon(src){
    if (!src || typeof src !== 'string' || src.length > 4000) return null;
    const top = new DOMParser().parseFromString(src, 'image/svg+xml').documentElement;
    if (!top || top.nodeName !== 'svg') return null;
    const copy = n => {
      if (!SHAPES[n.nodeName]) return null;
      const o = document.createElementNS(NS, n.nodeName);
      ATTRS.forEach(a => { const v = n.getAttribute(a); if (v != null && /^[\w\s.,#%()\-]*$/.test(v)) o.setAttribute(a, v); });
      [...n.children].forEach(c => { const k = copy(c); if (k) o.appendChild(k); });
      return o;
    };
    const s = copy(top); s.setAttribute('aria-hidden', 'true'); return s;
  }
  const href = h => typeof h !== 'string' ? null : h.charAt(0) === '#' ? '/app/' + h : /^\/(?![\/\\])[\w\-./#?=&%]*$/.test(h) ? h : null;

  const items = (menu, id) => (Array.isArray(menu[id]) ? menu[id] : []).filter(x => x && href(x.h));
  function link(x){
    const a = el('a'); a.href = href(x.h);
    const i = icon(x.i); if (i) a.appendChild(i);
    a.appendChild(el('span', '', String(x.n)));
    if (x.c) a.appendChild(el('b', '', String(x.c)));
    return a;
  }
  // the saved menu, only if it belongs to the person signed in
  function saved(uid){
    let s = null; try { s = JSON.parse(localStorage.getItem('ltMenu') || 'null'); } catch (e) {}
    return s && s.m && (window.HUB_TEST || (uid && s.u === uid)) ? s.m : null;
  }
  // names with drop-down lists. o: head (the bar), place(nav), current (path of this page), courses (is this the hub)
  function build(menu, o){
    const head = o.head, stopAll = new AbortController(), sig = { signal: stopAll.signal };
    const on = (t, type, fn, capture) => t.addEventListener(type, fn, { signal: stopAll.signal, capture: !!capture });
    const nav = el('nav', o.single ? 'hm hm-one' : 'hm'); nav.setAttribute('aria-label', 'Learning pages');
    if (!o.single) {
      const home = el('a', 'hm-t hm-home' + (o.courses ? ' hm-here' : ''), 'Courses'); home.href = '/app/learn/';
      if (o.courses) home.setAttribute('aria-current', 'page');
      nav.appendChild(home);
    }
    const panels = [];
    let open = null, inT = 0, outT = 0;
    const stop = () => { clearTimeout(inT); clearTimeout(outT); };
    function shut(){ stop(); if (!open) return; open.panel.hidden = true; open.btn.setAttribute('aria-expanded', 'false'); open = null; }
    function show(m){
      stop(); if (open === m) return; shut(); open = m;
      const p = m.panel; p.hidden = false; m.btn.setAttribute('aria-expanded', 'true');
      const b = m.btn.getBoundingClientRect(), top = Math.round(Math.max(head.getBoundingClientRect().bottom, b.bottom) - 2);
      const vh = window.visualViewport ? visualViewport.height : innerHeight;
      p.style.top = top + 'px'; p.style.maxHeight = Math.max(160, Math.min(innerHeight, vh) - top - 12) + 'px';
      const w = p.offsetWidth, rtl = document.documentElement.dir === 'rtl';
      p.style.left = Math.round(Math.max(12, Math.min(rtl ? b.right - w + 16 : b.left - 16, document.documentElement.clientWidth - w - 12))) + 'px';
    }
    const later = () => { stop(); outT = setTimeout(shut, 260); };
    function add(btn, panel){
      btn.type = 'button'; btn.setAttribute('aria-expanded', 'false'); panel.hidden = true;
      const m = { btn, panel }; panels.push(m);
      // mouse: a short wait, so passing over a name does not flash its list
      on(btn, 'pointerenter', e => { if (e.pointerType !== 'mouse') return; stop(); if (open) show(m); else inT = setTimeout(() => show(m), 110); });
      on(btn, 'pointerleave', e => { if (e.pointerType === 'mouse') later(); });
      on(panel, 'pointerenter', stop);
      on(panel, 'pointerleave', e => { if (e.pointerType === 'mouse') later(); });
      // tap and keyboard: press to open or close (a mouse press on an open list leaves it open)
      on(btn, 'click', e => { if (open === m && e.pointerType !== 'mouse') shut(); else show(m); });
      nav.appendChild(btn); document.body.appendChild(panel);
      on(btn, 'keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); show(m); const a = panel.querySelector('a'); if (a) a.focus(); } });
      on(panel, 'keydown', e => {
        const list = [...panel.querySelectorAll('a')], i = list.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus(); }
        if (e.key === 'Tab') { e.preventDefault(); shut(); btn.focus(); }
      });
      on(panel, 'click', e => { if (e.target.closest('a')) { if (o.pick) o.pick(); shut(); } });
    }
    if (o.single) {
      // one small icon that opens everything, for course headers
      const btn = el('button', 'hm-ico'); btn.setAttribute('aria-label', 'Learning pages'); btn.title = 'Learning pages';
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>';
      const panel = el('div', 'hm-p hm-all');
      const home = el('a', '', 'Courses'); home.href = '/app/learn/'; panel.appendChild(home);
      NAMES.forEach(([id, label]) => { const list = items(menu, id); if (!list.length) return; panel.appendChild(el('h3', '', label)); list.forEach(x => panel.appendChild(link(x))); });
      if (panel.children.length > 1) add(btn, panel);
    } else NAMES.forEach(([id, label]) => {
      const list = items(menu, id); if (!list.length) return;
      const here = !!o.current && list.some(x => href(x.h) === o.current);
      const btn = el('button', 'hm-t' + (here ? ' hm-here' : ''), label); btn.dataset.g = id;
      const panel = el('div', 'hm-p' + (list.length > 20 ? ' hm-3' : list.length > 6 ? ' hm-2' : '')); panel.dataset.g = id;
      list.forEach(x => { const a = link(x); if (href(x.h) === o.current) a.setAttribute('aria-current', 'page'); panel.appendChild(a); });
      add(btn, panel);
    });
    if (!panels.length) return null;
    o.place(nav);
    on(document, 'keydown', e => { if (e.key === 'Escape' && open) { const b = open.btn; shut(); b.focus(); } });
    on(document, 'pointerdown', e => { if (open && !open.panel.contains(e.target) && !open.btn.contains(e.target)) shut(); });
    on(window, 'resize', shut);
    on(window, 'hashchange', shut);
    on(window, 'scroll', e => { if (open && !open.panel.contains(e.target)) shut(); }, true);
    on(nav, 'scroll', shut);
    return { nav, shut, groups: panels, destroy: () => { shut(); stopAll.abort(); nav.remove(); panels.forEach(m => m.panel.remove()); } };
  }
  window.LtMenu = { build, saved };

  // on the hub: wait until it knows who is signed in (it draws the cards then)
  const main = document.getElementById('lhMain'); if (!main) return;
  try { sessionStorage.removeItem('ltBack'); } catch (e) {}       // back at the hub: no lesson to return to
  let done = false;
  function go(){
    if (done || !main.querySelector('a, button, h2')) return;
    const H = window.LearnHub, head = document.querySelector('.cp-top'), brand = head && head.querySelector('.cp-brand'); if (!H || !brand) return;
    const menu = saved(H.uid); if (!menu) return;
    done = true; obs.disconnect();
    const bar = build(menu, { head, courses: true, place: nav => { brand.after(nav); head.classList.add('has-hm'); } }); if (!bar) return;
    const as = document.getElementById('lhAsLearner');
    if (as) {
      const apply = () => { bar.shut(); bar.groups.forEach(m => { if (STAFF.includes(m.btn.dataset.g)) m.btn.hidden = as.checked; }); };
      as.addEventListener('change', apply); apply();
    }
  }
  const obs = new MutationObserver(go); obs.observe(main, { childList:true, subtree:true }); go();
})();
