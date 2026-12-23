// Lane 6 batch 10 (Dec 22 2026). Amr only. Read only, no database changes. Each part is added to a page that already exists:
//   #scripttest      how sure we can be that one script beats another
//   #lists           cost per appointment and deal by source, list quality, list age against answer rate
//   #sales           what a student is worth by the first course they bought
//   #courselists     what the waitlists could bring in, on numbers Amr can change
//   #automations/log what automations did in the last day
//   #unusual         week by week charts for cash, new learners and site visits, with a warning on the home page
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, usd, card, empty, bar, widths, table, tr } = PX;
  const db = () => PX.T().db;
  const q = p => safe(p);
  const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const monday = iso => addDays(iso, -((date(iso).getUTCDay() + 6) % 7));
  const n0 = v => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString('en-US');
  const short = d => fmtDay(d, { month:'short', day:'numeric' });
  const line = (label, v, max, side) => '<div class="p-row l6-bar"><span>' + label + '</span>' + bar(v, max || 1) + '<b>' + side + '</b></div>';
  const row = main => '<div class="p-row l6-row"><span class="l6-grow">' + main + '</span></div>';
  const oops = () => '<p class="p-card p-empty">These extra numbers could not load.</p>';
  const COURSES = { course:'Acquisitions', mkt:'Marketing', psy:'Psychology', cold:'Cold Calling', lead:'Lead Management', own:'Own Deals', dsp:'Dispositions', hts:'High-Ticket Sales' };
  const course = k => COURSES[k] || ((window.ALL_EXTRA_COURSES || []).find(c => c.key === k) || {}).title || k || 'No course';
  const money = (cents, cur) => { try { return new Intl.NumberFormat('en-US', { style:'currency', currency:String(cur || 'usd').toUpperCase() }).format((+cents || 0) / 100); } catch (e) { return ((+cents || 0) / 100).toFixed(2) + ' ' + String(cur || ''); } };
  const realSale = p => !p.sandbox && +p.amount > 0 && p.status !== 'refunded' && p.status !== 'handled';

  // ---------- script testing ----------
  // Two-proportion z-test on appointments per dial. Returns how sure (0 to 1) that the gap is not luck.
  function sure(a, b){
    const p = (a.appointments + b.appointments) / (a.dials + b.dials), se = Math.sqrt(p * (1 - p) * (1 / a.dials + 1 / b.dials));
    if (!se) return 0;
    const z = Math.abs(a.appointments / a.dials - b.appointments / b.dials) / se, t = 1 / (1 + 0.2316419 * z);
    const tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return Math.max(0, 1 - 2 * tail);
  }
  async function scripts(box){
    const r = await q(db().rpc('portal_script_stats', { p_days:60 }));
    if (!box.isConnected) return;
    if (r.error) { box.innerHTML = oops(); return; }
    const list = (r.data || []).map(x => ({ title:x.title, dials:Number(x.dials) || 0, appointments:Number(x.appointments) || 0 })).filter(x => x.dials >= 100 && x.appointments <= x.dials).sort((a, b) => b.appointments / b.dials - a.appointments / a.dials);
    const best = list[0];
    box.innerHTML = card('Is the best script really better?', '', list.length < 2 ? empty('Two scripts need at least 100 dials each before they can be compared.') :
      '<p><span>Compared with the leader:</span> <b>' + esc(best.title) + '</b></p>' + list.slice(1).map(x => { const s = sure(best, x);
        return row('<b>' + esc(x.title) + '</b><br><span class="p-pill ' + (s >= 0.95 ? 'is-ok' : 'is-plain') + '">' + (s >= 0.95 ? 'The leader really is better' : s >= 0.8 ? 'The leader is probably better' : 'Too close to call') + '</span> <small><span>How sure:</span> ' + Math.round(s * 100) + '%</small>'); }).join('') +
      '<p class="p-hint">Based on appointments per dial in the last 60 days. 95% or more counts as a real difference.</p>');
  }

  // ---------- lead lists ----------
  async function lists(box){
    const [ls, st] = await Promise.all([q(db().from('lead_lists').select('id,name,source,cost,created_at')), q(db().rpc('portal_list_stats'))]);
    if (!box.isConnected) return;
    if (ls.error || st.error) { box.innerHTML = oops(); return; }
    const byId = new Map((st.data || []).map(x => [x.id, x]));
    const all = (ls.data || []).map(l => { const s = byId.get(l.id) || {}; return { name:l.name, source:String(l.source || '').trim() || 'No source', cost:Number(l.cost) || 0, age:Math.max(0, Math.round((Date.now() - new Date(l.created_at)) / 864e5)),
      dials:Number(s.dials) || 0, convos:Number(s.conversations) || 0, appts:Number(s.appointments) || 0, deals:Number(s.closed) || Number(s.contracts) || 0 }; });
    if (!all.length) { box.innerHTML = ''; return; }
    const by = {}; all.forEach(l => { const o = by[l.source] = by[l.source] || { cost:0, appts:0, deals:0, lists:0 }; o.cost += l.cost; o.appts += l.appts; o.deals += l.deals; o.lists++; });
    const per = (c, n) => c && n ? usd(c / n) : '–';
    const dialled = all.filter(l => l.dials), rate = l => l.appts / l.dials * 100, answer = l => l.convos / l.dials * 100;
    const chart = (title, list, value, hint) => card(title, '', list.length ? (() => { const max = Math.max(...list.map(value), 0.1); return list.map(l => line(esc(l.name) + (hint ? ' <small>' + l.age + ' <span>days old</span></small>' : ''), value(l), max, n0(value(l)) + (hint ? '%' : ''))).join(''); })() : empty('No dials on any list yet.'));
    box.innerHTML = card('Cost by source', '', table(['Source', 'Lists', 'Cost', 'Per appt', 'Per deal'], Object.keys(by).sort().map(k => tr([esc(k), by[k].lists, usd(by[k].cost), per(by[k].cost, by[k].appts), per(by[k].cost, by[k].deals)])))) +
      chart('List quality: appointments per 100 dials', dialled.slice().sort((a, b) => rate(b) - rate(a)).slice(0, 15), rate) +
      chart('List age and answer rate', dialled.slice().sort((a, b) => a.age - b.age).slice(0, 15), answer, true);
    widths(box);
  }

  // ---------- what a student is worth ----------
  async function worth(box){
    const r = await q(db().rpc('course_purchases_admin'));
    if (!box.isConnected) return;
    if (r.error) { box.innerHTML = oops(); return; }
    const people = {};
    (r.data || []).filter(realSale).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).forEach(p => {
      const cur = String(p.currency || 'usd').toLowerCase(), k = String(p.email || '').toLowerCase() + ' ' + cur;
      const o = people[k] = people[k] || { first:p.course, cur, total:0, n:0 }; o.total += +p.amount; o.n++;
    });
    const g = {}; Object.values(people).forEach(p => { const k = p.first + ' ' + p.cur, o = g[k] = g[k] || { first:p.first, cur:p.cur, students:0, total:0, again:0 }; o.students++; o.total += p.total; if (p.n > 1) o.again++; });
    const rows = Object.values(g).sort((a, b) => b.total / b.students - a.total / a.students);
    box.innerHTML = card('Student value by first course', '', rows.length ? table(['First course', 'Students', 'Bought again', 'Average spend'], rows.map(x => tr(['<b>' + esc(course(x.first)) + '</b>', x.students, x.again, money(x.total / x.students, x.cur)]))) + '<p class="p-hint">Real sales only. Test, refunded and set aside purchases are left out.</p>' : empty('No sales yet.'));
  }

  // ---------- waitlist forecast ----------
  async function forecast(box){
    const [w, s] = await Promise.all([q(db().rpc('course_lists_admin')), q(db().rpc('course_purchases_admin'))]);
    if (!box.isConnected) return;
    if (w.error) { box.innerHTML = oops(); return; }
    const by = {};
    (w.data || []).filter(x => x.kind === 'waitlist' && x.source !== 'removed' && x.course).forEach(x => { (by[x.course] = by[x.course] || new Set()).add(String(x.email || '').toLowerCase()); });
    const sales = (s.data || []).filter(p => realSale(p) && String(p.currency || 'usd').toLowerCase() === 'usd');
    const avg = l => l.length ? Math.round(l.reduce((a, p) => a + +p.amount, 0) / l.length / 100) : 0;
    const keys = Object.keys(by).sort((a, b) => by[b].size - by[a].size);
    box.innerHTML = card('What the waitlists could bring in', '<b data-l6-total></b>', keys.length ? '<label class="l6-when"><span>Share who buy, %</span><input type="number" min="0" max="100" step="1" value="5" data-l6-share></label>' +
      keys.map(k => '<div class="p-row l6-wait"><span><b>' + esc(course(k)) + '</b><br><small>' + by[k].size + ' <span>waiting</span></small></span><label class="l6-when"><span>Price, $</span><input type="number" min="0" step="1" value="' + (avg(sales.filter(p => p.course === k)) || avg(sales) || '') + '" data-l6-price data-n="' + by[k].size + '"></label><b data-l6-sum></b></div>').join('') +
      '<p class="p-hint">A guess, not a promise. The price starts from your average past sale and the share from 5%; change both.</p>' : empty('Nobody is on a waitlist yet.'));
    const sum = () => {
      const share = Math.min(100, Math.max(0, Number((box.querySelector('[data-l6-share]') || {}).value) || 0)) / 100;
      let total = 0;
      box.querySelectorAll('[data-l6-price]').forEach(i => { const v = Number(i.dataset.n) * share * Math.max(0, Number(i.value) || 0); total += v; i.closest('.l6-wait').querySelector('[data-l6-sum]').textContent = usd(v); });
      const t = box.querySelector('[data-l6-total]'); t.textContent = keys.length ? usd(total) : '';
    };
    box.oninput = sum; sum();
  }

  // ---------- what automations did ----------
  async function digest(box){
    const since = new Date(Date.now() - 864e5).toISOString();
    const [j, x, r] = await Promise.all([q(db().rpc('automation_jobs_list')),
      q(db().from('automation_runs').select('rule_id,at,outcome,test').gte('at', since).order('at', { ascending:false }).limit(500)),
      q(db().from('automation_rules').select('id,name'))]);
    if (!box.isConnected) return;
    if (j.error || x.error) { box.innerHTML = oops(); return; }
    const names = {}; (r.data || []).forEach(z => { names[z.id] = z.name; });
    const by = {};
    (x.data || []).filter(z => z.at >= since && !z.test && z.outcome !== 'no_match').forEach(z => { const o = by[z.rule_id] = by[z.rule_id] || { done:0, error:0 }; o[z.outcome === 'error' ? 'error' : 'done']++; });
    const jobs = (Array.isArray(j.data) ? j.data : []).filter(z => z.last_at && new Date(z.last_at) >= new Date(since));
    const failed = jobs.filter(z => /^fail/i.test(z.last_status || ''));
    const ids = Object.keys(by);
    box.innerHTML = card('What automations did in the last 24 hours', '',
      '<p><span>Scheduled jobs that ran:</span> <b>' + jobs.length + '</b> · <span>Failed last time:</span> <b>' + failed.length + '</b></p>' +
      failed.map(z => row('<b>' + esc(z.name) + '</b> <span class="p-pill is-no">Failed</span>')).join('') +
      (ids.length ? ids.map(id => row('<b>' + esc(names[id] || 'A removed rule') + '</b><br><small><span>Done:</span> ' + by[id].done + (by[id].error ? ' · <span>Failed:</span> ' + by[id].error : '') + '</small>')).join('') : '<p>No rule had anything to do.</p>') +
      (jobs.length ? '<details><summary>Jobs that ran</summary>' + jobs.map(z => row(esc(z.name))).join('') + '</details>' : ''));
  }

  // ---------- unusual changes: cash, learners, visits ----------
  const WEEKS = 8;
  async function series(){
    const thisWeek = monday(nyToday()), weeks = Array.from({ length:WEEKS }, (_, i) => addDays(thisWeek, -7 * (WEEKS - i))), from = weeks[0];
    const [c, fx, s, p, v] = await Promise.all([
      q(db().from('cash_entries').select('kind,amount,currency,fx_rate,entry_date,personal').gte('entry_date', from).lt('entry_date', thisWeek).order('entry_date').limit(5000)),
      q(db().from('fx_rates').select('from_date,rate').order('from_date', { ascending:false }).limit(1)),
      q(db().rpc('course_lists_admin')), q(db().rpc('course_purchases_admin')),
      q(db().rpc('visitor_stats', { p_days:WEEKS * 7 + 7 }))]);
    const latest = Number(fx.data && fx.data[0] && fx.data[0].rate) || 0, out = [];
    const sum = (list, day, value) => weeks.map(w => list.filter(x => { const d = String(day(x)).slice(0, 10); return d >= w && d < addDays(w, 7); }).reduce((a, x) => a + value(x), 0));
    const usdOf = e => { const rt = Number(e.fx_rate) || latest; return e.currency === 'EGP' ? (rt ? Number(e.amount) / rt : 0) : Number(e.amount) || 0; };
    if (!c.error) {
      const biz = (c.data || []).filter(e => !e.personal);
      out.push({ name:'Money spent', values:sum(biz.filter(e => e.kind === 'expense'), e => e.entry_date, usdOf), floor:50, show:usd, href:'#cash' });
      out.push({ name:'Money in', values:sum(biz.filter(e => e.kind === 'income'), e => e.entry_date, usdOf), floor:100, show:usd, href:'#cash' });
    }
    if (!s.error) out.push({ name:'New sign-ups', values:sum((s.data || []).filter(x => x.source !== 'removed'), x => x.created_at, () => 1), floor:3, show:n0, href:'#courselists' });
    if (!p.error) out.push({ name:'New course buyers', values:sum((p.data || []).filter(realSale), x => x.created_at, () => 1), floor:2, show:n0, href:'#sales' });
    if (!v.error && v.data) out.push({ name:'Page views', values:sum(v.data.days || [], d => d.day, d => Number(d.visits) || 0), floor:30, show:n0, href:'#visitorstats', since:String(v.data.from || '').slice(0, 10) });
    out.forEach(m => {
      // Weeks before the counting started are not real zeros
      const use = weeks.map((w, i) => ({ w, v:m.values[i] })).filter(x => !m.since || x.w >= m.since);
      m.weeks = use;
      const last = use[use.length - 1], before = use.slice(-7, -1);
      if (!last || before.length < 4) return;
      m.usual = before.reduce((a, x) => a + x.v, 0) / before.length;
      const gap = last.v - m.usual;
      if (Math.abs(gap) >= m.floor && Math.abs(gap) >= m.usual * 0.5) m.flag = gap > 0 ? 'up' : 'down';
    });
    return out;
  }
  const flagText = m => '<b>' + esc(m.name) + '</b> <span class="p-pill is-no">' + (m.flag === 'up' ? 'Up sharply' : 'Down sharply') + '</span><br><small><span>Last week:</span> ' + m.show(m.weeks[m.weeks.length - 1].v) + ' · <span>Usual week:</span> ' + m.show(m.usual) + '</small>';
  async function weekly(box){
    const list = await series();
    if (!box.isConnected) return;
    const flags = list.filter(m => m.flag);
    box.innerHTML = card('Cash, learners and visits: last week', flags.length ? '<span class="p-pill is-no">' + flags.length + '</span>' : '', flags.length ? flags.map(m => row(flagText(m))).join('') : list.length ? '<p>Nothing unusual last week.</p>' : empty('These extra numbers could not load.')) +
      list.map(m => { const max = Math.max(...m.weeks.map(x => x.v), 1); return card(m.name, '', m.weeks.map(x => line(esc(short(x.w)), x.v, max, m.show(x.v))).join('')); }).join('') +
      '<p class="p-hint">Full weeks, Monday to Sunday. A change is flagged when last week is at least half above or below the average of the 6 weeks before. Personal money is left out.</p>';
    widths(box);
  }

  // ---------- put each part on its page ----------
  const PAGES = { '#scripttest':scripts, '#lists':lists, '#sales':worth, '#courselists':forecast, '#unusual':weekly, '#automations/log':digest };
  function place(){
    if (!isOwner()) return;
    const run = PAGES[location.hash]; if (!run) return;
    const view = document.querySelector('#pView:not([hidden]) #pViewBody'); if (!view || view.querySelector('.p-loading, .px-loading')) return;
    const main = view.querySelector(run === digest ? '#r38Body' : '.px-body') || view.querySelector('.p-wrap');
    if (!main || !main.children.length) return;
    const host = main.classList.contains('p-wrap') ? main : main.parentNode;
    if (host.querySelector('.l6-ten')) return;
    const box = document.createElement('div'); box.className = 'l6-ten';
    if (main === host) host.appendChild(box); else if (run === digest) host.insertBefore(box, main); else host.insertBefore(box, main.nextSibling);
    run(box);
  }

  // ---------- home warning ----------
  let busy = false, checked = null;
  async function homeCard(){
    if (busy || !isOwner() || !['', '#admin', '#home'].includes(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap');
    if (!wrap || wrap.querySelector('.l6-unusual') || !wrap.children.length || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true;
    if (!checked || Date.now() - checked.at > 6e5) checked = { at:Date.now(), flags:(await series()).filter(m => m.flag) };
    busy = false;
    if (!wrap.isConnected || wrap.querySelector('.l6-unusual')) return;
    const box = document.createElement('section'); box.className = 'l6-unusual'; box.classList.add('p-card');
    if (!checked.flags.length) box.hidden = true;
    else box.innerHTML = '<div class="p-card-head"><h2>Unusual last week</h2><a href="#unusual">Open</a></div>' + checked.flags.map(m => row(flagText(m))).join('');
    wrap.appendChild(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => { place(); homeCard(); }, 650); }).observe(document.body, { childList:true, subtree:true });
})();
