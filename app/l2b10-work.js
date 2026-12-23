// Lane 2 batch 10: who is already calling a number, why sellers said no, "call me later" dates read from notes, cold
// sellers who came back, bandit signs, seller text A and B, list owner and saved list filters.
// Nothing here calls or texts anyone: links open your own phone, and texts are copied for you to send.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, num, usd, card, empty, failed, pill, f, opt, table } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };
  const section = (el, title) => { const w = el.querySelector('.p-wrap'); if (!w) return null; const d = document.createElement('details'); d.className = 'p-card'; d.classList.add('l2t'); d.innerHTML = '<summary>' + title + '</summary><div data-out></div>'; w.appendChild(d); return d; };
  const onOpen = (d, fn) => { let done = false; d.addEventListener('toggle', async () => { if (!d.open || done) return; done = true; if (await fn(d.querySelector('[data-out]')) === false) done = false; }); };
  const phoneNorm = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 11 && d[0] === '1' ? d.slice(1) : d; };
  const day = d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' });
  const tr = cells => '<tr>' + cells.map(c => '<td>' + c + '</td>').join('') + '</tr>';
  const CALLING = ['mylists', 'queue', 'fsbo'];
  const here = () => location.hash.slice(1).split('/')[0];

  // ---------- one rep on a number at a time ----------
  let busy = new Map();   // number -> who has it
  const links = () => CALLING.includes(here()) ? [...document.querySelectorAll('main:not([hidden]) a[href^="tel:"]')] : [];
  function mark(){
    links().forEach(a => {
      const who = busy.get(phoneNorm(a.getAttribute('href')));
      let s = a.nextElementSibling; if (s && !s.classList.contains('l2t-busy')) s = null;
      if (!who) { if (s) s.remove(); return; }
      if (!s) { s = document.createElement('small'); s.className = 'l2t-busy'; a.after(s); }
      const text = 'On the phone with ' + who; if (s.textContent !== text) s.textContent = text;
    });
  }
  let asking = false;
  async function refresh(){
    const phones = [...new Set(links().map(a => phoneNorm(a.getAttribute('href'))).filter(p => p.length >= 7))].slice(0, 500);
    if (!phones.length || asking || document.hidden) return;
    asking = true;
    const r = await safe(db().rpc('lead_locks_for', { p_phones:phones }));
    asking = false;
    if (r.error) return;
    busy = new Map((Array.isArray(r.data) ? r.data : []).map(x => [x.phone, x.name])); mark();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (!a || !CALLING.includes(here())) return;
    const p = phoneNorm(a.getAttribute('href')), who = busy.get(p);
    if (who) { e.preventDefault(); toast('On the phone with ' + who); refresh(); return; }
    // the call starts right away; the answer only warns if someone got there first
    safe(db().rpc('lead_lock', { p_phone:p })).then(r => { if (!r.error && typeof r.data === 'string' && r.data) { busy.set(p, r.data); mark(); toast('On the phone with ' + r.data); } });
  }, true);
  CALLING.forEach(n => wrap(n, async () => { await refresh(); }));
  setInterval(() => { if (CALLING.includes(here())) refresh(); }, 20000);

  // ---------- why a seller said no ----------
  const REASONS = [['price', 'Price too low'], ['not selling', 'Not selling'], ['listed with agent', 'Listed with an agent'], ['sold', 'Already sold'], ['bad timing', 'Bad timing'], ['other buyer', 'Went with another buyer'], ['did not trust', 'Did not trust us'], ['other', 'Something else']];
  function askWhy(phone){
    const p = phoneNorm(phone); if (p.length < 7) return;
    let d = document.getElementById('l2tWhy'); if (d) d.remove();
    d = document.createElement('dialog'); d.id = 'l2tWhy'; d.className = 'l2t-dlg';
    d.innerHTML = '<h2>Why was it a no?</h2><div class="l2t-why">' + REASONS.map(r => '<button type="button" class="p-btn is-ghost" data-why="' + r[0] + '">' + r[1] + '</button>').join('') + '</div><button type="button" class="p-btn" data-skip>Skip</button>';
    document.body.appendChild(d); d.showModal();
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', async e => {
      if (e.target.closest('[data-skip]')) return d.close();
      const b = e.target.closest('[data-why]'); if (!b) return;
      d.close();
      const x = await safe(db().from('lead_lost_reasons').insert({ phone:p, reason:b.dataset.why }));
      if (x.error) toast('Couldn’t save that. Try again.');
    });
  }
  // capture phase: read the number before the page redraws
  const telIn = box => { const a = box && box.querySelector('a[href^="tel:"]'); return a ? a.getAttribute('href') : ''; };
  document.addEventListener('change', e => { const s = e.target; if (s.matches && s.matches('select[data-out]') && s.value === 'Not interested') askWhy(telIn(s.closest('tr'))); }, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-r28out="Not interested"]')) askWhy(telIn(document.querySelector('.r28-lead'))); }, true);
  document.addEventListener('submit', e => {
    const form = e.target; if (!form.matches || !form.matches('[data-fs1form]')) return;
    const on = form.querySelector('.fs1-out.on'); if (!on || !/Not interested/.test(on.textContent)) return;
    askWhy(telIn(form.closest('[data-fs1lead]')));
  }, true);
  wrap('lists', async (el, ok) => {
    if (!isOwner()) return;
    const d = section(el, 'Why sellers said no'); if (!d) return;
    onOpen(d, async out => {
      const r = await safe(db().from('lead_lost_reasons').select('reason,created_at').order('id', { ascending:false }).limit(5000));
      if (!ok()) return;
      if (r.error) { out.innerHTML = empty('Couldn’t load the report.'); return false; }
      const rows = r.data || [], since = new Date(Date.now() - 30 * 864e5).toISOString(), recent = rows.filter(x => x.created_at >= since);
      const count = (a, k) => a.filter(x => x.reason === k).length;
      out.innerHTML = rows.length ? table(['Reason', 'Last 30 days', 'All'], REASONS.map(x => [x, count(rows, x[0])]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => tr([x[0][1], num(count(recent, x[0][0])), num(x[1])]))) : empty('No reasons saved yet. You are asked after a Not interested call.');
    });
  });

  // ---------- "call me later" read from the note ----------
  const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const WORDS = { a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, couple:2, few:3 };
  function laterDate(text, from){
    const s = String(text || '').toLowerCase(), base = from || new Date();
    const at = n => { const d = new Date(base); d.setDate(d.getDate() + n); return d; };
    const months = n => { const d = new Date(base); d.setMonth(d.getMonth() + n); return d; };
    let m;
    if (/\bday after tomorrow\b/.test(s)) return at(2);
    if (/\btomorrow\b/.test(s)) return at(1);
    if ((m = s.match(/\b(?:in|after) (?:a )?(\d{1,2}|a|an|one|two|three|four|five|six|couple|few)(?: of)? (day|week|month|year)s?\b/))) {
      const n = WORDS[m[1]] || +m[1];
      return m[2] === 'day' ? at(n) : m[2] === 'week' ? at(7 * n) : m[2] === 'month' ? months(n) : months(12 * n);
    }
    if (/\bnext week\b/.test(s)) return at(7);
    if (/\bnext month\b/.test(s)) return months(1);
    if (/\b(next year|after the new year)\b/.test(s)) return new Date(base.getFullYear() + 1, 0, 8);
    if (/\bafter the holidays\b/.test(s)) return new Date(base.getFullYear() + (base.getMonth() > 0 ? 1 : 0), 0, 8);
    if ((m = s.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/))) return at(((WEEK.indexOf(m[1]) - base.getDay() + 7) % 7) || 7);
    // a month needs a word before it or a day after it, so "may" the verb is left alone
    m = s.match(new RegExp('\\b(?:(?:in|on|until|till|after|around|early|late) (' + MONTHS.join('|') + ')(?: (\\d{1,2}))?|(' + MONTHS.join('|') + ') (\\d{1,2}))\\b'));
    if (m) { const mo = MONTHS.indexOf(m[1] || m[3]), dd = +(m[2] || m[4] || 1) || 1; let d = new Date(base.getFullYear(), mo, dd); if (d <= base) d = new Date(base.getFullYear() + 1, mo, dd); return d; }
    return null;
  }
  window.L2Later = laterDate;
  document.addEventListener('input', e => {
    const note = e.target; if (!note.matches || !note.matches('[data-fs1form] textarea[name=note]')) return;
    const form = note.form, follow = form.elements.follow; if (!follow) return;
    let hint = form.querySelector('.l2t-later');
    const d = laterDate(note.value);
    if (!d) { if (hint) hint.remove(); return; }
    const iso = isoDay(d);
    if (!hint) { hint = document.createElement('p'); hint.className = 'p-hint'; hint.classList.add('l2t-later'); note.closest('label, div').after(hint); }
    hint.innerHTML = '<span>Follow up date in the note: ' + esc(day(iso)) + '</span> <button type="button" class="p-btn is-ghost" data-usedate="' + iso + '">Use this date</button>';
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-usedate]'); if (!b) return;
    const follow = b.closest('form').elements.follow; if (!follow) return;
    follow.value = b.dataset.usedate; ['input', 'change'].forEach(t => follow.dispatchEvent(new Event(t, { bubbles:true })));
  });

  // ---------- cold sellers who called back ----------
  wrap('sellerlog', async (el, ok) => {
    const body = el.querySelector('.px-body'); if (!body) return;
    const c = await safe(db().from('seller_inbound').select('phone,name,at').eq('handled', false).order('at', { ascending:false }).limit(200));
    if (!ok() || c.error || !(c.data || []).length) return;
    const phones = [...new Set(c.data.map(x => phoneNorm(x.phone)))];
    const [l, s] = await Promise.all([safe(db().from('lead_records').select('phone_key,owner_name,outcome,no_answers').in('phone_key', phones).limit(500)), safe(db().from('fsbo_leads').select('phone,seller_name,status,last_outcome').limit(2000))]);
    if (!ok()) return;
    const cold = new Map();
    (l.data || []).forEach(x => { if (['Not interested', 'No answer'].includes(x.outcome) || x.no_answers > 1) cold.set(x.phone_key, { name:x.owner_name, was:x.outcome || 'No answer' }); });
    (s.data || []).forEach(x => { if (x.status === 'dead' || ['Not interested', 'No answer'].includes(x.last_outcome)) cold.set(phoneNorm(x.phone), { name:x.seller_name, was:x.last_outcome || 'Closed' }); });
    const hits = phones.filter(p => cold.has(p));
    if (!hits.length) return;
    const box = document.createElement('div'); box.innerHTML = card('Cold leads who came back', num(hits.length), hits.map(p => '<div class="p-row"><span><b dir="auto">' + esc(cold.get(p).name || p) + '</b><br><small><span dir="ltr">' + esc(p) + '</span> · <span>Last time</span>: <span>' + esc(cold.get(p).was) + '</span></small></span>' + pill('Call first', 'ok') + '</div>').join(''));
    body.prepend(box.firstElementChild || box);
  });

  // ---------- bandit signs ----------
  async function shrink(file){
    const img = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
  }
  V.signs = { title:'Bandit signs', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Deals', 'Bandit signs', 'Where each sign is, its photo, and how many calls it brought. Give a sign a short code and use the same code as the source when you log a call. Check the local sign rules before you put one up.');
    const [s, c] = await Promise.all([safe(db().from('bandit_signs').select('*').order('placed_on', { ascending:false })), safe(db().from('seller_inbound').select('source').limit(5000))]);
    if (ok && !ok()) return;
    if (s.error) { body.innerHTML = failed(s.error); return; }
    const signs = s.data || [], calls = {}; (c.data || []).forEach(x => { const k = x.source.trim().toLowerCase(); calls[k] = (calls[k] || 0) + 1; });
    let urls = {};
    const paths = signs.map(x => x.photo_path).filter(Boolean);
    if (paths.length) { const u = await safe(db().storage.from('seller-photos').createSignedUrls(paths, 3600)); (u.data || []).forEach((x, i) => { urls[paths[i]] = x && x.signedUrl; }); }
    if (ok && !ok()) return;
    body.innerHTML = card('Add a sign', '', '<form class="px-form" novalidate>' + f('Sign code', '<input type="text" name="code" maxlength="80" placeholder="Sign A">') + f('Where it is', '<input type="text" name="place" maxlength="200">') +
        f('Put up on', '<input type="date" name="on" value="' + isoDay(new Date()) + '">') + f('Cost ($)', '<input type="number" name="cost" min="0" step="0.01">') + f('Photo', '<input type="file" name="photo" accept="image/*" capture="environment">', 'px-wide') +
        '<div class="px-tools px-wide"><button type="button" class="p-btn is-ghost" data-spot>Add where I am now</button><button type="submit" class="p-btn">Save sign</button><span class="p-hint" role="status"></span></div></form>') +
      card('Your signs', num(signs.length), signs.length ? signs.map(x => { const n = calls[x.code.trim().toLowerCase()] || 0; return '<div class="l2t-sign">' + (urls[x.photo_path] ? '<img alt="" src="' + esc(urls[x.photo_path]) + '">' : '') +
        '<span><b dir="auto">' + esc(x.code) + '</b> ' + (x.removed_on ? pill('Taken down', 'plain') : pill('Up', 'ok')) + '<br><small dir="auto">' + esc(x.place) + '</small><br><small><span>Calls: ' + num(n) + '</span> · ' + esc(day(x.placed_on)) + (x.cost && n ? ' · <span>Cost per call: ' + esc(usd(x.cost / n)) + '</span>' : '') + '</small>' +
        (x.lat != null ? '<br><a href="https://www.google.com/maps?q=' + (+x.lat) + ',' + (+x.lng) + '" target="_blank" rel="noopener">Open map</a>' : '') + '</span>' +
        '<button type="button" class="p-btn is-ghost" data-down="' + x.id + '">' + (x.removed_on ? 'Put back' : 'Mark taken down') + '</button></div>'; }).join('') : empty('No signs yet.'));
    const form = body.querySelector('form'), msg = form.querySelector('[role=status]'); let spot = null;
    body.querySelector('[data-spot]').addEventListener('click', () => {
      if (!navigator.geolocation) { msg.textContent = 'This device has no location.'; return; }
      msg.textContent = 'Finding you…';
      navigator.geolocation.getCurrentPosition(p => { spot = p.coords; msg.textContent = 'Location added.'; }, () => { msg.textContent = 'Couldn’t get your location.'; }, { enableHighAccuracy:true, timeout:15000 });
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const v = k => form.elements[k].value.trim(); if (!v('code')) { msg.textContent = 'Give the sign a code.'; return; }
      const btn = form.querySelector('[type=submit]'); btn.disabled = true; msg.textContent = 'Saving…';
      let path = null; const file = form.elements.photo.files[0];
      if (file) {
        const blob = await shrink(file).catch(() => null); path = 'signs/' + crypto.randomUUID() + '.jpg';
        if (!blob || (await safe(db().storage.from('seller-photos').upload(path, blob, { contentType:'image/jpeg' }))).error) { btn.disabled = false; msg.textContent = 'Couldn’t upload the photo.'; return; }
      }
      const x = await safe(db().from('bandit_signs').insert({ code:v('code'), place:v('place'), placed_on:v('on') || isoDay(new Date()), cost:v('cost') ? +v('cost') : null, photo_path:path, lat:spot ? spot.latitude : null, lng:spot ? spot.longitude : null }));
      if (x.error) { btn.disabled = false; msg.textContent = 'Couldn’t save that. Try again.'; return; }
      V.signs.open(el, ok);
    });
    body.onclick = async e => {
      const b = e.target.closest('[data-down]'); if (!b) return;
      const x = signs.find(y => y.id === +b.dataset.down); b.disabled = true;
      const r = await safe(db().from('bandit_signs').update({ removed_on:x.removed_on ? null : isoDay(new Date()) }).eq('id', x.id));
      if (r.error) { b.disabled = false; return toast('Couldn’t save that. Try again.'); }
      V.signs.open(el, ok);
    };
  } };

  // ---------- seller text A and B ----------
  // every copy carries a way to say stop
  const withStop = t => /\bstop\b/i.test(t) ? t : t.trim() + ' Reply STOP to opt out';
  wrap('sellerlog', async (el, ok) => {
    const d = section(el, 'Seller texts: A or B'); if (!d) return;
    onOpen(d, async out => {
      const r = await safe(db().from('seller_text_tests').select('*').order('id', { ascending:false }));
      if (!ok()) return;
      if (r.error) { out.innerHTML = empty('Couldn’t load your texts.'); return false; }
      const tests = r.data || [];
      const rate = (n, of) => of ? Math.round(n / of * 100) + '%' : '-';
      const draw = () => {
        out.innerHTML = '<p class="p-hint">Copy a text, send it from your own phone only to sellers who agreed to texts, then count it here.</p>' + tests.map(t => '<article class="l2t-test" data-t="' + t.id + '"><h3 dir="auto">' + esc(t.name) + '</h3>' +
          ['a', 'b'].map(k => '<div class="l2t-side"><b>' + k.toUpperCase() + '</b><p dir="auto">' + esc(withStop(t[k + '_body'])) + '</p><small><span>Sent: ' + num(t[k + '_sent']) + '</span> · <span>Replies: ' + num(t[k + '_replies']) + '</span> · ' + rate(t[k + '_replies'], t[k + '_sent']) + '</small>' +
            '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-copytext="' + k + '">Copy</button><button type="button" class="p-btn is-ghost" data-count="' + k + '_sent">I sent it</button><button type="button" class="p-btn is-ghost" data-count="' + k + '_replies">Got a reply</button></div></div>').join('') + '</article>').join('') +
          (tests.length ? '' : empty('No tests yet.')) + '<form class="px-form" novalidate>' + f('Name', '<input type="text" name="name" maxlength="80">') + f('Text A', '<textarea name="a" rows="3" maxlength="600"></textarea>', 'px-wide') + f('Text B', '<textarea name="b" rows="3" maxlength="600"></textarea>', 'px-wide') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Add test</button><span class="p-hint" role="status"></span></div></form>';
      };
      draw();
      out.onclick = async e => {
        const art = e.target.closest('[data-t]'); if (!art) return;
        const t = tests.find(x => x.id === +art.dataset.t);
        const cp = e.target.closest('[data-copytext]');
        if (cp) { try { await navigator.clipboard.writeText(withStop(t[cp.dataset.copytext + '_body'])); toast('Copied.'); } catch(x) { toast('Couldn’t copy. Select the text instead.'); } return; }
        const n = e.target.closest('[data-count]'); if (!n) return;
        const k = n.dataset.count; n.disabled = true;
        const x = await safe(db().from('seller_text_tests').update({ [k]:t[k] + 1 }).eq('id', t.id));
        if (x.error) { n.disabled = false; return toast('Couldn’t save that. Try again.'); }
        t[k]++; draw();
      };
      out.onsubmit = async e => {
        e.preventDefault();
        const form = e.target, v = k => form.elements[k].value.trim(), msg = form.querySelector('[role=status]');
        if (!v('name') || v('a').length < 3 || v('b').length < 3) { msg.textContent = 'Fill in the name and both texts.'; return; }
        const x = await safe(db().from('seller_text_tests').insert({ name:v('name'), a_body:v('a'), b_body:v('b') }).select().single());
        if (x.error) { msg.textContent = 'Couldn’t save that. Try again.'; return; }
        tests.unshift(x.data); draw();
      };
    });
  });

  // ---------- list owner, cost per record, and saved filters ----------
  const HEADS = ['Owner name', 'Phone', 'Phone 2', 'Property address', 'City', 'State', 'ZIP', 'Outcome'];
  const cell = v => { v = v == null ? '' : String(v); if (/^[=@\t\r]/.test(v) || /^[+\-](?![\d\s().-]*$)/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  wrap('lists', async (el, ok) => {
    if (!isOwner()) return;
    const d = section(el, 'List owners and saved filters'); if (!d) return;
    onOpen(d, async out => {
      const [l, m, s] = await Promise.all([safe(db().from('lead_lists').select('id,name,cost,records,owner_id').order('created_at', { ascending:false })), safe(db().from('members').select('user_id,name').eq('active', true).order('name')), safe(db().from('lead_filters').select('*').order('name'))]);
      if (!ok()) return;
      if (l.error || s.error) { out.innerHTML = empty('Couldn’t load the report.'); return false; }
      const lists = l.data || [], people = (m.data || []).filter(x => x.user_id), saved = s.data || [];
      if (!lists.length) { out.innerHTML = empty('No lists yet.'); return; }
      const listName = id => ((lists.find(x => x.id === id) || {}).name) || '';
      const draw = () => {
        out.innerHTML = '<h3>List owners</h3>' + lists.map(x => '<div class="l2t-own"><span><b dir="auto">' + esc(x.name) + '</b><br><small>Cost per record: ' + (x.cost && x.records ? '$' + (x.cost / x.records).toFixed(2) : '-') + '</small></span>' +
            '<select data-owner="' + x.id + '" aria-label="List owner">' + opt('', 'No owner', !x.owner_id) + people.map(p => opt(p.user_id, p.name, x.owner_id === p.user_id)).join('') + '</select></div>').join('') +
          '<h3>Saved filters</h3>' + (saved.length ? saved.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.name) + '</b><br><small dir="auto">' + esc([listName(x.list_id), x.filter.state, x.filter.city, x.filter.zip].filter(Boolean).join(' · ')) + '</small></span><span class="l2t-acts"><button type="button" class="p-btn is-ghost" data-get="' + x.id + '">Download</button><button type="button" class="p-btn is-ghost" data-drop="' + x.id + '">Remove</button></span></div>').join('') : empty('No saved filters yet.')) +
          '<form class="px-form" novalidate>' + f('Name', '<input type="text" name="name" maxlength="80">') + f('List', '<select name="list">' + lists.map(x => opt(x.id, x.name)).join('') + '</select>') +
          f('State', '<input type="text" name="state" maxlength="2">') + f('City', '<input type="text" name="city" maxlength="60">') + f('ZIP', '<input type="text" name="zip" maxlength="5" inputmode="numeric">') +
          f('Calls', '<select name="calls">' + opt('', 'All leads') + opt('new', 'Not called yet') + opt('called', 'Called') + '</select>') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Save filter</button><span class="p-hint" role="status"></span></div></form>';
      };
      draw();
      out.onchange = async e => {
        const sel = e.target.closest('[data-owner]'); if (!sel) return;
        const x = lists.find(y => y.id === +sel.dataset.owner), id = sel.value || null;
        const r = await safe(db().from('lead_lists').update({ owner_id:id }).eq('id', x.id));
        if (r.error) { sel.value = x.owner_id || ''; return toast('Couldn’t save that. Try again.'); }
        x.owner_id = id; toast('Saved.');
      };
      out.onsubmit = async e => {
        e.preventDefault();
        const form = e.target, v = k => form.elements[k].value.trim(), msg = form.querySelector('[role=status]');
        if (!v('name')) { msg.textContent = 'Name the filter.'; return; }
        const x = await safe(db().from('lead_filters').insert({ name:v('name'), list_id:+v('list'), filter:{ state:v('state').toUpperCase(), city:v('city'), zip:v('zip'), calls:v('calls') } }).select().single());
        if (x.error) { msg.textContent = 'Couldn’t save that. Try again.'; return; }
        saved.push(x.data); draw();
      };
      out.onclick = async e => {
        const rm = e.target.closest('[data-drop]'), get = e.target.closest('[data-get]');
        if (rm) {
          if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = 'Sure? Remove it'; return; }
          const r = await safe(db().from('lead_filters').delete().eq('id', +rm.dataset.drop)); if (r.error) return toast('Couldn’t save that. Try again.');
          saved.splice(saved.findIndex(x => x.id === +rm.dataset.drop), 1); draw(); return;
        }
        if (!get) return;
        const s2 = saved.find(x => x.id === +get.dataset.get), q = s2.filter || {}; get.disabled = true;
        let rows = [];
        for (let from = 0; from < 30000; from += 1000) {
          const r = await safe(db().from('lead_records').select('owner_name,phone,phone2,address,city,state,zip,outcome,dnc,dup,no_answers,recycle_on').eq('list_id', s2.list_id).order('id').range(from, from + 999));
          if (r.error) { get.disabled = false; return toast('Couldn’t load the report.'); }
          rows = rows.concat(r.data || []); if (!r.data || r.data.length < 1000) break;
        }
        get.disabled = false;
        const called = x => !!x.outcome || x.no_answers > 0 || !!x.recycle_on;
        const pick = rows.filter(x => !x.dnc && !x.dup && x.phone && (!q.state || String(x.state || '').toUpperCase() === q.state) && (!q.city || String(x.city || '').trim().toLowerCase() === q.city.toLowerCase()) && (!q.zip || String(x.zip || '').startsWith(q.zip)) && (!q.calls || (q.calls === 'new' ? !called(x) : called(x))));
        if (!pick.length) return toast('No leads match this filter.');
        const text = [HEADS].concat(pick.map(x => [x.owner_name, x.phone, x.phone2, x.address, x.city, x.state, x.zip, x.outcome])).map(r => r.map(cell).join(',')).join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type:'text/csv' })); a.download = 'filtered-leads.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      };
    });
  });
})();
