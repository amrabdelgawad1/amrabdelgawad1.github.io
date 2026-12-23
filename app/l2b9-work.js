// Lane 2 batch 9: list tags, proof of text consent, a log of sellers who called or texted back with mail campaign
// results (#sellerlog), FSBO price drops, and a notice when a handbook page changes. Nothing here calls, texts or mails.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, fmtTime, num, usd, card, empty, failed, pill, f, opt, table } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };
  const section = (el, title) => { const w = el.querySelector('.p-wrap'); if (!w) return null; const d = document.createElement('details'); d.className = 'p-card'; d.classList.add('l2n'); d.innerHTML = '<summary>' + title + '</summary><div data-out></div>'; w.appendChild(d); return d; };
  const onOpen = (d, fn) => { let done = false; d.addEventListener('toggle', async () => { if (!d.open || done) return; done = true; if (await fn(d.querySelector('[data-out]')) === false) done = false; }); };
  const phoneNorm = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 && d[0] === '1' ? d.slice(1) : d; };
  const goodPhone = p => { const n = phoneNorm(p); return n.length >= 7 && n.length <= 15 ? n : ''; };
  const day = d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' });
  const tr = cells => '<tr>' + cells.map(c => '<td>' + c + '</td>').join('') + '</tr>';

  // ---------- lead list tags ----------
  const IDEAS = ['probate', 'tired landlord', 'absentee', 'vacant'];
  const tagList = v => [...new Set(String(v || '').split(/[,،]/).map(x => x.trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 12);
  wrap('lists', async (el, ok) => {
    if (!isOwner()) return;
    const d = section(el, 'List tags'); if (!d) return;
    onOpen(d, async out => {
      const r = await safe(db().from('lead_lists').select('id,name,tags').order('created_at', { ascending:false }));
      if (!ok()) return;
      if (r.error) { out.innerHTML = empty('Couldn’t load the tags.'); return false; }
      const lists = r.data || []; let only = '';
      const draw = () => {
        const all = [...new Set(lists.flatMap(l => l.tags || []))].sort();
        out.innerHTML = '<datalist id="l2nTags">' + [...new Set(IDEAS.concat(all))].map(t => '<option value="' + esc(t) + '"></option>').join('') + '</datalist>' +
          (all.length ? '<div class="px-tools"><select data-only aria-label="Show lists with a tag">' + opt('', 'All lists', !only) + all.map(t => opt(t, t, only === t)).join('') + '</select></div>' : '') +
          (lists.length ? lists.filter(l => !only || (l.tags || []).includes(only)).map(l => '<form class="l2n-row" data-l="' + l.id + '" novalidate><b dir="auto">' + esc(l.name) + '</b><span class="l2n-tags">' + (l.tags || []).map(t => pill(t)).join('') + '</span>' +
            '<input type="text" list="l2nTags" name="tags" aria-label="Tags, separated by commas" placeholder="probate, vacant" value="' + esc((l.tags || []).join(', ')) + '"><button type="submit" class="p-btn is-ghost">Save tags</button></form>').join('') : empty('No lists yet.'));
      };
      draw();
      out.onchange = e => { if (e.target.matches('[data-only]')) { only = e.target.value; draw(); } };
      out.onsubmit = async e => {
        e.preventDefault();
        const l = lists.find(x => x.id === +e.target.dataset.l), tags = tagList(e.target.elements.tags.value);
        const x = await safe(db().from('lead_lists').update({ tags }).eq('id', l.id));
        if (x.error) return toast('Couldn’t save that. Try again.');
        l.tags = tags; draw(); toast('Tags saved.');
      };
    });
  });

  // ---------- proof of text consent ----------
  const HOW = [['call', 'On a call'], ['text', 'By text'], ['web form', 'On a web form'], ['in person', 'In person'], ['paper', 'On paper'], ['other', 'Another way']];
  const consent = async el => {
    const d = section(el, 'Text consent and proof'); if (!d) return;
    const out = d.querySelector('[data-out]');
    out.innerHTML = '<p class="p-hint">Text a seller only after they said yes. Look a number up, or save what they said.</p>' +
      '<form class="px-form" novalidate>' + f('Phone', '<input type="tel" name="phone" maxlength="20">') + f('Answer', '<select name="status">' + opt('given', 'Yes to texts') + opt('withdrawn', 'No more texts') + '</select>') +
      f('How they said it', '<select name="how">' + HOW.map(h => opt(h[0], h[1])).join('') + '</select>') + f('Date', '<input type="date" name="on" value="' + isoDay(new Date()) + '">') +
      f('Proof (their words, or where the form or recording is)', '<textarea name="proof" rows="2" maxlength="500"></textarea>', 'px-wide') +
      '<label class="px-check px-wide"><input type="checkbox" name="dnc"> Also add the number to do not call</label>' +
      '<div class="px-tools px-wide"><button type="button" class="p-btn is-ghost" data-check>Check this number</button><button type="submit" class="p-btn">Save answer</button></div></form><div data-res role="status"></div>';
    const form = out.querySelector('form'), res = out.querySelector('[data-res]');
    const show = async phone => {
      const [s, h] = await Promise.all([safe(db().rpc('text_consent_status', { p_phone:phone })), safe(db().from('lead_text_consent').select('status,how,proof,happened_on').eq('phone', phone).order('happened_on', { ascending:false }).order('id', { ascending:false }).limit(20))]);
      if (s.error) { res.innerHTML = '<p class="p-hint">Couldn’t check. Try again.</p>'; return; }
      const last = (s.data || [])[0];
      res.innerHTML = '<p>' + (!last ? pill('No consent on file', 'warn') : last.status === 'given' ? pill('Said yes to texts', 'ok') : pill('Said no more texts', 'no')) + (last ? ' <small>' + esc(day(last.happened_on)) + '</small>' : '') + '</p>' +
        (h.data || []).map(x => '<div class="p-row"><span><b>' + (x.status === 'given' ? 'Yes to texts' : 'No more texts') + '</b> <small>' + esc(day(x.happened_on)) + '</small><br><small dir="auto">' + esc(x.proof) + '</small></span></div>').join('');
    };
    form.elements.status.addEventListener('change', e => { form.elements.dnc.checked = e.target.value === 'withdrawn'; });
    out.addEventListener('click', e => { if (!e.target.closest('[data-check]')) return; const p = goodPhone(form.elements.phone.value); if (!p) { res.innerHTML = '<p class="p-hint">Enter a phone number.</p>'; return; } show(p); });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const v = k => form.elements[k].value.trim(), phone = goodPhone(v('phone'));
      if (!phone) { res.innerHTML = '<p class="p-hint">Enter a phone number.</p>'; return; }
      if (v('proof').length < 3) { res.innerHTML = '<p class="p-hint">Write down the proof.</p>'; return; }
      const x = await safe(db().from('lead_text_consent').insert({ phone, status:v('status'), how:v('how'), proof:v('proof'), happened_on:v('on') || isoDay(new Date()) }));
      if (x.error) { res.innerHTML = '<p class="p-hint">Couldn’t save that. Try again.</p>'; return; }
      let dncBad = false;
      if (form.elements.dnc.checked) dncBad = !!(await safe(db().rpc('dnc_add', { p_phone:phone, p_reason:'asked', p_note:'Text consent record' }))).error;
      form.elements.proof.value = ''; await show(phone); toast(dncBad ? 'Saved, but the number was not added to do not call.' : 'Saved.');
    });
  };
  wrap('lists', async el => { if (isOwner()) await consent(el); });
  wrap('mylists', consent);

  // ---------- sellers who called or texted back, and mail campaigns ----------
  V.sellerlog = { title:'Seller calls and texts', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Deals', 'Seller calls and texts', 'Write down who called or texted back and where they found you. Mail campaigns show how many answered. Nothing is sent from here.');
    const [a, b, c] = await Promise.all([safe(db().from('seller_inbound').select('*').order('at', { ascending:false }).limit(1000)), safe(db().from('mail_drops').select('*').order('mailed_on', { ascending:false })), safe(db().from('lead_lists').select('id,name').order('name'))]);
    if (ok && !ok()) return;
    if (a.error || b.error) { body.innerHTML = failed(a.error || b.error); return; }
    const calls = a.data || [], drops = b.data || [], lists = c.data || [];
    const listName = id => ((lists.find(l => l.id === id) || {}).name) || 'No list';
    const answers = id => calls.filter(x => x.mail_drop_id === id).length;
    const rate = (n, of) => of ? (n / of * 100).toFixed(1) + '%' : '-';
    const sources = {}; calls.forEach(x => { const k = x.source.trim(); sources[k] = (sources[k] || 0) + 1; });
    const byList = {}; drops.forEach(d => { const g = byList[d.list_id || 0] = byList[d.list_id || 0] || { id:d.list_id, pieces:0, got:0, cost:0 }; g.pieces += d.pieces; g.got += answers(d.id); g.cost += +d.cost || 0; });
    const waiting = calls.filter(x => !x.handled);
    const row = x => '<div class="p-row"><span><b dir="auto">' + esc(x.name || x.phone) + '</b> ' + (x.opted_out ? pill('Asked to stop', 'no') : '') +
      '<br><small>' + (x.kind === 'call' ? '<span>Call</span>' : '<span>Text</span>') + ' · <span dir="ltr">' + esc(x.phone) + '</span> · <span dir="auto">' + esc(x.source) + '</span> · ' + esc(day(x.at) + ' ' + fmtTime(x.at)) + '</small>' +
      (x.note ? '<br><small dir="auto">' + esc(x.note) + '</small>' : '') + '</span>' +
      '<button type="button" class="p-btn is-ghost" data-handled="' + x.id + '">' + (x.handled ? 'Open again' : 'Done') + '</button></div>';
    body.innerHTML = card('Add a call or text', '', '<form class="px-form" data-add="in" novalidate>' + f('Kind', '<select name="kind">' + opt('call', 'Call') + opt('text', 'Text') + '</select>') + f('Phone', '<input type="tel" name="phone" maxlength="20">') +
        f('Name', '<input type="text" name="name" maxlength="120">') + f('Source', '<input type="text" name="source" maxlength="80" list="l2nSrc" placeholder="Postcard, sign, website">') + '<datalist id="l2nSrc">' + Object.keys(sources).map(s => '<option value="' + esc(s) + '"></option>').join('') + '</datalist>' +
        f('Mail campaign', '<select name="drop">' + opt('', 'None') + drops.map(d => opt(d.id, d.name)).join('') + '</select>') + f('What they said', '<textarea name="note" rows="2" maxlength="2000"></textarea>', 'px-wide') +
        '<label class="px-check px-wide"><input type="checkbox" name="stop"> They asked us to stop (adds the number to do not call)</label><div class="px-tools px-wide"><button type="submit" class="p-btn">Save</button><span class="p-hint" role="status"></span></div></form>') +
      card('Waiting for you', num(waiting.length), waiting.length ? waiting.map(row).join('') : empty('Nothing waiting.')) +
      (calls.length > waiting.length ? '<details class="p-card l2n"><summary>Done</summary>' + calls.filter(x => x.handled).slice(0, 100).map(row).join('') + '</details>' : '') +
      (calls.length ? card('By source', '', table(['Source', 'Calls and texts'], Object.keys(sources).sort((x, y) => sources[y] - sources[x]).map(s => tr(['<span dir="auto">' + esc(s) + '</span>', num(sources[s])])))) : '') +
      card('Mail campaigns', num(drops.length), (drops.length ? table(['Campaign', 'Mailed', 'Pieces', 'Answers', 'Response rate', 'Cost per answer'], drops.map(d => { const n = answers(d.id); return tr(['<b dir="auto">' + esc(d.name) + '</b><br><small dir="auto">' + esc([d.piece, d.list_id ? listName(d.list_id) : ''].filter(Boolean).join(' · ')) + '</small>', esc(day(d.mailed_on)), num(d.pieces), num(n), rate(n, d.pieces), d.cost && n ? usd(d.cost / n) : '-']); })) : empty('No mail campaigns yet.')) +
        '<details class="l2n"><summary>Add a campaign</summary><form class="px-form" data-add="drop" novalidate>' + f('Name', '<input type="text" name="name" maxlength="80">') + f('Mail piece', '<input type="text" name="piece" maxlength="80" placeholder="Yellow letter, postcard">') +
          f('Lead list', '<select name="list">' + opt('', 'No list') + lists.map(l => opt(l.id, l.name)).join('') + '</select>') + f('Mailed on', '<input type="date" name="on" value="' + isoDay(new Date()) + '">') +
          f('Pieces mailed', '<input type="number" name="pieces" min="1" step="1">') + f('Cost ($)', '<input type="number" name="cost" min="0" step="0.01">') + '<div class="px-tools px-wide"><button type="submit" class="p-btn">Save campaign</button><span class="p-hint" role="status"></span></div></form></details>') +
      (drops.length ? card('Response rate by list', '', table(['Lead list', 'Pieces', 'Answers', 'Response rate'], Object.values(byList).map(g => tr(['<span dir="auto">' + esc(listName(g.id)) + '</span>', num(g.pieces), num(g.got), rate(g.got, g.pieces)])))) : '');
    body.onclick = async e => {
      const h = e.target.closest('[data-handled]'); if (!h) return;
      const x = calls.find(y => y.id === +h.dataset.handled);
      const r = await safe(db().from('seller_inbound').update({ handled:!x.handled }).eq('id', x.id));
      if (r.error) return toast('Couldn’t save that. Try again.');
      V.sellerlog.open(el, ok);
    };
    body.onsubmit = async e => {
      e.preventDefault();
      const form = e.target, msg = form.querySelector('[role=status]'), v = k => form.elements[k].value.trim();
      let r;
      if (form.dataset.add === 'in') {
        const phone = goodPhone(v('phone'));
        if (!phone || !v('source')) { msg.textContent = 'Enter the phone number and the source.'; return; }
        const stop = form.elements.stop.checked;
        // do not call first: if the log failed, the number is still blocked
        if (stop && (await safe(db().rpc('dnc_add', { p_phone:phone, p_reason:'asked', p_note:'Seller asked to stop' }))).error) { msg.textContent = 'Couldn’t add the number to do not call. Nothing was saved.'; return; }
        r = await safe(db().from('seller_inbound').insert({ kind:v('kind'), phone, name:v('name') || null, source:v('source'), note:v('note') || null, mail_drop_id:v('drop') ? +v('drop') : null, opted_out:stop }));
      } else {
        const pieces = Math.floor(+v('pieces'));
        if (!v('name') || !(pieces > 0) || !v('on')) { msg.textContent = 'Enter a name, the date and how many pieces.'; return; }
        r = await safe(db().from('mail_drops').insert({ name:v('name'), piece:v('piece'), list_id:v('list') ? +v('list') : null, mailed_on:v('on'), pieces, cost:v('cost') ? +v('cost') : null }));
      }
      if (r.error) { msg.textContent = 'Couldn’t save that. Try again.'; return; }
      toast('Saved.'); V.sellerlog.open(el, ok);
    };
  } };

  // ---------- FSBO price drops ----------
  wrap('fsbo', async (el, ok) => {
    const d = section(el, 'Price drops'); if (!d) return;
    onOpen(d, async out => {
      const r = await safe(db().from('fsbo_price_log').select('lead_id,price,at').order('id', { ascending:false }).limit(2000));
      if (!ok()) return;
      if (r.error) { out.innerHTML = empty('Couldn’t load price changes.'); return false; }
      const by = new Map(); (r.data || []).forEach(x => { const a = by.get(x.lead_id) || []; a.push(x); by.set(x.lead_id, a); });
      // newest first: a drop is when the latest price is under the one before it
      const drops = [...by].filter(([, a]) => a.length > 1 && +a[0].price < +a[1].price);
      let leads = [];
      if (drops.length) { const l = await safe(db().from('fsbo_leads').select('id,seller_name,address,city,state,phone,dnc').in('id', drops.map(x => x[0]))); leads = l.data || []; }
      const rows = drops.map(([id, a]) => ({ l:leads.find(x => x.id === id), now:a[0], was:a[1] })).filter(x => x.l && !x.l.dnc).sort((x, y) => String(y.now.at).localeCompare(String(x.now.at)));
      out.innerHTML = rows.length ? rows.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.l.address) + '</b><br><small dir="auto">' + esc([x.l.seller_name, x.l.city, x.l.state].filter(Boolean).join(', ')) + '</small></span>' +
        '<span class="l2n-price"><s>' + esc(usd(+x.was.price)) + '</s> <b>' + esc(usd(+x.now.price)) + '</b><br><small>' + esc(day(x.now.at)) + '</small></span></div>').join('') : empty('No price drops yet. Change a seller’s asking price when the listing changes and it shows here.');
    });
  });

  // ---------- handbook pages that changed since someone read them ----------
  async function changed(){
    const [p, r] = await Promise.all([safe(db().from('handbook_pages').select('id,title,updated_at')), safe(db().from('handbook_reads').select('page_id,user_id,read_at'))]);
    if (p.error || r.error) return null;
    return { pages:p.data || [], reads:r.data || [] };
  }
  const stale = (pg, rd) => new Date(rd.read_at) < new Date(pg.updated_at);
  const mineStale = d => d.pages.filter(pg => d.reads.some(r => r.page_id === pg.id && r.user_id === uid() && stale(pg, r)));
  function badge(n){
    document.querySelectorAll('a.mi[href="#handbook"]').forEach(a => {
      let c = a.querySelector('.l2n-cnt');
      if (!n) { if (c) c.remove(); return; }
      if (!c) { c = document.createElement('span'); c.className = 'cnt'; c.classList.add('l2n-cnt'); a.appendChild(c); }
      c.textContent = String(n);
    });
  }
  wrap('handbook', async (el, ok) => {
    const body = el.querySelector('.px-body'); if (!body) return;
    const d = await changed(); if (!ok() || !d) return;
    const box = document.createElement('div'); box.className = 'p-card'; box.classList.add('l2n');
    const draw = () => {
      if (isOwner()) {
        const rows = d.pages.map(pg => [pg, d.reads.filter(r => r.page_id === pg.id && r.user_id !== uid() && stale(pg, r)).length]).filter(x => x[1]);
        box.innerHTML = '<b>Changed after people read it</b>' + rows.map(x => '<div class="p-row"><a href="#handbook/' + x[0].id + '" dir="auto">' + esc(x[0].title) + '</a><small>' + num(x[1]) + ' <span>read an older version</span></small></div>').join('');
        box.hidden = !rows.length;
      } else {
        const rows = mineStale(d);
        box.innerHTML = '<b>Changed since you read it</b>' + rows.map(pg => '<div class="p-row"><a href="#handbook/' + pg.id + '" dir="auto">' + esc(pg.title) + '</a><button type="button" class="p-btn is-ghost" data-again="' + pg.id + '">I read the new version</button></div>').join('');
        box.hidden = !rows.length; badge(rows.length);
      }
    };
    draw(); body.parentNode.insertBefore(box, body);
    box.addEventListener('click', async e => {
      const a = e.target.closest('a[href^="#handbook/"]');
      // the page's own list does the switching
      if (a) { const link = body.querySelector('.wk-hb-link[href="' + a.getAttribute('href') + '"]'); if (link) { e.preventDefault(); link.click(); link.scrollIntoView({ block:'start' }); } return; }
      const b = e.target.closest('[data-again]'); if (!b) return;
      b.disabled = true;
      const x = await safe(db().rpc('handbook_read_again', { p_page:+b.dataset.again }));
      if (x.error) { b.disabled = false; return toast('Couldn’t save that. Try again.'); }
      d.reads.forEach(r => { if (r.page_id === +b.dataset.again && r.user_id === uid()) r.read_at = new Date().toISOString(); }); draw();
    });
  });
  // the menu count for team members, once they are signed in
  let tries = 0;
  const first = setInterval(async () => {
    const signed = T && T() && T().user && T().role;
    if (!signed && ++tries < 60) return;
    clearInterval(first);
    if (signed && !isOwner()) { const d = await changed(); if (d) badge(mineStale(d).length); }
  }, 1000);
})();
