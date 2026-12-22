// Lane 4 batch 7 (Dec 22 2026): buyer and dispositions tools for Amr, and the "share a read-only link" button on calculators.
//   #dispotools     the list of these pages
//   #buyerintake    call script and intake form           #buyerfeedback  why a buyer passed on a deal
//   #buyertiers     VIP, active and cold buyers           #showslots      showing time slots
//   #buyercold      messages for cold buyers              #assignments    agreement, earnest money, closing, lockbox
// Owner only. Records live in dispo_items (RLS). Names, phones, emails, notes and lockbox codes are encrypted with the
// Deal CRM key before saving. Buyers and deals are only read. Nothing here sends a message by itself.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, usd, card, empty, f, opt, table, tr, page, isOwner, fmtDay, isoDay, pill } = PX;

  // ======================================================================
  // Share a read-only link (on every calculator)
  // ======================================================================
  const before = window.L4Hook;
  window.L4Hook = h => {
    if (before) before(h);
    const S = window.L4Share; if (!S || h.body.querySelector('[data-c7share]')) return;
    const box = document.createElement('div'); box.className = 'l4-noprint'; box.setAttribute('data-c7share', '');
    box.innerHTML = '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-c7make>' + esc('Share a read-only link') + '</button><span class="p-hint" role="status" data-c7say></span></div><input type="text" data-c7url readonly hidden dir="ltr">';
    h.out.after(box);
    box.querySelector('[data-c7make]').addEventListener('click', async () => {
      // Labels may be showing in Arabic: match each tile against the English list and its translation
      const tr2 = s => window.AppLang ? window.AppLang.t(s) : s;
      const rows = [...h.out.querySelectorAll('.px-tile')].map(x => {
        const shown = x.querySelector(':scope > span').textContent.trim(), label = S.LABELS.find(l => l === shown || tr2(l) === shown);
        return [label, x.querySelector(':scope > b').textContent.trim()];
      });
      const code = S.make(h.key, rows), say = box.querySelector('[data-c7say]'), url = box.querySelector('[data-c7url]');
      if (!code) { url.hidden = true; say.textContent = 'There is no result to share yet.'; return; }
      url.value = location.origin + '/app/l4b7-share.html#' + code; url.hidden = false;
      try { await navigator.clipboard.writeText(url.value); say.textContent = 'Copied. Anyone with the link can read these result numbers.'; }
      catch (x) { url.select(); say.textContent = 'Select the link and copy it. Anyone with it can read these result numbers.'; }
    });
  };

  const L = window.L4Tools; if (!L || !L.crmKey) return;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const n = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(x) ? x : 0; };
  const ltr = x => '<span dir="ltr">' + esc(x) + '</span>';
  const tile = (v, l) => '<div class="px-tile"><b dir="ltr">' + v + '</b><span>' + esc(l) + '</span></div>';
  const tiles = a => '<div class="px-tiles">' + a.join('') + '</div>';
  const hint = t => '<p class="p-hint">' + esc(t) + '</p>';
  const btn = (attr, label, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attr + '>' + esc(label) + '</button>';
  const sel = (name, list, v) => '<select name="' + name + '">' + list.map(([x, l]) => opt(x, l, String(x) === String(v == null ? '' : v))).join('') + '</select>';
  const inp = (name, v, type, extra) => '<input type="' + (type || 'text') + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '"' + (extra || '') + '>';
  const day = d => d ? fmtDay(String(d).slice(0, 10) + 'T12:00', { month:'short', day:'numeric', year:'numeric' }) : '-';
  const clock = t => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); if (!m) return ''; const h = +m[1]; return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' AM' : ' PM'); };
  const daysFrom = d => d ? Math.round((new Date(d + 'T12:00') - new Date(isoDay(new Date()) + 'T12:00')) / 86400000) : null;
  const on = (box, type, s, fn) => box.addEventListener(type, e => { const t = e.target.closest(s); if (t && box.contains(t)) fn(e, t); });
  const sure = b => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = 'Tap again to remove'; return false; };
  const loadErr = () => '<p class="p-card p-empty">' + esc('Could not load your saved records. Try again.') + '</p>';
  const items = async kind => { const r = await safe(db().from('dispo_items').select('*').eq('kind', kind).order('created_at', { ascending:false }).limit(500)); return { rows:r.data || [], error:r.error }; };
  const keep = row => safe(row.ukey ? db().from('dispo_items').upsert(Object.assign({ updated_at:new Date().toISOString() }, row), { onConflict:'kind,ukey' }) : db().from('dispo_items').insert(row));
  const remove = id => safe(db().from('dispo_items').delete().eq('id', id));
  const locked = () => '<p class="p-card p-hint">' + esc('Open the Deal CRM on this device to see names and to save private details.') + ' <a href="/app/deals/">' + esc('Deal CRM') + '</a></p>';

  // Buyers with a readable label; names and contacts only when the Deal CRM is unlocked here
  async function buyers(){
    const [r, key] = await Promise.all([safe(db().from('buyers').select('id,kinds,states,counties,price_min,price_max,active,enc,updated_at').limit(2000)), L.crmKey()]);
    const rows = r.data || [];
    for (const b of rows) {
      const o = key ? await L.dec(b.enc, key) : null;
      b.who = o || {};
      b.label = (o && o.name) || ['Buyer', (b.states || []).join(', '), '#' + String(b.id).slice(-4)].filter(Boolean).join(' · ');
    }
    rows.sort((a, b) => a.label.localeCompare(b.label));
    return { rows, key, error:r.error };
  }
  const buyerOpts = list => [['', 'Pick a buyer']].concat(list.map(b => [b.id, b.label]));
  const dealOpts = list => [['', 'Pick a deal']].concat(list.map(d => [d.id, d.label]));
  const nameOf = (list, id, fallback) => { const x = list.find(y => String(y.id) === String(id)); return x ? x.label : fallback; };

  const PAGES = [
    ['buyerintake', 'Buyer intake call', 'The questions to ask, saved as you talk.'],
    ['buyertiers', 'Buyer tiers', 'VIP, active and cold, from what each buyer did.'],
    ['buyercold', 'Cold buyer follow-up', 'Messages ready to send to quiet buyers.'],
    ['buyerfeedback', 'Buyer deal feedback', 'Price, area or condition: why they passed.'],
    ['showslots', 'Showing time slots', 'Offer times and book each buyer into one.'],
    ['assignments', 'Assignments, deposits and closing', 'Agreement status, earnest money, reminders and lockbox codes.']
  ];
  const nav = here => '<nav class="l4-nav l4-noprint" aria-label="Buyer tools">' + PAGES.map(([k, t]) => '<a href="#' + k + '"' + (k === here ? ' aria-current="page"' : '') + '>' + esc(t) + '</a>').join('') + '</nav>';
  V.dispotools = { title:'Buyer tools', sec:'owner', open(el, ok){
    const body = page(el, 'Deals', 'Buyer tools', 'From the first call with a buyer to closing day.');
    if (!ok() || !isOwner()) return;
    body.innerHTML = '<div class="l4-hub">' + PAGES.map(([k, t, d]) => '<a class="p-card" href="#' + k + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>';
  }};
  function make(key, sub, open){
    const p = PAGES.find(x => x[0] === key);
    V[key] = { title:p[1], sec:'owner', async open(el, ok){
      const body = page(el, 'Deals', p[1], sub);
      if (!ok() || !isOwner()) return;
      body.innerHTML = nav(key) + '<div class="l4-out"></div>';
      await open(body.querySelector('.l4-out'), ok, () => V[key].open(el, ok));
    }};
  }
  // Remove buttons: two taps, then reload
  const removable = (box, ok, reload) => on(box, 'click', '[data-c7del]', async (e, b) => {
    if (!sure(b)) return; b.disabled = true; const r = await remove(b.dataset.c7del); if (!ok()) return;
    if (r.error) { b.disabled = false; b.textContent = 'Could not remove'; return; } reload();
  });
  const delBtn = x => btn('data-c7del="' + esc(x.id) + '"', 'Remove', true);
  // Saves a form's row once; says what went wrong
  async function submit(form, ok, reload, build){
    const msg = form.querySelector('[data-c7msg]'), b = form.querySelector('[type="submit"]'), say = t => { msg.textContent = t; };
    const row = await build(say); if (!row) return;
    b.disabled = true; const r = await keep(row); if (!ok()) return; b.disabled = false;
    if (r.error) return say('Could not save. Try again.');
    reload();
  }
  const actions = label => '<div class="px-tools"><button type="submit" class="p-btn">' + esc(label) + '</button><span class="p-hint" role="status" data-c7msg></span></div>';

  // ---------- 1 intake ----------
  const SCRIPT = ['Are you buying right now, and how many did you buy in the last year?', 'Which states, counties or ZIPs do you want?', 'Land, houses or both? What size and type?',
    'What price range do you like?', 'How much repair work are you willing to take on?', 'How do you pay: cash, hard money or private money?', 'How fast can you close, and which title company do you use?',
    'What was the last deal you bought?', 'What makes you say no right away?', 'What is the best number and email, and is it OK to text you new deals?'];
  make('buyerintake', 'Read the questions on the call and type the answers. The buyer still has to be added to the Deal CRM to appear in matching.', async (box, ok, reload) => {
    const [saved, key] = await Promise.all([items('buyer_intake'), L.crmKey()]); if (!ok()) return;
    if (saved.error) { box.innerHTML = loadErr(); return; }
    const rows = [];
    for (const x of saved.rows) rows.push(Object.assign({ who:key ? await L.dec(x.data.enc, key) : null }, x));
    if (!ok()) return;
    box.innerHTML = (key ? '' : locked()) + card('Call script', '', '<ol class="l4-script">' + SCRIPT.map(q => '<li>' + esc(q) + '</li>').join('') + '</ol>') +
      card('Answers', '', '<form class="px-form" data-c7form novalidate>' + f('Name', inp('name', '', 'text', ' maxlength="120"')) + f('Phone', inp('phone', '', 'tel', ' maxlength="30" dir="ltr"')) + f('Email', inp('email', '', 'email', ' maxlength="160" dir="ltr"')) +
        f('States, like FL, MI', inp('states', '', 'text', ' maxlength="80" dir="ltr"')) + f('Counties and areas', inp('areas', '', 'text', ' maxlength="200"')) + f('Buys', sel('kinds', [['both', 'Land and houses'], ['land', 'Land'], ['house', 'Houses']])) +
        f('Lowest price ($)', inp('min', '', 'number', ' min="0" step="any"')) + f('Highest price ($)', inp('max', '', 'number', ' min="0" step="any"')) + f('Pays with', sel('funding', [['cash', 'Cash'], ['hard_money', 'Hard money'], ['private', 'Private money'], ['other', 'Other']])) +
        f('Days to close', inp('days', '', 'number', ' min="0" step="1"')) + '<label class="l4-check px-wide"><input type="checkbox" name="texts"> <span>' + esc('Said yes to texts about new deals') + '</span></label>' +
        f('Notes', '<textarea name="notes" rows="4" maxlength="2000" dir="auto"></textarea>', 'px-wide') + actions('Save the call') + '</form>') +
      card('Saved calls', '', rows.length ? rows.map(x => '<div class="p-row"><span><b>' + esc(x.who ? x.who.name : 'Name hidden') + '</b><br><small>' + esc([day(x.on_date), (x.data.states || []).join(', '), x.data.texts_ok ? 'Texts OK' : 'No texts'].filter(Boolean).join(' · ')) + '</small>' +
        (x.who ? '<br><small dir="auto">' + esc([x.who.phone, x.who.email, x.who.areas, x.who.notes].filter(Boolean).join(' · ')) + '</small>' : '') + '</span><span>' + delBtn(x) + '</span></div>').join('') : empty('No calls saved yet.'));
    const form = box.querySelector('[data-c7form]');
    form.addEventListener('submit', e => { e.preventDefault(); submit(form, ok, reload, async say => {
      const v = k => form.elements[k].value.trim();
      if (!key) return say('Open the Deal CRM on this device first, so the details can be saved encrypted.');
      if (!v('name') || (!v('phone') && !v('email'))) return say('Enter a name and a phone or email.');
      const states = v('states').toUpperCase().split(/[^A-Z]+/).filter(s => s.length === 2).slice(0, 20);
      return { kind:'buyer_intake', on_date:isoDay(new Date()), data:{ states, kinds:v('kinds'), price_min:n(v('min')) || null, price_max:n(v('max')) || null, funding:v('funding'), close_days:n(v('days')) || null, texts_ok:form.elements.texts.checked,
        enc:await L.enc({ name:v('name'), phone:v('phone'), email:v('email'), areas:v('areas'), notes:v('notes') }, key) } };
    }); });
    removable(box, ok, reload);
  });

  // ---------- 2 and 3 tiers and cold buyers ----------
  const COLD_DAYS = 90;
  async function standing(){
    const [b, sends, tiers, tracks] = await Promise.all([buyers(), safe(db().from('deal_sends').select('buyer_id,sent_at,opened_at,clicked_at,interested_at,offered_at,last_seen_at').limit(5000)), items('buyer_tier'), items('deal_track')]);
    const list = b.rows.map(x => {
      const mine = (sends.data || []).filter(s => String(s.buyer_id) === String(x.id)), closed = tracks.rows.filter(t => String(t.buyer_id) === String(x.id) && t.data.status === 'closed');
      const set = tiers.rows.find(t => t.ukey === String(x.id)), d = set ? set.data : {};
      const times = [].concat(...mine.map(s => [s.opened_at, s.clicked_at, s.interested_at, s.offered_at, s.last_seen_at]), closed.map(t => t.data.closing_on)).filter(Boolean).map(t => String(t).slice(0, 10)).sort();
      const last = times.length ? times[times.length - 1] : '', offers = mine.filter(s => s.offered_at).length;
      const quiet = !last || -daysFrom(last) > COLD_DAYS;
      const auto = closed.length || offers >= 2 ? (quiet && !closed.length ? 'cold' : 'vip') : quiet ? 'cold' : 'active';
      return { b:x, last, offers, closed:closed.length, sent:mine.length, tier:d.tier || auto, set:d.tier || '', touched:d.touched || '' };
    });
    return { list, key:b.key, error:b.error || sends.error || tiers.error || tracks.error };
  }
  const TIER = { vip:['VIP', 'ok'], active:['Active', 'plain'], cold:['Cold', 'no'] };
  make('buyertiers', 'VIP has closed with you or made two offers. Cold has done nothing for 90 days. You can set a tier yourself.', async (box, ok, reload) => {
    const s = await standing(); if (!ok()) return;
    if (s.error) { box.innerHTML = loadErr(); return; }
    box.innerHTML = (s.key ? '' : locked()) + tiles(['vip', 'active', 'cold'].map(k => tile(String(s.list.filter(x => x.tier === k).length), TIER[k][0]))) +
      card('Buyers', '', s.list.length ? table(['Buyer', 'Tier', 'Deals sent', 'Offers', 'Closed', 'Last activity', 'Set tier'], s.list.map(x => tr([esc(x.b.label), pill(TIER[x.tier][0], TIER[x.tier][1]), ltr(String(x.sent)), ltr(String(x.offers)), ltr(String(x.closed)), ltr(day(x.last)),
        '<select data-c7tier="' + esc(x.b.id) + '">' + [['', 'Automatic'], ['vip', 'VIP'], ['active', 'Active'], ['cold', 'Cold']].map(([v, l]) => opt(v, l, v === x.set)).join('') + '</select>']))) : empty('No buyers yet. Add them in the Deal CRM.')) + '<p class="p-hint" role="status" data-c7msg></p>';
    box.addEventListener('change', async e => {
      const t = e.target; if (!t.dataset.c7tier) return;
      const x = s.list.find(y => String(y.b.id) === t.dataset.c7tier);
      const r = await keep({ kind:'buyer_tier', ukey:String(x.b.id), buyer_id:String(x.b.id), data:{ tier:t.value, touched:x.touched } });
      if (!ok()) return;
      if (r.error) { box.querySelector('[data-c7msg]').textContent = 'Could not save. Try again.'; return; }
      reload();
    });
  });
  const DRAFT = 'Hi {name}, it has been a while. Are you still buying, and has anything changed about the areas or price you want? I would like to send you the right deals.';
  make('buyercold', 'Quiet buyers, with a message you can edit and send yourself. Mark them once you have.', async (box, ok, reload) => {
    const s = await standing(); if (!ok()) return;
    if (s.error) { box.innerHTML = loadErr(); return; }
    const cold = s.list.filter(x => x.tier === 'cold' && x.b.active !== false);
    box.innerHTML = (s.key ? '' : locked()) + card('Message', '', f('Use {name} for the first name', '<textarea data-c7draft rows="4" maxlength="600" dir="auto" data-no-ar>' + esc(DRAFT) + '</textarea>', 'px-wide') + hint('Text only people who agreed to texts, and end a text with Reply STOP to opt out.')) +
      card('Cold buyers', '', cold.length ? cold.map(x => '<div class="p-row"><span><b>' + esc(x.b.label) + '</b><br><small>' + esc(x.touched ? 'Contacted ' + day(x.touched) : 'Not contacted yet') + '</small></span><span class="px-tools">' +
        btn('data-c7copy="' + esc(x.b.id) + '"', 'Copy', true) + (x.b.who.email ? btn('data-c7mail="' + esc(x.b.id) + '"', 'Email', true) : '') + (x.b.who.phone ? btn('data-c7sms="' + esc(x.b.id) + '"', 'Text', true) : '') + btn('data-c7done="' + esc(x.b.id) + '"', 'Mark contacted') + '</span></div>').join('') : empty('No cold buyers.')) + '<p class="p-hint" role="status" data-c7msg></p>';
    const find = id => cold.find(y => String(y.b.id) === id);
    const text = x => box.querySelector('[data-c7draft]').value.replace(/\{name\}/g, String(x.b.who.name || 'there').split(' ')[0]);
    const say = m => { box.querySelector('[data-c7msg]').textContent = m; };
    on(box, 'click', '[data-c7copy]', async (e, b) => { try { await navigator.clipboard.writeText(text(find(b.dataset.c7copy))); say('Copied.'); } catch (x) { say('Could not copy.'); } });
    // These open your own mail or text app with the draft; you press send there
    on(box, 'click', '[data-c7mail]', (e, b) => { const x = find(b.dataset.c7mail); location.href = 'mailto:' + encodeURIComponent(x.b.who.email) + '?subject=' + encodeURIComponent('Are you still buying?') + '&body=' + encodeURIComponent(text(x)); });
    on(box, 'click', '[data-c7sms]', (e, b) => { const x = find(b.dataset.c7sms); location.href = 'sms:' + String(x.b.who.phone).replace(/[^+\d]/g, '') + '?body=' + encodeURIComponent(text(x) + ' Reply STOP to opt out'); });
    on(box, 'click', '[data-c7done]', async (e, b) => {
      const x = find(b.dataset.c7done); b.disabled = true;
      const r = await keep({ kind:'buyer_tier', ukey:String(x.b.id), buyer_id:String(x.b.id), data:{ tier:x.set, touched:isoDay(new Date()) } });
      if (!ok()) return; if (r.error) { b.disabled = false; return say('Could not save. Try again.'); } reload();
    });
  });

  // ---------- 4 feedback ----------
  const WHY = [['price', 'Price too high'], ['area', 'Area'], ['condition', 'Condition'], ['access', 'Access or utilities'], ['timing', 'Timing'], ['money', 'Financing'], ['other', 'Other']];
  make('buyerfeedback', 'Log what a buyer says when they pass, from a call or a reply. The counts show what to fix.', async (box, ok, reload) => {
    const [b, d, saved] = await Promise.all([buyers(), L.deals(), items('feedback')]); if (!ok()) return;
    if (b.error || d.error || saved.error) { box.innerHTML = loadErr(); return; }
    const rows = [];
    for (const x of saved.rows) { const o = b.key && x.data.enc ? await L.dec(x.data.enc, b.key) : null; rows.push(Object.assign({ note:o ? o.note : '' }, x)); }
    if (!ok()) return;
    box.innerHTML = (b.key ? '' : locked()) + tiles(WHY.slice(0, 3).map(([k, l]) => tile(String(rows.filter(r => (r.data.why || []).includes(k)).length), l))) +
      card('New feedback', '', '<form class="px-form" data-c7form novalidate>' + f('Buyer', sel('buyer', buyerOpts(b.rows))) + f('Deal', sel('deal', dealOpts(d.rows))) +
        '<fieldset class="l4-set px-wide"><legend>' + esc('Why they passed') + '</legend>' + WHY.map(([k, l]) => '<label class="l4-check"><input type="checkbox" name="why" value="' + k + '"> <span>' + esc(l) + '</span></label>').join('') + '</fieldset>' +
        f('Price they would pay ($)', inp('price', '', 'number', ' min="0" step="any"')) + f('Note', '<textarea name="note" rows="3" maxlength="1000" dir="auto"></textarea>', 'px-wide') + actions('Save') + '</form>') +
      card('Feedback', '', rows.length ? rows.map(x => '<div class="p-row"><span><b>' + esc(nameOf(d.rows, x.deal_id, 'Deal no longer in the CRM')) + '</b><br><small>' + esc([nameOf(b.rows, x.buyer_id, 'Buyer'), day(x.on_date), WHY.filter(w => (x.data.why || []).includes(w[0])).map(w => w[1]).join(', '), x.data.price ? usd(x.data.price) : ''].filter(Boolean).join(' · ')) + '</small>' +
        (x.note ? '<br><small dir="auto">' + esc(x.note) + '</small>' : '') + '</span><span>' + delBtn(x) + '</span></div>').join('') : empty('Nothing logged yet.'));
    const form = box.querySelector('[data-c7form]');
    form.addEventListener('submit', e => { e.preventDefault(); submit(form, ok, reload, async say => {
      const why = [...form.querySelectorAll('[name="why"]:checked')].map(x => x.value), note = form.elements.note.value.trim();
      if (!form.elements.buyer.value || !form.elements.deal.value) return say('Pick a buyer and a deal.');
      if (!why.length) return say('Tick at least one reason.');
      if (note && !b.key) return say('Open the Deal CRM on this device first, or leave the note empty.');
      return { kind:'feedback', buyer_id:form.elements.buyer.value, deal_id:form.elements.deal.value, on_date:isoDay(new Date()), data:{ why, price:n(form.elements.price.value) || null, enc:note ? await L.enc({ note }, b.key) : null } };
    }); });
    removable(box, ok, reload);
  });

  // ---------- 5 showing slots ----------
  make('showslots', 'Make a set of times for one property, copy them to buyers, then book each buyer into a time. Times are local to the property.', async (box, ok, reload) => {
    const [b, d, saved] = await Promise.all([buyers(), L.deals(), items('slot')]); if (!ok()) return;
    if (b.error || d.error || saved.error) { box.innerHTML = loadErr(); return; }
    const today = isoDay(new Date());
    const rows = saved.rows.slice().sort((x, y) => (x.on_date + x.data.time).localeCompare(y.on_date + y.data.time)), groups = new Map();
    rows.filter(x => x.on_date >= today).forEach(x => (groups.get(x.deal_id) || groups.set(x.deal_id, []).get(x.deal_id)).push(x));
    const past = rows.filter(x => x.on_date < today);
    box.innerHTML = (b.key ? '' : locked()) + card('New times', '', '<form class="px-form" data-c7form novalidate>' + f('Deal', sel('deal', dealOpts(d.rows))) + f('Day', inp('date', '', 'date', ' min="' + today + '"')) + f('First time', inp('time', '10:00', 'time')) +
        f('Minutes each', sel('len', [['15', '15'], ['30', '30'], ['45', '45'], ['60', '60']], '30')) + f('How many times', inp('count', '6', 'number', ' min="1" max="20" step="1"')) + actions('Add the times') + '</form>') +
      (groups.size ? [...groups].map(([deal, list]) => card(nameOf(d.rows, deal, 'Deal no longer in the CRM'), '', list.map(x => '<div class="p-row"><span><b>' + ltr(day(x.on_date) + ' · ' + clock(x.data.time)) + '</b></span><span class="px-tools">' +
          '<select data-c7book="' + esc(x.id) + '">' + [['', 'Free']].concat(b.rows.map(y => [y.id, y.label])).map(([v, l]) => opt(v, l, String(v) === String(x.buyer_id || ''))).join('') + '</select>' + delBtn(x) + '</span></div>').join('') +
          '<div class="px-tools">' + btn('data-c7copy="' + esc(deal) + '"', 'Copy the free times', true) + '</div>')).join('') : empty('No upcoming times.')) +
      (past.length ? '<details class="p-card"><summary>' + esc('Past times') + '</summary>' + past.reverse().slice(0, 50).map(x => '<div class="p-row"><span>' + ltr(day(x.on_date) + ' · ' + clock(x.data.time)) + ' · ' + esc(x.buyer_id ? nameOf(b.rows, x.buyer_id, 'Buyer') : 'Free') + '</span><span>' + delBtn(x) + '</span></div>').join('') + '</details>' : '') + '<p class="p-hint" role="status" data-c7say></p>';
    const form = box.querySelector('[data-c7form]'), say = m => { box.querySelector('[data-c7say]').textContent = m; };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const msg = form.querySelector('[data-c7msg]'), v = k => form.elements[k].value, tell = m => { msg.textContent = m; };
      const m = v('time').match(/^(\d{2}):(\d{2})/), count = Math.min(20, Math.max(0, Math.round(n(v('count'))))), len = n(v('len'));
      if (!v('deal') || !v('date') || !m || !count) return tell('Pick a deal, a day and a time.');
      const list = [];
      for (let i = 0; i < count; i++) { const at = +m[1] * 60 + +m[2] + i * len; if (at >= 1440) break; const time = String(Math.floor(at / 60)).padStart(2, '0') + ':' + String(at % 60).padStart(2, '0');
        list.push({ kind:'slot', ukey:[v('deal'), v('date'), time].join('|'), deal_id:v('deal'), on_date:v('date'), data:{ time } }); }
      // Times already there keep their booking
      const add = list.filter(x => !saved.rows.some(y => y.ukey === x.ukey));
      if (!add.length) return tell('Those times are already there.');
      const sb = form.querySelector('[type="submit"]'); sb.disabled = true;
      const r = await safe(db().from('dispo_items').insert(add)); if (!ok()) return; sb.disabled = false;
      if (r.error) return tell('Could not save. Try again.');
      reload();
    });
    box.addEventListener('change', async e => {
      const t = e.target; if (!t.dataset.c7book) return;
      const r = await safe(db().from('dispo_items').update({ buyer_id:t.value || null, updated_at:new Date().toISOString() }).eq('id', t.dataset.c7book));
      if (!ok()) return; if (r.error) return say('Could not save. Try again.');
      const x = saved.rows.find(y => String(y.id) === t.dataset.c7book); if (x) x.buyer_id = t.value || null; say('Saved.');
    });
    on(box, 'click', '[data-c7copy]', async (e, btn2) => {
      const free = (groups.get(btn2.dataset.c7copy) || []).filter(x => !x.buyer_id).map(x => day(x.on_date) + ' at ' + clock(x.data.time));
      if (!free.length) return say('Every time is booked.');
      try { await navigator.clipboard.writeText('I can show the property at these times (local time):\n' + free.join('\n') + '\nWhich one works for you?'); say('Copied.'); } catch (x) { say('Could not copy.'); }
    });
    removable(box, ok, reload);
  });

  // ---------- 6 to 9 assignments, deposits, closing reminders, lockbox ----------
  const STATUS = [['drafted', 'Drafted'], ['sent', 'Sent to buyer'], ['signed', 'Signed'], ['closed', 'Closed'], ['cancelled', 'Cancelled']];
  const EMD = [['due', 'Not received yet'], ['received', 'Received'], ['title', 'Held by title'], ['refunded', 'Refunded'], ['kept', 'Kept']];
  const label = (list, k) => (list.find(x => x[0] === k) || ['', ''])[1];
  const ics = events => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//amrabdelgawad.site//Buyer tools//EN'].concat(...events.map(e => ['BEGIN:VEVENT', 'UID:' + e.id + '@amrabdelgawad.site', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
    'DTSTART;VALUE=DATE:' + e.date.replace(/-/g, ''), 'SUMMARY:' + e.title.replace(/[\\;,]/g, '\\$&').replace(/\n/g, ' '), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT']), ['END:VCALENDAR']).join('\r\n');
  make('assignments', 'One record for each deal and buyer: the agreement, the earnest money, the closing date and the lockbox code.', async (box, ok, reload) => {
    const [b, d, saved] = await Promise.all([buyers(), L.deals(), items('deal_track')]); if (!ok()) return;
    if (b.error || d.error || saved.error) { box.innerHTML = loadErr(); return; }
    const title = x => nameOf(d.rows, x.deal_id, 'Deal no longer in the CRM') + ' · ' + nameOf(b.rows, x.buyer_id, 'Buyer');
    const open = saved.rows.filter(x => !['closed', 'cancelled'].includes(x.data.status));
    const due = [].concat(...open.map(x => [
      x.data.emd_status === 'due' && x.data.emd_due ? { id:x.id + '-emd', date:x.data.emd_due, what:'Earnest money due', x } : null,
      x.data.closing_on ? { id:x.id + '-close', date:x.data.closing_on, what:'Closing', x } : null]).map(a => a.filter(Boolean))).sort((a, c) => a.date.localeCompare(c.date));
    const when = k => k < 0 ? 'Overdue' : k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : 'Upcoming';
    box.innerHTML = (b.key ? '' : locked()) +
      tiles([tile(String(open.length), 'Open assignments'), tile(usd(open.reduce((a, x) => a + n(x.data.fee), 0)), 'Fees not yet closed'), tile(usd(open.filter(x => ['received', 'title'].includes(x.data.emd_status)).reduce((a, x) => a + n(x.data.emd), 0)), 'Earnest money in hand or at title'), tile(String(due.filter(e => daysFrom(e.date) <= 7).length), 'Due within 7 days')]) +
      card('Reminders', '', due.length ? due.map(e => '<div class="p-row"><span><b>' + esc(e.what) + '</b><br><small>' + esc(title(e.x)) + '</small></span><span>' + pill(when(daysFrom(e.date)), daysFrom(e.date) <= 0 ? 'no' : 'plain') + ' ' + ltr(day(e.date)) + '</span></div>').join('') + '<div class="px-tools">' + btn('data-c7ics', 'Add these to your calendar', true) + '</div>' : empty('Nothing due.')) +
      card('Records', '', saved.rows.length ? saved.rows.map(x => { const v = x.data;
        return '<div class="p-row"><span><b>' + esc(title(x)) + '</b><br><small>' + esc([label(STATUS, v.status), v.signed_on ? 'Signed ' + day(v.signed_on) : '', v.fee ? 'Fee ' + usd(v.fee) : '', v.emd ? 'Earnest money ' + usd(v.emd) + ', ' + label(EMD, v.emd_status) : '', v.closing_on ? 'Closing ' + day(v.closing_on) : '', v.title].filter(Boolean).join(' · ')) + '</small></span><span class="px-tools">' +
          btn('data-c7edit="' + esc(x.id) + '"', 'Change', true) + (v.code && ['signed', 'closed'].includes(v.status) && b.key ? btn('data-c7code="' + esc(x.id) + '"', 'Copy lockbox message', true) : '') + delBtn(x) + '</span></div>'; }).join('') : empty('No records yet.')) +
      '<p class="p-hint" role="status" data-c7say></p>' +
      card('Add or change a record', '', '<form class="px-form" data-c7form novalidate>' + f('Deal', sel('deal', dealOpts(d.rows))) + f('Buyer', sel('buyer', buyerOpts(b.rows))) + f('Assignment agreement', sel('status', STATUS, 'drafted')) + f('Signed on', inp('signed_on', '', 'date')) +
        f('Your assignment fee ($)', inp('fee', '', 'number', ' min="0" step="any"')) + f('Earnest money from buyer ($)', inp('emd', '', 'number', ' min="0" step="any"')) + f('Earnest money due', inp('emd_due', '', 'date')) + f('Earnest money status', sel('emd_status', EMD, 'due')) +
        f('Received on', inp('emd_on', '', 'date')) + f('Closing date', inp('closing_on', '', 'date')) + f('Title company', inp('title', '', 'text', ' maxlength="120"')) + f('Lockbox code (kept encrypted)', inp('code', '', 'text', ' maxlength="30" autocomplete="off" dir="ltr"')) +
        actions('Save') + '</form>' + hint('A lockbox code can be copied only after the agreement is marked signed. Change the code after each showing period.'));
    const form = box.querySelector('[data-c7form]'), say = m => { box.querySelector('[data-c7say]').textContent = m; };
    const KEYS = ['status', 'signed_on', 'fee', 'emd', 'emd_due', 'emd_status', 'emd_on', 'closing_on', 'title'];
    const recordFor = () => saved.rows.find(x => x.ukey === form.elements.deal.value + '|' + form.elements.buyer.value);
    const fill = async x => {
      KEYS.forEach(k => { form.elements[k].value = x && x.data[k] != null ? x.data[k] : k === 'status' ? 'drafted' : k === 'emd_status' ? 'due' : ''; });
      const o = x && x.data.code && b.key ? await L.dec(x.data.code, b.key) : null;
      form.elements.code.value = o ? o.code : '';
    };
    // Picking a deal and buyer that already have a record shows it, so saving never wipes it by accident
    ['deal', 'buyer'].forEach(k => form.elements[k].addEventListener('change', () => { if (recordFor()) fill(recordFor()); }));
    form.addEventListener('submit', e => { e.preventDefault(); submit(form, ok, reload, async tell => {
      const deal = form.elements.deal.value, buyer = form.elements.buyer.value, code = form.elements.code.value.trim();
      if (!deal || !buyer) return tell('Pick a deal and a buyer.');
      if (code && !b.key) return tell('Open the Deal CRM on this device first, or leave the code empty.');
      const data = {}; KEYS.forEach(k => { data[k] = form.elements[k].value.trim(); });
      const old = recordFor();
      // A saved code this device cannot read is kept; an emptied readable one is removed
      const unread = old && old.data.code && !(b.key && await L.dec(old.data.code, b.key));
      data.code = code ? await L.enc({ code }, b.key) : unread ? old.data.code : null;
      return { kind:'deal_track', ukey:deal + '|' + buyer, deal_id:deal, buyer_id:buyer, on_date:isoDay(new Date()), data };
    }); });
    on(box, 'click', '[data-c7edit]', (e, t) => { const x = saved.rows.find(y => String(y.id) === t.dataset.c7edit); form.elements.deal.value = x.deal_id; form.elements.buyer.value = x.buyer_id; fill(x); form.scrollIntoView({ block:'start' }); });
    on(box, 'click', '[data-c7code]', async (e, t) => {
      const x = saved.rows.find(y => String(y.id) === t.dataset.c7code), o = await L.dec(x.data.code, b.key);
      if (!o) return say('The code could not be read.');
      try { await navigator.clipboard.writeText('Lockbox code for the showing: ' + o.code + '\nPlease lock up, return the key to the box and do not share the code.'); say('Copied. Send it only to this buyer.'); } catch (x2) { say('Could not copy.'); }
    });
    on(box, 'click', '[data-c7ics]', () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics(due.map(x => ({ id:x.id, date:x.date, title:x.what + ': ' + title(x.x) })))], { type:'text/calendar' }));
      a.download = 'buyer-reminders.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    removable(box, ok, reload);
  });
})();
