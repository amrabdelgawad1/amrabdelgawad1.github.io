// Atlas everywhere in the portal (Dec 22 2026, checklist: side panel inside every portal page, floating button on the phone
// app, error explainer). Owner only: shows once the portal has signed Amr in as the owner.
// - A round Atlas button sits at the bottom right of every portal page except Atlas itself.
// - On a wide screen it opens Atlas in a side panel next to the page; on a phone it opens Atlas.
// - When the page hits an error, the button turns red and says "Explain error": Atlas opens with the error in the ask box.
//   Nothing is sent by itself; he presses Send.
(function () {
  'use strict';
  if (window.top !== window || window.__atlasFloat) return;   // not inside the side panel's own copy of the portal
  window.__atlasFloat = true;
  const tr = s => (window.AppLang && window.AppLang.AR && document.documentElement.lang === 'ar' && window.AppLang.AR[s]) || s;
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Ask Atlas':'اسأل أطلس', 'Explain error':'اشرح الخطأ', 'Close Atlas':'أغلق أطلس', 'Open Atlas full screen':'افتح أطلس بملء الشاشة' }, L.AR));
  })();
  let lastErr = null, btn = null, panel = null;
  const owner = () => { const me = document.getElementById('me'); return !!(me && me.classList.contains('owner')); };
  const inAtlas = () => /^#assistant\b/.test(location.hash);
  const pageName = () => (document.getElementById('title') && document.getElementById('title').textContent.trim()) || location.hash.slice(1).split('/')[0] || 'portal';
  function note(msg){
    msg = String(msg || '').trim();
    if (!msg || msg === 'Script error.' || /ResizeObserver loop/.test(msg) || inAtlas()) return;
    lastErr = { msg:msg.slice(0, 400), page:pageName(), at:Date.now() }; draw();
  }
  window.addEventListener('error', e => { if (e && e.message && !/^(chrome|moz|safari)-extension:/.test(e.filename || '')) note(e.message); });
  window.addEventListener('unhandledrejection', e => { const r = e && e.reason; note(r && r.message ? r.message : String(r || '')); });
  // error boxes that pages show (role="alert")
  new MutationObserver(list => {
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      const el = n.matches && n.matches('[role="alert"]') ? n : n.querySelector && n.querySelector('[role="alert"]');
      if (el && /error|failed|couldn.t|could not|didn.t work|went wrong/i.test(el.textContent || '')) note(el.textContent);
    }
  }).observe(document.documentElement, { childList:true, subtree:true });

  function handoff(text){
    try { sessionStorage.setItem('atlas-ask', text); } catch (_) {}
    if (inAtlas()) window.dispatchEvent(new Event('atlas-ask')); else location.hash = '#assistant';
  }
  function openPanel(){
    if (panel) { panel.hidden = false; return; }
    panel = document.createElement('div');
    panel.className = 'af-panel';
    panel.innerHTML = '<div class="af-bar"><b>Atlas</b><span><button type="button" class="af-x" data-af="full" title="' + tr('Open Atlas full screen') + '" aria-label="' + tr('Open Atlas full screen') + '">⤢</button><button type="button" class="af-x" data-af="close" aria-label="' + tr('Close Atlas') + '">×</button></span></div><iframe title="Atlas" src="/app/#assistant"></iframe>';
    document.body.appendChild(panel);
    panel.addEventListener('click', e => { const b = e.target.closest('[data-af]'); if (!b) return; panel.hidden = true; if (b.dataset.af === 'full') location.hash = '#assistant'; });
  }
  function click(){
    const wide = window.matchMedia('(min-width:1100px)').matches;
    if (lastErr && Date.now() - lastErr.at < 10 * 60e3) {
      const e = lastErr; lastErr = null; draw();
      return handoff('Explain this error on the ' + e.page + ' page of my portal, in plain words, and tell me what to do about it: ' + e.msg);
    }
    if (wide) return openPanel();
    location.hash = '#assistant';
  }
  function draw(){
    if (!document.body) return;
    if (!btn && owner()) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'af-btn'; btn.addEventListener('click', click);
      document.body.appendChild(btn);
      const st = document.createElement('style');
      st.textContent = '.af-btn{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:900;min-width:52px;height:52px;border-radius:26px;border:0;padding:0 16px;font:600 14px system-ui,sans-serif;color:#07101c;background:linear-gradient(135deg,#5ee7ff,#9b8cff);box-shadow:0 6px 20px rgba(0,0,0,.28);cursor:pointer}' +
        '.af-btn.af-err{background:linear-gradient(135deg,#ff8a7a,#ffb36b)}.af-btn[hidden]{display:none}' +
        '@media (max-width:760px){.af-btn{bottom:calc(76px + env(safe-area-inset-bottom))}}' +
        '.af-panel{position:fixed;top:0;right:0;bottom:0;width:440px;max-width:92vw;z-index:950;background:#07101c;box-shadow:-8px 0 30px rgba(0,0,0,.35);display:flex;flex-direction:column}.af-panel[hidden]{display:none}' +
        '.af-bar{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;color:#e6f1ff;font:600 14px system-ui,sans-serif}.af-x{background:none;border:0;color:#e6f1ff;font-size:20px;cursor:pointer;margin-left:6px}' +
        '.af-panel iframe{flex:1;border:0;width:100%}';
      document.head.appendChild(st);
    }
    if (!btn) return;
    const err = lastErr && Date.now() - lastErr.at < 10 * 60e3;
    btn.hidden = inAtlas() || !owner();
    btn.classList.toggle('af-err', !!err);
    btn.textContent = err ? tr('Explain error') : 'A';
    btn.title = err ? lastErr.msg : tr('Ask Atlas');
    btn.setAttribute('aria-label', err ? tr('Explain error') : tr('Ask Atlas'));
  }
  window.addEventListener('hashchange', () => { if (panel && inAtlas()) panel.hidden = true; draw(); });
  let tries = 0; const t = setInterval(() => { draw(); if (btn || ++tries > 60) clearInterval(t); }, 2000);
  if (document.readyState !== 'loading') draw(); else document.addEventListener('DOMContentLoaded', draw);
})();
