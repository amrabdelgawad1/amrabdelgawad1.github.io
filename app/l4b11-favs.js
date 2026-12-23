// Lane 4 batch 11 (Dec 23 2026): a buyer can save deals on their private buyer page (/buyer/#t=TOKEN).
// The link itself is the proof: l4_buyer_favs_get and l4_buyer_fav_set check it in the database.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const main = document.getElementById('wpMain');
  if (!main || !cfg.supabaseUrl) return;
  const token = () => (new URLSearchParams(location.hash.slice(1)).get('t') || '').replace(/[^A-Za-z0-9_-]/g, '');
  const rpc = (name, body) => fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, { method:'POST', headers:{ apikey:cfg.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify(body) }).then(r => r.ok ? r.json() : null).catch(() => null);
  let saved = new Set(), ready = false, only = false, asked = '';
  const slugOf = a => (a.getAttribute('href').match(/#s=([\w-]+)/) || [])[1];
  // The card around a "See the deal" link
  const cardOf = a => a.closest('article') || a.parentElement.parentElement;
  function paint(){
    if (!ready) return;
    const links = [...main.querySelectorAll('a[href^="/deal/#s="]')];
    links.forEach(a => {
      const slug = slugOf(a); if (!slug) return;
      let b = a.parentElement.querySelector('[data-c11fav]');
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm'; b.dataset.c11fav = slug; b.style.marginInlineStart = '8px';
        a.after(b);
      }
      const is = saved.has(slug), label = is ? 'Saved ★' : 'Save ☆';
      if (b.textContent !== label) b.textContent = label;
      b.setAttribute('aria-pressed', String(is));
      const show = only && !is;
      const display = show ? 'none' : '';
      if (cardOf(a).style.display !== display) cardOf(a).style.display = display;
    });
    let bar = document.getElementById('l4FavBar');
    if (!bar && links.length) {
      bar = document.createElement('p'); bar.id = 'l4FavBar';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-ghost btn-sm'; b.dataset.c11only = '';
      bar.append(b);
      const list = cardOf(links[0]); list.parentElement.before(bar);
    }
    if (bar) { const b = bar.firstChild, label = only ? 'Show all deals' : 'Show saved deals (' + saved.size + ')'; if (b.textContent !== label) b.textContent = label; }
  }
  async function load(){
    const t = token(); ready = false; asked = t;
    if (!t) return;
    const r = await rpc('l4_buyer_favs_get', { p_token:t });
    if (asked !== t || !r || !r.ok) return;
    saved = new Set(r.slugs || []); ready = true; paint();
  }
  main.addEventListener('click', async e => {
    const f = e.target.closest('[data-c11fav]');
    if (e.target.closest('[data-c11only]')) { only = !only; paint(); return; }
    if (!f) return;
    const slug = f.dataset.c11fav, on = !saved.has(slug);
    f.disabled = true;
    const r = await rpc('l4_buyer_fav_set', { p_token:token(), p_slug:slug, p_on:on });
    f.disabled = false;
    if (r && r.ok) { if (on) saved.add(slug); else saved.delete(slug); paint(); } else f.textContent = 'Not saved. Try again.';
  });
  new MutationObserver(paint).observe(main, { childList:true, subtree:true });
  window.addEventListener('hashchange', load);
  load();
})();
