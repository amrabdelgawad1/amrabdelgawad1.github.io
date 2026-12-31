// Course pages: one small icon in the header that opens the Learning Hub's pages (app/learn/hub-menu.js), from the copy
// of the menu the portal saves for the signed-in person. A page opened from it offers "Back to your lesson".
(function(){
  'use strict';
  if (document.getElementById('lhMain')) return;
  const uid = () => { try { return JSON.parse(localStorage.getItem('sb-vepqjjophogryvbkfgcu-auth-token') || 'null').user.id; } catch (e) { return null; } };
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/app/learn/hub-menu.css?v=2'; document.head.appendChild(css);
  const js = document.createElement('script'); js.src = '/app/learn/hub-menu.js?v=2';
  js.onload = () => {
    let menu = null, t = 0;
    function place(){
      const head = document.querySelector('header.cp-top'); if (!head || !window.LtMenu || head.querySelector('.hm')) return;
      const data = window.LtMenu.saved(uid()); if (!data) return;
      if (menu) menu.destroy();                                    // the course rebuilt its header
      menu = window.LtMenu.build(data, { head, single: true,
        place: nav => { const next = head.querySelector(':scope > .cp-back, :scope > .p-bell-wrap, :scope > .p-me'); if (next) next.before(nav); else head.appendChild(nav); },
        pick: () => { try { sessionStorage.setItem('ltBack', JSON.stringify(location.pathname + location.search + location.hash)); } catch (e) {} } });
    }
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(place, 150); }).observe(document.body, { childList:true, subtree:true });
    place();
  };
  document.head.appendChild(js);
})();
