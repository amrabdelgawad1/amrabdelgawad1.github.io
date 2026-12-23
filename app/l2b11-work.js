// Lane 2 batch 11, no database changes: a CSV cleaner that joins owners across files (#listclean), reading a court
// notice PDF into Seller finder, long-term follow-up drafts on #fsbo, reply speed on #inbox, and column setups for
// county files on the lead list upload. Nothing here sends, calls or texts.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, num, card, empty, pill, opt, f, table } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };
  const day = d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' });

  // ---------- CSV ----------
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
  const csvCell = v => { v = v == null ? '' : String(v); if (/^[=@\t\r]/.test(v) || /^[+\-](?![\d\s().-]*$)/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function download(name, rows){
    const url = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type:'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  // ---------- list cleaner ----------
  // key, column name in the result, patterns tried in order against the file's headings
  const COLS = [
    ['m_addr', 'Mailing address', [/mail.*(addr|street|line ?1)/i, /owner.*address/i]], ['m_city', 'Mailing city', [/mail.*city|owner.*city/i]], ['m_state', 'Mailing state', [/mail.*state|owner.*state/i]], ['m_zip', 'Mailing ZIP', [/mail.*zip|owner.*zip/i]],
    ['owner', 'Owner name', [/^owner ?(1)? ?(full )?name$/i, /owner|taxpayer/i, /name/i]], ['phone2', 'Phone 2', [/phone ?2|second.*phone|alt.*phone/i]], ['phone', 'Phone', [/phone|mobile|cell/i]], ['email', 'Email', [/e-?mail/i]],
    ['address', 'Property address', [/(situs|property|site).*(addr|street)/i, /^(property )?address$|^street/i]], ['city', 'City', [/^(situs |property )?city$/i]], ['state', 'State', [/^(situs |property )?state$|^st$/i]], ['zip', 'ZIP', [/^(situs |property )?(zip|postal)/i]],
    ['county', 'County', [/county/i]], ['sold', 'Last sale date', [/(last )?(sale|sold|transfer|deed|purchase).*date|date.*(sale|sold)/i]], ['units', 'Units', [/units/i]]
  ];
  function guess(heads){
    const used = new Set(), map = {};
    COLS.forEach(([k, , res]) => { for (const re of res) { const i = heads.findIndex((h, n) => !used.has(n) && re.test(h.trim())); if (i >= 0) { used.add(i); map[k] = i; break; } } });
    return map;
  }
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(street)\b/g, 'st').replace(/\b(road)\b/g, 'rd').replace(/\b(avenue)\b/g, 'ave').replace(/\b(drive)\b/g, 'dr').replace(/\s+/g, ' ').trim();
  function clean(files, today){
    const groups = new Map(), out = []; let read = 0;
    files.forEach(file => {
      const map = guess(file.rows[0]);
      file.rows.slice(1).forEach(row => {
        const r = {}; COLS.forEach(([k]) => { r[k] = map[k] != null ? String(row[map[k]] || '').trim() : ''; }); read++;
        const key = norm(r.owner) && norm(r.m_addr) ? norm(r.owner) + '|' + norm(r.m_addr) + '|' + r.m_zip.slice(0, 5) : '';
        let g = key && groups.get(key);
        if (!g) { g = { r, homes:new Map(), files:new Set() }; out.push(g); if (key) groups.set(key, g); }
        else COLS.forEach(([k]) => { if (!g.r[k]) g.r[k] = r[k]; });
        g.files.add(file.name);
        const home = norm(r.address); if (home && !g.homes.has(home)) g.homes.set(home, r);
      });
    });
    out.forEach(g => {
      const r = g.r, sales = [...g.homes.values()].map(x => Date.parse(x.sold)).filter(t => t > 0 && t < today);
      g.years = sales.length ? Math.floor((today - Math.min(...sales)) / (365.25 * 864e5)) : null;
      g.units = [...g.homes.values()].reduce((n, x) => n + (+x.units || 0), 0);
      g.away = !!r.m_addr && !!r.address && norm(r.m_addr) !== norm(r.address);
      g.outState = !!r.m_state && !!r.state && norm(r.m_state) !== norm(r.state);
      // long ownership, and it is not just the home they live in
      g.tired = g.years >= 10 && (g.homes.size > 1 || g.units > 1 || g.away);
    });
    return { rows:out, read };
  }
  const OUT = ['Owner name', 'Phone', 'Phone 2', 'Email', 'Property address', 'City', 'State', 'ZIP', 'County', 'Mailing address', 'Mailing city', 'Mailing state', 'Mailing ZIP'];
  const outRows = list => [OUT.concat(['Properties', 'Other properties', 'Years owned', 'Units', 'Absentee', 'Out of state', 'Tired landlord', 'Files'])].concat(list.map(g => {
    const r = g.r, others = [...g.homes.values()].map(x => x.address).filter(a => norm(a) !== norm(r.address));
    return [r.owner, r.phone, r.phone2, r.email, r.address, r.city, r.state, r.zip, r.county, r.m_addr, r.m_city, r.m_state, r.m_zip, g.homes.size || '', others.join('; '), g.years == null ? '' : g.years, g.units || '', g.away ? 'yes' : '', g.outState ? 'yes' : '', g.tired ? 'yes' : '', [...g.files].join('; ')];
  }));
  V.listclean = { title:'List cleaner', sec:'owner', async open(el){
    const body = PX.page(el, 'Numbers', 'List cleaner', 'Pick one or more county or list files. The same owner at the same mailing address becomes one row, with their other properties beside it. The files stay on this device.');
    body.innerHTML = '<div class="p-card l2e"><label class="px-wide">CSV files<input type="file" accept=".csv,text/csv" multiple data-files></label><div data-out role="status"></div></div>';
    const out = body.querySelector('[data-out]'); let res = null;
    body.querySelector('[data-files]').addEventListener('change', async e => {
      const files = [];
      for (const file of [...e.target.files].slice(0, 20)) {
        if (file.size > 15e6) { out.innerHTML = '<p class="p-hint">One file is over 15 MB. Split it and try again.</p>'; return; }
        const rows = parse((await file.text()).replace(/^﻿/, '')); if (rows.length > 1) files.push({ name:file.name, rows });
      }
      if (!files.length) { out.innerHTML = empty('No rows found.'); return; }
      res = clean(files, Date.now());
      if (!res.rows.some(g => g.r.owner || g.r.address)) { out.innerHTML = empty('No owner or address column was recognised. Check the first line of the file has headings.'); return; }
      const count = k => res.rows.filter(g => g[k]).length;
      out.innerHTML = table(['What', 'Count'], [['Rows read', res.read], ['Rows after joining', res.rows.length], ['More than one property', res.rows.filter(g => g.homes.size > 1).length], ['Absentee owners', count('away')], ['Out of state owners', count('outState')], ['Tired landlord signals', count('tired')]].map(x => '<tr><td>' + x[0] + '</td><td>' + num(x[1]) + '</td></tr>')) +
        '<p class="p-hint">Tired landlord means owned 10 years or more, and more than one property or unit, or mail going somewhere else. It needs a sale date column.</p>' +
        '<div class="px-tools"><button type="button" class="p-btn" data-get="all">Download all</button><button type="button" class="p-btn is-ghost" data-get="tired">Download tired landlords</button></div>';
    });
    out.addEventListener('click', e => {
      const b = e.target.closest('[data-get]'); if (!b || !res) return;
      const list = b.dataset.get === 'tired' ? res.rows.filter(g => g.tired) : res.rows;
      if (!list.length) return toast('Nothing to download.');
      download(b.dataset.get === 'tired' ? 'tired-landlords.csv' : 'cleaned-list.csv', outRows(list));
    });
  } };

  // ---------- read a notice PDF into Seller finder ----------
  let pdfLoad = null;
  const pdfLib = () => {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return pdfLoad = pdfLoad || new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/app/vendor/pdfjs/pdf.min.js?v=1'; s.onload = () => res(window.pdfjsLib); s.onerror = () => { pdfLoad = null; rej(new Error('load')); }; document.head.appendChild(s); });
  };
  async function pdfText(file){
    const lib = await pdfLib(); lib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdfjs/pdf.worker.min.js?v=1';
    const doc = await lib.getDocument({ data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false }).promise;
    let text = '';
    for (let p = 1; p <= Math.min(doc.numPages, 50) && text.length < 40000; p++) {
      const items = (await (await doc.getPage(p)).getTextContent()).items;
      text += items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join('') + '\n\n';
    }
    return text.replace(/[ \t]+\n/g, '\n').trim();
  }
  wrap('sellerfinder', async el => {
    const add = () => {
      const form = el.querySelector('form[data-sfform="notice"]'); if (!form || form.querySelector('[data-pdf]')) return;
      const box = document.createElement('label'); box.className = 'px-wide';
      box.innerHTML = '<span>Or read a notice PDF you downloaded</span><input type="file" accept="application/pdf,.pdf" data-pdf><small class="p-hint" role="status"></small>';
      form.prepend(box);
      box.querySelector('input').addEventListener('change', async e => {
        const file = e.target.files[0], msg = box.querySelector('[role=status]'); if (!file) return;
        msg.textContent = 'Reading…';
        try {
          const text = await pdfText(file);
          if (!text) { msg.textContent = 'This PDF is a picture with no text in it. Type or paste the notice instead.'; return; }
          form.elements.text.value = text.slice(0, 40000); form.elements.text.dispatchEvent(new Event('input', { bubbles:true }));
          msg.textContent = text.length > 40000 ? 'Only the first part fits. Press Read notices, then check the rest of the file.' : 'Text added. Press Read notices.';
        } catch (x) { msg.textContent = 'Couldn’t read that PDF.'; }
      });
    };
    add(); new MutationObserver(add).observe(el.querySelector('.p-wrap') || el, { childList:true, subtree:true });
  });

  // ---------- long-term follow-up drafts ----------
  const draft = l => {
    const first = String(l.seller_name || '').trim().split(/\s+/)[0], where = l.address ? ' about ' + l.address : '';
    return 'Hi' + (first ? ' ' + first : '') + ', it is me again' + where + '. We spoke a while ago. Has anything changed with your plans to sell? Reply STOP to opt out';
  };
  wrap('fsbo', async (el, ok) => {
    const w = el.querySelector('.p-wrap'); if (!w) return;
    const d = document.createElement('details'); d.className = 'p-card'; d.classList.add('l2e'); d.innerHTML = '<summary>Long-term follow-up drafts</summary><div data-out></div>'; w.appendChild(d);
    let done = false;
    d.addEventListener('toggle', async () => {
      if (!d.open || done) return; done = true;
      const out = d.querySelector('[data-out]');
      const r = await safe(db().from('fsbo_leads').select('id,seller_name,phone,address,status,next_follow_up,dnc').eq('status', 'follow_up').order('next_follow_up').limit(500));
      if (!ok()) return;
      if (r.error) { done = false; out.innerHTML = empty('Couldn’t load your sellers.'); return; }
      const soon = isoDay(new Date(Date.now() + 7 * 864e5));
      const rows = (r.data || []).filter(l => !l.dnc && l.next_follow_up && l.next_follow_up <= soon).slice(0, 30);
      out.innerHTML = rows.length ? '<p class="p-hint">Follow-ups due in the next 7 days. Text only someone who said yes to texts; otherwise call. You send it from your own phone.</p>' +
        rows.map(l => '<article class="l2e-draft" data-phone="' + esc(l.phone) + '"><b dir="auto">' + esc(l.seller_name || l.phone) + '</b> <small>' + esc(day(l.next_follow_up)) + '</small><p dir="auto">' + esc(draft(l)) + '</p><div class="px-tools"><button type="button" class="p-btn is-ghost" data-copy>Check consent and copy</button><span role="status"></span></div></article>').join('') : empty('No follow-ups due this week.');
    });
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const art = b.closest('.l2e-draft'), msg = art.querySelector('[role=status]'); b.disabled = true;
      const s = await safe(db().rpc('text_consent_status', { p_phone:art.dataset.phone })); b.disabled = false;
      if (s.error) { msg.textContent = 'Couldn’t check consent. Nothing was copied.'; return; }
      const last = (s.data || [])[0];
      if (!last || last.status !== 'given') { msg.textContent = 'No yes to texts on file, so call instead.'; return; }
      try { await navigator.clipboard.writeText(art.querySelector('p').textContent); msg.textContent = 'Copied.'; } catch (x) { msg.textContent = 'Couldn’t copy. Select the text instead.'; }
    });
  });

  // ---------- speed to lead on Site messages ----------
  const span = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + ' min' : m < 2880 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : Math.floor(m / 1440) + ' days'; };
  wrap('inbox', async (el, ok) => {
    const body = el.querySelector('.px-body'); if (!body) return;
    const box = document.createElement('div'); box.className = 'p-card'; box.classList.add('l2e');
    let msgs = [];
    const load = async () => { const r = await safe(db().rpc('contact_inbox')); if (r.error) return false; msgs = r.data || []; return true; };
    const draw = () => {
      const waiting = msgs.filter(m => m.status === 'new' || m.status === 'read').sort((a, b) => a.created_at.localeCompare(b.created_at));
      const times = msgs.filter(m => m.status === 'replied' && m.status_at).map(m => new Date(m.status_at) - new Date(m.created_at)).sort((a, b) => a - b);
      box.innerHTML = '<b>Speed to lead</b>' + (times.length ? '<p><span>Typical time to reply: ' + esc(span(times[Math.floor(times.length / 2)])) + '</span></p>' : '<p class="p-hint">Mark a message replied to start measuring.</p>') +
        (waiting.length ? waiting.slice(0, 5).map(m => '<div class="p-row"><a href="#inbox/' + m.id + '" dir="auto">' + esc(m.name) + '</a>' + pill(span(Date.now() - new Date(m.created_at)), Date.now() - new Date(m.created_at) > 36e5 ? 'no' : 'ok') + '</div>').join('') : '<p class="p-hint">Nobody is waiting.</p>');
    };
    if (!await load() || !ok()) return;
    draw(); body.parentNode.insertBefore(box, body);
    // replying or marking redraws the list below, so read the statuses again
    body.addEventListener('click', e => { if (e.target.closest('[data-st],[data-del]')) setTimeout(async () => { if (await load() && box.isConnected) draw(); }, 1500); });
    const tick = setInterval(() => { if (!box.isConnected) return clearInterval(tick); draw(); }, 60000);
  });

  // ---------- column setups for county files on the lead list upload ----------
  const KEY = 'l2ColumnSetups';
  const setups = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  function upload(el){
    const map = el.querySelector('#llMap'), selects = map ? [...map.querySelectorAll('select[data-map]')] : [];
    const county = ((el.querySelector('#llCounty') || {}).value || '').trim();
    if (!selects.length || map.querySelector('.l2e-setup')) return;
    const bar = document.createElement('div'); bar.className = 'px-tools'; bar.classList.add('l2e-setup');
    bar.innerHTML = '<button type="button" class="p-btn is-ghost" data-keep>Save this column setup for the county</button><span class="p-hint" role="status"></span>';
    map.appendChild(bar);
    const saved = setups()[county.toLowerCase()];
    if (!county || !saved) return;
    // columns are remembered by heading, so a new file with the same headings lines up even if the order changed
    const want = selects.map(s => [s, [...s.options].find(o => o.value !== '' && o.textContent === saved[s.dataset.map])]).filter(x => x[1] && x[0].value !== x[1].value);
    if (!want.length) return;
    const msg = bar.querySelector('[role=status]'); msg.textContent = 'This county has a saved setup.';
    const use = document.createElement('button'); use.type = 'button'; use.className = 'p-btn'; use.textContent = 'Use it'; bar.appendChild(use);
    use.addEventListener('click', async () => {
      // the page redraws these boxes after each change, so look each one up again
      for (const [s, o] of want) { const now = el.querySelector('#llMap select[data-map="' + s.dataset.map + '"]'); if (!now) continue; now.value = o.value; now.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 150)); }
    });
  }
  wrap('lists', async el => {
    if (!isOwner()) return;
    const host = el.querySelector('.p-wrap'); if (!host) return;
    new MutationObserver(() => upload(el)).observe(host, { childList:true, subtree:true });
    host.addEventListener('click', e => {
      const b = e.target.closest('[data-keep]'); if (!b) return;
      const msg = b.parentNode.querySelector('[role=status]'), county = el.querySelector('#llCounty').value.trim();
      if (!county) { msg.textContent = 'Type the county first.'; return; }
      const set = {}; el.querySelectorAll('#llMap select[data-map]').forEach(s => { if (s.value !== '') set[s.dataset.map] = s.options[s.selectedIndex].textContent; });
      const all = setups(); all[county.toLowerCase()] = set;
      try { localStorage.setItem(KEY, JSON.stringify(all)); msg.textContent = 'Saved on this device.'; } catch (x) { msg.textContent = 'Couldn’t save that. Try again.'; }
    });
  });
})();
