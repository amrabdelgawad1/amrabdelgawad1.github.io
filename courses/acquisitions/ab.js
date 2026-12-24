// A/B test on this page (batch 1, Dec 2026). Nothing happens unless Amr started a test on #sales. Version A is the page as
// written; version B swaps the headline and adds a line under the price. The pick is random and stays in this browser.
// Only daily totals are counted (page_ab_hit): one view and at most one Buy click per browser. Signed-in visitors are not counted.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  if (!cfg.supabaseUrl) return;
  const H = { 'Content-Type':'application/json', apikey:cfg.supabaseKey, Authorization:'Bearer ' + cfg.supabaseKey };
  const rpc = (name, body) => fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:H, body:JSON.stringify(body), keepalive:true });
  (async () => {
    const r = await rpc('page_ab_live', { p_page:'acquisitions' });
    const t = r.ok ? await r.json() : null;
    if (!t || !t.id) return;
    let s = {}, signedIn = false;
    try {
      s = JSON.parse(localStorage.getItem('abSales') || '{}');
      signedIn = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k));
      if (s.id !== t.id) s = { id:t.id, v:Math.random() < 0.5 ? 'a' : 'b' };
    } catch(e) { return; }   // no storage, no test: the pick could not stick
    const keep = () => { try { localStorage.setItem('abSales', JSON.stringify(s)); } catch(e) {} };
    if (s.v === 'b') {
      const h = document.querySelector('h1'), sub = document.getElementById('cPriceSub');
      if (h && t.headline_b) h.textContent = t.headline_b;
      if (sub && t.note_b) { const p = document.createElement('p'); p.className = 'price-sub'; p.dir = 'auto'; p.textContent = t.note_b; sub.after(p); }
    }
    const hit = click => { if (!signedIn) rpc('page_ab_hit', { p_test:t.id, p_variant:s.v, p_click:click }).catch(() => {}); };
    if (!s.seen) { s.seen = 1; hit(false); }
    keep();
    const go = document.getElementById('cGo'), agree = document.getElementById('cAgree');
    // A Buy click counts when the terms box is ticked, which is when checkout actually opens
    if (go) go.addEventListener('click', () => { if (s.bought || (agree && !agree.checked)) return; s.bought = 1; keep(); hit(true); }, true);
  })().catch(() => {});
})();
