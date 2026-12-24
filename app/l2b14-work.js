// Lane 2 batch 14: starter message templates for clients, reps and buyers on #templates, a callback date read from
// the Calling queue note, and court notice PDFs turned into a lead list file on #listclean. Nothing here sends.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, num, opt, table, STATES } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };

  // ---------- starter templates (English: they go to US clients, reps and buyers; edit them in the list) ----------
  const STARTERS = [
    ['client', 'sms', 'Client: quick update', null, 'Hi {first_name}, {my_name} here. Today’s calls are done and your update is ready. Want the short version by text or on a call?'],
    ['client', 'sms', 'Client: check in', null, 'Hi {first_name}, {my_name} here. Checking in on last week’s leads. Is anything holding you up on your side?'],
    ['buyer', 'sms', 'Buyer: confirm your buy box', null, 'Hi {first_name}, {my_name} here. Are you still buying, and has your area or price range changed?'],
    ['other', 'sms', 'Rep: shift reminder', null, 'Hi {first_name}, a reminder that your shift starts soon. Reply if anything changed.'],
    ['other', 'email', 'Rep: welcome', 'Welcome to the team', 'Hi {first_name},\n\nWelcome. Sign in to the portal, open the Handbook, then look at your tasks for this week. Ask me anything.\n\n{my_name}'],
    ['other', 'email', 'Rep: feedback after calls', 'Your calls this week', 'Hi {first_name},\n\nI listened to your calls. One thing that went well:\n\nOne thing to try next:\n\n{my_name}'],
    ['seller', 'email', 'Seller: after no answer', 'Your property', 'Hi {first_name},\n\nI tried to reach you about {property}. When is a good time to talk?\n\n{my_name}']
  ];
  wrap('templates', async (el, ok) => {
    if (!isOwner()) return;
    const w = el.querySelector('.p-wrap'); if (!w) return;
    const have = await safe(db().from('outreach_templates').select('title').limit(1000));
    if (!ok() || have.error) return;
    const titles = new Set((have.data || []).map(x => x.title));
    const missing = STARTERS.filter(s => !titles.has(s[2]));
    if (!missing.length) return;
    const box = document.createElement('div'); box.className = 'p-card'; box.classList.add('l2h');
    box.innerHTML = '<p class="p-hint">Ready-made messages for clients, reps and buyers. They are saved as your own, not shared with the team, so you can edit them first.</p><button type="button" class="p-btn is-ghost">Add starter templates</button><span role="status"></span>';
    w.appendChild(box);
    box.querySelector('button').addEventListener('click', async e => {
      e.target.disabled = true;
      const r = await safe(db().from('outreach_templates').insert(missing.map(s => ({ audience:s[0], channel:s[1], title:s[2], subject:s[3], body:s[4], shared:false }))).select('id'));
      if (r.error) { e.target.disabled = false; box.querySelector('[role=status]').textContent = 'Couldn’t add them. Try again.'; return; }
      toast('Templates added.'); V.templates.open(el, ok);
    });
  });

  // ---------- callback date read from the note on the Calling queue ----------
  const nice = iso => fmtDay(iso, { weekday:'short', month:'short', day:'numeric' });
  const dated = text => { const d = window.L2Later && window.L2Later(text); if (!d) return ''; const iso = isoDay(d); return iso >= isoDay(new Date()) ? iso : ''; };
  document.addEventListener('input', e => {
    const note = e.target; if (!note.matches || !note.matches('[data-l2q="note"], [data-r28cb] input[name=n]')) return;
    const holder = note.closest('label, div'); if (!holder) return;
    let hint = holder.parentNode.querySelector('.l2h-later');
    const iso = dated(note.value);
    if (!iso) { if (hint) hint.remove(); return; }
    if (!hint) { hint = document.createElement('p'); hint.className = 'p-hint'; hint.classList.add('l2h-later', 'px-wide'); holder.after(hint); }
    if (hint.dataset.iso === iso) return;
    hint.dataset.iso = iso;
    hint.innerHTML = '<span>Call back date in the note: ' + esc(nice(iso)) + '</span> <button type="button" class="p-btn is-ghost" data-l2hdate="' + iso + '">Use this date</button>';
  });
  const setDate = (root, iso) => { const d = root.querySelector('[data-r28cb] input[name=d]'); if (!d) return; d.value = iso; ['input', 'change'].forEach(t => d.dispatchEvent(new Event(t, { bubbles:true }))); };
  // capture: the queue redraws on its own click handler, so read what we need first
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-l2hdate]'); if (!b) return;
    const iso = b.dataset.l2hdate, form = b.closest('[data-r28cb]');
    if (form) { setDate(form.parentNode, iso); return; }
    const card = b.closest('.r28-lead'); if (!card) return;
    const root = card.parentNode, cb = card.querySelector('[data-r28out="Callback"]');
    if (!cb) return;
    cb.click();
    setTimeout(() => setDate(root.isConnected ? root : document, iso), 50);
  }, true);

  // ---------- court notice PDFs to a lead list file ----------
  let pdfLoad = null;
  const pdfLib = () => {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return pdfLoad = pdfLoad || new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/app/vendor/pdfjs/pdf.min.js?v=1'; s.onload = () => res(window.pdfjsLib); s.onerror = () => { pdfLoad = null; rej(new Error('load')); }; document.head.appendChild(s); });
  };
  async function pdfText(file){
    const lib = await pdfLib(); lib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdfjs/pdf.worker.min.js?v=1';
    const doc = await lib.getDocument({ data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false }).promise;
    let text = '';
    for (let p = 1; p <= Math.min(doc.numPages, 50) && text.length < 200000; p++) {
      const items = (await (await doc.getPage(p)).getTextContent()).items;
      text += items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join('') + '\n\n';
    }
    return text.replace(/[ \t]+\n/g, '\n').trim();
  }
  const csvCell = v => { v = v == null ? '' : String(v); if (/^[=@\t\r]/.test(v) || /^[+\-](?![\d\s().-]*$)/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function noticeBox(host){
    const box = document.createElement('div'); box.className = 'p-card'; box.classList.add('l2h');
    box.innerHTML = '<b>Court notice PDFs to a lead list</b><p class="p-hint">Pick estate notices you downloaded. Check every name and address against the notice: the address found can belong to a lawyer or the court. Then upload the file on Lead lists.</p>' +
      '<div class="l2h-row"><label>County<input type="text" maxlength="80" data-county></label><label>State<select data-state>' + opt('', 'State', true) + STATES.map(s => opt(s, s, false)).join('') + '</select></label></div>' +
      '<label class="px-wide">Notice PDFs<input type="file" accept="application/pdf,.pdf" multiple data-pdfs></label><div data-out role="status"></div>';
    host.appendChild(box);
    const out = box.querySelector('[data-out]'); let found = [], run = 0;
    box.querySelector('[data-pdfs]').addEventListener('change', async e => {
      const mine = ++run, files = [...e.target.files].slice(0, 30), county = box.querySelector('[data-county]').value.trim(), state = box.querySelector('[data-state]').value;
      found = []; if (!files.length) return;
      out.textContent = 'Reading…';
      const seen = new Set(); let unread = 0;
      for (const file of files) {
        try {
          const list = window.L8Notices(await pdfText(file), county, state);
          if (!list.length) unread++;
          list.forEach(r => { const k = (r.owner_name + '|' + (r.case_no || r.address)).toLowerCase(); if (!seen.has(k)) { seen.add(k); found.push(r); } });
        } catch (x) { unread++; }
      }
      if (mine !== run) return;
      out.innerHTML = '<p><span>Estate names found: ' + num(found.length) + '</span></p>' + (unread ? '<p class="p-hint"><span>Files with no notice read: ' + num(unread) + '</span></p>' : '') +
        (found.length ? table(['Name', 'Address'], found.slice(0, 50).map(r => '<tr><td dir="auto">' + esc(r.owner_name) + '</td><td dir="auto">' + esc(r.address || '') + '</td></tr>')) + '<button type="button" class="p-btn" data-get>Download lead list</button>' : '');
    });
    out.addEventListener('click', e => {
      if (!e.target.closest('[data-get]')) return;
      const data = [['Owner name', 'Address', 'State', 'County', 'Case number', 'Note']].concat(found.map(r => [r.owner_name, r.address, r.state, r.county, r.case_no, r.note]));
      const url = URL.createObjectURL(new Blob(['\uFEFF' + data.map(r => r.map(csvCell).join(',')).join('\r\n')], { type:'text/csv' }));
      const a = document.createElement('a'); a.href = url; a.download = 'court-notice-leads.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
  }
  wrap('listclean', async el => { const host = el.querySelector('.px-body'); if (host && window.L8Notices) noticeBox(host); });
})();
