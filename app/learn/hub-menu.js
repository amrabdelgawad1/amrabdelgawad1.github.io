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

  function build(menu){
    const head = document.querySelector('.cp-top'), brand = head && head.querySelector('.cp-brand'); if (!brand) return;
    const nav = el('nav', 'hm'); nav.setAttribute('aria-label', 'Learning pages');
    const home = el('a', 'hm-t hm-home', 'Courses'); home.href = '/app/learn/'; home.setAttribute('aria-current', 'page'); nav.appendChild(home);
    const panels = [];
    let open = null, inT = 0, outT = 0;
    const stop = () => { clearTimeout(inT); clearTimeout(outT); };
    function shut(){ stop(); if (!open) return; open.panel.hidden = true; open.btn.setAttribute('aria-expanded', 'false'); open = null; }
    function show(m){
      stop(); if (open === m) return; shut(); open = m;
      const p = m.panel; p.hidden = false; m.btn.setAttribute('aria-expanded', 'true');
      const b = m.btn.getBoundingClientRect(), top = Math.round(Math.max(head.getBoundingClientRect().bottom, b.bottom) - 2);
      p.style.top = top + 'px'; const vh = window.visualViewport ? visualViewport.height : innerHeight;
      p.style.maxHeight = Math.max(160, Math.min(innerHeight, vh) - top - 12) + 'px';
      const w = p.offsetWidth, rtl = document.documentElement.dir === 'rtl';
      p.style.left = Math.round(Math.max(12, Math.min(rtl ? b.right - w + 16 : b.left - 16, document.documentElement.clientWidth - w - 12))) + 'px';
    }
    const later = () => { stop(); outT = setTimeout(shut, 260); };
    NAMES.forEach(([id, label]) => {
      const items = (Array.isArray(menu[id]) ? menu[id] : []).filter(x => x && href(x.h));
      if (!items.length) return;
      const btn = el('button', 'hm-t', label); btn.type = 'button'; btn.setAttribute('aria-expanded', 'false'); btn.dataset.g = id;
      const panel = el('div', 'hm-p' + (items.length > 20 ? ' hm-3' : items.length > 6 ? ' hm-2' : '')); panel.hidden = true; panel.dataset.g = id;
      items.forEach(x => {
        const a = el('a'); a.href = href(x.h);
        const i = icon(x.i); if (i) a.appendChild(i);
        a.appendChild(el('span', '', String(x.n)));
        if (x.c) a.appendChild(el('b', '', String(x.c)));
        panel.appendChild(a);
      });
      const m = { btn, panel }; panels.push(m);
      // mouse: a short wait, so passing over a name does not flash its list
      btn.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; stop(); if (open) show(m); else inT = setTimeout(() => show(m), 110); });
      btn.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later(); });
      panel.addEventListener('pointerenter', stop);
      panel.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later(); });
      // tap and keyboard: press to open or close (a mouse press on an open list leaves it open)
      btn.addEventListener('click', e => { if (open === m && (e.pointerType !== 'mouse')) shut(); else show(m); });
      nav.appendChild(btn); document.body.appendChild(panel);
      // keyboard order: Tab moves from the name into its list
      btn.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); show(m); const a = panel.querySelector('a'); if (a) a.focus(); } });
      panel.addEventListener('keydown', e => {
        const list = [...panel.querySelectorAll('a')], i = list.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus(); }
        if (e.key === 'Tab') { e.preventDefault(); shut(); btn.focus(); }
      });
    });
    if (!panels.length) return;
    brand.after(nav); head.classList.add('has-hm');
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { const b = open.btn; shut(); b.focus(); } });
    document.addEventListener('pointerdown', e => { if (open && !open.panel.contains(e.target) && !open.btn.contains(e.target)) shut(); });
    addEventListener('resize', shut);
    addEventListener('scroll', e => { if (open && !open.panel.contains(e.target)) shut(); }, true);
    nav.addEventListener('scroll', shut);
    const as = document.getElementById('lhAsLearner');
    if (as) {
      const apply = () => { shut(); panels.forEach(m => { if (STAFF.includes(m.btn.dataset.g)) m.btn.hidden = as.checked; }); };
      as.addEventListener('change', apply); apply();
    }
  }

  // wait for the hub to know who is signed in (it draws the cards then)
  const main = document.getElementById('lhMain'); if (!main) return;
  let done = false;
  function go(){
    if (done || !main.querySelector('a, button, h2')) return;
    const H = window.LearnHub; if (!H) return;
    let saved = null; try { saved = JSON.parse(localStorage.getItem('ltMenu') || 'null'); } catch (e) {}
    if (!saved || !saved.m || (!window.HUB_TEST && (!H.uid || saved.u !== H.uid))) return;
    done = true; obs.disconnect(); build(saved.m);
  }
  const obs = new MutationObserver(go); obs.observe(main, { childList:true, subtree:true }); go();
})();
