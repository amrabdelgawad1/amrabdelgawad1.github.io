// Lane 6 batch 24: #clientfiles (Amr only). Choose which lead list a client can download call results from.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty } = PX;
  const db = () => PX.T().db;

  async function draw(box){
    const [c, l, s] = await Promise.all([
      safe(db().from('companies').select('id,name').order('name')),
      safe(db().from('lead_lists').select('id,name').order('name')),
      safe(db().from('client_list_share').select('list_id,company_id'))]);
    if (!box.isConnected) return;
    if (c.error || l.error || s.error) { box.innerHTML = '<p class="p-card p-empty">Shared lists could not load. Open the page again.</p>'; return; }
    const co = {}, ls = {}; (c.data || []).forEach(x => { co[x.id] = x.name; }); (l.data || []).forEach(x => { ls[x.id] = x.name; });
    const taken = new Set((s.data || []).map(x => x.list_id));
    const opts = a => a.map(x => '<option data-no-ar value="' + x.id + '">' + esc(x.name) + '</option>').join('');
    box.innerHTML = card('Call results a client can download', String((s.data || []).length),
      '<p class="p-hint">The client gets the name, address and call outcome for every called record on the list, never phone numbers, emails or notes. Nothing is shared until you add it.</p>' +
      ((s.data || []).map(x => '<div class="p-row l6-row"><span class="l6-grow" data-no-ar dir="auto"><b>' + esc(ls[x.list_id] || x.list_id) + '</b><br><small>' + esc(co[x.company_id] || x.company_id) + '</small></span><button type="button" class="p-btn is-ghost" data-l6b24="' + x.list_id + '">Stop sharing</button></div>').join('') || empty('No lists shared.')) +
      '<form class="l6-form"><label><span>Lead list</span><select name="list" required>' + opts((l.data || []).filter(x => !taken.has(x.id))) + '</select></label>' +
      '<label><span>Client</span><select name="co" required>' + opts(c.data || []) + '</select></label><button type="submit" class="p-btn">Share</button></form><p class="p-hint" role="status"></p>');
    const say = t => { const p = box.querySelector('[role=status]'); if (p) p.textContent = t; };
    box.onsubmit = async e => {
      e.preventDefault();
      const f = e.target.elements; if (!f.list.value || !f.co.value) return;
      const x = await safe(db().from('client_list_share').insert({ list_id:+f.list.value, company_id:+f.co.value }));
      if (x.error) return say('Couldn’t save it. Try again.');
      draw(box);
    };
    box.onclick = async e => {
      const b = e.target.closest('[data-l6b24]'); if (!b) return;
      b.disabled = true;
      const x = await safe(db().from('client_list_share').delete().eq('list_id', +b.dataset.l6b24));
      if (x.error) { b.disabled = false; return say('Couldn’t save it. Try again.'); }
      draw(box);
    };
  }
  function place(){
    if (!isOwner() || !['#clientfiles', '#clientfiles/leads'].includes(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap');
    if (!wrap || wrap.querySelector('.l6b24-box') || !wrap.querySelector('.l6-tabs')) return;
    const box = document.createElement('div'); box.className = 'l6b24-box';
    wrap.appendChild(box);
    draw(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 400); }).observe(document.body, { childList:true, subtree:true });
})();
