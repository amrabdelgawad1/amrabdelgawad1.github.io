// Lane 6 batch 22: #automations (Amr only). "Ask me first" for any rule, and the runs waiting for that yes.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty } = PX;
  const db = () => PX.T().db;
  const when = d => new Date(d).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZone:'Africa/Cairo' });
  const again = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

  async function draw(box){
    const [r, l, w] = await Promise.all([
      safe(db().from('automation_rules').select('id,name').order('id')),
      safe(db().from('automation_rule_limits').select('rule_id,ask_first')),
      safe(db().rpc('automation_approval_list'))]);
    if (!box.isConnected) return;
    if (r.error || l.error || w.error) { box.innerHTML = '<p class="p-card p-empty">Approvals could not load. Open the page again.</p>'; return; }
    const lim = {}; (l.data || []).forEach(x => { lim[x.rule_id] = x; });
    const wait = Array.isArray(w.data) ? w.data : [];
    const list = wait.map(a => '<div class="l6b22-one"><p><b>' + esc(a.rule_name) + '</b> <small>' + esc(when(a.at)) + '</small><br>' + esc(a.event_label || '') + '</p>' +
      (a.steps ? '<ul>' + a.steps.map(s => '<li>' + esc(s.text) + '</li>').join('') + '</ul>' : '<p class="p-hint">The record behind this is gone, so there is nothing to run.</p>') +
      '<div class="px-tools">' + (a.steps ? '<button type="button" class="p-btn" data-l6b22="' + a.id + '" data-yes="1">Yes, run it</button>' : '') +
      '<button type="button" class="p-btn is-ghost" data-l6b22="' + a.id + '">Skip</button></div></div>').join('');
    const picks = (r.data || []).map(x => '<label class="l6b22-pick"><input type="checkbox" data-l6b22ask="' + x.id + '"' + (lim[x.id] && lim[x.id].ask_first ? ' checked' : '') + '> <span>' + esc(x.name) + '</span></label>').join('');
    box.innerHTML = (wait.length ? card('Waiting for your yes', '<span class="p-pill is-no">' + wait.length + '</span>', list) : '') +
      '<details class="p-card"><summary><b>Ask me first</b></summary><p class="p-hint">A ticked rule does nothing until you say yes here. The yes covers all of its steps, using the rule as it is at that moment.</p>' +
      (picks || empty('No rules yet.')) + '</details><p class="p-hint" role="status"></p>';
    const say = t => { const p = box.querySelector('[role=status]'); if (p) p.textContent = t; };
    box.onclick = async e => {
      const b = e.target.closest('[data-l6b22]'); if (!b) return;
      b.disabled = true;
      const x = await safe(db().rpc('automation_decide', { p_id:+b.dataset.l6b22, p_run:b.dataset.yes === '1' }));
      if (x.error) { b.disabled = false; return say('Couldn’t save it. Try again.'); }
      again();
    };
    box.onchange = async e => {
      const c = e.target.closest('[data-l6b22ask]'); if (!c) return;
      const id = +c.dataset.l6b22ask, on = c.checked;
      const have = await safe(db().from('automation_rule_limits').select('rule_id').eq('rule_id', id));
      const x = have.error ? have : await safe((have.data || []).length ? db().from('automation_rule_limits').update({ ask_first:on }).eq('rule_id', id) : db().from('automation_rule_limits').insert({ rule_id:id, ask_first:on }));
      if (x.error) { c.checked = !on; return say('Couldn’t save it. Try again.'); }
      again();
    };
  }
  function place(){
    if (!isOwner() || !['#automations', '#automations/drafts'].includes(location.hash)) return;
    const main = document.querySelector('#pView:not([hidden]) #pViewBody #r38Body');
    if (!main || main.parentNode.querySelector('.l6b22-box') || main.querySelector('.p-loading, .px-loading')) return;
    const box = document.createElement('div'); box.className = 'l6b22-box';
    main.parentNode.insertBefore(box, main);
    draw(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 400); }).observe(document.body, { childList:true, subtree:true });
})();
