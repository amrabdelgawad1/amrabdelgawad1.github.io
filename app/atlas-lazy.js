// Atlas loads only when it's needed (Dec 23 2026, checklist 423: Atlas opens faster on the phone).
// The Atlas scripts in index.html are marked type="atlas/lazy", so the browser keeps them but doesn't run them when the
// portal opens. This file runs them, in the same order, the first time any of these happens:
//   - the Atlas page (#assistant) opens, or the Atlas button or "Ask Atlas" sends him there;
//   - the portal has been open and quiet for a few seconds on the owner's account (so Atlas is ready before he taps it).
// Until then the portal's other pages don't carry Atlas's code. New Atlas plugin tags in index.html must be
// type="atlas/lazy" too (smoke check 12 says so), and go before this file.
(function () {
  'use strict';
  if (window.__atlasLazy) return; window.__atlasLazy = true;
  const V = window.PortalViews = window.PortalViews || {};
  let loading = null;
  const tr = t => (document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR && window.AppLang.AR[t]) || t;
  function load(){
    if (loading) return loading;
    loading = new Promise(resolve => {
      const tags = [...document.querySelectorAll('script[type="atlas/lazy"]')];
      if (!tags.length) return resolve();
      let left = tags.length;
      const done = () => { if (--left === 0) resolve(); };
      for (const t of tags) {
        const s = document.createElement('script');
        s.src = t.getAttribute('src'); s.async = false;   // keeps the order of index.html
        s.onload = done; s.onerror = done;
        document.body.appendChild(s);
      }
    });
    return loading;
  }
  window.AtlasLazy = { load };
  const stub = { title:'Assistant', sec:'owner', async open(el, ok){
    if (el) el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">' + tr('Opening Atlas…') + '</p></div>';
    await load();
    const real = window.PortalViews.assistant;
    if (!real || real === stub) { if (el) el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">' + tr('Atlas couldn’t load. Check your connection and try again.') + '</p></div>'; return; }
    return real.open(el, ok);
  } };
  if (!V.assistant) V.assistant = stub;
  // ready ahead of time on the owner's account, once the portal is quiet
  const owner = () => { const me = document.getElementById('me'); return !!(me && me.classList.contains('owner')); };
  let tries = 0;
  const warm = () => {
    if (loading) return;
    if (owner()) { (window.requestIdleCallback || (f => setTimeout(f, 1)))(() => load(), { timeout:4000 }); return; }
    if (++tries < 10) setTimeout(warm, 3000);
  };
  window.addEventListener('load', () => setTimeout(warm, 3000));
  if (/^#assistant\b/.test(location.hash)) load();
})();
