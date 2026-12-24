// Client portal (lane 6 batch 18): today's taps as they happen, only for a client Amr switched this on for.
// client_live_today() takes the company from the signed-in login and returns counts for that company's picked reps.
(function(){
  'use strict';
  const app = document.getElementById('cApp'), cfg = window.TRACKER_CONFIG || {};
  if (!app || !window.supabase || !cfg.supabaseUrl) return;
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const n = v => (Number(v) || 0).toLocaleString('en-US');
  let started = false, pane = null;

  const draw = reps => {
    pane.innerHTML = '<p class="muted">Counted as reps tap during the day, so final numbers can differ. Updated <span data-no-ar>' + esc(new Date().toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit', hour12:true })) + '</span></p>' +
      (reps.length ? reps.map(r => '<article class="inv"><div class="inv-head"><b data-no-ar>' + esc(r.rep) + '</b>' + (r.working ? '<span class="pill ok">Working now</span>' : '') + '</div><dl>' +
        [['Dials', r.dials], ['Conversations', r.conversations], ['Appointments', r.appointments], ['Offers', r.offers]].map(x => '<div><dt>' + x[0] + '</dt><dd>' + n(x[1]) + '</dd></div>').join('') + '</dl></article>').join('') : '<p class="empty">No reps to show yet.</p>');
  };
  async function refresh(){
    const r = await db.rpc('client_live_today');
    if (r.error || !r.data || !r.data.on) { pane.innerHTML = '<p class="empty">Couldn’t load this. Please refresh.</p>'; return; }
    draw(r.data.reps || []);
  }
  async function build(){
    if (started || app.hidden) return; started = true;
    const r = await db.rpc('client_live_today');
    if (r.error || !r.data || !r.data.on) return;
    const nav = app.querySelector('.tabs'), foot = app.querySelector('.foot');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.dataset.live = '1'; b.textContent = 'Today'; nav.appendChild(b);
    pane = document.createElement('section'); pane.dataset.pane = 'today'; pane.hidden = true; app.insertBefore(pane, foot);
    nav.addEventListener('click', e => {
      const t = e.target.closest('.tab'); if (!t || !t.dataset.live) return;
      nav.querySelectorAll('.tab').forEach(x => x.setAttribute('aria-selected', String(x === t)));
      app.querySelectorAll('[data-pane]').forEach(p => p.hidden = p !== pane);
      refresh();
    });
    setInterval(() => { if (!pane.hidden && document.visibilityState === 'visible') refresh(); }, 60000);
  }
  new MutationObserver(build).observe(app, { attributes:true, attributeFilter:['hidden'] });
  build();
})();
