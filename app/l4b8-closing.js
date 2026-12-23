// Lane 4 batch 8 (Dec 22 2026): contract, closing and dispositions helpers. No database changes.
//   #closingtools   the list of these pages
//   #clauseplain    contract clauses in plain words          #closingday    closing day timeline
//   #sendcheck      checklist before sending a contract      #postclose     post-closing file checklist and archive
//   #contractdiff   what changed between two versions        #dispocheck    selling checklist per deal, ageing (owner)
//   #wirecheck      wire instruction safety checklist        #buyerexport   buyers list with consent notes (owner)
// Ticks are kept on this device (localStorage). Deals and buyers are only read. Nothing is sent. Not legal advice.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const load = (k, d) => { try { const v = JSON.parse(store(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => store(k, JSON.stringify(v));
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span></div>';
  const tiles = a => '<div class="px-tiles">' + a.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const day = d => d ? fmtDay(String(d).slice(0, 10) + 'T12:00', { weekday:'short', month:'short', day:'numeric', year:'numeric' }) : '-';
  const NOTLAW = 'Not legal advice. Have a real estate attorney in the property’s state review your contracts and closing steps.';

  const PAGES = [
    ['clauseplain', 'Clauses in plain words', 'What common contract clauses mean, to explain to a seller.', 'deals'],
    ['sendcheck', 'Checklist before sending', 'Names, dates, earnest money and inspection days.', 'deals'],
    ['contractdiff', 'Compare two versions', 'See what changed between two copies of a contract.', 'deals'],
    ['wirecheck', 'Wire safety checklist', 'Verify by phone before any money moves.', 'deals'],
    ['closingday', 'Closing day timeline', 'Who does what, and when.', 'deals'],
    ['postclose', 'After closing checklist', 'Finish the file and archive it.', 'deals'],
    ['dispocheck', 'Selling checklist by deal', 'Marketing and buyer steps, with ageing alerts.', 'owner'],
    ['buyerexport', 'Buyer list export', 'A file of your buyers with what they agreed to.', 'owner']
  ];
  const mine = () => PAGES.filter(p => p[3] !== 'owner' || isOwner());
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="Closing tools">' + mine().map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.closingtools = { title:'Closing tools', sec:'deals', open(el, ok){
    const body = page(el, 'Deals', 'Closing tools', 'From a contract ready to send to a finished file.');
    if (!ok()) return;
    body.innerHTML = '<div class="l4-hub">' + mine().map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};
  function make(key, sub, open){
    const p = PAGES.find(x => x[0] === key);
    V[key] = { title:p[1], sec:p[3], async open(el, ok){
      const body = page(el, 'Deals', p[1], sub);
      if (!ok() || (p[3] === 'owner' && !isOwner())) return;
      body.innerHTML = nav(key) + '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok, () => V[key].open(el, ok));
    }};
  }

  // ---------- ticks ----------
  const checks = (groups, done) => groups.map(([title, list], i) => '<section class="p-card"><h3>' + esc(title) + '</h3>' +
    list.map((s, j) => '<label class="l4-check"><input type="checkbox" data-c8tick="' + i + '.' + j + '"' + (done[i + '.' + j] ? ' checked' : '') + '> <span>' + esc(s) + '</span></label>').join('') + '</section>').join('');
  const total = groups => groups.reduce((a, g) => a + g[1].length, 0);
  const count = done => Object.values(done).filter(Boolean).length;
  const progress = (done, groups) => '<p class="p-hint" role="status"><span dir="ltr" data-c8count>' + count(done) + ' / ' + total(groups) + '</span> <span>' + esc('done') + '</span></p>';
  // One checklist kept per property. With archive, finished files can be put away and brought back
  function checklist(key, sub, groups, o){
    make(key, sub, async box => {
      const skey = 'l4-ck-' + key, lastKey = skey + '-last';
      let all = load(skey, {}) || {}, name = store(lastKey) || '';
      const id = () => name.trim().toLowerCase();
      const rec = () => all[id()] || { name:name.trim(), done:{} };
      const draw = () => {
        const r = rec(), others = Object.values(all).filter(x => x.name);
        box.innerHTML = '<section class="p-card l4-noprint"><div class="px-form">' + f('Property', '<input type="text" data-c8name maxlength="120" value="' + esc(name) + '">') + '</div>' + progress(r.done, groups) +
          (r.archived ? '<p class="p-hint">' + esc('Archived on') + ' ' + ltr(day(r.archived)) + '</p>' : '') + '</section>' + checks(groups, r.done) +
          '<div class="px-tools l4-noprint">' + btn('data-c8print', 'Print or save as PDF') + btn('data-c8clear', 'Clear the ticks', true) + (o.archive ? btn('data-c8arch', r.archived ? 'Take out of the archive' : 'Archive this file', true) : '') + '<span class="p-hint" role="status" data-c8say></span></div>' +
          (others.length ? '<section class="p-card l4-noprint"><h3>' + esc(o.archive ? 'Files' : 'Saved properties') + '</h3>' + others.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.name) + '</b><br><small><span dir="ltr">' + count(x.done) + ' / ' + total(groups) + '</span> ' + (x.archived ? '· ' + esc('Archived') : '') + '</small></span><span>' + btn('data-c8open="' + esc(x.name) + '"', 'Open', true) + '</span></div>').join('') + '</section>' : '') +
          hint(o.note);
      };
      draw();
      box.addEventListener('change', e => {
        const t = e.target;
        if (t.matches('[data-c8name]')) { name = t.value; store(lastKey, name); draw(); return; }
        if (!t.dataset.c8tick) return;
        const r = rec(); r.done[t.dataset.c8tick] = t.checked; all[id()] = r; put(skey, all);
        box.querySelector('[data-c8count]').textContent = count(r.done) + ' / ' + total(groups);
      });
      on(box, 'click', '[data-c8print]', () => window.print());
      on(box, 'click', '[data-c8clear]', (e, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to clear'; return; } delete all[id()]; put(skey, all); draw(); });
      on(box, 'click', '[data-c8open]', (e, b) => { name = b.dataset.c8open; store(lastKey, name); draw(); });
      on(box, 'click', '[data-c8arch]', () => {
        if (!id()) { box.querySelector('[data-c8say]').textContent = 'Type the property name first.'; return; }
        const r = rec(); if (r.archived) delete r.archived; else r.archived = isoDay(new Date()); all[id()] = r; put(skey, all); draw();
      });
    });
  }

  checklist('sendcheck', 'Go through this before a contract leaves your hands.', [
    ['People and property', ['Seller names match the deed or tax record', 'Everyone on title is listed and will sign', 'Your name or company name is correct', 'Address and parcel number match county records', 'Legal description is attached or referenced']],
    ['Money', ['Price is the number you agreed', 'Earnest money amount and due date are filled in', 'Who holds the earnest money is named', 'Who pays closing costs is written down']],
    ['Dates and exits', ['Inspection period has a number of days', 'Closing date is realistic for the title company', 'Ways you can cancel are clear', 'Assignment wording matches your plan']],
    ['Before you send', ['Required state disclosures are attached', 'No blank lines are left', 'An attorney has reviewed this form for this state', 'The seller had the chance to ask questions']]
  ], { note:NOTLAW });

  checklist('wirecheck', 'Wire fraud often starts with a convincing email. Do all of this before any money moves.', [
    ['Before you send or ask anyone to send', ['Call the title company on a number you found yourself, not one from the email', 'Read the account number and name back on that call', 'Check the sender’s email address letter by letter', 'Treat any change to wire instructions as fraud until proven on the phone', 'Never send bank details by plain email or text']],
    ['After sending', ['Call to confirm the money arrived', 'Keep the confirmation with the deal file']],
    ['If something looks wrong', ['Call your bank at once and ask for a recall', 'Call the title company', 'Report it at ic3.gov as soon as you can']]
  ], { note:'Speed matters most if money was sent to the wrong account. The portal never asks for or stores bank details.' });

  checklist('postclose', 'Finish the paperwork, then archive the file.', [
    ['Documents to keep', ['Signed contract and addenda', 'Assignment or resale contract', 'Settlement statement', 'Recorded deed or proof of recording', 'Title policy, if one was issued', 'Proof of funds and earnest money receipts']],
    ['Money', ['Fee received and checked against the statement', 'Income entered in Cash', 'Contractors and partners paid', 'Receipts saved for taxes']],
    ['Wrap up', ['Thank the seller and the buyer', 'Cancel utilities and insurance you took on', 'Collect or change lockbox codes', 'Ask for a review or referral', 'Move the deal to Closed in the Deal CRM']]
  ], { archive:true, note:'Keep records as long as your tax advisor says. The archive is a list on this device, not a copy of your documents.' });

  // ---------- clauses ----------
  const CLAUSES = [
    ['Purchase price', 'This is the full amount we agree to pay for the property. Loans, liens and back taxes are usually paid out of it at closing before you receive the rest.'],
    ['Earnest money', 'A deposit that shows we are serious. A title company or attorney holds it. The contract says when we get it back and when you keep it.'],
    ['Inspection period', 'A set number of days for us to look at the property. During that time we may be able to cancel. Ask us exactly how many days it is.'],
    ['Closing date', 'The day the papers are signed, the money is paid and the property changes hands. It can move only if the contract allows it or we both agree in writing.'],
    ['Assignment', 'This lets us pass the contract to another buyer before closing. The other buyer then closes on the same price and terms with you, and we may earn a fee.'],
    ['As is', 'You sell the property in its current condition and do not agree to make repairs. You still must tell the truth about problems you know about.'],
    ['Title and title insurance', 'A title company checks that you own the property and finds debts tied to it. Those are usually cleared before closing.'],
    ['Contingency', 'A condition that has to happen for the sale to go ahead, such as a clean title or a satisfactory inspection.'],
    ['Default and remedies', 'What happens if either side does not do what they promised, and what the other side may then do.'],
    ['Seller disclosures', 'Facts about the property that the law in your state may require you to tell the buyer, such as known damage or lead paint in older homes.'],
    ['Possession', 'The date you hand over the keys and must have moved out, unless a written agreement lets you stay longer.'],
    ['Closing costs and prorations', 'The fees for closing, and how yearly bills like property tax are split by the day between you and the buyer.']
  ];
  make('clauseplain', 'Plain words to talk a seller through a contract. The contract itself is what counts.', async box => {
    box.innerHTML = CLAUSES.map(([name, text], i) => '<section class="p-card" data-no-ar dir="ltr" lang="en"><h3>' + esc(name) + '</h3><p>' + esc(text) + '</p><div class="px-tools l4-noprint">' + btn('data-c8copy="' + i + '"', 'Copy', true) + '</div></section>').join('') +
      '<p class="p-hint" role="status" data-c8say></p>' + hint('A seller should read the whole contract and may ask their own attorney. Never change what a clause means when you explain it.') + hint(NOTLAW);
    on(box, 'click', '[data-c8copy]', async (e, b) => {
      const c = CLAUSES[+b.dataset.c8copy], say = box.querySelector('[data-c8say]');
      try { await navigator.clipboard.writeText(c[0] + ': ' + c[1]); b.textContent = 'Copied'; say.textContent = ''; } catch (x) { say.textContent = 'Could not copy.'; }
    });
  });

  // ---------- compare two versions ----------
  // Cut into lines and sentences, then keep the longest run both have in common
  const pieces = t => String(t || '').replace(/\r/g, '').split(/\n+|(?<=[.;:])\s+(?=[A-Z0-9(])/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  function diff(a, b){
    const x = pieces(a), y = pieces(b); if (x.length > 1500 || y.length > 1500) return null;
    const m = x.length, n = y.length, L = Array.from({ length:m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < m || j < n) {
      if (i < m && j < n && x[i] === y[j]) { out.push([' ', x[i]]); i++; j++; }
      else if (i < m && (j >= n || L[i + 1][j] >= L[i][j + 1])) out.push(['-', x[i++]]);
      else out.push(['+', y[j++]]);
    }
    return out;
  }
  window.L4Diff = diff;
  make('contractdiff', 'Paste the old and the new text. The comparison happens on this device and nothing is saved.', async (box, ok) => {
    box.innerHTML = '<section class="p-card l4-noprint"><div class="px-form">' + f('Old version', '<textarea data-c8old rows="8" dir="auto"></textarea>', 'px-wide') + f('New version', '<textarea data-c8new rows="8" dir="auto"></textarea>', 'px-wide') +
      f('Or choose the old text file', '<input type="file" data-c8file="old" accept=".txt,text/plain">') + f('Or choose the new text file', '<input type="file" data-c8file="new" accept=".txt,text/plain">') + '</div><div class="px-tools">' + btn('data-c8go', 'Show what changed') + '</div></section><div data-c8res></div>' + hint('Read both documents yourself too. Formatting, page breaks and scanned pictures are not compared.');
    const res = box.querySelector('[data-c8res]');
    box.addEventListener('change', async e => {
      const t = e.target; if (!t.dataset.c8file || !t.files[0]) return;
      if (t.files[0].size > 500000) { res.innerHTML = empty('That file is too large. Keep it under 500 KB.'); return; }
      const text = await t.files[0].text(); if (!ok()) return;
      box.querySelector('[data-c8' + t.dataset.c8file + ']').value = text;
    });
    on(box, 'click', '[data-c8go]', () => {
      const a = box.querySelector('[data-c8old]').value, b = box.querySelector('[data-c8new]').value;
      if (!a.trim() || !b.trim()) { res.innerHTML = empty('Paste both versions first.'); return; }
      const d = diff(a, b); if (!d) { res.innerHTML = empty('These are too long to compare here. Compare one section at a time.'); return; }
      const added = d.filter(r => r[0] === '+').length, gone = d.filter(r => r[0] === '-').length;
      res.innerHTML = tiles([tile(String(gone), 'Parts removed or changed'), tile(String(added), 'Parts added or changed')]) +
        (added || gone ? card('Changes', '', '<div class="l4-diff" data-no-ar dir="auto">' + d.map(([k, t]) => k === '-' ? '<del>' + esc(t) + '</del>' : k === '+' ? '<ins>' + esc(t) + '</ins>' : '<p>' + esc(t) + '</p>').join('') + '</div>') : empty('No differences in the text.'));
    });
  });

  // ---------- closing day ----------
  // [minutes from the signing time, who, what]
  const DAY = [[-1440, 'Buyer', 'Final walkthrough of the property'], [-1440, 'Title company', 'Send the final settlement statement to everyone'], [-1200, 'You', 'Check the statement against the contract and your fee'],
    [-180, 'Buyer', 'Send funds after confirming wire details by phone'], [-120, 'You', 'Text the seller the address, time and what ID to bring'], [-60, 'Title company', 'Confirm the funds arrived'],
    [0, 'Seller', 'Sign the deed and closing papers with photo ID'], [30, 'Buyer', 'Sign the buyer papers'], [60, 'Title company', 'Record the deed and release the money'],
    [120, 'You', 'Confirm your fee arrived'], [150, 'Seller', 'Hand over keys, codes and garage openers'], [180, 'You', 'Thank both sides and start the after closing checklist']];
  make('closingday', 'Set the signing time to see the day in order. Times are local to the title company.', async box => {
    const S = Object.assign({ date:isoDay(new Date()), time:'14:00' }, load('l4-closingday', {}));
    const rows = () => {
      const at = new Date(S.date + 'T' + S.time); if (isNaN(at)) return empty('Pick the closing date and time.');
      return card('Timeline', '', table(['When', 'Who', 'What'], DAY.map(([m, who, what]) => { const d = new Date(at.getTime() + m * 60000);
        return tr([ltr(fmtDay(d, { weekday:'short', month:'short', day:'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit' })), esc(who), esc(what)]); })));
    };
    box.innerHTML = '<section class="p-card l4-noprint"><div class="px-form">' + f('Closing date', '<input type="date" name="date" value="' + esc(S.date) + '">') + f('Signing time', '<input type="time" name="time" value="' + esc(S.time) + '">') + '</div></section><div data-c8res>' + rows() + '</div>' +
      '<div class="px-tools l4-noprint">' + btn('data-c8print', 'Print or save as PDF') + '</div>' + hint('Recording and funding rules differ by state. Some states fund a day or more after signing. Ask your title company.');
    box.addEventListener('input', e => { if (e.target.name !== 'date' && e.target.name !== 'time') return; S[e.target.name] = e.target.value; put('l4-closingday', S); const r = box.querySelector('[data-c8res]'), h = rows(); if (r.innerHTML !== h) r.innerHTML = h; });
    on(box, 'click', '[data-c8print]', () => window.print());
  });

  // ---------- selling checklist and ageing, per deal ----------
  const SELL = [['Get it ready', ['Photos taken', 'Comps checked and ARV set', 'Asking price decided', 'Deal page made', 'Lockbox or access arranged']],
    ['Market it', ['Deal blast sent to matching buyers', 'Posted in your buyer groups', 'Called your best buyers', 'Partners asked for their buyers', 'Sign or local post, where allowed']],
    ['Close the buyer', ['Showings held', 'Offers collected and compared', 'Proof of funds checked', 'Assignment or contract signed', 'Buyer deposit received']]];
  const age = from => from ? Math.round((new Date(isoDay(new Date()) + 'T12:00') - new Date(String(from).slice(0, 10) + 'T12:00')) / 86400000) : null;
  make('dispocheck', 'Every deal under contract with how long it has waited, and a selling checklist for each one.', async (box, ok) => {
    const L = window.L4Tools; if (!L) { box.innerHTML = empty('The deals tool did not load. Reload the page.'); return; }
    const d = await L.deals(); if (!ok()) return;
    if (d.error) { box.innerHTML = '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>'; return; }
    const open = d.rows.filter(x => x.stage === 'contract').map(x => ({ x, days:age(x.contract_on), left:x.closing_on ? -age(x.closing_on) : null }))
      .sort((a, b) => (a.left == null ? 1e9 : a.left) - (b.left == null ? 1e9 : b.left));
    if (!open.length) { box.innerHTML = empty('No deals are under contract.') + '<div class="px-tools"><a class="p-btn" href="/app/deals/">' + esc('Deal CRM') + '</a></div>'; return; }
    const all = load('l4-ck-dispo', {}) || {};
    let pick = store('l4-ck-dispo-last'); if (!open.some(o => String(o.x.id) === pick)) pick = String(open[0].x.id);
    const flag = o => o.left != null && o.left < 0 ? ['Past the closing date', 'no'] : o.left != null && o.left <= 7 ? ['Closing within 7 days', 'no'] : o.days != null && o.days > 21 ? ['Over 21 days under contract', 'no'] : o.days != null && o.days > 10 ? ['Over 10 days', 'plain'] : ['On time', 'ok'];
    const draw = () => {
      const done = all[pick] || {};
      box.innerHTML = tiles([tile(String(open.length), 'Under contract'), tile(String(open.filter(o => flag(o)[1] === 'no').length), 'Need attention now')]) +
        card('Waiting deals', '', table(['Deal', 'Days under contract', 'Days to closing', 'Checklist', 'Alert'], open.map(o => tr([esc(o.x.label), ltr(o.days == null ? '-' : String(o.days)), ltr(o.left == null ? '-' : String(o.left)), ltr(count(all[o.x.id] || {}) + ' / ' + total(SELL)), pill(flag(o)[0], flag(o)[1])])))) +
        '<section class="p-card"><div class="px-form">' + f('Checklist for', '<select data-c8deal>' + open.map(o => opt(o.x.id, o.x.label, String(o.x.id) === pick)).join('') + '</select>') + '</div>' + progress(done, SELL) + '</section>' + checks(SELL, done);
    };
    draw();
    box.addEventListener('change', e => {
      const t = e.target;
      if (t.matches('[data-c8deal]')) { pick = t.value; store('l4-ck-dispo-last', pick); draw(); return; }
      if (!t.dataset.c8tick) return;
      (all[pick] = all[pick] || {})[t.dataset.c8tick] = t.checked; put('l4-ck-dispo', all); draw();
    });
  });

  // ---------- buyer list export ----------
  const digits = p => String(p || '').replace(/\D/g, '').slice(-10);
  const lower = e => String(e || '').trim().toLowerCase();
  // A spreadsheet must not run a cell as a formula
  const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const HEAD = ['Name', 'Phone', 'Email', 'States', 'Buys', 'Lowest price', 'Highest price', 'Source', 'Texts consent', 'Consent recorded on', 'Unsubscribed from deal emails'];
  make('buyerexport', 'Your buyers in one file, with where any consent to texts came from. Unknown means do not text.', async (box, ok) => {
    const L = window.L4Tools; if (!L || !L.crmKey) { box.innerHTML = empty('The deals tool did not load. Reload the page.'); return; }
    const [b, s, u, intake, key] = await Promise.all([
      safe(db().from('buyers').select('id,kinds,states,price_min,price_max,active,enc').limit(5000)),
      safe(db().rpc('portal_buyer_signups')),
      safe(db().from('buyer_unsubs').select('buyer_id').limit(5000)),
      safe(db().from('dispo_items').select('data,on_date').eq('kind', 'buyer_intake').limit(2000)),
      L.crmKey()]);
    if (!ok()) return;
    if (b.error || s.error || u.error) { box.innerHTML = '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>'; return; }
    if (!key) { box.innerHTML = '<p class="p-card p-empty">' + esc('Open the Deal CRM on this device first. The export needs the buyers’ names and contacts.') + '</p><div class="px-tools"><a class="p-btn" href="/app/deals/">' + esc('Deal CRM') + '</a></div>'; return; }
    // Consent found by phone number or email: sign-ups and intake calls. The newest answer wins
    const said = [];
    (s.data || []).forEach(x => said.push({ phone:digits(x.phone), email:lower(x.email), ok:!!x.texts_ok, on:String(x.created_at || '').slice(0, 10), from:'Sign-up form' }));
    for (const x of (intake.data || [])) { const o = await L.dec(x.data.enc, key); if (o) said.push({ phone:digits(o.phone), email:lower(o.email), ok:!!x.data.texts_ok, on:x.on_date, from:'Intake call' }); }
    said.sort((a, c) => String(c.on).localeCompare(String(a.on)));
    const find = (phone, email) => said.find(x => (phone && x.phone === phone) || (email && x.email === email));
    const gone = new Set((u.data || []).map(x => String(x.buyer_id)));
    const rows = [], seen = new Set();
    for (const x of (b.data || [])) {
      const o = await L.dec(x.enc, key) || {}, phone = digits(o.phone), email = lower(o.email), c = find(phone, email);
      if (phone) seen.add(phone); if (email) seen.add(email);
      rows.push([o.name || 'Name unreadable', o.phone || '', o.email || '', (x.states || []).join(' '), (x.kinds || []).join(' '), x.price_min, x.price_max, 'Deal CRM' + (x.active === false ? ' (inactive)' : ''), c ? (c.ok ? 'Yes, ' + c.from : 'No, ' + c.from) : 'Unknown', c ? c.on : '', gone.has(String(x.id)) ? 'Yes' : '']);
    }
    (s.data || []).filter(x => x.status === 'new' && !seen.has(digits(x.phone)) && !seen.has(lower(x.email))).forEach(x =>
      rows.push([x.name, x.phone, x.email, (x.states || []).join(' '), (x.kinds || []).join(' '), x.price_min, x.price_max, 'Waiting sign-up', x.texts_ok ? 'Yes, Sign-up form' : 'No, Sign-up form', String(x.created_at || '').slice(0, 10), '']));
    if (!ok()) return;
    const yes = rows.filter(r => r[8].startsWith('Yes')).length;
    box.innerHTML = tiles([tile(String(rows.length), 'Buyers in the file'), tile(String(yes), 'Agreed to texts'), tile(String(rows.filter(r => r[10]).length), 'Unsubscribed from email')]) +
      (rows.length ? '<div class="px-tools">' + btn('data-c8csv', 'Download the file') + '</div>' : empty('No buyers yet.')) + hint('The file holds names and contacts in plain text. Keep it private and delete it when you are done.') +
      (intake.error ? hint('Intake calls could not be read, so their consent is not included.') : '');
    on(box, 'click', '[data-c8csv]', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\uFEFF' + [HEAD].concat(rows).map(r => r.map(cell).join(',')).join('\r\n')], { type:'text/csv' }));
      a.download = 'buyers-' + isoDay(new Date()) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  });
})();
