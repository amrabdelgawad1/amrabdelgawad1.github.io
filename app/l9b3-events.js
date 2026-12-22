// Lane 9 batch 3: Events and webinars (#events) and Partners and network (#network). Amr only.
// Database: co_items areas ev_event, pt_partner, pt_note, pt_meet, pt_intro (owner only).
// Registration pages are ordinary Page builder pages with a Form builder form (portal_pages, portal_forms), so sign-ups
// use the public page that already exists. They start closed; only the "Open registration" button publishes one.
// Attendance reports (real humans vs bots) are made by the Webinar report helper in Atlas. Nothing is emailed from here.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L || !L.tabbed) return;
  const { $, T, esc, safe, isOwner, isoDay, fmtDay, fmtTime, usd, num, plural, card, empty, failed, pill, f, opt, say, errText, zonedToUtc } = PX;
  const { day, lineBreaks, items, saveItem, acts, crud, dealName } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const today = () => isoDay(new Date());
  const failedAny = (el, ...rs) => { const bad = rs.find(r => r && r.error); if (bad) el.innerHTML = failed(bad.error); return !!bad; };
  const copy = async (text, msg) => { try { await navigator.clipboard.writeText(text); say(msg, 'Copied.'); } catch(e) { say(msg, 'Couldn’t copy. Select the text and copy it.'); } };
  const webUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
  const t12 = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return ((h % 12) || 12) + ':' + String(m || 0).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const needEvent = empty('Plan an event first.') + '<a class="p-btn" href="#events/planner">Open the planner</a>';

  // ======================================================================
  // Events
  // ======================================================================
  const ZONES = [['America/New_York', 'Eastern time'], ['America/Chicago', 'Central time'], ['America/Los_Angeles', 'Pacific time'], ['Africa/Cairo', 'Cairo time']];
  const zoneName = z => (ZONES.find(x => x[0] === z) || ZONES[0])[1];
  const startOf = d => d.date && d.time ? zonedToUtc(d.date, d.time, d.tz || 'America/New_York') : null;
  // "10 | Amr | Welcome" or "10 | Welcome", one segment per line
  const segments = text => String(text || '').split('\n').map(s => s.split('|').map(x => x.trim())).filter(p => p.some(Boolean)).map(p => {
    const min = Math.max(0, parseInt(p[0], 10) || 0), rest = parseInt(p[0], 10) >= 0 ? p.slice(1) : p;
    return { min, who:rest.length > 1 ? rest[0] : '', what:(rest.length > 1 ? rest.slice(1) : rest).join(' | ') };
  });
  const DEFAULT_RUN = '10 | Host | Welcome and what you will learn\n25 | Host | Lesson\n10 | Host | Real example\n5 | Host | Offer and next step\n10 | Host | Questions';
  function runHtml(d){
    const list = segments(d.run); if (!list.length) return '';
    let at = startOf(d);
    const total = list.reduce((t, s) => t + s.min, 0);
    return '<details><summary>' + esc('Run of show: ' + total + ' minutes') + '</summary>' + list.map(s => {
      const when = at ? fmtTime(at, d.tz || 'America/New_York') : s.min + ' min';
      if (at) at = new Date(+at + s.min * 60000);
      return '<div class="l9-row"><span class="l9-day">' + esc(when) + '<small>' + esc(s.min + ' min') + '</small></span><div class="l9-main" dir="auto"><b>' + esc(s.what) + '</b>' + (s.who ? '<small>' + esc(s.who) + '</small>' : '') + '</div></div>';
    }).join('') + '</details>';
  }
  const EVENT = () => [{ k:'title', label:'Event title', req:true, max:110 }, { k:'date', label:'Date', type:'date', def:today() }, { k:'time', label:'Start time', type:'time' },
    { k:'tz', label:'Time zone', type:'select', options:ZONES }, { k:'link', label:'Join link', type:'url', max:400 }, { k:'topic', label:'What people will learn', type:'area', wide:true, max:900 },
    { k:'run', label:'Run of show, one line per part: minutes | who | what', type:'area', wide:true, rows:7, max:3000, def:DEFAULT_RUN }];
  async function planner(el, again){
    const r = await items('ev_event'); if (failedAny(el, r)) return;
    const fields = EVENT();
    crud(el, {
      area:'ev_event', addTitle:'Plan an event', addLabel:'Add event', fields,
      sort:(a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')),
      list:rows => card('Events', plural(rows.length, 'event'), rows.length ? rows.map(x => { const d = x.data, at = startOf(d); return '<div class="l9-row l9-block"><div class="l9-main"><b>' + esc(d.title) + '</b> ' + pill(d.date && d.date < today() ? 'Past' : 'Coming up', d.date && d.date < today() ? 'plain' : 'ok') +
        '<small>' + esc(day(d.date)) + (at ? ' · ' + esc(t12(d.time) + ' ' + zoneName(d.tz)) + (d.tz === 'Africa/Cairo' ? '' : ' · ' + esc(fmtTime(at, 'Africa/Cairo') + ' Cairo')) : '') + '</small>' +
        (webUrl(d.link) ? '<small><a href="' + esc(d.link) + '" target="_blank" rel="noopener noreferrer">Join link</a></small>' : '') + runHtml(d) + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No events yet.')),
      after:card('Attendance report', '', '<p class="p-hint">The Webinar report in Atlas counts Zoom numbers, bots, duplicates, staff and real humans from your pasted Zoom lists, and makes a Word file.</p><a class="p-btn" href="#assistant">Open Atlas</a>')
    }, r.data || [], again);
    const run = $('l9f_run'); if (run && !run.value) run.value = DEFAULT_RUN;
  }

  let evId = '';
  const eventPick = (list, label) => '<div class="px-form">' + f(label || 'Event', '<select id="l9Ev">' + list.map(x => opt(x.id, x.data.title + (x.data.date ? ' (' + day(x.data.date) + ')' : ''), String(x.id) === evId)).join('') + '</select>', 'px-wide') + '</div>';
  const chosenEvent = list => { list.sort((a, b) => String(b.data.date || '').localeCompare(String(a.data.date || ''))); if (!list.some(x => String(x.id) === evId)) evId = list.length ? String(list[0].id) : ''; return list.find(x => String(x.id) === evId); };
  const slugify = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
  async function freeSlug(base){
    const [a, b] = await Promise.all([safe(db().from('portal_forms').select('slug')), safe(db().from('portal_pages').select('slug'))]);
    const used = new Set((a.data || []).concat(b.data || []).map(x => x.slug)), stem = slugify(base).length > 1 ? slugify(base) : 'event';
    let s = stem, n = 2; while (used.has(s)) s = stem + '-' + n++;
    return s;
  }
  async function registration(el, again){
    const r = await items('ev_event'); if (failedAny(el, r)) return;
    const list = r.data || [], x = chosenEvent(list);
    if (!x) { el.innerHTML = card('Registration page', '', needEvent); return; }
    const d = x.data;
    const [fm, pg, rs] = d.form_id ? await Promise.all([safe(db().from('portal_forms').select('id,slug,is_open').eq('id', d.form_id)), safe(db().from('portal_pages').select('id,slug,published').eq('id', d.page_id)),
      safe(db().from('portal_form_responses').select('id,answers,created_at').eq('form_id', d.form_id).order('created_at', { ascending:false }).limit(1000))]) : [{}, {}, {}];
    if (failedAny(el, fm, pg, rs)) return;
    const form = (fm.data || [])[0], page = (pg.data || [])[0], people = rs.data || [];
    const live = !!(form && page && form.is_open && page.published);
    const url = page ? location.origin + '/p/?p=' + page.slug : '';
    el.innerHTML = card('Registration page', form && page ? (live ? 'Open' : 'Closed') : '', eventPick(list) + (form && page ?
        '<p dir="ltr" class="l9-link">' + esc(url) + '</p><div class="l9-acts"><button type="button" class="p-btn" id="l9Pub">' + (live ? 'Close registration' : 'Open registration') + '</button><button type="button" class="p-btn is-ghost" id="l9Link">Copy link</button>' +
        (live ? '<a class="p-btn is-ghost" href="' + esc(url) + '" target="_blank" rel="noopener">View page</a>' : '') + '<a class="p-btn is-ghost" href="#pagebuilder">Edit the page text</a><a class="p-btn is-ghost" href="#forms">Edit the questions</a></div>' +
        '<p class="p-hint">' + (live ? 'Anyone with the link can sign up.' : 'While it is closed, nobody can see the page or sign up.') + '</p>' :
        '<p class="p-hint">This makes a page and a sign-up form for the event. They stay closed until you open them.</p><button type="button" class="p-btn" id="l9Make">Create registration page</button>') + '<p class="p-empty" id="l9Msg" role="status"></p>') +
      (form ? card('Sign-ups', plural(people.length, 'person', 'people'), people.length ? people.map(p => { const a = p.answers || {}; return '<div class="l9-row"><div class="l9-main"><b>' + esc(a['your-name'] || Object.values(a)[0] || '') + '</b><small>' + esc([a.email, a.phone].filter(Boolean).join(' · ')) + '</small></div><small>' + esc(fmtDay(p.created_at, { month:'short', day:'numeric' }) + ', ' + fmtTime(p.created_at)) + '</small></div>'; }).join('') : empty('No sign-ups yet.')) : '');
    $('l9Ev').onchange = e => { evId = e.target.value; again(); };
    if ($('l9Make')) $('l9Make').onclick = async () => {
      $('l9Make').disabled = true; say('l9Msg', 'Saving…');
      const fail = res => { $('l9Make').disabled = false; say('l9Msg', errText(res, 'Couldn’t save. Try again.')); };
      const slug = await freeSlug(d.title);
      const at = startOf(d), when = d.date ? fmtDay(d.date, { weekday:'long', month:'long', day:'numeric', year:'numeric' }) + (at ? ', ' + t12(d.time) + ' ' + zoneName(d.tz) : '') : '';
      const fld = (key, label, type, required) => ({ key, label, type, required, options:[] });
      const nf = await safe(db().from('portal_forms').insert({ slug, title:d.title.slice(0, 120), intro:when, fields:[fld('your-name', 'Your name', 'text', true), fld('email', 'Email', 'email', true), fld('phone', 'Phone', 'phone', false)], button:'Register', thanks:'You are registered. The join details will reach you before the event.', rtl:false, is_open:false }).select('id').single());
      if (nf.error) return fail(nf);
      const np = await safe(db().from('portal_pages').insert({ slug, title:d.title.slice(0, 120), sub:when.slice(0, 300), blocks:d.topic ? [{ type:'h', text:'What you will learn' }, { type:'p', text:d.topic }] : [], form_id:nf.data.id, rtl:false, published:false }).select('id').single());
      if (np.error) { await safe(db().from('portal_forms').delete().eq('id', nf.data.id)); return fail(np); }
      const sv = await saveItem('ev_event', Object.assign({}, d, { form_id:nf.data.id, page_id:np.data.id }), x.id);
      if (sv.error) return fail(sv);
      again();
    };
    if ($('l9Pub')) $('l9Pub').onclick = async () => {
      $('l9Pub').disabled = true;
      const a = await safe(db().from('portal_forms').update({ is_open:!live, updated_at:new Date().toISOString() }).eq('id', form.id));
      const b = a.error ? a : await safe(db().from('portal_pages').update({ published:!live, updated_at:new Date().toISOString() }).eq('id', page.id));
      if (b.error) { $('l9Pub').disabled = false; return say('l9Msg', errText(b, 'Couldn’t save. Try again.')); }
      again();
    };
    if ($('l9Link')) $('l9Link').onclick = () => copy(url, 'l9Msg');
  }

  async function replays(el, again){
    const r = await items('ev_event'); if (failedAny(el, r)) return;
    const list = r.data || [], x = chosenEvent(list);
    if (!x) { el.innerHTML = card('Replay library', '', needEvent); return; }
    const d = x.data, have = list.filter(e => e.data.replay);
    el.innerHTML = card('Add or change a replay', '', eventPick(list) + '<form class="px-form" id="l9RepF" novalidate>' + f('Replay link', '<input type="url" id="l9RU" maxlength="400" dir="ltr" value="' + esc(d.replay || '') + '">', 'px-wide') +
        f('Length (minutes)', '<input type="number" id="l9RL" min="0" value="' + esc(d.replay_min || '') + '">') + f('Note (passcode, what it covers)', '<input type="text" id="l9RN" maxlength="300" value="' + esc(d.replay_note || '') + '">') +
        '<button class="p-btn" type="submit">Save replay</button></form><p class="p-empty" id="l9Msg" role="status"></p>') +
      card('Replay library', plural(have.length, 'replay'), have.length ? '<div class="px-form">' + f('Search', '<input type="search" id="l9RQ" autocomplete="off">', 'px-wide') + '</div>' + have.map(e => '<div class="l9-row" data-find="' + esc((e.data.title + ' ' + (e.data.topic || '') + ' ' + (e.data.replay_note || '')).toLowerCase()) + '"><div class="l9-main"><b>' + esc(e.data.title) + '</b><small>' + esc(day(e.data.date) + (e.data.replay_min ? ' · ' + e.data.replay_min + ' min' : '')) + '</small>' + (e.data.replay_note ? '<small>' + esc(e.data.replay_note) + '</small>' : '') + '</div>' +
        (webUrl(e.data.replay) ? '<a class="p-btn is-ghost" href="' + esc(e.data.replay) + '" target="_blank" rel="noopener noreferrer">Watch</a>' : '') + '</div>').join('') : empty('No replays yet.'));
    $('l9Ev').onchange = e => { evId = e.target.value; again(); };
    $('l9RepF').addEventListener('submit', async e => {
      e.preventDefault(); const link = $('l9RU').value.trim();
      if (link && !webUrl(link)) return say('l9Msg', 'The link must start with https://');
      const s = await saveItem('ev_event', Object.assign({}, d, { replay:link, replay_min:+$('l9RL').value || 0, replay_note:$('l9RN').value.trim() }), x.id);
      if (s.error) return say('l9Msg', errText(s, 'Couldn’t save. Try again.'));
      again();
    });
    if ($('l9RQ')) $('l9RQ').oninput = e => { const q = e.target.value.trim().toLowerCase(); el.querySelectorAll('[data-find]').forEach(row => { row.hidden = !!q && !row.dataset.find.includes(q); }); };
  }

  // Follow-up emails go to the people who signed up, so the starter texts are in English.
  const DRAFTS = {
    came:{ name:'For people who came', subject:'Thank you for joining: {title}', body:'Hello,\n\nThank you for joining {title}. Here is the replay so you can go over it again:\n{replay}\n\nIf you have a question, just reply to this email.\n\nThank you' },
    missed:{ name:'For people who missed it', subject:'You missed it: {title}', body:'Hello,\n\nSorry we missed you at {title}. You can watch the replay here:\n{replay}\n\nIf you have a question, just reply to this email.\n\nThank you' }
  };
  let which = 'came';
  async function followups(el, again){
    const r = await items('ev_event'); if (failedAny(el, r)) return;
    const list = r.data || [], x = chosenEvent(list);
    if (!x) { el.innerHTML = card('Follow-up email', '', needEvent); return; }
    const d = x.data, saved = (d.follow || {})[which], t = saved || DRAFTS[which];
    const rs = d.form_id ? await safe(db().from('portal_form_responses').select('answers').eq('form_id', d.form_id).limit(1000)) : {};
    const emails = [...new Set((rs.data || []).map(p => String((p.answers || {}).email || '').trim().toLowerCase()).filter(Boolean))];
    const fill = s => String(s || '').replace(/\{title\}/g, d.title).replace(/\{replay\}/g, d.replay || '[add the replay link]');
    el.innerHTML = card('Follow-up email', '', eventPick(list) + '<div class="p-seg l9-seg">' + Object.keys(DRAFTS).map(k => '<button type="button" class="p-seg-b" data-w="' + k + '" aria-pressed="' + (k === which) + '">' + esc(DRAFTS[k].name) + '</button>').join('') + '</div>' +
      '<div class="px-form">' + f('Subject', '<input type="text" id="l9FS" maxlength="150" dir="ltr">', 'px-wide') + f('Message', '<textarea id="l9FB" rows="11" maxlength="3000" dir="ltr"></textarea>', 'px-wide') + '</div>' +
      '<div class="l9-acts"><button type="button" class="p-btn" id="l9Copy">Copy message</button><button type="button" class="p-btn is-ghost" id="l9Mail">Open in my email app</button><button type="button" class="p-btn is-ghost" id="l9Keep">Save this draft</button>' +
      (emails.length ? '<button type="button" class="p-btn is-ghost" id="l9Addr">Copy sign-up emails (' + emails.length + ')</button>' : '') + '</div><p class="p-hint">Nothing is sent from the portal. Put the addresses in Bcc so people do not see each other.</p><p class="p-empty" id="l9Msg" role="status"></p>');
    $('l9FS').value = fill(t.subject); $('l9FB').value = fill(t.body);
    $('l9Ev').onchange = e => { evId = e.target.value; again(); };
    el.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => { which = b.dataset.w; again(); }; });
    $('l9Copy').onclick = () => copy($('l9FS').value + '\n\n' + $('l9FB').value, 'l9Msg');
    $('l9Mail').onclick = () => { location.href = 'mailto:?subject=' + encodeURIComponent($('l9FS').value) + '&body=' + encodeURIComponent($('l9FB').value); };
    if ($('l9Addr')) $('l9Addr').onclick = () => copy(emails.join(', '), 'l9Msg');
    $('l9Keep').onclick = async () => {
      const s = await saveItem('ev_event', Object.assign({}, d, { follow:Object.assign({}, d.follow, { [which]:{ subject:$('l9FS').value, body:$('l9FB').value } }) }), x.id);
      say('l9Msg', s.error ? errText(s, 'Couldn’t save. Try again.') : 'Draft saved.'); if (!s.error) d.follow = Object.assign({}, d.follow, { [which]:{ subject:$('l9FS').value, body:$('l9FB').value } });
    };
  }

  const EV_TABS = [['planner', 'Planner', planner], ['registration', 'Registration', registration], ['replays', 'Replays', replays], ['followups', 'Follow-ups', followups]];
  V.events = { title:'Events and webinars', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'events', EV_TABS, 'Events and webinars', 'Plan the event, open sign-ups, keep the replay and write the follow-up.', 'Business');
  }};

  // ======================================================================
  // Partners and network
  // ======================================================================
  const PK = [['investor', 'Investor'], ['agent', 'Agent'], ['wholesaler', 'Wholesaler'], ['lender', 'Lender'], ['other', 'Other']];
  const pkName = k => (PK.find(x => x[0] === k) || PK[4])[1];
  const needPartner = empty('Add a partner first.') + '<a class="p-btn" href="#network/directory">Open the directory</a>';
  let find = '', kindOnly = '';
  async function directory(el, again){
    const [r, jv] = await Promise.all([items('pt_partner'), safe(db().from('w1_jv_partners').select('name,company,revoked_at').order('created_at', { ascending:false }).limit(200))]);
    if (failedAny(el, r)) return;
    const link = d => [d.phone ? '<a href="tel:' + esc(String(d.phone).replace(/[^+\d]/g, '')) + '">' + esc(d.phone) + '</a>' : '', d.email ? '<a href="mailto:' + esc(d.email) + '">' + esc(d.email) + '</a>' : ''].filter(Boolean).join(' · ');
    const active = (jv.data || []).filter(x => !x.revoked_at);
    crud(el, {
      area:'pt_partner', addTitle:'Add a partner', addLabel:'Add partner',
      fields:[{ k:'name', label:'Name', req:true, max:100 }, { k:'kind', label:'Type', type:'select', options:PK }, { k:'company', label:'Company', max:120 }, { k:'phone', label:'Phone', type:'tel', max:40 }, { k:'email', label:'Email', type:'email' }, { k:'area', label:'State or area', max:120 }, { k:'terms', label:'What they want or offer', type:'area', wide:true, max:1000 }, { k:'met', label:'How you met', wide:true }],
      sort:(a, b) => String(a.data.name).localeCompare(String(b.data.name)),
      list:rows => card('Partner directory', plural(rows.length, 'partner'), '<div class="px-form">' + f('Search', '<input type="search" id="l9PQ" autocomplete="off">') + f('Type', '<select id="l9PK">' + opt('', 'All types') + PK.map(k => opt(k[0], k[1], kindOnly === k[0])).join('') + '</select>') + '</div>' +
        (rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row" data-find="' + esc([d.name, d.company, d.area, d.terms].join(' ').toLowerCase()) + '" data-kind="' + esc(d.kind) + '"><div class="l9-main"><b>' + esc(d.name) + '</b> ' + pill(pkName(d.kind), 'plain') + '<small>' + [esc(d.company || ''), link(d), esc(d.area || '')].filter(Boolean).join(' · ') + '</small>' + (d.terms ? '<small>' + lineBreaks(d.terms) + '</small>' : '') + (d.met ? '<small>' + esc('Met: ' + d.met) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No partners yet.'))),
      after:active.length ? card('JV partners with their own page', '', active.map(p => '<div class="l9-row"><div class="l9-main"><b>' + esc(p.name) + '</b><small>' + esc(p.company || '') + '</small></div></div>').join('')) : ''
    }, r.data || [], again);
    const q = $('l9PQ'), filter = () => el.querySelectorAll('[data-find]').forEach(row => { row.hidden = (!!find && !row.dataset.find.includes(find)) || (!!kindOnly && row.dataset.kind !== kindOnly); });
    q.value = find; filter(); q.oninput = () => { find = q.value.trim().toLowerCase(); filter(); }; $('l9PK').onchange = e => { kindOnly = e.target.value; filter(); };
  }
  const partnerList = all => all.filter(x => x.area === 'pt_partner').sort((a, b) => String(a.data.name).localeCompare(String(b.data.name)));
  const partnerName = (ps, id) => ((ps.find(p => String(p.id) === String(id)) || {}).data || {}).name || 'Removed partner';

  let who = '';
  async function history(el, again){
    const [r, dl] = await Promise.all([items(['pt_partner', 'pt_note']), safe(db().from('deals').select('id,kind,county,state,acreage,stage').limit(500))]);
    if (failedAny(el, r)) return;
    const ps = partnerList(r.data || []);
    if (!ps.length) { el.innerHTML = card('Deal history and notes', '', needPartner); return; }
    if (!ps.some(p => String(p.id) === who)) who = String(ps[0].id);
    const deals = dl.data || [], mine = (r.data || []).filter(x => x.area === 'pt_note' && String(x.data.partner) === who);
    const done = mine.filter(x => x.data.kind === 'deal'), earned = done.reduce((t, x) => t + (+x.data.amount || 0), 0);
    crud(el, {
      area:'pt_note', addTitle:'Add to the history', addLabel:'Add entry',
      fields:[{ k:'text', label:'What happened', type:'area', wide:true, req:true, max:2000 }, { k:'kind', label:'Type', type:'select', options:[['note', 'Note'], ['call', 'Call'], ['deal', 'Deal']] }, { k:'date', label:'Date', type:'date', def:today() },
        { k:'deal', label:'Deal (optional)', type:'select', options:[['', 'No deal'], ...deals.map(d => [d.id, dealName(d)])] }, { k:'amount', label:'Amount (USD, optional)', type:'number' }],
      extra:d => { d.partner = +who; const x = deals.find(z => z.id === d.deal); if (x) d.deal_name = dealName(x); else delete d.deal_name; },
      before:card('Partner', '', '<div class="px-form">' + f('Partner', '<select id="l9Who">' + ps.map(p => opt(p.id, p.data.name, String(p.id) === who)).join('') + '</select>', 'px-wide') + '</div><p class="p-hint">' + esc(plural(done.length, 'deal') + (earned ? ' · ' + usd(earned) : '')) + '</p>'),
      sort:(a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')),
      list:rows => card('Deal history and notes', plural(rows.length, 'entry', 'entries'), rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row"><span class="l9-day">' + esc(fmtDay(d.date, { month:'short', day:'numeric' })) + '</span><div class="l9-main">' + pill(d.kind === 'deal' ? 'Deal' : d.kind === 'call' ? 'Call' : 'Note', d.kind === 'deal' ? 'ok' : 'plain') + (d.deal_name ? ' <b>' + esc(d.deal_name) + '</b>' : '') + (d.amount ? ' <b>' + usd(d.amount) + '</b>' : '') + '<small dir="auto">' + lineBreaks(d.text) + '</small></div>' + acts(x.id) + '</div>'; }).join('') : empty('Nothing recorded yet.'))
    }, mine, again);
    $('l9Who').onchange = e => { who = e.target.value; again(); };
  }

  async function meetings(el, again){
    const r = await items(['pt_partner', 'pt_meet']); if (failedAny(el, r)) return;
    const ps = partnerList(r.data || []), rows = (r.data || []).filter(x => x.area === 'pt_meet');
    if (!ps.length) { el.innerHTML = card('Meeting scheduler', '', needPartner); return; }
    crud(el, {
      area:'pt_meet', addTitle:'Schedule a meeting', addLabel:'Add meeting',
      fields:[{ k:'partner', label:'Partner', type:'select', options:ps.map(p => [p.id, p.data.name]) }, { k:'date', label:'Date', type:'date', def:today(), req:false }, { k:'time', label:'Time (your time)', type:'time' }, { k:'where', label:'Where or link', max:300 }, { k:'agenda', label:'What to talk about', type:'area', wide:true, max:1500 }, { k:'outcome', label:'What was agreed', type:'area', wide:true, max:1500 }],
      extra:d => { d.date = d.date || today(); d.partner = +d.partner; },
      sort:(a, b) => { const up = x => x.data.date >= today(); return up(b) - up(a) || (up(a) ? 1 : -1) * (a.data.date + (a.data.time || '')).localeCompare(b.data.date + (b.data.time || '')); },
      list:list => card('Meetings', plural(list.filter(x => x.data.date >= today()).length, 'meeting') + ' coming', (list.length ? list.map(x => { const d = x.data; return '<div class="l9-row"><span class="l9-day">' + esc(fmtDay(d.date, { month:'short', day:'numeric' })) + (d.time ? '<small>' + esc(t12(d.time)) + '</small>' : '') + '</span><div class="l9-main"><b>' + esc(partnerName(ps, d.partner)) + '</b>' + (d.where ? '<small>' + esc(d.where) + '</small>' : '') + (d.agenda ? '<small>' + lineBreaks(d.agenda) + '</small>' : '') + (d.outcome ? '<small>' + esc('Agreed: ') + lineBreaks(d.outcome) + '</small>' : '') + '</div>' +
        (d.date >= today() ? (d.tasked === d.date ? pill('In your tasks', 'ok') : '<button type="button" class="p-btn is-ghost" data-task="' + x.id + '">Add to my tasks</button>') : '') + acts(x.id) + '</div>'; }).join('') : empty('No meetings yet.')) + '<p class="p-hint">A meeting added to your tasks also shows on the Calendar. For video, use a <a href="#meet">meeting room</a>.</p><p class="p-empty" id="l9Msg" role="status"></p>'),
      click:async e => {
        const b = e.target.closest('[data-task]'); if (!b) return;
        const x = rows.find(z => String(z.id) === b.dataset.task), d = x.data; b.disabled = true;
        const t = await safe(db().from('portal_tasks').insert({ title:('Meeting with ' + partnerName(ps, d.partner) + (d.time ? ' at ' + t12(d.time) : '')).slice(0, 300), assigned_to:uid(), created_by:uid(), due_on:d.date, link:'#network/meetings' }));
        if (t.error) { b.disabled = false; return say('l9Msg', errText(t, 'Couldn’t save. Try again.')); }
        await saveItem('pt_meet', Object.assign({}, d, { tasked:d.date }), x.id); again();
      }
    }, rows, again);
  }

  async function intros(el, again){
    const r = await items(['pt_partner', 'pt_intro']); if (failedAny(el, r)) return;
    const names = partnerList(r.data || []).map(p => p.data.name);
    crud(el, {
      area:'pt_intro', addTitle:'Record an introduction', addLabel:'Add introduction',
      fields:[{ k:'a', label:'You introduced', req:true, max:100, list:'l9Names' }, { k:'b', label:'To', req:true, max:100, list:'l9Names' }, { k:'date', label:'Date', type:'date', def:today() }, { k:'status', label:'Where it stands', type:'select', options:[['made', 'Introduced'], ['talking', 'They are talking'], ['deal', 'Led to a deal'], ['none', 'Went nowhere']] }, { k:'why', label:'Why, and what came of it', type:'area', wide:true, max:1000 }],
      after:'<datalist id="l9Names">' + names.map(n => '<option value="' + esc(n) + '"></option>').join('') + '</datalist>',
      sort:(a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')),
      list:rows => card('Introductions', plural(rows.length, 'introduction'), rows.length ? rows.map(x => { const d = x.data; const st = { made:['Introduced', 'plain'], talking:['They are talking', ''], deal:['Led to a deal', 'ok'], none:['Went nowhere', 'no'] }[d.status] || ['Introduced', 'plain']; return '<div class="l9-row"><span class="l9-day">' + esc(fmtDay(d.date, { month:'short', day:'numeric' })) + '</span><div class="l9-main"><b dir="auto">' + esc(d.a) + '</b> ' + esc('to') + ' <b dir="auto">' + esc(d.b) + '</b> ' + pill(st[0], st[1]) + (d.why ? '<small dir="auto">' + lineBreaks(d.why) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No introductions yet.'))
    }, (r.data || []).filter(x => x.area === 'pt_intro'), again);
  }

  const PT_TABS = [['directory', 'Directory', directory], ['history', 'History', history], ['meetings', 'Meetings', meetings], ['intros', 'Introductions', intros]];
  V.network = { title:'Partners and network', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'network', PT_TABS, 'Partners and network', 'Investors, agents, wholesalers and lenders: who they are, what you did together and who you introduced.', 'Business');
  }};
})();
