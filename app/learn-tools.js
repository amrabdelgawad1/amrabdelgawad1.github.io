// The menu's Learning section holds only Learning Hub. The other Learning pages are opened from the menus at the top of
// the Learning Hub (app/learn/hub-menu.js). Their links stay in the drawer, hidden by class, so search, breadcrumbs and
// permissions work as before. A copy of the ones this person can open is kept on this device for the hub to draw.
(function(){
  'use strict';
  const GROUPS = [['', 'study'], ['learn-me', 'mine'], ['learn-people', 'people'], ['learn-courses', 'tools']];
  const drawer = () => document.getElementById('drawer');
  function read(){
    const d = drawer(), head = d && d.querySelector('p.sec[data-nav="learning"]'), out = {};
    let grp = '';
    for (let n = head && head.nextElementSibling; n && !n.matches('.sec, .bottom'); n = n.nextElementSibling) {
      if (n.matches('.grp')) grp = n.dataset.grp || '';
      const list = n.matches('a.mi') ? [n] : [...n.querySelectorAll('a.mi')];
      list.filter(a => a.getAttribute('href') !== '/app/learn/').forEach(a => {
        // the menu lists a few learner pages (final exam, survey...) among the course tools: they belong under Study
        const g = grp === 'learn-courses' && a.dataset.sec === 'hub' ? '' : grp;
        (out[g] = out[g] || []).push(a);
      });
    }
    return { head, out };
  }
  // Only writes when something changes, so the observer below does not loop
  const flag = (el, c, on) => { if (el.classList.contains(c) !== on) el.classList.toggle(c, on); };
  const text = a => { const c = a.cloneNode(true); c.querySelectorAll('svg, .cnt, .nav-star, button').forEach(x => x.remove()); return c.textContent.trim(); };
  function save(out){
    const u = window.TalentsApp && window.TalentsApp.user; if (!u || !u.id) return;
    const menu = {};
    // hidden means not open to this person; a closed drawer does not count
    const can = a => { for (let n = a; n && n.id !== 'drawer'; n = n.parentElement) if (n.hidden) return false; return true; };
    GROUPS.forEach(([key, id]) => {
      menu[id] = (out[key] || []).filter(can).map(a => {
        const icon = a.querySelector('svg.i'), due = a.querySelector('.cnt:not([hidden])');
        return { n: text(a), h: a.getAttribute('href'), i: icon ? icon.outerHTML : '', c: due ? due.textContent.trim() : '' };
      });
    });
    const s = JSON.stringify({ u: u.id, m: menu });
    try { if (localStorage.getItem('ltMenu') !== s) localStorage.setItem('ltMenu', s); } catch (e) {}
  }
  function tuck(){
    const { head, out } = read(); if (!head) return;
    const all = Object.values(out).flat();
    all.forEach(a => flag(a, 'lt-in', true));
    for (let n = head.nextElementSibling; n && !n.matches('.sec, .bottom'); n = n.nextElementSibling) if (n.matches('.grp')) flag(n, 'lt-in', true);
    // Learning Hub stays lit while one of the tucked pages is open
    const hub = drawer().querySelector('a.mi[href="/app/learn/"]'), page = location.hash.split('/')[0];
    if (hub) flag(hub, 'on', all.some(a => a.getAttribute('href') === page));
    save(out);
  }
  function start(){
    const d = drawer(); if (!d) return;
    new MutationObserver(tuck).observe(d, { subtree:true, childList:true, attributes:true, attributeFilter:['class', 'hidden'] });
    window.addEventListener('hashchange', () => setTimeout(tuck, 0));
    document.addEventListener('talents-signed-in', () => setTimeout(tuck, 0));
    tuck();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
