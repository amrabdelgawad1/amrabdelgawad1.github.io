// Lane 2 batch 12, no database changes: notes from an older CRM onto a lead list (shown on the Calling queue),
// follow-up email drafts for leads who gave an email, and seller form links per campaign. Nothing here sends.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, num, empty, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;

  function parse(text){
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
      else cell += c;
    }
    row.push(cell); if (row.some(x => x.trim())) rows.push(row);
    return rows;
  }
  const phone = v => { let d = String(v || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? d : ''; };
  async function records(list){
    let all = [];
    for (let from = 0; ; from += 1000) {
      const r = await safe(db().from('lead_records').select('id,phone,phone2,extra').eq('list_id', list).order('id').range(from, from + 999));
      if (r.error) throw r.error;
      all = all.concat(r.data || []); if (!r.data || r.data.length < 1000) return all;
    }
  }
  // the old note is kept; importing the same file twice adds nothing
  function plan(rows, recs){
    const heads = rows[0].map(h => h.trim());
    const pi = heads.map((h, i) => /phone|mobile|cell|^tel/i.test(h) ? i : -1).filter(i => i >= 0);
    const ni = heads.map((h, i) => /note|comment|remark|history|description/i.test(h) ? i : -1).filter(i => i >= 0 && !pi.includes(i));
    if (!pi.length || !ni.length) return null;
    const byPhone = new Map();
    recs.forEach(r => [r.phone, r.phone2].forEach(p => { const k = phone(p); if (k) (byPhone.get(k) || byPhone.set(k, new Set()).get(k)).add(r); }));
    const changes = new Map(); let unmatched = 0;
    rows.slice(1).forEach(row => {
      const note = ni.map(i => String(row[i] || '').trim()).filter(Boolean).join(' · ');
      if (!note) return;
      const hit = new Set(); pi.forEach(i => (byPhone.get(phone(row[i])) || []).forEach(r => hit.add(r)));
      if (!hit.size) { unmatched++; return; }
      hit.forEach(r => {
        const had = changes.has(r.id) ? changes.get(r.id) : String((r.extra || {}).note || '');
        if (had.includes(note)) return;
        const next = (had ? had + '\n' : '') + note;
        if (next.length <= 4000) changes.set(r.id, next);
      });
    });
    return { changes, unmatched };
  }

  // ---------- on the lead list page (owner) ----------
  const lists = async () => (await safe(db().from('lead_lists').select('id,name').order('created_at', { ascending:false }))).data || [];
  const picker = l => '<label class="px-wide">List<select data-list>' + opt('', 'Choose a list', true) + l.map(x => opt(x.id, x.name, false)).join('') + '</select></label>';
  function section(host, title, fill){
    const d = document.createElement('details'); d.className = 'p-card'; d.classList.add('l2f');
    d.innerHTML = '<summary></summary><div data-in></div>'; d.querySelector('summary').textContent = title; host.appendChild(d);
    let done = false;
    d.addEventListener('toggle', async () => { if (!d.open || done) return; done = true; await fill(d.querySelector('[data-in]'), d); });
  }

  async function notesBox(box){
    box.innerHTML = picker(await lists()) + '<label class="px-wide">CSV from your old CRM<input type="file" accept=".csv,text/csv" data-file></label><p class="p-hint">It needs a phone column and a notes column. Notes are matched by phone number and added under any note already there.</p><div data-out role="status"></div>';
    const out = box.querySelector('[data-out]'), list = box.querySelector('[data-list]'), file = box.querySelector('[data-file]');
    let ready = null, run = 0;
    const check = async () => {
      const mine = ++run; ready = null; out.textContent = '';
      const f = file.files[0]; if (!f || !list.value) return;
      if (f.size > 8e6) { out.textContent = 'That file is over 8 MB. Split it and try again.'; return; }
      try {
        const rows = parse((await f.text()).replace(/^\uFEFF/, ''));
        const p = rows.length > 1 ? plan(rows, await records(+list.value)) : null;
        if (mine !== run) return;
        if (!p) { out.textContent = 'No phone and notes columns were found in the first line.'; return; }
        ready = p;
        out.innerHTML = '<p><span>Leads that get a note: ' + num(p.changes.size) + '</span></p><p class="p-hint"><span>Rows with no matching phone: ' + num(p.unmatched) + '</span></p>' +
          (p.changes.size ? '<button type="button" class="p-btn" data-save>Add the notes</button>' : '');
      } catch (e) { if (mine === run) out.textContent = 'Couldn’t read the file or the list. Try again.'; }
    };
    list.addEventListener('change', check); file.addEventListener('change', check);
    out.addEventListener('click', async e => {
      const b = e.target.closest('[data-save]'); if (!b || !ready) return;
      b.disabled = true; list.disabled = file.disabled = true;
      let saved = 0, failed = 0;
      try {
        // read again just before writing, so nothing saved in between is lost
        const now = new Map((await records(+list.value)).map(r => [r.id, r]));
        for (const [id, note] of ready.changes) {
          const old = (now.get(id) || {}).extra || {}, had = String(old.note || '');
          const merged = !had || note.startsWith(had) ? note : had + '\n' + note;
          const r = await safe(db().from('lead_records').update({ extra:Object.assign({}, old, { note:merged }) }).eq('id', id));
          if (r.error) failed++; else saved++;
          if ((saved + failed) % 25 === 0) b.textContent = saved + failed + ' / ' + ready.changes.size;
        }
      } catch (x) { failed = ready.changes.size - saved; }
      list.disabled = file.disabled = false; ready = null;
      out.innerHTML = '<p><span>Notes added: ' + num(saved) + '</span></p>' + (failed ? '<p class="p-hint"><span>Not saved: ' + num(failed) + '</span></p>' : '');
    });
  }

  const mailto = l => {
    const first = String(l.owner_name || '').trim().split(/\s+/)[0];
    const subject = l.address ? 'Your property at ' + l.address : 'Your property';
    const body = 'Hi' + (first ? ' ' + first : '') + ',\n\nWe spoke a while ago' + (l.address ? ' about ' + l.address : '') + '. Are you still thinking about selling?\n\nIf you would rather not get emails from me, just reply and say so.\n\nThank you';
    return 'mailto:' + encodeURIComponent(l.email).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  };
  async function emailBox(box){
    box.innerHTML = picker(await lists()) + '<p class="p-hint">Leads on the list who gave an email and were marked Interested or Callback. Each draft opens in your own email; you read it and press send.</p><div data-out role="status"></div>';
    const out = box.querySelector('[data-out]'), list = box.querySelector('[data-list]');
    let run = 0;
    list.addEventListener('change', async () => {
      const mine = ++run; out.textContent = ''; if (!list.value) return;
      const r = await safe(db().from('lead_records').select('id,owner_name,email,address,outcome').eq('list_id', +list.value).eq('dnc', false).eq('dup', false).not('email', 'is', null).in('outcome', ['Interested', 'Callback']).order('id').limit(100));
      if (mine !== run) return;
      if (r.error) { out.innerHTML = empty('Couldn’t load the list.'); return; }
      const rows = (r.data || []).filter(l => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(l.email || ''));
      out.innerHTML = rows.length ? rows.map(l => '<div class="p-row"><span><b dir="auto">' + esc(l.owner_name || l.email) + '</b><br><small dir="ltr">' + esc(l.email) + '</small></span><a class="p-btn is-ghost" href="' + esc(mailto(l)) + '">Open draft</a></div>').join('') : empty('Nobody to email on this list yet.');
    });
  }

  function linkBox(box){
    box.innerHTML = '<label class="px-wide">Campaign name<input type="text" maxlength="30" data-name placeholder="postcards-jan"></label><p class="p-hint">A seller who sends the form from this link has the campaign name saved in their reason for selling.</p><div data-out></div>';
    const out = box.querySelector('[data-out]');
    box.querySelector('[data-name]').addEventListener('input', e => {
      const c = e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
      out.innerHTML = c ? '<p class="l2f-link" dir="ltr">' + esc(location.origin + '/sell/?c=' + c) + '</p><button type="button" class="p-btn is-ghost" data-copy>Copy link</button> <span role="status"></span>' : '';
    });
    out.addEventListener('click', async e => {
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const msg = out.querySelector('[role=status]');
      try { await navigator.clipboard.writeText(out.querySelector('.l2f-link').textContent); msg.textContent = 'Copied.'; } catch (x) { msg.textContent = 'Couldn’t copy. Select the text instead.'; }
    });
  }

  if (V.lists) {
    const prev = V.lists;
    V.lists = Object.assign({}, prev, { async open(el, ok){
      await prev.open.call(this, el, ok);
      if ((ok && !ok()) || !isOwner()) return;
      const host = el.querySelector('.p-wrap'); if (!host) return;
      section(host, 'Notes from an old CRM', notesBox);
      section(host, 'Follow-up email drafts', emailBox);
      section(host, 'Seller form links by campaign', linkBox);
    } });
  }

  // ---------- the imported note on the Calling queue ----------
  const q = window.L2Queue;
  if (q && q.after) window.L2Queue = Object.assign({}, q, { async after(body, r, S){
    const done = q.after(body, r, S);
    const box = body.querySelector('.r28-lead');
    if (box && r) {
      const x = await safe(db().from('lead_records').select('extra').eq('id', r.id).maybeSingle());
      const note = !x.error && x.data && x.data.extra && x.data.extra.note;
      if (note && box.isConnected && !box.querySelector('.l2f-note')) {
        const p = document.createElement('p'); p.className = 'l2f-note'; p.dir = 'auto'; p.textContent = note;
        box.querySelector('.r28-who').appendChild(p);
      }
    }
    return done;
  } });
})();
