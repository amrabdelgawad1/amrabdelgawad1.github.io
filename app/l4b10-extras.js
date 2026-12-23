// Lane 4 batch 10 (Dec 22 2026): closing statement reader, cash buyer finder and a list of outside websites. Owner only.
//   #dealextras    the list of these pages
//   #closingread   find the fee on a closing statement and record it (deal_fees; the database then keeps Cash in step)
//   #buyerfinder   group repeat buyers in a county sales file (read on this device, never uploaded)
//   #websites      outside sites you use; names and links only, on this device. Logins belong in a password manager
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span></div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const day = d => d ? fmtDay(String(d).slice(0, 10) + 'T12:00', { month:'short', day:'numeric', year:'numeric' }) : '-';

  const PAGES = [
    ['closingread', 'Closing statement reader', 'Find your fee on the statement and record it in Cash.'],
    ['buyerfinder', 'Cash buyer finder', 'Repeat buyers from a county sales file.'],
    ['websites', 'Websites you sign in to', 'Title companies, county portals and other outside sites.']
  ];
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="Closing and buyer extras">' + PAGES.map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.dealextras = { title:'Closing and buyer extras', sec:'owner', open(el, ok){
    const body = page(el, 'Deals', 'Closing and buyer extras', 'Record a fee, find repeat buyers and keep your outside sites together.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-hub">' + PAGES.map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};
  function make(key, sub, open){
    const p = PAGES.find(x => x[0] === key);
    V[key] = { title:p[1], sec:'owner', async open(el, ok){
      const body = page(el, 'Deals', p[1], sub);
      if (!ok() || !isOwner()) return;
      body.innerHTML = nav(key) + '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok);
    }};
  }

  // ---------- closing statement ----------
  const MONEY = /\$\s?\d[\d,]*(?:\.\d{2})?|\b\d{1,3}(?:,\d{3})+(?:\.\d{2})?\b|\b\d+\.\d{2}\b/g;
  const FEE = /assign\w*\s+(?:of\s+contract\s+)?fee|assignment|wholesale|consulting fee|marketing fee|finder/i;
  // Lines that name a fee, assignment fees first; amounts under $100 are ignored
  function findFees(text){
    const out = [];
    String(text || '').split(/\r?\n/).forEach(line => {
      const named = FEE.test(line); if (!named && !/\bfee\b/i.test(line)) return;
      const all = (line.match(MONEY) || []).map(x => parseFloat(x.replace(/[$,\s]/g, ''))).filter(x => x >= 100);
      if (all.length) out.push({ line:line.trim().slice(0, 160), amount:all[all.length - 1], named });
    });
    return out.sort((a, b) => b.named - a.named).slice(0, 8);
  }
  function findDate(text){
    const m = String(text || '').match(/(?:closing|settlement|disbursement)\s*date\s*[:\-]?\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i);
    return m ? m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0') : '';
  }
  window.L4Fees = { findFees, findDate };
  const script = src => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = no; document.head.append(s); });
  async function pdfText(file){
    if (!window.pdfjsLib) await script('vendor/pdfjs/pdf.min.js?v=1');
    const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdfjs/pdf.worker.min.js?v=1';
    const pdf = await lib.getDocument({ data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false }).promise;
    const lines = [];
    for (let p = 1; p <= Math.min(pdf.numPages, 20); p++) {
      const rows = new Map(), content = await (await pdf.getPage(p)).getTextContent();
      // Words at about the same height are one line
      content.items.forEach(i => { const y = Math.round(i.transform[5] / 3); if (!rows.has(y)) rows.set(y, []); rows.get(y).push(i); });
      [...rows.keys()].sort((a, b) => b - a).forEach(y => lines.push(rows.get(y).sort((a, b) => a.transform[4] - b.transform[4]).map(i => i.str).join(' ')));
    }
    return lines.join('\n');
  }
  make('closingread', 'Open the statement or paste its text. It is read on this device. Nothing is recorded until you confirm.', async (box, ok) => {
    const L = window.L4Tools; if (!L) { box.innerHTML = empty('The deals tool did not load. Reload the page.'); return; }
    const d = await L.deals(); if (!ok()) return;
    if (d.error) { box.innerHTML = '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>'; return; }
    box.innerHTML = '<section class="p-card"><div class="px-form">' + f('Statement file (PDF or text)', '<input type="file" data-c10file accept=".pdf,.txt,application/pdf,text/plain">', 'px-wide') +
      f('Or paste the text', '<textarea data-c10text rows="7" dir="auto"></textarea>', 'px-wide') + '</div><div class="px-tools">' + btn('data-c10read', 'Find the fee') + '</div><p class="p-hint" role="status" data-c10say></p></section><div data-c10res></div>';
    const q = s => box.querySelector(s), say = t => { q('[data-c10say]').textContent = t; }, res = q('[data-c10res]');
    let fees = null;
    q('[data-c10file]').addEventListener('change', async e => {
      const file = e.target.files[0]; if (!file) return;
      if (file.size > 8e6) return say('That file is too large. Keep it under 8 MB.');
      say('Reading the file…');
      try { const text = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name) ? await pdfText(file) : await file.text(); if (!ok()) return; q('[data-c10text]').value = text; say(text.trim() ? 'Read. Now press Find the fee.' : 'No text found. A scanned page cannot be read; type the amount instead.'); }
      catch (x) { say('The file could not be read. Paste the text instead.'); }
    });
    const current = () => { const id = res.querySelector('[name=deal]').value; return (fees || []).find(x => String(x.deal_id) === id); };
    const drawCurrent = () => {
      const row = current(), el = res.querySelector('[data-c10now]');
      el.innerHTML = !row ? esc('No fee is saved for this deal yet.') : esc('Saved now:') + ' ' + ltr(usd(row.fee)) + ' ' + pill(row.status === 'received' ? 'Received' : row.status === 'lost' ? 'Lost' : 'Expected', row.status === 'received' ? 'ok' : 'plain');
      res.querySelector('[data-c10save]').disabled = !!row && row.status !== 'expected';
    };
    on(box, 'click', '[data-c10read]', async () => {
      const text = q('[data-c10text]').value;
      if (!text.trim()) return say('Open a file or paste the text first.');
      const r = await safe(db().from('deal_fees').select('id,deal_id,status,fee,my_pct').limit(2000)); if (!ok()) return;
      if (r.error) return say('Could not load your saved records. Try again.');
      fees = r.data || []; say('');
      const found = findFees(text);
      if (!d.rows.length) { res.innerHTML = empty('No deals yet.'); return; }
      res.innerHTML = '<section class="p-card"><h3>' + esc('Record the fee') + '</h3>' +
        (found.length ? found.map((x, i) => '<label class="l4-check"><input type="radio" name="c10pick" value="' + i + '"' + (i ? '' : ' checked') + '> <span><b dir="ltr">' + esc(usd(x.amount)) + '</b><br><small data-no-ar dir="auto">' + esc(x.line) + '</small></span></label>').join('') : hint('No fee line was found. Type the amount yourself.')) +
        '<form class="px-form" data-c10form novalidate>' + f('Deal', '<select name="deal">' + d.rows.map(x => opt(x.id, x.label, false)).join('') + '</select>') + f('Full fee ($)', '<input type="number" name="fee" min="0" step="0.01" value="' + esc(found[0] ? found[0].amount : '') + '">') +
        f('Received on', '<input type="date" name="on" max="' + isoDay(new Date()) + '" value="' + esc(findDate(text) || isoDay(new Date())) + '">') + '</form><p class="p-hint" data-c10now></p><div class="px-tools">' + btn('data-c10save', 'Record as received') + '<a class="p-btn is-ghost" href="/app/deals/">' + esc('Deal CRM') + '</a></div><p class="p-hint" role="status" data-c10done></p>' +
        hint('Check the number against the statement. A partner split is applied from the deal in the Deal CRM. A fee already received or lost is changed there, not here.') + '</section>';
      drawCurrent();
      res.querySelector('[name=deal]').addEventListener('change', () => { drawCurrent(); reset(); });
      res.addEventListener('input', reset);
      res.querySelectorAll('[name=c10pick]').forEach(x => x.addEventListener('change', () => { res.querySelector('[name=fee]').value = found[+x.value].amount; reset(); }));
    });
    function reset(){ const b = res.querySelector('[data-c10save]'); if (b && b.dataset.sure) { delete b.dataset.sure; b.textContent = 'Record as received'; } }
    on(box, 'click', '[data-c10save]', async (e, b) => {
      const form = res.querySelector('[data-c10form]'), done = res.querySelector('[data-c10done]');
      const fee = Math.round(parseFloat(form.elements.fee.value) * 100) / 100, when = form.elements.on.value;
      if (!(fee > 0 && fee < 1e8)) { done.textContent = 'Enter the fee first.'; return; }
      if (!when || when > isoDay(new Date())) { done.textContent = 'Pick the day the money arrived.'; return; }
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to add it to Cash'; return; }
      b.disabled = true;
      const row = current(), patch = { fee, status:'received', received_on:when };
      // Only a new fee or an expected one is written
      const r = row ? await safe(db().from('deal_fees').update(patch).eq('id', row.id).eq('status', 'expected').select('id'))
        : await safe(db().from('deal_fees').insert(Object.assign({ deal_id:form.elements.deal.value }, patch)).select('id'));
      if (!ok()) return;
      if (r.error || (row && !(r.data || []).length)) { b.disabled = false; reset(); done.textContent = 'Not saved. Check the deal in the Deal CRM and try again.'; return; }
      done.textContent = 'Saved. It is in Cash as deal income.';
    });
  });

  // ---------- cash buyer finder ----------
  function parseCsv(text){
    const rows = []; let row = [], cur = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else quoted = false; } else cur += c; }
      else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.some(x => x.trim())) rows.push(row);
    return rows;
  }
  const ENDINGS = /\b(LLC|L L C|INC|INCORPORATED|CORP|CORPORATION|CO|COMPANY|LP|LLP|LTD|TRUST|TRUSTEE|HOLDINGS?|PROPERTIES|PROPERTY|INVESTMENTS?|GROUP|PARTNERS)\b/g;
  const clean = n => String(n || '').toUpperCase().replace(/[.']/g, '').replace(/[^A-Z0-9]+/g, ' ').trim();
  // Same company written two ways groups together; the endings stay out of the match
  const keyOf = n => { const c = clean(n).replace(/\bL L C\b/g, 'LLC'); return c.replace(ENDINGS, '').replace(/\s+/g, ' ').trim() || c; };
  const isFirm = n => /\b(LLC|L L C|INC|CORP|CORPORATION|LP|LLP|LTD|TRUST|HOLDINGS?|PROPERTIES|INVESTMENTS?|GROUP|PARTNERS|HOMES|CAPITAL|VENTURES|REALTY)\b/.test(clean(n));
  function group(rows, cols){
    const map = new Map();
    rows.forEach(r => {
      const name = String(r[cols.buyer] || '').trim(); if (!name) return;
      if (cols.loan >= 0 && parseFloat(String(r[cols.loan] || '').replace(/[$,\s]/g, '')) > 0) return;
      const k = keyOf(name), g = map.get(k) || { name, count:0, prices:[], last:'', where:'', firm:false };
      g.count++; g.firm = g.firm || isFirm(name);
      const price = cols.price >= 0 ? parseFloat(String(r[cols.price] || '').replace(/[$,\s]/g, '')) : NaN; if (price > 0) g.prices.push(price);
      const when = cols.date >= 0 ? new Date(String(r[cols.date] || '').trim()) : null, iso = when && !isNaN(when) ? isoDay(when) : '';
      if (iso >= g.last) { g.last = iso; if (cols.where >= 0) g.where = String(r[cols.where] || '').trim(); }
      map.set(k, g);
    });
    return [...map.values()].map(g => { const p = g.prices.sort((a, b) => a - b), m = p.length >> 1; g.middle = p.length ? (p.length % 2 ? p[m] : (p[m - 1] + p[m]) / 2) : null; return g; })
      .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));
  }
  window.L4Finder = { parseCsv, group, keyOf };
  const COLS = [['buyer', 'Buyer name column', /grantee|buyer|owner|purchaser/i], ['price', 'Sale price column', /price|amount|consideration/i], ['date', 'Sale date column', /date/i], ['where', 'Address column', /address|situs|location|property/i], ['loan', 'Loan amount column (rows with a loan are left out)', /loan|mortgage/i]];
  const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  make('buyerfinder', 'Download recorded sales from a county as a CSV file, then open it here. The file stays on this device.', async (box, ok) => {
    box.innerHTML = '<section class="p-card"><div class="px-form">' + f('County sales file (CSV)', '<input type="file" data-c10csv accept=".csv,text/csv">', 'px-wide') + '</div><p class="p-hint" role="status" data-c10say></p><div data-c10map></div></section><div data-c10res></div>' +
      hint('A repeat buyer with no loan is often a cash buyer, not always. Check county rules before you use the list, and contact people only in ways the law allows.');
    const q = s => box.querySelector(s), say = t => { q('[data-c10say]').textContent = t; };
    let head = [], rows = [], shown = [];
    const draw = () => {
      const cols = {}; COLS.forEach(([k]) => { cols[k] = +q('[data-c10col="' + k + '"]').value; });
      const res = q('[data-c10res]');
      if (cols.buyer < 0) { res.innerHTML = empty('Pick the buyer name column.'); return; }
      const min = +q('[data-c10min]').value, firms = q('[data-c10firm]').checked;
      shown = group(rows, cols).filter(g => g.count >= min && (!firms || g.firm));
      res.innerHTML = '<div class="px-tiles">' + tile(String(shown.length), 'Buyers found') + tile(String(shown.reduce((a, g) => a + g.count, 0)), 'Their purchases') + '</div>' +
        (shown.length ? card('Repeat buyers', '', table(['Buyer', 'Purchases', 'Middle price', 'Last purchase', 'Last address'], shown.slice(0, 200).map(g => tr(['<span data-no-ar dir="auto">' + esc(g.name) + '</span>', ltr(String(g.count)), ltr(g.middle == null ? '-' : usd(g.middle)), ltr(g.last ? day(g.last) : '-'), '<span data-no-ar dir="auto">' + esc(g.where) + '</span>']))) + '<div class="px-tools">' + btn('data-c10dl', 'Download the file') + '</div>') : empty('No buyers match. Lower the number of purchases.'));
    };
    q('[data-c10csv]').addEventListener('change', async e => {
      const file = e.target.files[0]; if (!file) return;
      if (file.size > 10e6) return say('That file is too large. Keep it under 10 MB.');
      const all = parseCsv((await file.text()).replace(/^\uFEFF/, '')); if (!ok()) return;
      if (all.length < 2) return say('The file has no rows.');
      head = all[0]; rows = all.slice(1); say('');
      q('[data-c10map]').innerHTML = '<div class="px-form">' + COLS.map(([k, label, re]) => { const found = head.findIndex(h => re.test(h));
        return f(label, '<select data-c10col="' + k + '">' + opt(-1, 'Not in the file', found < 0) + head.map((h, i) => opt(i, h || String(i + 1), i === found)).join('') + '</select>'); }).join('') +
        f('At least this many purchases', '<input type="number" data-c10min min="1" value="2">') + '<label class="l4-check px-wide"><input type="checkbox" data-c10firm checked> <span>' + esc('Companies and trusts only') + '</span></label></div>';
      draw();
    });
    box.addEventListener('change', e => { if (e.target.matches('[data-c10col],[data-c10min],[data-c10firm]')) draw(); });
    on(box, 'click', '[data-c10dl]', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + [['Buyer', 'Purchases', 'Middle price', 'Last purchase', 'Last address']].concat(shown.map(g => [g.name, g.count, g.middle, g.last, g.where])).map(r => r.map(cell).join(',')).join('\r\n')], { type:'text/csv' }));
      a.download = 'repeat-buyers-' + isoDay(new Date()) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  });

  // ---------- outside websites ----------
  const KEY = 'l4-websites';
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const https = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.href : ''; } catch (e) { return ''; } };
  make('websites', 'Names and links only. Keep user names and passwords in your password manager, never here.', async box => {
    const draw = note => {
      const list = load();
      box.innerHTML = '<section class="p-card"><form class="px-form" data-c10site novalidate>' + f('Name', '<input type="text" name="name" maxlength="80">') + f('Link', '<input type="url" name="url" maxlength="300" dir="ltr" placeholder="https://">') + f('Used for', '<input type="text" name="use" maxlength="120">', 'px-wide') +
        '<div class="px-wide"><button type="submit" class="p-btn">' + esc('Add') + '</button></div></form><p class="p-hint" role="status">' + esc(note || '') + '</p></section>' +
        card('Your websites', '', list.length ? list.map((x, i) => '<div class="p-row"><span><b dir="auto">' + esc(x.name) + '</b><br><small dir="auto">' + esc(x.use) + '</small></span><span class="px-tools"><a class="p-btn is-ghost" target="_blank" rel="noopener noreferrer" href="' + esc(https(x.url) || '#') + '">' + esc('Open') + '</a>' + btn('data-c10del="' + i + '"', 'Remove', true) + '</span></div>').join('') : empty('Nothing saved yet.')) +
        hint('This list is kept on this device only.');
      box.querySelector('[data-c10site]').addEventListener('submit', e => {
        e.preventDefault(); const el = e.target.elements, name = el.name.value.trim(), url = https(el.url.value.trim());
        if (!name || !url) { box.querySelector('[role=status]').textContent = 'Add a name and a link that starts with https, with no user name or password in it.'; return; }
        const next = load().concat({ name, url, use:el.use.value.trim() });
        draw(save(next) ? '' : 'Could not save on this device.');
      });
    };
    draw();
    on(box, 'click', '[data-c10del]', (e, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to remove'; return; } const list = load(); list.splice(+b.dataset.c10del, 1); save(list); draw(); });
  });
})();
