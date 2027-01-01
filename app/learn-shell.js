// The pages that moved into the Learning Hub (app/learn-tools.js) are shown the hub's way: the hub's top bar with its
// menus, no sidebar, a centred column (learn-shell.css). The Menu button brings the portal sidebar back.
(function(){
  'use strict';
  const root = document.documentElement;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  let bar = null, menu = null, drawn = '';
  const lesson = () => { try { const h = JSON.parse(sessionStorage.getItem('ltBack') || 'null'); return typeof h === 'string' && /^\/(?![\/\\])/.test(h) ? h : null; } catch (e) { return null; } };
  function isTool(page){
    const d = document.getElementById('drawer');
    return !!d && [...d.querySelectorAll('a.mi.lt-in')].some(a => a.getAttribute('href') === page);
  }
  function off(){
    if (menu) { menu.destroy(); menu = null; }
    if (bar) { bar.remove(); bar = null; }
    drawn = '';
    // only when set: removing a missing class still counts as a change to <html> and set off its watcher again, ~30 times a second
    if (root.classList.contains('lt-page') || root.classList.contains('lt-side')) root.classList.remove('lt-page', 'lt-side');
  }
  function draw(){
    const page = location.hash.split('/')[0], head = document.querySelector('#vApp > .app-bar');
    const u = window.TalentsApp && window.TalentsApp.user;
    if (!head || !u || !root.classList.contains('look2') || !window.LtMenu || !isTool(page)) return off();
    const data = window.LtMenu.saved(u.id); if (!data) return off();
    const back = lesson(), key = page + '|' + back + '|' + JSON.stringify(data);
    if (key === drawn && bar && bar.isConnected) return;
    const side = root.classList.contains('lt-side') && drawn.split('|')[0] === page;
    off(); drawn = key;
    bar = el('div', 'lt-bar');
    const burger = el('button', 'lt-menu'); burger.type = 'button'; burger.setAttribute('aria-label', 'Show the portal menu'); burger.title = 'Portal menu';
    burger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    burger.addEventListener('click', () => root.classList.toggle('lt-side'));
    const brand = el('a', 'lt-brand'); brand.href = '/app/learn/';
    const mark = el('i', '', 'L'); mark.setAttribute('aria-hidden', 'true'); brand.append(mark, el('span', '', 'Learning Hub'));
    bar.append(burger, brand); head.prepend(bar);
    menu = window.LtMenu.build(data, { head, current: '/app/' + page, place: nav => bar.appendChild(nav) });
    if (back) { const a = el('a', 'lt-back', 'Back to your lesson'); a.href = back; bar.appendChild(a); }
    root.classList.add('lt-page'); root.classList.toggle('lt-side', side);
  }
  let t = 0;
  const later = () => { clearTimeout(t); t = setTimeout(draw, 30); };
  function start(){
    const d = document.getElementById('drawer'), title = document.getElementById('title');
    window.addEventListener('hashchange', later);
    document.addEventListener('talents-signed-in', later);
    if (d) new MutationObserver(later).observe(d, { subtree:true, childList:true, attributes:true, attributeFilter:['class', 'hidden'] });
    if (title) new MutationObserver(later).observe(title, { childList:true, characterData:true, subtree:true });
    new MutationObserver(later).observe(root, { attributes:true, attributeFilter:['class'] });
    draw();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
