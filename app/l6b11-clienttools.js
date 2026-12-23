// Lane 6 batch 11 (Dec 22 2026). Amr only. No database changes.
//   #clienttools/plans      onboarding, offboarding, 30/60/90 day success plan and win-back cadence as dated tasks
//   #clienttools/casestudy  a printable case study from a client's own numbers (name hidden unless Amr shows it)
//   #clienttools/contract   a printable service agreement draft by service
//   #lists                  answer rate by area code
//   #status                 a button that times each outside service the browser talks to
// The only thing written is the tasks Amr chooses to create. Nothing is sent to a client.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty, failed, bar, widths, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const uid = () => (PX.T().user || {}).id;
  const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const n0 = v => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString('en-US');
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const sel = (id, label, list, cur) => '<label class="l6-when"><span>' + label + '</span><select id="' + id + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></label>';
  const field = (id, label, val, attrs) => '<label class="l6-when"><span>' + label + '</span><input id="' + id + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '></label>';
  const area = (id, label, val) => '<label class="l6-when l6-full"><span>' + label + '</span><textarea id="' + id + '" rows="3" maxlength="1200">' + esc(val || '') + '</textarea></label>';

  // ---------- client plans ----------
  // [days after the start date, task]
  const PLANS = {
    onboarding:['Onboarding', [[0, 'Send the welcome note and agreement'], [1, 'Hold the kickoff call: niche, states, script and targets'], [2, 'Receive and upload the lead list'], [2, 'Write and approve the calling scripts'], [3, 'Assign reps and add them under Works for'], [3, 'Set the weekly targets'], [4, 'First calling shift and same day check in'], [7, 'First week review with the client']]],
    offboarding:['Offboarding', [[0, 'Confirm the end date in writing'], [1, 'Send the final numbers and lead dispositions'], [2, 'Send the final invoice'], [3, 'Switch off the client portal logins'], [3, 'Move the reps to their next work'], [7, 'Ask for feedback and permission to quote it'], [10, 'Mark the client as past and note why they left']]],
    success:['Success plan, 30, 60 and 90 days', [[30, '30 day review: targets hit, script changes, lead list quality'], [60, '60 day review: appointments to offers, what to change next'], [90, '90 day review: results, renewal and more hours']]],
    winback:['Win-back cadence', [[14, 'Win-back 1: short thank you and ask how things are going'], [45, 'Win-back 2: share one useful market note'], [90, 'Win-back 3: share what has improved since they left'], [180, 'Win-back 4: offer a one week restart']]]
  };

  async function companies(){
    const [c, d] = await Promise.all([q(db().from('companies').select('id,name,bill_rate').order('name')), q(db().from('client_details').select('company_id,niche,hours_week,status'))]);
    if (c.error) return c;
    const by = {}; (d.data || []).forEach(x => { by[x.company_id] = x; });
    return { data:(c.data || []).map(x => Object.assign({}, x, by[x.id] || {}, { id:x.id })) };
  }

  const TABS = [['plans', 'Client plans'], ['casestudy', 'Case study'], ['contract', 'Agreement draft']];
  const SERVICES = [['calling', 'Cold calling', 'Outbound calls to the Client’s lead lists, qualification against the agreed script, appointment setting and daily call notes.'],
    ['leads', 'Lead management', 'Follow-up with the Client’s leads, pipeline updates, appointment confirmation and weekly reporting.'],
    ['va', 'Virtual assistant', 'Administrative support, data entry, list preparation, inbox and calendar help as agreed in writing.'],
    ['acq', 'Acquisitions', 'Seller conversations, property information gathering, offer preparation and follow-up under the Client’s instructions.']];

  V.clienttools = { title:'Client tools', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1], tab = TABS.some(t => t[0] === part) ? part : 'plans';
    const body = PX.page(el, 'Clients', 'Client tools', 'Plans as tasks, a case study and an agreement draft. Nothing is sent from here.');
    if (tab !== 'plans') body.parentNode.classList.add('l6-clientreport');
    const c = await companies();
    if (!ok()) return;
    if (c.error) { body.innerHTML = failed(c.error); return; }
    if (!c.data.length) { body.innerHTML = empty('No clients yet.'); return; }
    const nav = '<nav class="l6-tabs l6-noprint" aria-label="Sections">' + TABS.map(x => '<a class="p-btn' + (x[0] === tab ? '' : ' is-ghost') + '" href="#clienttools/' + x[0] + '"' + (x[0] === tab ? ' aria-current="page"' : '') + '>' + x[1] + '</a>').join('') + '</nav>';
    ({ plans, casestudy, contract })[tab](body, nav, c.data, ok);
  } };

  function plans(body, nav, cos){
    const S = { co:String(cos[0].id), plan:'onboarding', start:nyToday() };
    const steps = () => PLANS[S.plan][1].map(s => ({ due:addDays(S.start, s[0]), text:s[1] }));
    const draw = msg => {
      body.innerHTML = nav + card('Client plans', '', '<div class="l6-form">' + sel('l6Co', 'Client', cos.map(c => [c.id, c.name]), S.co) + sel('l6Plan', 'Plan', Object.keys(PLANS).map(k => [k, PLANS[k][0]]), S.plan) + field('l6Start', 'Starting', S.start, 'type="date"') + '</div>' +
        steps().map((s, i) => '<label class="l6-check"><input type="checkbox" data-l6-step="' + i + '" checked> <span>' + s.text + '</span> <small>' + esc(day(s.due)) + '</small></label>').join('') +
        '<div class="px-tools"><button type="button" class="p-btn" data-l6-make>Create these tasks</button><a class="p-btn is-ghost" href="#tasks">Open Tasks</a></div><p class="p-hint" role="status" data-l6-msg></p>');
      if (msg) body.querySelector('[data-l6-msg]').innerHTML = msg;
    };
    draw();
    body.onchange = e => {
      const t = e.target;
      if (t.id === 'l6Co') S.co = t.value; else if (t.id === 'l6Plan') S.plan = t.value; else if (t.id === 'l6Start') S.start = t.value || nyToday(); else return;
      draw();
    };
    body.onclick = async e => {
      const b = e.target.closest('[data-l6-make]'); if (!b) return;
      const name = cos.find(c => String(c.id) === S.co).name, link = '#clients/' + S.co, list = steps();
      const want = [...body.querySelectorAll('[data-l6-step]:checked')].map(x => list[+x.dataset.l6Step]);
      const say = h => { const m = body.querySelector('[data-l6-msg]'); if (m) m.innerHTML = h; };
      if (!want.length) return say('Tick at least one step.');
      b.disabled = true;
      const have = await q(db().from('portal_tasks').select('title').eq('link', link).is('done_at', null));
      if (have.error) { b.disabled = false; return say('Couldn’t check the tasks. Nothing was added.'); }
      const old = new Set((have.data || []).map(x => x.title));
      const rows = want.map(s => ({ title:(name + ': ' + ar(s.text)).slice(0, 300), due_on:s.due, status:'todo', assigned_to:uid(), created_by:uid(), link })).filter(x => !old.has(x.title));
      const r = rows.length ? await q(db().from('portal_tasks').insert(rows)) : {};
      b.disabled = false;
      if (r.error) return say('Couldn’t add the tasks. Nothing was added.');
      say('<span>Tasks added:</span> ' + rows.length + (want.length > rows.length ? ' · <span>Already open:</span> ' + (want.length - rows.length) : ''));
    };
  }

  // Printable pages are written in English, for clients; the boxes above them are not saved
  function casestudy(body, nav, cos, ok){
    const month = nyToday().slice(0, 7);
    const back = n => { const d = date(month + '-01'); d.setUTCMonth(d.getUTCMonth() - n); return d.toISOString().slice(0, 7); };
    const S = { co:String(cos[0].id), from:back(3), to:back(1), show:false, problem:'', work:'', quote:'', data:null };
    const doc = () => {
      const co = cos.find(c => String(c.id) === S.co), t = S.data && S.data.totals;
      const who = S.show ? co.name : 'A ' + (co.niche || 'real estate') + ' client';
      if (!t) return '<p class="p-card p-empty">Couldn’t read this client’s numbers. Try again.</p>';
      if (!Number(t.hours)) return '<p class="p-card p-empty">No shifts for this client in these months.</p>';
      const monthName = m => fmtDay(m + '-01', { month:'long', year:'numeric' });
      const sec = (h, text) => text ? '<h3>' + h + '</h3><p class="l6-pre">' + esc(text) + '</p>' : '';
      return '<section class="p-card l6-slide l6-doc" lang="en" dir="ltr"><h2>Case study: ' + esc(who) + '</h2><p>' + esc(monthName(S.from)) + ' to ' + esc(monthName(S.to)) + '</p>' +
        sec('The problem', S.problem) + sec('What we did', S.work) + '<h3>Results</h3><div class="p-tiles">' +
        [[t.hours, 'calling hours'], [t.dials, 'dials'], [t.conversations, 'conversations'], [t.appointments, 'appointments set']].map(x => '<div class="p-tile"><b>' + n0(x[0]) + '</b><span>' + x[1] + '</span></div>').join('') + '</div>' +
        '<p>' + n0(t.appointments / t.hours * 10) + ' appointments for every 10 calling hours.</p>' + sec('In their words', S.quote) + '</section>';
    };
    const paint = () => { const out = body.querySelector('[data-l6-doc]'); if (out) out.innerHTML = doc(); };
    let turn = 0;
    async function load(){
      const mine = ++turn, end = date(S.to + '-01'); end.setUTCMonth(end.getUTCMonth() + 1); end.setUTCDate(0);
      const r = await q(db().rpc('portal_client_report', { p_company:+S.co, p_from:S.from + '-01', p_to:end.toISOString().slice(0, 10) }));
      if (mine !== turn || !ok()) return;
      S.data = r.error ? null : r.data; paint();
    }
    body.innerHTML = nav + '<div class="l6-noprint">' + card('Case study', '', '<div class="l6-form">' + sel('l6Co', 'Client', cos.map(c => [c.id, c.name]), S.co) + field('l6From', 'From month', S.from, 'type="month"') + field('l6To', 'To month', S.to, 'type="month"') +
      area('l6Problem', 'The problem', '') + area('l6Work', 'What we did', '') + area('l6Quote', 'Client quote', '') + '</div><label class="l6-check"><input type="checkbox" id="l6Show"> <span>Show the client’s name (only with their OK)</span></label>' +
      '<div class="px-tools"><button type="button" class="p-btn" data-l6-print>Print or save as PDF</button></div><p class="p-hint">Get the client’s OK before you publish it. What you type here is not saved.</p>') + '</div><div data-l6-doc></div>';
    body.oninput = e => { const k = { l6Problem:'problem', l6Work:'work', l6Quote:'quote' }[e.target.id]; if (k) { S[k] = e.target.value; paint(); } };
    body.onchange = e => {
      const t = e.target;
      if (t.id === 'l6Show') { S.show = t.checked; return paint(); }
      const k = { l6Co:'co', l6From:'from', l6To:'to' }[t.id]; if (!k || !t.value) return;
      S[k] = t.value; load();
    };
    body.onclick = e => { if (e.target.closest('[data-l6-print]')) window.print(); };
    load();
  }

  function contract(body, nav, cos){
    const first = cos[0];
    const S = { co:String(first.id), service:'calling', provider:'', rate:first.bill_rate || '', hours:first.hours_week || '', start:nyToday(), notice:14 };
    const blank = v => v === '' || v == null ? '________' : esc(v);
    const doc = () => {
      const co = cos.find(c => String(c.id) === S.co), svc = SERVICES.find(s => s[0] === S.service);
      const clause = (h, text) => '<h3>' + h + '</h3><p>' + text + '</p>';
      return '<section class="p-card l6-doc" lang="en" dir="ltr"><h2>' + svc[1] + ' services agreement</h2>' +
        '<p>This agreement is between ' + blank(S.provider) + ' (the Provider) and ' + esc(co.name) + ' (the Client), starting ' + esc(day(S.start) || '________') + '.</p>' +
        clause('1. Services', svc[2]) +
        clause('2. Hours and price', 'About ' + blank(S.hours) + ' hours a week at $' + blank(S.rate) + ' an hour. Only hours actually worked are billed.') +
        clause('3. Invoices and payment', 'Invoices are sent weekly or monthly as agreed and are due within 7 days.') +
        clause('4. Client duties', 'The Client provides lead lists it has the right to contact, approves scripts, and follows the laws that apply to its calling, texting and offers, including do not call rules.') +
        clause('5. Confidentiality', 'Each side keeps the other’s lists, numbers, prices and business information private.') +
        clause('6. Results', 'The Provider works with care but does not promise a number of appointments, contracts or deals.') +
        clause('7. Ending', 'Either side may end this agreement with ' + blank(S.notice) + ' days written notice. Hours worked up to the end date are payable.') +
        '<div class="l6-sign"><p>Provider: ________________<br>Date: ________________</p><p>Client: ________________<br>Date: ________________</p></div></section>';
    };
    body.innerHTML = nav + '<div class="l6-noprint">' + card('Agreement draft', '', '<div class="l6-form">' + sel('l6Co', 'Client', cos.map(c => [c.id, c.name]), S.co) + sel('l6Service', 'Service', SERVICES.map(s => [s[0], s[1]]), S.service) +
      field('l6Provider', 'Your business name', '', 'maxlength="120"') + field('l6Rate', 'Rate, $ an hour', S.rate, 'type="number" min="0" step="0.5"') + field('l6Hours', 'Hours a week', S.hours, 'type="number" min="0"') + field('l6Start', 'Starting', S.start, 'type="date"') + field('l6Notice', 'Notice, days', S.notice, 'type="number" min="0"') +
      '</div><div class="px-tools"><button type="button" class="p-btn" data-l6-print>Print or save as PDF</button></div><p class="p-hint">A plain starting draft, not legal advice. Have a lawyer check it before anyone signs.</p>') + '</div><div data-l6-doc></div>';
    const paint = () => { body.querySelector('[data-l6-doc]').innerHTML = doc(); };
    body.oninput = e => {
      const k = { l6Co:'co', l6Service:'service', l6Provider:'provider', l6Rate:'rate', l6Hours:'hours', l6Start:'start', l6Notice:'notice' }[e.target.id]; if (!k) return;
      S[k] = e.target.value;
      if (k === 'co') { const c = cos.find(x => String(x.id) === S.co); S.rate = c.bill_rate || ''; S.hours = c.hours_week || ''; body.querySelector('#l6Rate').value = S.rate; body.querySelector('#l6Hours').value = S.hours; }
      paint();
    };
    body.onclick = e => { if (e.target.closest('[data-l6-print]')) window.print(); };
    paint();
  }

  // ---------- answer rate by area code (#lists) ----------
  const ANSWERED = ['Callback', 'Not interested', 'Interested', 'Appointment set', 'Do not call'];
  const areaOf = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d.length === 10 ? d.slice(0, 3) : ''; };
  async function areas(box){
    box.innerHTML = '<details class="p-card"><summary>Answer rate by area code</summary><div data-l6-out></div></details>';
    box.firstChild.addEventListener('toggle', async () => {
      const out = box.querySelector('[data-l6-out]'); if (!box.firstChild.open || out.childNodes.length) return;
      out.innerHTML = '<p class="p-hint">Counting…</p>';
      const by = {};
      for (let from = 0; from < 50000; from += 1000) {
        const r = await q(db().from('lead_records').select('id,phone,outcome,no_answers').not('outcome', 'is', null).order('id').range(from, from + 999));
        if (r.error) { out.innerHTML = empty('Couldn’t load the report.'); return; }
        (r.data || []).forEach(x => {
          const code = areaOf(x.phone); if (!code || !x.outcome) return;
          const o = by[code] = by[code] || { tries:0, answered:0 }, missed = Number(x.no_answers) || 0;
          if (ANSWERED.includes(x.outcome)) { o.answered++; o.tries += missed + 1; }
          else o.tries += x.outcome === 'No answer' ? Math.max(1, missed) : missed + 1;
        });
        if (!r.data || r.data.length < 1000) break;
      }
      const rows = Object.keys(by).filter(k => by[k].tries >= 20).map(k => ({ k, n:by[k].tries, rate:by[k].answered / by[k].tries * 100 })).sort((a, b) => b.rate - a.rate);
      const max = Math.max(1, ...rows.map(x => x.rate));
      out.innerHTML = (rows.length ? rows.slice(0, 40).map(x => '<div class="p-row l6-bar"><span>' + x.k + ' <small>' + x.n + ' <span>calls</span></small></span>' + bar(x.rate, max) + '<b>' + Math.round(x.rate) + '%</b></div>').join('') : empty('No area code has 20 logged calls yet.')) +
        '<p class="p-hint">The area code of the number called, from lead list outcomes. Area codes with fewer than 20 calls are left out.</p>';
      widths(out);
    });
  }

  // ---------- outside services (#status) ----------
  const SB = () => ((window.TRACKER_CONFIG || {}).supabaseUrl || 'https://vepqjjophogryvbkfgcu.supabase.co');
  const SERVICES_UP = () => [['This site', '/app/sw.js'], ['Database and sign-in', SB() + '/auth/v1/health'], ['Media worker', 'https://amr-media.amrabdelgawad423.workers.dev/'], ['Assistant worker', 'https://amr-assistant.amrabdelgawad423.workers.dev/'],
    ['GitHub', 'https://api.github.com/rate_limit'], ['Exchange rates', 'https://open.er-api.com/v6/latest/USD'], ['Weather', 'https://api.open-meteo.com/v1/forecast?latitude=31.2&longitude=29.9&current=temperature_2m'], ['DNS lookups', 'https://cloudflare-dns.com/dns-query?name=amrabdelgawad.site&type=A']];
  // no-cors: we only learn whether it answered and how long that took, not what it said
  async function time(url){
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 10000), t0 = performance.now();
    try { await fetch(url, { mode:url[0] === '/' ? 'same-origin' : 'no-cors', cache:'no-store', signal:stop.signal }); return Math.round(performance.now() - t0); }
    catch (e) { return null; }
    finally { clearTimeout(t); }
  }
  function services(box){
    box.innerHTML = card('Outside services', '', '<p class="p-hint">Checks from this device whether each service answers and how fast. A slow connection on this device shows here too. Email sending is checked in the card about email.</p><div data-l6-out></div><button type="button" class="p-btn is-ghost">Check response times</button>');
    const btn = box.querySelector('button'), out = box.querySelector('[data-l6-out]');
    btn.addEventListener('click', async () => {
      btn.disabled = true; out.innerHTML = '<p class="p-hint">Checking…</p>';
      const list = SERVICES_UP(), got = await Promise.all(list.map(s => time(s[1])));
      btn.disabled = false;
      document.dispatchEvent(new CustomEvent('l6:services', { detail:list.map((s, i) => [s[0], got[i]]) }));
      out.innerHTML = list.map((s, i) => '<div class="p-row l6-row"><span class="l6-grow">' + s[0] + '</span><span class="p-pill ' + (got[i] == null ? 'is-no' : got[i] > 2000 ? 'is-plain' : 'is-ok') + '">' + (got[i] == null ? 'No answer' : got[i] + ' ms') + '</span></div>').join('');
    });
  }

  function place(){
    if (!isOwner()) return;
    const run = location.hash === '#lists' ? areas : location.hash === '#status' ? services : null; if (!run) return;
    const view = document.querySelector('#pView:not([hidden]) #pViewBody'); if (!view || view.querySelector('.p-loading, .px-loading')) return;
    const wrap = view.querySelector('.p-wrap');
    if (!wrap || !wrap.children.length || wrap.querySelector('.l6-eleven')) return;
    const box = document.createElement('div'); box.className = 'l6-eleven'; wrap.appendChild(box); run(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 600); }).observe(document.body, { childList:true, subtree:true });
})();
