// Plan Round 57 of the Portal Master Feature Plan (Dec 8 2026): clients part 2. Everything here is Amr only.
//   #clienttargets   O7  Agreed weekly KPIs per client (hours, dials, conversations, appointments, offers), per rep or for
//                        the whole team, and whether reps hit them week by week. "Show in the client portal" lets the
//                        client see their own targets next to the numbers (hours and numbers only, no pay or scores).
//   #clientfeedback  O8  A short monthly satisfaction form. Amr makes a link here and sends it himself; nothing is sent
//                        from the portal or the database. Answers and monthly averages show here. Public page: /feedback/.
//   O12 contract renewals live on #clients and the client page (p20-clients.js): contract end date, how many days
//                        before to remind, and where the renewal stands. The bell comes from the 7 AM New York run.
//   #payrev          F11 Payroll vs revenue: team cost against client revenue month by month (Team and shifts tab).
// Database (talents-database migration round57_clients_part2): client_targets, client_feedback_links, client_feedback,
// client_details renewal columns, client_targets_report(), client_targets_mine(), client_feedback_info(),
// client_feedback_submit(), payroll_vs_revenue(), private.client_renewal_bells().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, num, plural, card, empty, failed, pill, f, opt, table, tr, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const usd = n => (Number(n) < 0 ? '−$' : '$') + Math.abs(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
  const egp = n => 'EGP ' + Math.round(Number(n) || 0).toLocaleString('en-US');
  const short = d => d ? fmtDay(String(d).slice(0, 10), { month:'short', day:'numeric' }) : '–';
  const day = d => d ? fmtDay(String(d).slice(0, 10), { month:'short', day:'numeric', year:'numeric' }) : '–';
  const mon = d => fmtDay(String(d).slice(0, 10), { month:'short', year:'numeric' });
  const nyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const daysTo = d => Math.round((new Date(String(d).slice(0, 10) + 'T12:00') - new Date(nyDay() + 'T12:00')) / 864e5);
  const tile = (v, k, s, hot) => '<div class="p-tile' + (hot ? ' r19-hot' : '') + '"><b>' + esc(v) + '</b><span>' + esc(k) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = list => '<div class="p-tiles r20-tiles">' + list.join('') + '</div>';
  const ownerOnly = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  const hashParts = () => location.hash.slice(1).split('/');
  const companies = () => safe(db().from('companies').select('id,name').order('name'));
  const KPI = [['weekly_hours', 'hours', 'Hours'], ['weekly_dials', 'dials', 'Dials'], ['weekly_conversations', 'conversations', 'Conversations'], ['weekly_appointments', 'appointments', 'Appointments'], ['weekly_offers', 'offers', 'Offers']];
  const RENEW = { open:['Not started', ''], renewing:['Talking about renewing', 'warn'], renewed:['Renewed', 'ok'], ending:['Ending', 'plain'] };

  // hit or miss for one number against its target
  const vs = (got, want) => {
    if (want == null || want === '') return esc(num(got || 0));
    const hit = Number(got || 0) >= Number(want);
    return '<b class="' + (hit ? 'r57-hit' : 'r57-miss') + '">' + esc(num(got || 0)) + '</b><small class="r19-sub">of ' + esc(num(want)) + '</small>';
  };
  // weekly rows grouped to team totals when the target is for the whole team
  function teamWeeks(weeks){
    const m = {};
    weeks.forEach(w => { const k = w.week; const t = m[k] = m[k] || { week:k, rep:'Whole team', hours:0, dials:0, conversations:0, appointments:0, offers:0, reps:0 };
      KPI.forEach(([, key]) => t[key] += Number(w[key] || 0)); t.reps++; });
    return Object.values(m).sort((a, b) => a.week < b.week ? 1 : -1);
  }
  const hitCount = (row, tg) => { let n = 0, of = 0; KPI.forEach(([k, key]) => { if (tg && tg[k] != null) { of++; if (Number(row[key] || 0) >= Number(tg[k])) n++; } }); return [n, of]; };
  function targetRows(rep, tg){
    const list = tg && tg.per === 'team' ? teamWeeks(rep.weeks || []) : (rep.weeks || []);
    return list.map(w => { const [n, of] = hitCount(w, tg); return tr([esc('Week of ' + short(w.week)), esc(w.rep) + (w.reps ? '<small class="r19-sub">' + esc(plural(w.reps, 'rep')) + '</small>' : ''),
      ...KPI.map(([k, key]) => vs(w[key], tg ? tg[k] : null)), of ? pill(n + ' of ' + of + ' hit', n === of ? 'ok' : n ? 'warn' : 'no') : '–']); });
  }

  // ======================================================================
  // O7  #clienttargets
  // ======================================================================
  V.clienttargets = { title:'Client targets', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Clients', 'Targets per client', 'The weekly numbers you agreed with each client, and whether the reps hit them. Weeks run Monday to Sunday, New York time. Tick “Show in the client portal” to let the client see their own targets next to their numbers.');
    const S = { co:+hashParts()[1] || null, weeks:6 };
    let cos = [], rep = null, all = [];
    async function load(){
      const [c, t] = await Promise.all([companies(), safe(db().from('client_targets').select('*'))]);
      if (!ok()) return;
      if (c.error) { body.innerHTML = failed(c.error); return; }
      cos = c.data || []; all = t.data || [];
      if (!S.co && cos.length) S.co = (all[0] || cos[0]).company_id || cos[0].id;
      const r = S.co ? await safe(db().rpc('client_targets_report', { p_company:S.co, p_weeks:S.weeks })) : { data:{ weeks:[] } };
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      rep = r.data || { weeks:[] }; draw();
    }
    function draw(){
      const tg = rep.targets, nm = (cos.find(c => c.id === S.co) || {}).name || '';
      const has = all.map(t => (cos.find(c => c.id === t.company_id) || {}).name).filter(Boolean);
      body.innerHTML =
        '<div class="px-tools"><select id="r57Co" aria-label="Client">' + cos.map(c => opt(c.id, c.name, c.id === S.co)).join('') + '</select>' +
          '<select id="r57W" aria-label="Weeks">' + [4, 6, 8, 12].map(n => opt(n, 'Last ' + n + ' weeks', n === S.weeks)).join('') + '</select>' +
          (S.co ? '<a class="p-btn is-ghost" href="#clients/' + S.co + '">Open client</a>' : '') + '</div>' +
        tiles([tile(all.length, 'clients with targets', has.join(', ')), tile(tg ? (tg.per === 'team' ? 'Whole team' : 'Each rep') : 'Not set', 'targets for ' + nm),
          tile(tg && tg.show_client ? 'Yes' : 'No', 'client can see them')]) +
        card('Agreed targets', 'per week', '<form class="px-form r20-row" id="r57TForm" novalidate>' +
          f('Targets are for', '<select id="r57Per">' + opt('rep', 'Each rep', !tg || tg.per === 'rep') + opt('team', 'The whole team together', tg && tg.per === 'team') + '</select>') +
          KPI.map(([k, , label]) => f(label + ' a week', '<input type="number" id="r57_' + k + '" min="0" step="' + (k === 'weekly_hours' ? '0.5' : '1') + '" value="' + esc(tg && tg[k] != null ? tg[k] : '') + '" placeholder="No target">')).join('') +
          f('Agreed on', '<input type="date" id="r57Agreed" value="' + esc(tg && tg.agreed_on || '') + '">') +
          '<label class="px-check px-wide"><input type="checkbox" id="r57Show"' + (tg && tg.show_client ? ' checked' : '') + '> Show these targets in the client portal (hours and numbers only)</label>' +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Save targets</button>' + (tg ? '<button type="button" class="p-btn is-ghost" id="r57TDel">Remove targets</button>' : '') + '<span class="p-hint" id="r57TMsg" role="status"></span></div></form>') +
        card('Week by week', tg ? (tg.per === 'team' ? 'whole team totals' : 'each rep') : 'set targets to see hits and misses',
          (rep.weeks || []).length ? table(['Week', 'Rep', ...KPI.map(k => k[2]), 'Targets hit'], targetRows(rep, tg)) : empty('No shifts for ' + nm + ' in these weeks.'));
    }
    await load();
    body.addEventListener('change', e => {
      if (e.target.id === 'r57Co') { S.co = +e.target.value; history.replaceState(null, '', '#clienttargets/' + S.co); load(); }
      if (e.target.id === 'r57W') { S.weeks = +e.target.value; load(); }
    });
    body.addEventListener('click', async e => {
      if (e.target.id !== 'r57TDel') return;
      if (e.target.dataset.sure !== '1') { e.target.dataset.sure = '1'; e.target.textContent = 'Click again to remove'; return; }
      const x = await safe(db().from('client_targets').delete().eq('company_id', S.co));
      if (x.error) { say('r57TMsg', errText(x, 'Couldn’t remove them.')); return; }
      toast('Targets removed.'); load();
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'r57TForm') return; e.preventDefault();
      const row = { company_id:S.co, per:$('r57Per').value, show_client:$('r57Show').checked, agreed_on:$('r57Agreed').value || null, updated_at:new Date().toISOString() };
      KPI.forEach(([k]) => { const v = $('r57_' + k).value; row[k] = v === '' ? null : Math.max(0, +v || 0); });
      if (KPI.every(([k]) => row[k] == null)) { say('r57TMsg', 'Type at least one target.'); return; }
      const x = await safe(db().from('client_targets').upsert(row, { onConflict:'company_id' }));
      if (x.error) { say('r57TMsg', errText(x, 'Couldn’t save them.')); return; }
      toast('Targets saved.'); load();
    });
  }};

  // ======================================================================
  // O8  #clientfeedback
  // ======================================================================
  const formUrl = t => location.origin + '/feedback/#t=' + t;
  const avg = (list, k) => { const v = list.map(x => x[k]).filter(x => x != null); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const one = n => n == null ? '–' : (Math.round(n * 10) / 10).toString();
  V.clientfeedback = { title:'Client feedback', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Clients', 'Client feedback', 'A short monthly form for each client: four ratings and two optional notes. Make a link here, copy it and send it yourself. Nothing is sent from the portal. Each link takes one answer and closes after 45 days.');
    const S = { co:'', made:null };
    let cos = [], links = [], answers = [];
    async function load(){
      const [c, l, a] = await Promise.all([companies(), safe(db().from('client_feedback_links').select('*').order('created_at', { ascending:false }).limit(200)),
        safe(db().from('client_feedback').select('*').order('submitted_at', { ascending:false }).limit(500))]);
      if (!ok()) return;
      if (c.error) { body.innerHTML = failed(c.error); return; }
      cos = c.data || []; links = l.data || []; answers = a.data || []; draw();
    }
    const coName = id => (cos.find(c => c.id === id) || {}).name || '–';
    function draw(){
      const A = answers.filter(x => !S.co || x.company_id === +S.co), unseen = A.filter(x => !x.seen).length;
      const L = links.filter(x => !S.co || x.company_id === +S.co), answered = new Set(answers.map(x => x.token));
      const now = Date.now(), thisMon = nyDay().slice(0, 8) + '01';
      const months = {}; A.forEach(x => (months[x.month] = months[x.month] || []).push(x));
      body.innerHTML =
        '<div class="px-tools"><select id="r57FCo" aria-label="Client">' + opt('', 'All clients', !S.co) + cos.map(c => opt(c.id, c.name, +S.co === c.id)).join('') + '</select></div>' +
        tiles([tile(one(avg(A, 'overall')), 'average overall, out of 5', plural(A.length, 'answer')), tile(one(avg(A, 'reps')), 'reps, out of 5'), tile(one(avg(A, 'comms')), 'staying in touch, out of 5'),
          tile(one(avg(A, 'recommend')), 'would recommend, out of 10'), tile(unseen, 'new answers', '', unseen > 0)]) +
        card('Make a link', 'you send it yourself', '<form class="px-form r20-row" id="r57FForm" novalidate>' +
          f('Client', '<select id="r57FMk">' + cos.map(c => opt(c.id, c.name, +S.co === c.id)).join('') + '</select>') +
          f('Month', '<input type="month" id="r57FMon" value="' + esc(thisMon.slice(0, 7)) + '">') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Make the link</button><span class="p-hint" id="r57FMsg" role="status"></span></div></form>' +
          (S.made ? '<div class="r36-link"><p class="p-hint">Copy this and send it to ' + esc(coName(S.made.company_id)) + ' yourself. It takes one answer.</p><input class="field" readonly value="' + esc(formUrl(S.made.token)) + '" aria-label="Form link" />' +
            '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-r57copy="' + esc(S.made.token) + '">Copy link</button><a class="p-btn is-ghost" target="_blank" rel="noopener" href="' + esc(formUrl(S.made.token)) + '">Open the form</a></div></div>' : '')) +
        card('Answers', plural(A.length, 'answer'), A.length ? table(['Sent', 'Client', 'Month', 'Overall', 'Reps', 'In touch', 'Recommend', 'What went well', 'What to do better', ''], A.map(x => tr([
          esc(day(x.submitted_at)) + (x.name ? '<small class="r19-sub">' + esc(x.name) + '</small>' : ''), esc(coName(x.company_id)), esc(mon(x.month)),
          '<b class="' + (x.overall >= 4 ? 'r57-hit' : x.overall <= 2 ? 'r57-miss' : '') + '">' + x.overall + '</b>', esc(x.reps == null ? '–' : x.reps), esc(x.comms == null ? '–' : x.comms), esc(x.recommend == null ? '–' : x.recommend),
          esc(x.liked || ''), esc(x.improve || ''), x.seen ? pill('Read', 'plain') : '<button type="button" class="p-btn is-ghost" data-r57seen="' + x.id + '">Mark read</button>']))) : empty('No answers yet.')) +
        card('Monthly averages', '', Object.keys(months).length ? table(['Month', 'Answers', 'Overall', 'Reps', 'In touch', 'Recommend'], Object.keys(months).sort().reverse().map(k => tr([esc(mon(k)), esc(months[k].length),
          esc(one(avg(months[k], 'overall'))), esc(one(avg(months[k], 'reps'))), esc(one(avg(months[k], 'comms'))), esc(one(avg(months[k], 'recommend')))]))) : empty('Averages show once answers come in.')) +
        card('Links', plural(L.length, 'link'), L.length ? table(['Made', 'Client', 'Month', 'Status', ''], L.map(x => {
          const st = answered.has(x.token) ? pill('Answered', 'ok') : (x.closed_at || new Date(x.expires_at).getTime() <= now) ? pill('Closed', 'plain') : pill('Waiting, closes ' + short(x.expires_at), 'warn');
          const open = !answered.has(x.token) && !x.closed_at && new Date(x.expires_at).getTime() > now;
          return tr([esc(day(x.created_at)), esc(coName(x.company_id)), esc(mon(x.month)), st,
            open ? '<button type="button" class="p-btn is-ghost" data-r57copy="' + esc(x.token) + '">Copy link</button><button type="button" class="p-btn is-ghost" data-r57close="' + esc(x.token) + '">Close it</button>' : '']);
        })) : empty('No links yet.'));
    }
    await load();
    body.addEventListener('change', e => { if (e.target.id === 'r57FCo') { S.co = e.target.value; draw(); } });
    body.addEventListener('click', async e => {
      const cp = e.target.closest('[data-r57copy]'), sn = e.target.closest('[data-r57seen]'), cl = e.target.closest('[data-r57close]');
      if (cp) { try { await navigator.clipboard.writeText(formUrl(cp.dataset.r57copy)); toast('Copied.'); } catch (err) { toast('Couldn’t copy on this device. Select the link and copy it.'); } }
      if (sn) { const x = await safe(db().from('client_feedback').update({ seen:true }).eq('id', +sn.dataset.r57seen)); if (x.error) toast(errText(x, 'Couldn’t save it.')); else { answers.find(a => a.id === +sn.dataset.r57seen).seen = true; draw(); } }
      if (cl) {
        if (cl.dataset.sure !== '1') { cl.dataset.sure = '1'; cl.textContent = 'Click again to close'; return; }
        const x = await safe(db().from('client_feedback_links').update({ closed_at:new Date().toISOString() }).eq('token', cl.dataset.r57close));
        if (x.error) toast(errText(x, 'Couldn’t close it.')); else { toast('Link closed.'); load(); }
      }
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'r57FForm') return; e.preventDefault();
      const co = +$('r57FMk').value, m = $('r57FMon').value;
      if (!co || !/^\d{4}-\d{2}$/.test(m)) { say('r57FMsg', 'Pick a client and a month.'); return; }
      const x = await safe(db().from('client_feedback_links').insert({ company_id:co, month:m + '-01' }).select('*').single());
      if (x.error) { say('r57FMsg', errText(x, 'Couldn’t make the link.')); return; }
      S.made = x.data; await load();
    });
  }};

  // ======================================================================
  // F11  #payrev
  // ======================================================================
  function chart(months){
    if (!months.length) return '';
    const W = 640, H = 220, P = 34, max = Math.max(1, ...months.map(m => Math.max(+m.billed || 0, +m.paid || 0, +m.team || 0)));
    const bw = (W - P - 10) / months.length, y = v => H - 24 - (Math.max(0, v) / max) * (H - 44);
    let g = '';
    months.forEach((m, i) => {
      const x = P + i * bw, w = Math.max(4, bw / 4 - 2);
      [['billed', 'r57-b1'], ['paid', 'r57-b2'], ['team', 'r57-b3']].forEach(([k, cls], j) => {
        const v = +m[k] || 0; g += '<rect class="' + cls + '" x="' + (x + 4 + j * (w + 2)).toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + (H - 24 - y(v)).toFixed(1) + '"><title>' + esc(mon(m.mon) + ': ' + k + ' ' + usd(v)) + '</title></rect>';
      });
      g += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(fmtDay(String(m.mon).slice(0, 10), { month:'short' })) + '</text>';
    });
    g += '<text x="2" y="16">' + esc(usd(max).replace('.00', '')) + '</text><line x1="' + P + '" x2="' + W + '" y1="' + (H - 24) + '" y2="' + (H - 24) + '" class="r57-ax"/>';
    return '<svg class="r57-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Should bill, client paid and team cost by month">' + g + '</svg>' +
      '<p class="r57-key"><span class="r57-k1"></span>Should bill <span class="r57-k2"></span>Client paid <span class="r57-k3"></span>Team cost</p>';
  }
  V.payrev = { title:'Payroll vs revenue', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Team and shifts', 'Payroll vs revenue', 'What the team costs each month against what clients bring in. Team cost is hourly pay by shift date, plus commissions, plus bonuses minus deductions. Revenue is what hours × client rate should bill, and what clients actually paid. Commission shifts bill nothing and get no hourly pay, the same rule as Cash and Hours vs billing.');
    const S = { months:6, cur:'usd' };
    try { S.cur = localStorage.getItem('r57Cur') || 'usd'; } catch (e) {}
    let d = null;
    async function load(){
      const r = await safe(db().rpc('payroll_vs_revenue', { p_months:S.months }));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      d = r.data || { months:[], clients:[] }; draw();
    }
    function draw(){
      const rate = +d.egp_rate || 52, money = n => S.cur === 'egp' ? egp((+n || 0) * rate) : usd(n);
      const M = d.months || [], sum = k => M.reduce((a, m) => a + (+m[k] || 0), 0);
      const paid = sum('paid'), team = sum('team'), billed = sum('billed');
      const pct = (a, b) => b > 0 ? Math.round(a / b * 100) + '%' : '–';
      body.innerHTML =
        '<div class="px-tools"><select id="r57PM" aria-label="Months">' + [3, 6, 12, 24].map(n => opt(n, 'Last ' + n + ' months', n === S.months)).join('') + '</select>' +
          '<select id="r57PC" aria-label="Currency">' + opt('usd', 'USD', S.cur === 'usd') + opt('egp', 'EGP', S.cur === 'egp') + '</select><a class="p-btn is-ghost" href="#payroll">Payroll</a><a class="p-btn is-ghost" href="#profit">Profit per client</a></div>' +
        tiles([tile(money(team), 'team cost'), tile(money(paid), 'clients paid', money(billed) + ' should bill'), tile(money(paid - team), 'paid minus team cost', '', paid - team < 0),
          tile(pct(team, paid), 'team cost as a share of what clients paid', pct(team, billed) + ' of what should bill', paid > 0 && team / paid > 0.7)]) +
        card('By month', S.cur === 'egp' ? 'EGP at today’s rate (' + rate + ')' : 'USD', M.length ? chart(M) + table(['Month', 'Team hours', 'Should bill', 'Client paid', 'Hourly pay', 'Commissions', 'Bonuses − deductions', 'Team cost', 'Paid − team', 'Team / paid'], M.slice().reverse().map(m => tr([
          esc(mon(m.mon)), esc(num(m.hours)), money(m.billed), money(m.paid), money(m.pay), money(m.commissions), money(m.adjustments), '<b>' + money(m.team) + '</b>',
          '<b' + (m.paid - m.team < 0 ? ' class="px-neg"' : '') + '>' + money(m.paid - m.team) + '</b>', esc(pct(m.team, m.paid))]))) : empty('No shifts, pay or client payments in these months.')) +
        card('By client', 'bonuses and deductions are not tied to a client', (d.clients || []).length ? table(['Client', 'Team hours', 'Should bill', 'Client paid', 'Team pay', 'Paid − team'], d.clients.map(c => tr([
          '<a href="#clients/' + c.company_id + '">' + esc(c.name) + '</a>', esc(num(c.hours)), money(c.billed), money(c.paid), money(c.team), '<b' + (c.paid - c.team < 0 ? ' class="px-neg"' : '') + '>' + money(c.paid - c.team) + '</b>']))) : empty('No client hours yet.'));
    }
    await load();
    body.addEventListener('change', e => {
      if (e.target.id === 'r57PM') { S.months = +e.target.value; load(); }
      if (e.target.id === 'r57PC') { S.cur = e.target.value; try { localStorage.setItem('r57Cur', S.cur); } catch (err) {} draw(); }
    });
  }};

  // ======================================================================
  // Used by p20-clients.js: the renewals card on #clients and the extra cards on #clients/ID
  // ======================================================================
  window.R57 = {
    RENEW,
    renewals(list){
      const due = list.filter(c => c.status !== 'past' && c.contract_ends_on && !['renewed'].includes(c.renew_state) && daysTo(c.contract_ends_on) <= Math.max(60, +c.renew_days || 30))
        .sort((a, b) => a.contract_ends_on < b.contract_ends_on ? -1 : 1);
      return { count:due.filter(c => daysTo(c.contract_ends_on) <= (+c.renew_days || 30) && c.renew_state !== 'ending').length,
        html:due.length ? card('Contract renewals', 'ending in the next 60 days or already ended', table(['Client', 'Contract ends', 'In', 'Renewal', ''], due.map(c => { const n = daysTo(c.contract_ends_on); return tr([
          '<a href="#clients/' + c.id + '"><b>' + esc(c.name) + '</b></a>', esc(day(c.contract_ends_on)), n < 0 ? '<b class="p20-due">' + esc(plural(-n, 'day')) + ' ago</b>' : n <= (+c.renew_days || 30) ? '<b class="p20-due">' + esc(plural(n, 'day')) + '</b>' : esc(plural(n, 'day')),
          pill(RENEW[c.renew_state || 'open'][0], RENEW[c.renew_state || 'open'][1]), '<a class="p-btn is-ghost" href="#clients/' + c.id + '">Open</a>']); }))) : '' };
    },
    async clientCards(c){
      const r = await safe(db().rpc('client_targets_report', { p_company:c.id, p_weeks:4 }));
      const rep = r.data || { weeks:[] }, tg = rep.targets;
      return card('Targets', '<a class="p-btn is-ghost" href="#clienttargets/' + c.id + '">' + (tg ? 'Edit targets' : 'Set targets') + '</a>',
        !tg ? empty('No targets agreed yet.') : (rep.weeks || []).length ? table(['Week', 'Rep', ...KPI.map(k => k[2]), 'Targets hit'], targetRows(rep, tg)) : empty('No shifts in the last 4 weeks.'));
    }
  };
})();
