// Lane 9 batch 4: Learning for you (#mylearning) and Family and home (#family). Amr only.
// Database: co_items areas lr_course, lr_cert, lr_plan, lr_quote, fh_bill, fh_budget, fh_event, fh_shop, fh_home (owner only).
// Certificate files go to the private files bucket. "Add to the study planner" writes me_study_blocks (Study planner).
// Bills and budget here are a plan in Egyptian pounds; they do not write to Cash.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L || !L.tabbed) return;
  const { $, T, esc, safe, isoDay, fmtDay, plural, card, empty, failed, pill, f, opt, say, errText } = PX;
  const { day, lineBreaks, monthName, addDays, tile, items, saveItem, removeItem, acts, crud } = L;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const today = () => isoDay(new Date());
  const failedAny = (el, ...rs) => { const bad = rs.find(r => r && r.error); if (bad) el.innerHTML = failed(bad.error); return !!bad; };
  const webUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
  const egp = n => (+n || 0).toLocaleString('en-US', { maximumFractionDigits:2 }) + ' EGP';
  const ext = (url, label) => webUrl(url) ? '<small><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a></small>' : '';
  const nameOf = (list, k) => (list.find(x => x[0] === k) || list[0])[1];
  const t12 = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return ((h % 12) || 12) + ':' + String(m || 0).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const searchBox = id => '<div class="px-form">' + f('Search', '<input type="search" id="' + id + '" autocomplete="off">', 'px-wide') + '</div>';
  const wireSearch = (el, id) => { const q = $(id); if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(); el.querySelectorAll('[data-find]').forEach(row => { row.hidden = !!v && !row.dataset.find.includes(v); }); }; };
  const find = (...p) => ' data-find="' + esc(p.filter(Boolean).join(' ').toLowerCase()) + '"';
  const save = async (area, data, id, again) => { const r = await saveItem(area, data, id); if (r.error) window.alert(errText(r, 'Couldn’t save. Try again.')); again(); };

  // ======================================================================
  // Learning for you
  // ======================================================================
  const CSTATE = [['todo', 'Not started'], ['doing', 'In progress'], ['done', 'Finished']];
  async function courses(el, again){
    const r = await items('lr_course'); if (failedAny(el, r)) return;
    const rank = { doing:0, todo:1, done:2 };
    crud(el, {
      area:'lr_course', addTitle:'Add a course you bought', addLabel:'Add course',
      fields:[{ k:'title', label:'Course name', req:true, max:140 }, { k:'provider', label:'From (site or teacher)', max:100 }, { k:'link', label:'Course link', type:'url', max:400 }, { k:'bought', label:'Bought on', type:'date' },
        { k:'price', label:'Price paid', max:40 }, { k:'status', label:'Status', type:'select', options:CSTATE }, { k:'progress', label:'Progress (percent)', type:'number' }, { k:'notes', label:'Notes (never type passwords here)', type:'area', wide:true }],
      sort:(a, b) => (rank[a.data.status || 'todo'] - rank[b.data.status || 'todo']) || String(a.data.title).localeCompare(String(b.data.title)),
      list:rows => card('My course library', plural(rows.length, 'course'), rows.length ? searchBox('l9LQ') + rows.map(x => { const d = x.data, st = d.status || 'todo', pct = st === 'done' ? 100 : Math.min(100, Math.max(0, +d.progress || 0));
        return '<div class="l9-row l9-block"' + find(d.title, d.provider, d.notes) + '><div class="l9-main"><b dir="auto">' + esc(d.title) + '</b> ' + pill(nameOf(CSTATE, st), st === 'done' ? 'ok' : 'plain') +
          '<div class="l9-facts">' + (d.provider ? '<span>' + esc(d.provider) + '</span>' : '') + (d.bought ? '<span>' + esc('Bought ' + day(d.bought)) + '</span>' : '') + (d.price ? '<span>' + esc(d.price) + '</span>' : '') + '<span>' + pct + '%</span></div>' +
          (d.notes ? '<small dir="auto">' + lineBreaks(d.notes) + '</small>' : '') + ext(d.link, 'Open the course') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('No courses added yet.'))
    }, r.data || [], again);
    wireSearch(el, 'l9LQ');
  }

  async function certificates(el, again){
    const r = await items('lr_cert'); if (failedAny(el, r)) return;
    const rows = r.data || [], soon = addDays(today(), 60);
    crud(el, {
      area:'lr_cert', addTitle:'Add a certificate', addLabel:'Add certificate',
      fields:[{ k:'name', label:'Certificate name', req:true, max:140 }, { k:'issuer', label:'Issued by', max:100 }, { k:'issued', label:'Issued on', type:'date' }, { k:'expires', label:'Expires on (leave empty if never)', type:'date' },
        { k:'code', label:'Certificate number', max:80 }, { k:'link', label:'Check link', type:'url', max:400 }],
      sort:(a, b) => String(b.data.issued || '').localeCompare(String(a.data.issued || '')),
      list:list => card('Certificates from outside the portal', plural(list.length, 'certificate'), list.length ? list.map(x => { const d = x.data, old = d.expires && d.expires < today(), near = !old && d.expires && d.expires <= soon;
        return '<div class="l9-row l9-block"><div class="l9-main"><b dir="auto">' + esc(d.name) + '</b> ' + (old ? pill('Expired', 'warn') : near ? pill('Expires soon', 'warn') : '') +
          '<div class="l9-facts">' + (d.issuer ? '<span>' + esc(d.issuer) + '</span>' : '') + (d.issued ? '<span>' + esc('Issued ' + day(d.issued)) + '</span>' : '') + (d.expires ? '<span>' + esc('Expires ' + day(d.expires)) + '</span>' : '') + (d.code ? '<span dir="ltr">' + esc(d.code) + '</span>' : '') + '</div>' + ext(d.link, 'Check it') +
          (d.path ? '<small><a data-file="' + esc(d.path) + '" target="_blank" rel="noopener">Open the file</a></small>' : '') +
          '<label class="p-btn is-ghost l9-file">' + (d.path ? 'Replace file' : 'Add file (PDF or photo)') + '<input type="file" accept="application/pdf,image/*" data-up="' + x.id + '"></label></div>' +
          '<span class="l9-acts"><button type="button" class="p-btn is-ghost" data-edit="' + x.id + '">Edit</button><button type="button" class="p-btn is-ghost" data-cdel="' + x.id + '">Delete</button></span></div>'; }).join('') + '<p class="p-empty" id="l9CMsg" role="status"></p>' : empty('No certificates added yet.')),
      click:async e => {
        const b = e.target.closest('[data-cdel]'); if (!b) return;
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Delete it and its file?'; return; }
        const x = rows.find(y => String(y.id) === b.dataset.cdel); b.disabled = true;
        const gone = await safe(db().from('co_items').delete().eq('id', x.id));
        if (!gone.error && x.data.path) await safe(db().storage.from('files').remove([x.data.path]));
        again();
      }
    }, rows, again);
    el.querySelectorAll('a[data-file]').forEach(async a => { const s = await safe(db().storage.from('files').createSignedUrl(a.dataset.file, 3600)); if (s.data && s.data.signedUrl) a.href = s.data.signedUrl; });
    el.querySelectorAll('input[data-up]').forEach(inp => { inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      const x = rows.find(y => String(y.id) === inp.dataset.up);
      if (file.size > 5 * 1024 * 1024) return say('l9CMsg', 'The file is larger than 5 MB.');
      say('l9CMsg', 'Uploading…');
      let up;
      if (file.type === 'application/pdf') {
        const path = 'certificates/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.pdf';
        const res = await safe(db().storage.from('files').upload(path, file, { contentType:'application/pdf', upsert:false }));
        up = res.error ? res : { path };
      } else up = await L.upload('certificates', file);
      if (up.error) return say('l9CMsg', errText(up, 'Couldn’t upload. Try again.'));
      const sv = await saveItem('lr_cert', Object.assign({}, x.data, { path:up.path }), x.id);
      if (sv.error) return say('l9CMsg', errText(sv, 'Couldn’t save. Try again.'));
      if (x.data.path) await safe(db().storage.from('files').remove([x.data.path]));
      again();
    }; });
  }

  const TRACKS = [['Psychology', 'Psychology'], ['Coaching', 'Coaching']];
  const STARTER = [['Psychology', 'How people make decisions'], ['Psychology', 'Emotions and the nervous system'], ['Psychology', 'Motivation and habits'], ['Psychology', 'Thinking errors and biases'], ['Psychology', 'Listening and rapport'],
    ['Coaching', 'What coaching is and where it stops (therapy is different)'], ['Coaching', 'Powerful questions'], ['Coaching', 'Goal setting and follow-up'], ['Coaching', 'Feedback that helps'], ['Coaching', 'Practice sessions and self-review']];
  async function plan(el, again){
    const r = await items('lr_plan'); if (failedAny(el, r)) return;
    const rows = r.data || [], done = rows.filter(x => x.data.status === 'done').length;
    crud(el, {
      area:'lr_plan', addTitle:'Add a topic', addLabel:'Add topic',
      fields:[{ k:'topic', label:'Topic', req:true, max:180 }, { k:'track', label:'Track', type:'select', options:TRACKS }, { k:'target', label:'Finish by', type:'date' }, { k:'status', label:'Status', type:'select', options:CSTATE },
        { k:'resource', label:'Book, course or link', max:300 }, { k:'notes', label:'What I learned', type:'area', wide:true }],
      list:list => card('Psychology and coaching plan', list.length ? done + ' of ' + list.length + ' finished' : '', list.length ? TRACKS.map(t => { const part = list.filter(x => (x.data.track || 'Psychology') === t[0]); return part.length ? '<h3 class="l9-h">' + esc(t[1]) + '</h3>' + part.map(x => { const d = x.data, st = d.status || 'todo';
        return '<div class="l9-row"><label class="l9-check"><input type="checkbox" data-tick="' + x.id + '"' + (st === 'done' ? ' checked' : '') + '><span class="' + (st === 'done' ? 'l9-done' : '') + '"><b dir="auto">' + esc(d.topic) + '</b>' +
          (d.target || d.resource || st === 'doing' ? '<span class="l9-was">' + esc([st === 'doing' ? 'In progress' : '', d.target ? 'Finish by ' + day(d.target) : '', d.resource || ''].filter(Boolean).join(' · ')) + '</span>' : '') + (d.notes ? '<span class="l9-was" dir="auto">' + lineBreaks(d.notes) + '</span>' : '') + '</span></label>' +
          '<span class="l9-acts">' + (st === 'done' ? '' : '<button type="button" class="p-btn is-ghost" data-study="' + x.id + '">Study today</button>') + '<button type="button" class="p-btn is-ghost" data-edit="' + x.id + '">Edit</button><button type="button" class="p-btn is-ghost" data-del="' + x.id + '">Delete</button></span></div>'; }).join('') : ''; }).join('') +
        '<p class="p-hint">Study today adds a 60 minute block to your Study planner.</p><a class="p-btn is-ghost" href="#study">Open the Study planner</a><p class="p-empty" id="l9SMsg" role="status"></p>' :
        empty('No topics yet.') + '<button type="button" class="p-btn" id="l9Start">Add a starter plan</button>'),
      click:async e => {
        const b = e.target.closest('[data-study]');
        if (b) {
          const x = rows.find(y => String(y.id) === b.dataset.study); b.disabled = true;
          const res = await safe(db().from('me_study_blocks').insert({ subject:x.data.track || 'Psychology', day:today(), minutes:60, topic:String(x.data.topic).slice(0, 200) }));
          if (res.error) { b.disabled = false; return say('l9SMsg', errText(res, 'Couldn’t save. Try again.')); }
          say('l9SMsg', 'Added to today in the Study planner.'); return;
        }
        const s = e.target.closest('#l9Start');
        if (s) {
          s.disabled = true;
          for (const t of STARTER) await saveItem('lr_plan', { track:t[0], topic:t[1], status:'todo' });
          again();
        }
      }
    }, rows, again);
    el.querySelectorAll('[data-tick]').forEach(c => { c.onchange = () => { const x = rows.find(y => String(y.id) === c.dataset.tick); c.disabled = true; save('lr_plan', Object.assign({}, x.data, { status:c.checked ? 'done' : 'todo' }), x.id, again); }; });
  }

  async function books(el, again){
    const [r, rd] = await Promise.all([items('lr_quote'), safe(db().from('me_reading').select('title').order('updated_at', { ascending:false }).limit(200))]);
    if (failedAny(el, r)) return;
    const rows = r.data || [];
    const names = [...new Set((rd.data || []).map(b => b.title).concat(rows.map(x => x.data.book)).filter(Boolean))];
    crud(el, {
      before:'<datalist id="l9Books">' + names.map(n => '<option value="' + esc(n) + '"></option>').join('') + '</datalist>',
      area:'lr_quote', addTitle:'Add a quote or note', addLabel:'Save it',
      fields:[{ k:'book', label:'Book', req:true, max:140, list:'l9Books' }, { k:'author', label:'Author', max:100 }, { k:'page', label:'Page or chapter', max:30 }, { k:'tags', label:'Tags', max:120 },
        { k:'quote', label:'Quote (a short one, word for word)', type:'area', wide:true, max:600 }, { k:'note', label:'My note', type:'area', wide:true, max:3000 }],
      sort:(a, b) => String(a.data.book).localeCompare(String(b.data.book)) || String(a.created_at).localeCompare(String(b.created_at)),
      list:list => { const by = new Map(); list.forEach(x => { if (!by.has(x.data.book)) by.set(x.data.book, []); by.get(x.data.book).push(x); });
        return card('Book notes library', plural(list.length, 'note'), list.length ? searchBox('l9BQ') + [...by].map(([book, part]) => part.map((x, i) => { const d = x.data;
          return '<div class="l9-row l9-block"' + find(book, d.author, d.tags, d.quote, d.note) + '><div class="l9-main"><h4 dir="auto">' + esc(book + (d.author ? ' · ' + d.author : '')) + '</h4>' + (d.quote ? '<p dir="auto"><b>“' + lineBreaks(d.quote) + '”</b></p>' : '') + (d.note ? '<p dir="auto">' + lineBreaks(d.note) + '</p>' : '') +
            (d.page || d.tags ? '<small>' + esc([d.page, d.tags].filter(Boolean).join(' · ')) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('')).join('') : empty('No notes yet.')) + '<a class="p-btn is-ghost" href="#reading">Open the Reading list</a>'; }
    }, rows, again);
    wireSearch(el, 'l9BQ');
  }

  const LR_TABS = [['courses', 'Courses', courses], ['certificates', 'Certificates', certificates], ['plan', 'Study plan', plan], ['books', 'Book notes', books]];
  V.mylearning = { title:'Learning for you', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'mylearning', LR_TABS, 'Learning for you', 'Courses you bought, certificates from outside, your psychology and coaching plan, and notes from books.', 'Me');
  }};

  // ======================================================================
  // Family and home
  // ======================================================================
  const CATS = [['Rent', 'Rent'], ['Electricity', 'Electricity'], ['Water', 'Water'], ['Gas', 'Gas'], ['Internet', 'Internet and phone'], ['Food', 'Food'], ['Transport', 'Transport'], ['Health', 'Health'], ['School', 'School'], ['Family', 'Family'], ['Other', 'Other']];
  const EVERY = [['monthly', 'Every month'], ['yearly', 'Once a year'], ['once', 'One time']];
  let billMonth = today().slice(0, 7);
  const lastDay = m => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
  const billDue = (d, m) => m + '-' + String(Math.min(Math.max(1, +d.due_day || 1), lastDay(m))).padStart(2, '0');
  const billIn = (d, m) => { const from = d.from || m; if (m < from) return false; if (d.every === 'yearly') return m.slice(5) === from.slice(5); if (d.every === 'once') return m === from; return true; };
  async function bills(el, again){
    const r = await items(['fh_bill', 'fh_budget']); if (failedAny(el, r)) return;
    const all = r.data || [], list = all.filter(x => x.area === 'fh_bill'), limits = all.filter(x => x.area === 'fh_budget');
    const m = billMonth, mine = list.filter(x => billIn(x.data, m)).sort((a, b) => billDue(a.data, m).localeCompare(billDue(b.data, m)));
    const paid = x => !!(x.data.paid || {})[m], total = mine.reduce((t, x) => t + (+x.data.amount || 0), 0), got = mine.filter(paid).reduce((t, x) => t + (+x.data.amount || 0), 0);
    const limitOf = c => +(((limits.find(x => x.data.cat === c) || {}).data || {}).amount) || 0;
    const cats = CATS.filter(c => limitOf(c[0]) || mine.some(x => x.data.cat === c[0]));
    crud(el, {
      area:'fh_bill', addTitle:'Add a bill', addLabel:'Add bill',
      fields:[{ k:'name', label:'Bill name', req:true, max:100 }, { k:'cat', label:'Category', type:'select', options:CATS }, { k:'amount', label:'Amount (EGP)', type:'number' }, { k:'due_day', label:'Due on day of the month', type:'number' },
        { k:'every', label:'How often', type:'select', options:EVERY }, { k:'from', label:'First month', type:'month', def:today().slice(0, 7) }, { k:'notes', label:'Notes', wide:true }],
      before:'<div class="p-tiles">' + tile(esc(egp(total)), 'Bills this month') + tile(esc(egp(got)), 'Paid') + tile(esc(egp(total - got)), 'Left to pay') + '</div>',
      list:() => card('Bills', monthName(m), '<div class="l9-acts"><button type="button" class="p-btn is-ghost" data-m="-1">Previous month</button><button type="button" class="p-btn is-ghost" data-m="1">Next month</button></div>' +
        (mine.length ? mine.map(x => { const d = x.data, late = !paid(x) && billDue(d, m) < today(); return '<div class="l9-row"><label class="l9-check"><input type="checkbox" data-paid="' + x.id + '"' + (paid(x) ? ' checked' : '') + '><span class="' + (paid(x) ? 'l9-done' : '') + '"><b dir="auto">' + esc(d.name) + '</b><span class="l9-was">' + esc(egp(d.amount) + ' · Due ' + fmtDay(billDue(d, m))) + '</span></span></label>' + (late ? pill('Late', 'warn') : '') + acts(x.id) + '</div>'; }).join('') : empty('No bills this month.'))) +
        (cats.length ? card('By category', '', cats.map(c => { const spent = mine.filter(x => x.data.cat === c[0]).reduce((t, x) => t + (+x.data.amount || 0), 0), lim = limitOf(c[0]); return '<div class="l9-row"><div class="l9-main"><b>' + esc(c[1]) + '</b><small>' + esc(lim ? egp(spent) + ' of ' + egp(lim) : egp(spent)) + '</small></div>' + (lim && spent > lim ? pill('Over budget', 'warn') : '') + '</div>'; }).join('')) : ''),
      after:card('Monthly budget', '', '<form class="px-form" id="l9Lim" novalidate>' + f('Category', '<select id="l9LC">' + CATS.map(c => opt(c[0], c[1])).join('') + '</select>') + f('Most to spend a month (EGP, 0 removes it)', '<input type="number" id="l9LA" min="0" step="any">') + '<button class="p-btn" type="submit">Set budget</button></form>' +
        '<p class="p-hint">Spending you actually make is tracked in Cash.</p>'),
      click:e => { const b = e.target.closest('[data-m]'); if (!b) return; const d = new Date(billMonth + '-15T12:00'); d.setMonth(d.getMonth() + +b.dataset.m); billMonth = isoDay(d).slice(0, 7); again(); }
    }, list, again);
    el.querySelectorAll('[data-paid]').forEach(c => { c.onchange = () => { const x = list.find(y => String(y.id) === c.dataset.paid), p = Object.assign({}, x.data.paid); if (c.checked) p[m] = today(); else delete p[m]; c.disabled = true; save('fh_bill', Object.assign({}, x.data, { paid:p }), x.id, again); }; });
    $('l9Lim').addEventListener('submit', async e => {
      e.preventDefault(); const cat = $('l9LC').value, amount = +$('l9LA').value || 0, old = limits.find(x => x.data.cat === cat);
      if (!amount && old) { await safe(db().from('co_items').delete().eq('id', old.id)); again(); } else if (amount) save('fh_budget', { cat, amount }, old && old.id, again);
    });
  }

  const REPEAT = [['none', 'Does not repeat'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year']];
  let calMonth = today().slice(0, 7);
  // The days an event falls on inside one month
  function onDays(d, m){
    if (!d.date || d.date.slice(0, 7) > m) return [];
    const last = lastDay(m), pad = n => m + '-' + String(n).padStart(2, '0'), first = +d.date.slice(8);
    if (d.repeat === 'weekly') { const out = []; const want = new Date(d.date + 'T12:00').getDay(); for (let n = 1; n <= last; n++) if (pad(n) >= d.date && new Date(pad(n) + 'T12:00').getDay() === want) out.push(pad(n)); return out; }
    if (d.repeat === 'monthly') return [pad(Math.min(first, last))];
    if (d.repeat === 'yearly') return d.date.slice(5, 7) === m.slice(5) ? [pad(Math.min(first, last))] : [];
    return d.date.slice(0, 7) === m ? [d.date] : [];
  }
  async function calendar(el, again){
    const r = await items('fh_event'); if (failedAny(el, r)) return;
    const rows = r.data || [], m = calMonth;
    const hits = rows.reduce((all, x) => all.concat(onDays(x.data, m).map(on => ({ on, x }))), []).sort((a, b) => a.on.localeCompare(b.on) || String(a.x.data.time || '').localeCompare(String(b.x.data.time || '')));
    const lead = (new Date(m + '-01T12:00').getDay() + 6) % 7, cells = [];
    for (let i = 0; i < lead; i++) cells.push('<div class="l9-cell is-blank"></div>');
    for (let n = 1; n <= lastDay(m); n++) { const iso = m + '-' + String(n).padStart(2, '0'), k = hits.filter(h => h.on === iso).length; cells.push('<div class="l9-cell' + (iso === today() ? ' is-today' : '') + '"><span>' + n + '</span>' + (k ? '<i class="is-close">' + k + '</i>' : '') + '</div>'); }
    crud(el, {
      area:'fh_event', addTitle:'Add a family event', addLabel:'Add event',
      fields:[{ k:'title', label:'What', req:true, max:140 }, { k:'date', label:'Date', type:'date', def:today() }, { k:'time', label:'Time', type:'time' }, { k:'repeat', label:'Repeats', type:'select', options:REPEAT }, { k:'who', label:'Who', max:100 }, { k:'notes', label:'Notes', wide:true }],
      list:() => card('Family calendar', monthName(m), '<div class="l9-acts"><button type="button" class="p-btn is-ghost" data-m="-1">Previous month</button><button type="button" class="p-btn is-ghost" data-m="1">Next month</button></div>' +
        '<div class="l9-cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => '<div class="l9-dow">' + x + '</div>').join('') + cells.join('') + '</div>' +
        (hits.length ? hits.map(h => { const d = h.x.data; return '<div class="l9-row"><span class="l9-day">' + esc(fmtDay(h.on)) + '<small>' + esc(t12(d.time)) + '</small></span><div class="l9-main" dir="auto"><b>' + esc(d.title) + '</b><small>' + esc([d.who, d.notes].filter(Boolean).join(' · ')) + '</small></div><span class="l9-acts">' + (h.on >= today() ? '<button type="button" class="p-btn is-ghost" data-task="' + h.x.id + '|' + h.on + '">Remind me</button>' : '') + '<button type="button" class="p-btn is-ghost" data-edit="' + h.x.id + '">Edit</button><button type="button" class="p-btn is-ghost" data-del="' + h.x.id + '">Delete</button></span></div>'; }).join('') : empty('Nothing this month.')) +
        '<p class="p-hint">Remind me adds it to your portal tasks for that day. Deleting a repeating event removes every date.</p><p class="p-empty" id="l9EMsg" role="status"></p>'),
      click:async e => {
        const b = e.target.closest('[data-m]');
        if (b) { const d = new Date(calMonth + '-15T12:00'); d.setMonth(d.getMonth() + +b.dataset.m); calMonth = isoDay(d).slice(0, 7); again(); return; }
        const t = e.target.closest('[data-task]'); if (!t) return;
        const [id, on] = t.dataset.task.split('|'), d = rows.find(y => String(y.id) === id).data; t.disabled = true;
        const res = await safe(db().from('portal_tasks').insert({ title:(d.title + (d.time ? ' at ' + t12(d.time) : '')).slice(0, 300), assigned_to:uid(), created_by:uid(), due_on:on, link:'#family/events' }));
        if (res.error) { t.disabled = false; return say('l9EMsg', errText(res, 'Couldn’t save. Try again.')); }
        say('l9EMsg', 'Added to your tasks.');
      }
    }, rows, again);
  }

  async function shopping(el, again){
    const r = await items('fh_shop'); if (failedAny(el, r)) return;
    const rows = r.data || [], need = rows.filter(x => !x.data.got), got = rows.filter(x => x.data.got);
    const line = x => { const d = x.data; return '<div class="l9-row"><label class="l9-check"><input type="checkbox" data-got="' + x.id + '"' + (d.got ? ' checked' : '') + '><span class="' + (d.got ? 'l9-done' : '') + '"><b dir="auto">' + esc(d.item) + '</b>' + (d.qty || d.shop ? '<span class="l9-was">' + esc([d.qty, d.shop].filter(Boolean).join(' · ')) + '</span>' : '') + '</span></label>' + acts(x.id) + '</div>'; };
    const text = () => need.map(x => '- ' + x.data.item + (x.data.qty ? ' (' + x.data.qty + ')' : '')).join('\n');
    crud(el, {
      area:'fh_shop', addTitle:'Add to the list', addLabel:'Add item',
      fields:[{ k:'item', label:'Item', req:true, max:100 }, { k:'qty', label:'How much', max:40 }, { k:'shop', label:'Which shop', max:60 }],
      list:() => card('Shopping list', plural(need.length, 'item') + ' to buy', (need.length ? need.map(line).join('') : empty('Nothing to buy.')) +
        (need.length ? '<div class="l9-acts"><button type="button" class="p-btn" id="l9SCopy">Copy the list</button><a class="p-btn is-ghost" id="l9SWa" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' + esc(encodeURIComponent(text())) + '">Share on WhatsApp</a></div><p class="p-hint">WhatsApp opens with the list; you choose who gets it and press send.</p>' : '') + '<p class="p-empty" id="l9ShMsg" role="status"></p>') +
        (got.length ? card('Bought', plural(got.length, 'item'), got.map(line).join('') + '<button type="button" class="p-btn is-ghost" id="l9Clear">Clear bought items</button>') : ''),
      click:async e => {
        if (e.target.closest('#l9SCopy')) { try { await navigator.clipboard.writeText(text()); say('l9ShMsg', 'Copied.'); } catch(x) { say('l9ShMsg', 'Couldn’t copy. Select the text and copy it.'); } return; }
        const c = e.target.closest('#l9Clear'); if (!c) return;
        if (c.dataset.sure !== '1') { c.dataset.sure = '1'; c.textContent = 'Delete them for good?'; return; }
        c.disabled = true; for (const x of got) await safe(db().from('co_items').delete().eq('id', x.id)); again();
      }
    }, rows, again);
    el.querySelectorAll('[data-got]').forEach(c => { c.onchange = () => { const x = rows.find(y => String(y.id) === c.dataset.got); c.disabled = true; save('fh_shop', Object.assign({}, x.data, { got:c.checked }), x.id, again); }; });
  }

  async function homelog(el, again){
    const r = await items('fh_home'); if (failedAny(el, r)) return;
    const soon = addDays(today(), 14);
    crud(el, {
      area:'fh_home', addTitle:'Log home maintenance', addLabel:'Add to the log',
      fields:[{ k:'what', label:'What was done or is needed', req:true, max:160 }, { k:'where', label:'Room or appliance', max:80 }, { k:'date', label:'Done on', type:'date', def:today() }, { k:'next', label:'Next due', type:'date' },
        { k:'cost', label:'Cost (EGP)', type:'number' }, { k:'who', label:'Who did it and phone', max:120 }, { k:'notes', label:'Notes', type:'area', wide:true }],
      sort:(a, b) => String(b.data.date || '').localeCompare(String(a.data.date || '')),
      list:rows => { const due = rows.filter(x => x.data.next && x.data.next <= soon).sort((a, b) => a.data.next.localeCompare(b.data.next));
        const spent = rows.filter(x => String(x.data.date || '').slice(0, 4) === today().slice(0, 4)).reduce((t, x) => t + (+x.data.cost || 0), 0);
        return (due.length ? card('Due soon', plural(due.length, 'item'), due.map(x => '<div class="l9-row"><div class="l9-main" dir="auto"><b>' + esc(x.data.what) + '</b><small>' + esc([x.data.where, 'Due ' + day(x.data.next)].filter(Boolean).join(' · ')) + '</small></div>' + (x.data.next < today() ? pill('Late', 'warn') : '') + '</div>').join('')) : '') +
          card('Home maintenance log', egp(spent) + ' this year', rows.length ? rows.map(x => { const d = x.data; return '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(d.what) + '</b><div class="l9-facts">' + (d.where ? '<span>' + esc(d.where) + '</span>' : '') + (d.date ? '<span>' + esc(day(d.date)) + '</span>' : '') + (d.cost ? '<span>' + esc(egp(d.cost)) + '</span>' : '') + (d.who ? '<span>' + esc(d.who) + '</span>' : '') + (d.next ? '<span>' + esc('Next due ' + day(d.next)) + '</span>' : '') + '</div>' + (d.notes ? '<small>' + lineBreaks(d.notes) + '</small>' : '') + '</div>' + acts(x.id) + '</div>'; }).join('') : empty('Nothing logged yet.')); }
    }, r.data || [], again);
  }

  const FH_TABS = [['bills', 'Budget and bills', bills], ['events', 'Events', calendar], ['shopping', 'Shopping', shopping], ['home', 'Home log', homelog]];
  V.family = { title:'Family and home', sec:'owner', async open(el, ok){
    await L.tabbed(el, ok, 'family', FH_TABS, 'Family and home', 'Bills and budget, family dates, the shopping list and home repairs.', 'Me');
  }};
})();
