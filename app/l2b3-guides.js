// Lane 2 batch 3, guides: #wiki (linked pages), owner and review date on wiki, handbook and how-to pages,
// and a "Was this helpful?" vote on each of them.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, plural, card, empty, failed, pill, f, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const oops = () => toast('Couldn’t save that. Try again.');
  const lead = () => isOwner() || ((T().me || {}).role === 'manager');
  const day = d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' });
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());

  // ---- the block under each guide ----
  async function block(host, kind, id){
    const [m, v] = await Promise.all([safe(db().from('portal_guide_meta').select('*').eq('kind', kind).eq('ref_id', id).maybeSingle()), safe(db().from('portal_guide_votes').select('*').eq('kind', kind).eq('ref_id', id))]);
    if (!host.isConnected || m.error || v.error) return;
    const meta = m.data || {}, votes = v.data || [], mine = votes.find(x => x.user_id === uid());
    const yes = votes.filter(x => x.helpful).length, notes = votes.filter(x => x.comment);
    const due = meta.review_on && meta.review_on <= today();
    host.innerHTML = '<p class="p-hint">' + (meta.owner_name ? 'Looked after by ' + esc(meta.owner_name) : 'No one is named for this page') + ' · ' + (meta.review_on ? 'Review by ' + esc(day(meta.review_on)) : 'No review date') + (due ? ' ' + pill('Review due', 'no') : '') + '</p>' +
      '<div class="l2g-vote"><span>Was this helpful?</span><button type="button" class="p-btn' + (mine && mine.helpful ? '' : ' is-ghost') + '" data-l2v="1" aria-pressed="' + !!(mine && mine.helpful) + '">Yes</button><button type="button" class="p-btn' + (mine && !mine.helpful ? '' : ' is-ghost') + '" data-l2v="0" aria-pressed="' + !!(mine && !mine.helpful) + '">No</button></div>' +
      (mine && !mine.helpful ? '<div class="l2g-row"><input type="text" data-l2why maxlength="500" value="' + esc(mine.comment || '') + '" placeholder="What was missing?" aria-label="What was missing?"><button type="button" class="p-btn is-ghost" data-l2send>Send</button></div>' : '') +
      (lead() ? '<p class="p-hint">' + yes + ' yes · ' + (votes.length - yes) + ' no</p>' + (notes.length ? '<ul class="l2g-notes">' + notes.map(x => '<li>' + esc(x.comment) + '</li>').join('') + '</ul>' : '') +
        '<details class="l2g-set"><summary>Set owner and review date</summary><div class="l2g-row">' + f('Owner', '<input type="text" data-l2own maxlength="80" value="' + esc(meta.owner_name || '') + '">') + f('Review by', '<input type="date" data-l2rev value="' + esc(meta.review_on || '') + '">') + '<button type="button" class="p-btn is-ghost" data-l2meta>Save</button></div></details>' : '');
    const vote = async (helpful, comment) => { const x = await safe(db().from('portal_guide_votes').upsert({ kind, ref_id:id, user_id:uid(), helpful, comment, at:new Date().toISOString() }, { onConflict:'kind,ref_id,user_id' })); if (x.error) return oops(); block(host, kind, id); };
    host.onclick = async e => {
      const b = e.target.closest('[data-l2v]'); if (b) return vote(b.dataset.l2v === '1', b.dataset.l2v === '1' ? null : (mine || {}).comment || null);
      if (e.target.closest('[data-l2send]')) { await vote(false, host.querySelector('[data-l2why]').value.trim() || null); toast('Thanks. It was sent.'); return; }
      if (e.target.closest('[data-l2meta]')) { const x = await safe(db().from('portal_guide_meta').upsert({ kind, ref_id:id, owner_name:host.querySelector('[data-l2own]').value.trim() || null, review_on:host.querySelector('[data-l2rev]').value || null }, { onConflict:'kind,ref_id' })); if (x.error) return oops(); toast('Saved.'); block(host, kind, id); }
    };
  }
  const attach = (parent, kind, id) => { const d = document.createElement('div'); d.className = 'l2g'; d.dataset.ref = kind + ':' + id; parent.appendChild(d); block(d, kind, id); };
  // the handbook and how-to pages redraw themselves; add the block when they do
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      if (!uid()) return;
      const art = document.querySelector('article.wk-hb-page');
      if (art && !art.querySelector(':scope > .l2g') && !art.querySelector('#hbForm')) { const h = art.querySelector('h2[id^="hb-"]'); if (h) attach(art, 'handbook', +h.id.slice(3)); }
      document.querySelectorAll('article.w1-sop').forEach(a => { const c = a.querySelector('[data-sop]'); if (c && !a.querySelector(':scope > .l2g')) attach(a, 'sop', +c.dataset.sop); });
    }, 200);
  }).observe(document.body, { childList:true, subtree:true });

  // ---- #wiki ----
  V.wiki = { title:'Wiki', sec:'everyone', async open(el, ok){
    const owner = isOwner(), canEdit = lead();
    const body = PX.page(el, 'Work', 'Wiki', canEdit ? 'Short pages that link to each other. Write [[Page title]] inside a page to link to it.' : 'Short pages on how things work, linked to each other.');
    const r = await safe(db().from('portal_wiki_pages').select('*').order('title'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    let pages = r.data || [], cur = +(location.hash.split('/')[1] || 0) || (pages[0] && pages[0].id) || 0, edit = null, q = '';
    const norm = s => String(s).trim().toLowerCase();
    const byTitle = t => pages.find(p => norm(p.title) === norm(t));
    const linked = text => esc(text).replace(/\[\[([^\[\]]{1,120})\]\]/g, (m, t) => {
      const raw = t.replace(/&amp;/g, '&').replace(/&#39;/g, '\'').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>'), p = byTitle(raw);
      return p ? '<a href="#wiki/' + p.id + '" data-l2page="' + p.id + '">' + t + '</a>' : canEdit ? '<button type="button" class="l2g-missing" data-l2new="' + t + '">' + t + ' (write it)</button>' : t;
    });
    // lines: "## " is a heading, "- " a bullet, "[ ] " a box to tick off by eye
    const render = text => String(text).split(/\n{2,}/).map(block => {
      const lines = block.split('\n').filter(l => l.trim());
      if (!lines.length) return '';
      let out = '', list = [];
      const flush = () => { if (list.length) out += '<ul>' + list.join('') + '</ul>'; list = []; };
      lines.forEach(l => {
        if (/^##\s+/.test(l)) { flush(); out += '<h3>' + linked(l.replace(/^##\s+/, '')) + '</h3>'; }
        else if (/^(-|\[ ?\])\s+/.test(l)) list.push('<li>' + (/^\[/.test(l) ? '☐ ' : '') + linked(l.replace(/^(-|\[ ?\])\s+/, '')) + '</li>');
        else { flush(); out += '<p>' + linked(l) + '</p>'; }
      });
      flush(); return out;
    }).join('');
    function draw(){
      const p = pages.find(x => x.id === cur), list = pages.filter(x => !q || norm(x.title + ' ' + x.body).includes(norm(q)));
      const back = p ? pages.filter(x => x.id !== p.id && norm(x.body).includes('[[' + norm(p.title) + ']]')) : [];
      body.innerHTML = '<div class="l2g-wiki"><nav class="p-card" aria-label="Wiki pages"><input type="search" data-l2find placeholder="Search the wiki" aria-label="Search the wiki" value="' + esc(q) + '"><ul>' + (list.length ? list.map(x => '<li><a href="#wiki/' + x.id + '" data-l2page="' + x.id + '"' + (x.id === cur ? ' aria-current="true"' : '') + '>' + esc(x.title) + '</a>' + (x.owner_only ? ' ' + pill('Only you', 'plain') : '') + '</li>').join('') : '<li class="p-hint">No pages.</li>') + '</ul>' +
        (canEdit ? '<button type="button" class="p-btn is-ghost" data-l2new="">New page</button>' : '') + '</nav><article class="p-card">' +
        (edit ? form() : p ? '<h2 dir="auto">' + esc(p.title) + '</h2><p class="p-hint">Updated ' + esc(day(p.updated_at)) + '</p><div class="l2g-body" dir="auto">' + render(p.body) + '</div>' +
          (back.length ? '<p class="p-hint">Linked from: ' + back.map(x => '<a href="#wiki/' + x.id + '" data-l2page="' + x.id + '">' + esc(x.title) + '</a>').join(', ') + '</p>' : '') +
          (canEdit ? '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-l2edit>Edit page</button>' + (owner ? '<button type="button" class="p-btn is-ghost" data-l2del>Delete</button>' : '') + '</div>' : '') + '<div data-l2block></div>'
          : empty(canEdit ? 'No pages yet. Add the first one.' : 'No pages yet.')) + '</article></div>';
      const host = body.querySelector('[data-l2block]'); if (host && p) attach(host, 'wiki', p.id);
    }
    const form = () => '<form class="px-form" data-l2wiki novalidate>' + f('Title', '<input type="text" name="title" maxlength="120" value="' + esc(edit.title || '') + '">', 'px-wide') +
      f('Page', '<textarea name="body" rows="14" maxlength="30000">' + esc(edit.body || '') + '</textarea>', 'px-wide') +
      '<p class="p-hint px-wide">Start a line with ## for a heading, - for a bullet, [ ] for a checklist line. Link pages with [[Page title]].</p>' +
      (owner ? '<label class="px-check"><input type="checkbox" name="owner_only"' + (edit.owner_only ? ' checked' : '') + '> Only I can see this page</label>' : '') +
      '<div class="px-tools px-wide"><button type="submit" class="p-btn">Save page</button><button type="button" class="p-btn is-ghost" data-l2x>Cancel</button></div></form>';
    const go = id => { cur = id; edit = null; history.replaceState(null, '', '#wiki/' + id); draw(); };
    body.addEventListener('input', e => { if (e.target.matches('[data-l2find]')) { q = e.target.value; if (!edit) { draw(); const i = body.querySelector('[data-l2find]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } });
    body.addEventListener('click', async e => {
      const a = e.target.closest('[data-l2page]'); if (a) { e.preventDefault(); return go(+a.dataset.l2page); }
      const n = e.target.closest('[data-l2new]'); if (n) { edit = { title:n.dataset.l2new, body:'' }; return draw(); }
      if (e.target.closest('[data-l2edit]')) { edit = Object.assign({}, pages.find(x => x.id === cur)); return draw(); }
      if (e.target.closest('[data-l2x]')) { edit = null; return draw(); }
      const d = e.target.closest('[data-l2del]');
      if (d) { if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = 'Sure? Delete'; return; } const x = await safe(db().from('portal_wiki_pages').delete().eq('id', cur)); if (x.error) return oops(); pages = pages.filter(y => y.id !== cur); go((pages[0] || {}).id || 0); }
    });
    body.addEventListener('submit', async e => {
      const fm = e.target.closest('[data-l2wiki]'); if (!fm) return; e.preventDefault();
      const row = { title:fm.elements.title.value.trim(), body:fm.elements.body.value, owner_only:!!(fm.elements.owner_only && fm.elements.owner_only.checked), updated_at:new Date().toISOString() };
      if (!row.title || /[\[\]]/.test(row.title)) return toast('Give the page a title without square brackets.');
      const x = edit.id ? await safe(db().from('portal_wiki_pages').update(row).eq('id', edit.id).select('*').single()) : await safe(db().from('portal_wiki_pages').insert(row).select('*').single());
      if (x.error) return toast(/duplicate|unique/i.test(x.error.message || '') ? 'A page with that title exists.' : errText(x, 'Couldn’t save that. Try again.'));
      const saved = x.data; pages = pages.filter(y => y.id !== saved.id).concat(saved).sort((a, b) => a.title.localeCompare(b.title)); go(saved.id);
    });
    draw();
  } };
})();
