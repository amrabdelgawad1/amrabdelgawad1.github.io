// Lane 7 batch 13: helpers on the Arabic queue (#arabicq), Amr only.
//   translation memory  a line whose English was already approved elsewhere offers that Arabic, so it is translated once
//   approved terms      terms Amr approved show beside every line that uses them; he adds them in the card at the top
// Watches the queue the CB6 page draws; it saves nothing to the queue itself. Table l7_ar_terms (l7b13 migration).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, f } = PX;
  const db = () => T().db;
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  let data = null, loading = null;
  async function read(){
    const memory = new Map();
    for (let from = 0; from < 6000; from += 1000) {
      const r = await safe(db().from('ar_queue').select('en,ar').eq('status', 'approved').order('id').range(from, from + 999));
      (r.data || []).forEach(x => { if (x.ar && !memory.has(norm(x.en))) memory.set(norm(x.en), x.ar); });
      if (!r.data || r.data.length < 1000) break;
    }
    const t = await safe(db().from('l7_ar_terms').select('en,ar').order('en').limit(1000));
    return { memory, terms:t.data || [], noTerms:!!t.error };
  }
  const get = () => data ? Promise.resolve(data) : loading || (loading = read().then(d => { loading = null; return (data = d); }));
  const has = (en, term) => new RegExp('(^|[^A-Za-z0-9])' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Za-z0-9])', 'i').test(en);

  function decorate(item, d){
    const en = item.querySelector('.cb6-en'), box = item.querySelector('.cb6-ar'); if (!en || !box) return;
    item.querySelectorAll('.l7a').forEach(x => x.remove());
    const text = en.innerText, el = document.createElement('div'); el.className = 'l7a';
    const hits = d.terms.filter(t => has(text, t.en));
    if (hits.length) { const p = document.createElement('p'); p.textContent = 'Approved terms: ' + hits.map(t => t.en + ' = ' + t.ar).join(' · '); p.dir = 'auto'; el.appendChild(p); }
    const same = d.memory.get(norm(text));
    if (same && same !== box.value) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'p-btn is-ghost'; b.textContent = 'Use the approved translation of the same text';
      b.onclick = () => { box.value = same; box.dispatchEvent(new Event('input', { bubbles:true })); b.remove(); };
      el.appendChild(b);
    }
    if (el.childNodes.length) box.closest('.cb6-pair').after(el);
  }

  function manage(host, d){
    const el = document.createElement('div'); el.className = 'l7a-terms';
    el.innerHTML = card('Approved terms', esc(String(d.terms.length)), d.noTerms ? '<p class="p-empty">The terms table is not set up yet.</p>' : '<form class="px-form">' + f('English term', '<input name="en" maxlength="120" required dir="ltr">') + f('Approved Arabic', '<input name="ar" maxlength="200" required dir="rtl" lang="ar">') + '<button class="p-btn" type="submit">Save term</button></form>' +
      '<details><summary>Show all terms</summary><ul>' + d.terms.map(t => '<li><span dir="auto">' + esc(t.en + ' = ' + t.ar) + '</span> <button type="button" class="p-btn is-ghost" data-en="' + esc(t.en) + '">Remove</button></li>').join('') + '</ul></details><p role="status"></p>');
    const redraw = async () => { data = null; el.remove(); document.querySelectorAll('.cb6-item').forEach(x => delete x.dataset.l7a); scan(); };
    el.addEventListener('submit', async e => {
      e.preventDefault();
      const x = e.target.elements, w = await safe(db().from('l7_ar_terms').upsert({ en:x.en.value.trim(), ar:x.ar.value.trim(), updated_at:new Date().toISOString() }));
      if (w.error) el.querySelector('[role=status]').textContent = 'Couldn’t save. Try again.'; else redraw();
    });
    el.addEventListener('click', async e => {
      const b = e.target.closest('[data-en]'); if (!b) return;
      e.stopPropagation();
      const w = await safe(db().from('l7_ar_terms').delete().eq('en', b.dataset.en));
      if (!w.error) redraw();
    });
    host.appendChild(el);
  }

  let busy = false;
  async function scan(){
    if (busy || !location.hash.startsWith('#arabicq') || !isOwner()) return;
    const fresh = [...document.querySelectorAll('.cb6-item:not([data-l7a])')]; if (!fresh.length) return;
    busy = true;
    try {
      const d = await get(), host = fresh[0].parentNode;
      fresh.forEach(x => { x.dataset.l7a = '1'; decorate(x, d); });
      if (host && !document.querySelector('.l7a-terms')) manage(host, d);
    } finally { busy = false; }
  }
  // the next visit reads again, so lines approved today are in the memory
  addEventListener('hashchange', () => { if (!location.hash.startsWith('#arabicq')) data = null; });
  new MutationObserver(scan).observe(document.body, { childList:true, subtree:true });
})();
