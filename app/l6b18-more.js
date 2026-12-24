// Lane 6 batch 18 (Dec 23 2026). Database: client_live, proposal_acceptance.
//   #clientaccess    adds a switch: may this client see today's taps as they happen (off until turned on)
//   #proposals/<id>  adds who accepted through a proposal link, and the wording they saw
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card } = PX;
  const db = () => PX.T().db;
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const when = at => new Date(at).toLocaleString('en-US', { year:'numeric', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });

  async function liveCard(box, co){
    const r = await safe(db().from('client_live').select('company_id,is_on').eq('company_id', co).maybeSingle());
    if (!box.isConnected) return;
    if (r.error) { box.innerHTML = ''; return; }
    box.innerHTML = card('Today, live', '', '<p class="p-hint">Adds a Today tab to this client’s portal: dials, conversations, appointments and offers as your picked reps tap them, and who is working now. Only reps assigned to this client are shown.</p>' +
      '<label class="r36-switch"><input type="checkbox"' + (r.data && r.data.is_on ? ' checked' : '') + '> <span>This client can see today’s numbers</span></label><p class="p-hint" role="status"></p>');
    const c = box.querySelector('input');
    c.addEventListener('change', async () => {
      c.disabled = true;
      const x = await safe(db().from('client_live').upsert({ company_id:co, is_on:c.checked, updated_at:new Date().toISOString() }, { onConflict:'company_id' }));
      c.disabled = false;
      const m = box.querySelector('[role=status]');
      if (x.error) { c.checked = !c.checked; m.textContent = ar('Couldn’t save it. Try again.'); } else m.textContent = ar('Saved.');
    });
  }

  async function acceptCard(box, id){
    const r = await safe(db().from('proposal_acceptance').select('*').eq('proposal_id', id).order('accepted_at', { ascending:false }).limit(20));
    if (!box.isConnected) return;
    const rows = r.error ? [] : (r.data || []).filter(x => String(x.proposal_id) === id);
    box.innerHTML = !rows.length ? '' : card('Accepted through the link', '<span class="p-pill is-ok">' + rows.length + '</span>', rows.map(x => { const s = x.seen || {};
      return '<p><b data-no-ar dir="auto">' + esc(x.typed_name) + '</b><br><small>' + esc(when(x.accepted_at)) + '</small></p><details><summary>What they saw</summary><div data-no-ar dir="ltr" lang="en" class="l6-seen"><p><b>' + esc(s.title) + '</b></p><p>' + esc(s.intro) + '</p><p>' + esc(s.scope) + '</p><p>' + (+s.hours_week || 0) + ' hours a week at $' + (+s.rate || 0).toFixed(2) + ' an hour</p>' + (s.valid_until ? '<p>Good until ' + esc(s.valid_until) + '</p>' : '') + '<p>' + esc(s.terms) + '</p></div></details>'; }).join('') +
      '<p class="p-hint">A typed name, not a certified signature. Confirm with the person before you rely on it.</p>');
  }

  function put(anchor, cls, key, fill){
    let box = anchor.parentNode.querySelector(':scope > .' + cls);
    if (box && box.dataset.id === key) return;
    if (box) box.remove();
    box = document.createElement('div'); box.className = cls + ' l6-noprint'; box.dataset.id = key; anchor.after(box); fill(box);
  }
  function place(){
    if (!isOwner()) return;
    const view = document.querySelector('#pView:not([hidden])'); if (!view) return;
    const pick = view.querySelector('#r36Co');
    if (pick && location.hash.startsWith('#clientaccess')) put(view.querySelector('.r36 > .p-card') || pick.closest('.px-tools'), 'l6-livebox', pick.value, box => liveCard(box, +pick.value));
    const m = /^#proposals\/(\d+|[0-9a-f-]{36})$/.exec(location.hash), paper = m && view.querySelector('#p20Paper');
    if (paper) put(paper, 'l6-accbox', m[1], box => acceptCard(box, m[1]));
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 500); }).observe(document.body, { childList:true, subtree:true });
})();
