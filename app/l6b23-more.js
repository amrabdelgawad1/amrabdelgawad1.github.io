// Lane 6 batch 23: #automations (Amr only). A rule can wait some days before it runs; see and cancel what is waiting.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, empty } = PX;
  const db = () => PX.T().db;
  const when = d => new Date(d).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZone:'Africa/Cairo' });
  const again = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

  async function draw(box){
    const [r, l, w] = await Promise.all([
      safe(db().from('automation_rules').select('id,name').order('id')),
      safe(db().from('automation_rule_limits').select('rule_id,wait_days')),
      safe(db().from('automation_delayed').select('id,rule_id,event_label,due_at').is('done_at', null).order('due_at').limit(100))]);
    if (!box.isConnected) return;
    if (r.error || l.error || w.error) { box.innerHTML = '<p class="p-card p-empty">Waiting times could not load. Open the page again.</p>'; return; }
    const lim = {}, name = {}; (l.data || []).forEach(x => { lim[x.rule_id] = x; });
    const rows = (r.data || []).map(x => { name[x.id] = x.name;
      return '<label class="l6b23-row"><span>' + esc(x.name) + '</span><input type="number" min="0" max="60" data-l6b23days="' + x.id + '" value="' + esc((lim[x.id] && lim[x.id].wait_days) || 0) + '"></label>'; }).join('');
    const wait = (w.data || []).map(a => '<div class="l6b23-row"><span><b>' + esc(name[a.rule_id] || 'A removed rule') + '</b><br>' + esc(a.event_label || '') + '<br><small>' + esc(when(a.due_at)) + '</small></span>' +
      '<button type="button" class="p-btn is-ghost" data-l6b23="' + a.id + '">Cancel</button></div>').join('');
    box.innerHTML = '<details class="p-card"><summary><b>Wait before running</b> <span class="p-pill is-plain">' + (w.data || []).length + '</span></summary>' +
      '<p class="p-hint">Days to wait after the event, 0 to run at once. When the time comes the conditions are checked again. A rule you switched off yourself drops what was waiting.</p>' +
      (rows || empty('No rules yet.')) + (wait ? '<h3>Waiting to run</h3>' + wait : '') + '<p class="p-hint" role="status"></p></details>';
    const say = t => { const p = box.querySelector('[role=status]'); if (p) p.textContent = t; };
    box.onclick = async e => {
      const b = e.target.closest('[data-l6b23]'); if (!b) return;
      b.disabled = true;
      const x = await safe(db().from('automation_delayed').update({ done_at:new Date().toISOString(), result:'cancelled' }).eq('id', +b.dataset.l6b23));
      if (x.error) { b.disabled = false; return say('Couldn’t save it. Try again.'); }
      again();
    };
    box.onchange = async e => {
      const c = e.target.closest('[data-l6b23days]'); if (!c) return;
      const id = +c.dataset.l6b23days, n = Math.min(60, Math.max(0, Math.round(+c.value || 0)));
      c.value = n;
      const have = await safe(db().from('automation_rule_limits').select('rule_id').eq('rule_id', id));
      const x = have.error ? have : await safe((have.data || []).length ? db().from('automation_rule_limits').update({ wait_days:n }).eq('rule_id', id) : db().from('automation_rule_limits').insert({ rule_id:id, wait_days:n }));
      say(x.error ? 'Couldn’t save it. Try again.' : 'Saved.');
    };
  }
  function place(){
    if (!isOwner() || location.hash !== '#automations') return;
    const main = document.querySelector('#pView:not([hidden]) #pViewBody #r38Body');
    if (!main || main.parentNode.querySelector('.l6b23-box') || main.querySelector('.p-loading, .px-loading')) return;
    const box = document.createElement('div'); box.className = 'l6b23-box';
    main.parentNode.insertBefore(box, main);
    draw(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 400); }).observe(document.body, { childList:true, subtree:true });
})();
