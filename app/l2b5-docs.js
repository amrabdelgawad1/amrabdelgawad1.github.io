// Lane 2 batch 5, documents: a gallery with one-click copy and "fill from a client, rep or deal" on #templates,
// and file request links on #files (someone without an account sends you documents).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, fmtTime, card, empty, f, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const oops = () => toast('Couldn’t save that. Try again.');
  const box = (el, cls) => { const w = el.querySelector('.p-wrap'); if (!w) return null; const d = document.createElement('div'); d.className = cls; w.appendChild(d); return d; };
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (ok()) await after(el, ok); } }); };

  wrap('templates', async (el, ok) => {
    const owner = isOwner(), host = box(el, 'l2d'), body = el.querySelector('.px-body');
    if (!host || !body) return;
    const [t, co, mem, deals] = await Promise.all([safe(db().from('outreach_templates').select('*').order('uses', { ascending:false }).order('title')),
      owner ? safe(db().from('companies').select('id,name').order('name')) : Promise.resolve({}), owner ? safe(db().from('members').select('user_id,name,active').order('name')) : Promise.resolve({}),
      safe(db().from('deals').select('id,kind,state,county,acreage').order('updated_at', { ascending:false }).limit(100))]);
    if (!ok() || t.error) return;
    const list = t.data || [];
    // values only: a deal's price is left out on purpose, so your max offer never lands in a message to a seller
    const sources = [];
    (deals.data || []).filter(d => d.county || d.state).forEach(d => { const place = [d.county, d.state].filter(Boolean).join(', ');
      sources.push({ label:'Deal: ' + place + (d.acreage ? ' · ' + d.acreage + ' ac' : ''), vals:{ property:(d.acreage ? d.acreage + ' acres in ' : '') + place } }); });
    (co.data || []).forEach(c => sources.push({ label:'Client: ' + c.name, vals:{ company:c.name, first_name:c.name.split(' ')[0] } }));
    (mem.data || []).filter(m => m.active && m.name).forEach(m => sources.push({ label:'Rep: ' + m.name, vals:{ first_name:m.name.split(' ')[0] } }));
    const fill = document.createElement('div'); fill.className = 'l2d-fill';
    fill.innerHTML = sources.length ? f('Fill the blanks from', '<select data-src>' + opt('', 'Pick a deal, client or rep') + sources.map((s, i) => opt(i, s.label)).join('') + '</select>') : '';
    body.before(fill);
    let chosen = null;
    const apply = () => {
      if (!chosen) return;
      body.querySelectorAll('[data-r20v]').forEach(i => { const v = chosen.vals[i.dataset.r20v]; if (v != null && i.value !== v) { i.value = v; i.dispatchEvent(new Event('input', { bubbles:true })); } });
    };
    fill.onchange = e => { chosen = sources[e.target.value] || null; if (chosen && !body.querySelector('[data-r20v]')) toast('Pick a template with blanks to fill.'); apply(); };
    new MutationObserver(apply).observe(body, { childList:true });
    host.innerHTML = '<details class="p-card"><summary>Gallery</summary><div class="l2d-gallery">' + (list.length ? list.map(x => '<article><h3 dir="auto">' + esc(x.title) + '</h3><small>' + (x.channel === 'sms' ? 'Text' : 'Email') + '</small><p dir="auto">' + esc(x.body.length > 220 ? x.body.slice(0, 220) + '…' : x.body) + '</p>' +
      '<div class="px-tools"><button type="button" class="p-btn" data-copy="' + x.id + '">Copy</button><button type="button" class="p-btn is-ghost" data-openit="' + x.id + '">Fill in</button></div></article>').join('') : empty('No templates yet.')) + '</div></details>';
    host.onclick = e => {
      const b = e.target.closest('[data-copy],[data-openit]'); if (!b) return;
      // open it in the list above and use its own Copy button, so the opt-out line and the usage count stay the same
      const find = () => body.querySelector('[data-r20t="' + (b.dataset.copy || b.dataset.openit) + '"]');
      if (!find()) ['r20tCh', 'r20tAud', 'r20tQ'].forEach(id => { const c = document.getElementById(id); if (c && c.value) { c.value = ''; c.dispatchEvent(new Event(id === 'r20tQ' ? 'input' : 'change', { bubbles:true })); } });
      const item = find(); if (!item) return;
      item.click(); apply();
      const copy = document.getElementById('r20tCopy'); if (!copy) return;
      if (b.dataset.copy) { copy.click(); b.textContent = 'Copied'; setTimeout(() => { if (b.isConnected) b.textContent = 'Copy'; }, 1800); }
      else copy.scrollIntoView({ block:'center' });
    };
  });

  // ---------- file request links (owner) ----------
  const link = x => location.origin + location.pathname.replace(/[^/]*$/, '') + 'l2b5-drop.html#t=' + x.token + '&n=' + encodeURIComponent(x.title);
  wrap('files', async (el, ok) => {
    if (!isOwner()) return;
    const host = box(el, 'l2d'); if (!host) return;
    async function draw(){
      const r = await safe(db().from('portal_file_requests').select('*').order('created_at', { ascending:false }).limit(30));
      if (!ok() || r.error) return;
      const rows = r.data || [], got = await Promise.all(rows.map(x => safe(db().storage.from('file-requests').list(x.token, { limit:20 }))));
      if (!ok()) return;
      const wasOpen = (host.querySelector('details') || {}).open;
      host.innerHTML = '<details class="p-card"><summary>Ask someone for files</summary><p class="p-hint">You get a link to send yourself. The person needs no account, can only add files, and can’t see anything. Up to 10 MB a file.</p>' +
        '<div class="px-form">' + f('What you need', '<input type="text" data-title maxlength="100" placeholder="e.g. Signed forms">') + f('Link lasts', '<select data-days>' + opt(1, '1 day') + opt(7, '7 days', true) + opt(30, '30 days') + '</select>') +
        '<div class="px-tools px-wide"><button type="button" class="p-btn" data-make>Make the link</button></div></div>' +
        rows.map((x, i) => { const files = ((got[i] || {}).data || []).filter(y => y.name && y.name[0] !== '.'), live = x.active && new Date(x.expires_at) > new Date();
          return '<div class="l2d-req"><p><b dir="auto">' + esc(x.title) + '</b><br><small>' + (live ? 'Open until ' + esc(fmtDay(x.expires_at, { month:'short', day:'numeric' }) + ', ' + fmtTime(x.expires_at)) : 'Closed') + '</small></p>' +
            '<div class="px-tools">' + (live ? '<button type="button" class="p-btn is-ghost" data-link="' + x.token + '">Copy link</button><button type="button" class="p-btn is-ghost" data-close="' + x.token + '">Close it</button>' : '') + '</div>' +
            (files.length ? '<ul>' + files.map(y => '<li><span dir="auto">' + esc(y.name.replace(/^[a-z0-9]{6,12}-/, '')) + '</span> <button type="button" class="p-btn is-ghost" data-dl="' + esc(x.token + '/' + y.name) + '">Download</button> <button type="button" class="p-btn is-ghost" data-rm="' + esc(x.token + '/' + y.name) + '">Delete</button></li>').join('') + '</ul>' : '<p class="p-hint">Nothing received yet.</p>') + '</div>'; }).join('') + '</details>';
      host.querySelector('details').open = !!wasOpen;
      host.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.matches('[data-make]')) {
          const title = host.querySelector('[data-title]').value.trim(); if (!title) return toast('Say what you need first.');
          b.disabled = true;
          const x = await safe(db().from('portal_file_requests').insert({ title, expires_at:new Date(Date.now() + +host.querySelector('select').value * 864e5).toISOString() }));
          if (x.error) { b.disabled = false; return oops(); } return draw();
        }
        if (b.dataset.link) { const url = link(rows.find(x => x.token === b.dataset.link)); try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch (err) { window.prompt('Copy this link', url); } return; }
        if (b.dataset.close) { const x = await safe(db().from('portal_file_requests').update({ active:false }).eq('token', b.dataset.close)); if (x.error) return oops(); return draw(); }
        if (b.dataset.dl) { const u = await safe(db().storage.from('file-requests').createSignedUrl(b.dataset.dl, 600, { download:true })); if (!(u.data && u.data.signedUrl)) return toast('Couldn’t open the file.'); const a = document.createElement('a'); a.href = u.data.signedUrl; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); return; }
        if (b.dataset.rm) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } const x = await safe(db().storage.from('file-requests').remove([b.dataset.rm])); if (x.error) return oops(); draw(); }
      };
    }
    await draw();
  });
})();
