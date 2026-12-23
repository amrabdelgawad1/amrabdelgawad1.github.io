// Lane 6 batch 9 (Dec 22 2026), Automation (Amr only). Read only, no database changes.
//   #status            adds an automation health score and what is failing
//   #automations/log   adds rule errors with their reason, and how often each rule ran with the time it likely saved
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty, table, tr } = PX;
  const db = () => PX.T().db;
  const q = p => safe(p);
  const when = d => new Date(d).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZone:'Africa/Cairo' });
  const row = main => '<div class="p-row l6-row"><span class="l6-grow">' + main + '</span></div>';
  // Rough minutes each step would take by hand
  const MINUTES = { alert:1, task:3, note:1, tag:1, move:2, draft:5 };

  async function health(box){
    const r = await q(db().rpc('automation_jobs_list'));
    if (!box.isConnected) return;
    if (r.error) { box.innerHTML = '<p class="p-card p-empty">The automation health score could not load.</p>'; return; }
    const on = (Array.isArray(r.data) ? r.data : []).filter(j => j.on && j.last_status);
    const bad = on.filter(j => /^fail/i.test(j.last_status) || Number(j.fails_7d) > 0), value = on.length ? Math.round((on.length - bad.length) / on.length * 100) : null;
    box.innerHTML = card('Automation health', value == null ? '' : '<span class="p-pill ' + (value >= 95 ? 'is-ok' : value >= 80 ? 'is-plain' : 'is-no') + '">' + value + ' / 100</span>',
      (bad.length ? bad.slice(0, 20).map(j => row('<b>' + esc(j.name) + '</b><br><small><span>Failures in 7 days:</span> ' + (Number(j.fails_7d) || 1) + '</small>')).join('') : on.length ? '<p>Nothing failed in the last 7 days.</p>' : empty('No runs to measure yet.')) +
      '<p class="p-hint">The score is the share of automations that are on, have run, and had no failure in the last 7 days.</p><p><a href="#autojobs">All automations</a></p>');
  }

  async function rules(box){
    const [r, x] = await Promise.all([q(db().from('automation_rules').select('id,name,actions,runs,last_run_at,is_on').order('id')),
      q(db().from('automation_runs').select('id,rule_id,at,outcome,event_label,steps,test').eq('outcome', 'error').order('at', { ascending:false }).limit(20))]);
    if (!box.isConnected) return;
    if (r.error || x.error) { box.innerHTML = '<p class="p-card p-empty">Rule errors and counts could not load.</p>'; return; }
    const list = r.data || [], names = {}; list.forEach(z => { names[z.id] = z.name; });
    const saved = z => (Number(z.runs) || 0) * (z.actions || []).reduce((a, s) => a + (MINUTES[s.type] || 1), 0);
    const total = list.reduce((a, z) => a + saved(z), 0);
    const errors = (x.data || []).map(e => row('<b>' + esc(names[e.rule_id] || 'A removed rule') + '</b> <small>' + esc(when(e.at)) + '</small><br>' + (e.steps || []).filter(s => !s.ok).map(s => '<span>' + esc(s.text) + '</span>').join('<br>') + (e.event_label ? '<br><small>' + esc(e.event_label) + '</small>' : ''))).join('');
    box.innerHTML = (errors ? card('Rule errors', '<span class="p-pill is-no">' + x.data.length + '</span>', errors) : card('Rule errors', '', empty('No rule has failed.'))) +
      card('How often each rule ran', '<span><span>About</span> ' + (total >= 60 ? (Math.round(total / 6) / 10) + '</span> <span>hours saved' : total + '</span> <span>minutes saved') + '</span>',
        (list.length ? table(['Rule', 'Runs', 'Minutes saved'], list.slice().sort((a, b) => (b.runs || 0) - (a.runs || 0)).map(z => tr(['<b>' + esc(z.name) + '</b>', String(z.runs || 0), String(saved(z))]))) : empty('No rules yet.')) +
        '<p class="p-hint">The time is an estimate: 1 minute for an alert, note or tag, 2 to move a card, 3 for a task and 5 for a draft.</p>');
  }

  function place(){
    if (!isOwner()) return;
    const view = document.querySelector('#pView:not([hidden]) #pViewBody'); if (!view || view.querySelector('.p-loading, .px-loading')) return;
    if (location.hash === '#status') {
      const wrap = view.querySelector('.p-wrap');
      if (!wrap || !wrap.children.length || wrap.querySelector('.l6-health')) return;
      const box = document.createElement('div'); box.className = 'l6-health'; wrap.appendChild(box); health(box);
    } else if (location.hash === '#automations/log') {
      const main = view.querySelector('#r38Body');
      if (!main || main.parentNode.querySelector('.l6-rules')) return;
      const box = document.createElement('div'); box.className = 'l6-rules'; main.parentNode.insertBefore(box, main); rules(box);
    }
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 500); }).observe(document.body, { childList:true, subtree:true });
})();
