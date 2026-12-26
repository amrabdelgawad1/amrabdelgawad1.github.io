// Plan Round 37 finish (Dec 11 2026): Course sales, Amr only. The sales page (/courses/acquisitions/, S2) and the Polar
// checkout (S4, edge functions course-checkout and polar-webhook) went live Nov 26. Until now a purchase that needed a hand
// (free checkout, turned-off account, failed invite) could only be fixed in Supabase. This page shows every purchase.
//   #sales   People › Course sales. Launch spots used (the page promises $147 for the first 50, then $297; the price itself
//            is changed in Polar), money in, and each purchase with what to do:
//              Needs a look, has an account  -> Open the course (course_purchase_set 'grant')
//              Needs a look, no account      -> Invite as a student (fills the invite form; marked opened once the invite goes out)
//              Mark handled / Mark refunded / Back to needs a look
//            Nothing here charges, refunds or emails anyone by itself. Refunds are made in Polar.
//   Waiting  the command center's "Waiting for you" gets purchases that need a look (R37Sales.waits).
//   Sales by course   totals and a month chart by course from the same purchases.
//   Country and source (Dec 26 2026)  checkouts started, paid sales and money per first outside source and country, from
//            course_sales_origins(). The sales pages send them with each checkout; checkouts before Dec 26 show as unknown.
//   Page test         A/B test of the sales page headline and a line under the price (page_ab_tests, page_ab_counts). Off until Start.
// Database (talents-database migration round37_course_sales_admin): course_purchases_admin(), course_purchase_set(),
// course_purchases.status adds 'handled'.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, isOwner, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const when = at => window.PortalUI ? window.PortalUI.when(at, { zone:false }) : new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const COURSE = { course:'Acquisitions', mkt:'Marketing', psy:'Psychology', cold:'Cold Calling', lead:'Lead Management', own:'Own Deals', dsp:'Dispositions', hts:'High-Ticket Sales' };
  (window.ALL_EXTRA_COURSES || []).forEach(c => { if (!COURSE[c.key]) COURSE[c.key] = c.title; });   // courses added later name themselves
  const LAUNCH = 50;   // the sales page says the launch price is for the first 50 students
  const STATUS = { needs_look:['Needs a look', 'no'], paid:['Opening', ''], granted:['Course open', 'ok'], handled:['Handled', 'plain'], refunded:['Refunded', 'plain'] };
  const money = (cents, cur) => {
    try { return new Intl.NumberFormat('en-US', { style:'currency', currency:String(cur || 'usd').toUpperCase(), minimumFractionDigits:cents % 100 ? 2 : 0 }).format((+cents || 0) / 100); }
    catch (e) { return ((+cents || 0) / 100).toFixed(2) + ' ' + String(cur || '').toUpperCase(); }
  };
  const seg = (list, cur, n) => '<div class="p-seg r35-seg" role="group" aria-label="Show">' + list.map(([k, l]) =>
    '<button type="button" class="p-seg-b" data-f="' + k + '" aria-pressed="' + (cur === k) + '">' + l + ' <b>' + n[k] + '</b></button>').join('') + '</div>';
  const tile = (v, k, s, hot) => '<div class="p-tile' + (hot ? ' r19-hot' : '') + '"><b>' + esc(v) + '</b><span>' + esc(k) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  let rows = [], unpaid = [], rf = 'look';

  // A real sale: live mode, money taken, not refunded or set aside
  const real = p => !p.sandbox && +p.amount > 0 && p.status !== 'refunded' && p.status !== 'handled';
  const needs = p => p.status === 'needs_look' || p.status === 'paid';

  // Totals by course and the last 12 months, from the purchases already loaded. Only real sales count.
  function dash(sold){
    if (!sold.length) return card('Sales by course', '', empty('No paid sales yet.'));
    const curs = [...new Set(sold.map(p => String(p.currency || 'usd').toLowerCase()))];
    const month = at => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo', year:'numeric', month:'2-digit' }).format(new Date(at)).slice(0, 7);
    const now = month(Date.now()), months = [];
    for (let i = 11; i >= 0; i--) { const d = new Date(+now.slice(0, 4), +now.slice(5) - 1 - i, 15); months.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); }
    const name = m => new Date(m + '-15T12:00').toLocaleDateString('en-US', { month:'short', year:'numeric' });
    const bar = (label, v, max, text) => '<div style="display:grid;grid-template-columns:minmax(90px,30%) 1fr auto;gap:8px;align-items:center;margin:4px 0"><span>' + esc(label) + '</span>' +
      '<span aria-hidden="true" style="height:10px;border-radius:5px;background:currentColor;opacity:.55;width:' + (v ? Math.max(2, Math.round(v / max * 100)) : 0) + '%"></span><b>' + esc(text) + '</b></div>';
    return card('Sales by course', '', curs.map(cur => {
      const mine = sold.filter(p => String(p.currency || 'usd').toLowerCase() === cur), sum = list => list.reduce((s, p) => s + (+p.amount || 0), 0);
      const by = [...new Set(mine.map(p => p.course))].map(c => { const l = mine.filter(p => p.course === c); return [COURSE[c] || c, sum(l), l.length]; }).sort((a, b) => b[1] - a[1]);
      const perMonth = months.map(m => { const l = mine.filter(p => month(p.created_at) === m); return [m, sum(l), l.length]; });
      const maxC = Math.max(...by.map(x => x[1])), maxM = Math.max(1, ...perMonth.map(x => x[1]));
      const first = perMonth.findIndex(x => x[2]);
      return (curs.length > 1 ? '<h3 class="r20-h">' + esc(cur.toUpperCase()) + '</h3>' : '') +
        '<h3 class="r20-h">Totals by course</h3>' + by.map(x => bar(x[0], x[1], maxC, money(x[1], cur) + ' (' + x[2] + ')')).join('') +
        '<h3 class="r20-h">By month</h3>' + (first < 0 ? empty('No sales in the last 12 months.') : perMonth.slice(first).map(x => bar(name(x[0]), x[1], maxM, money(x[1], cur) + ' (' + x[2] + ')')).join('')) +
        (first < 0 ? '' : '<details><summary>Month by course</summary>' + perMonth.slice(first).reverse().filter(x => x[2]).map(x => '<p class="p-hint"><b>' + esc(name(x[0])) + '</b>: ' +
          esc(by.map(c => { const l = mine.filter(p => month(p.created_at) === x[0] && (COURSE[p.course] || p.course) === c[0]); return l.length ? c[0] + ' ' + money(sum(l), cur) + ' (' + l.length + ')' : ''; }).filter(Boolean).join(', ')) + '</p>').join('') + '</details>');
    }).join('') + '<p class="p-hint">Money before Polar’s fees; the number in brackets is sales. Country and source are under Sales by country and source.</p>');
  }

  // ---------- Sales by country and source (Dec 26 2026) ----------
  let origTest = false, origCourse = '';
  const srcName = v => !v ? 'Direct or unknown' : /^utm:/.test(v) ? v.slice(4) + ' (tagged link)' : v;
  const ctryName = v => { if (!v) return 'Unknown'; try { return new Intl.DisplayNames(['en'], { type:'region' }).of(v) || v; } catch(e) { return v; } };
  async function origCard(body){
    const box = body.querySelector('#r37orig'); if (!box) return;
    const r = await safe(db().rpc('course_sales_origins', { p_test:origTest, p_days:365 }));
    if (!box.isConnected) return;
    if (r.error) { box.innerHTML = card('Sales by country and source', '', failed(r.error)); return; }
    const all = r.data || [], keys = [...new Set(all.map(x => x.course))];
    const rows = all.filter(x => !origCourse || x.course === origCourse);
    const group = k => {
      const m = {};
      rows.forEach(x => { const g = m[x[k]] = m[x[k]] || { started:0, paid:0, money:{} }; g.started += +x.started || 0; g.paid += +x.paid || 0; g.money[x.currency] = (g.money[x.currency] || 0) + (+x.amount || 0); });
      return Object.keys(m).map(v => [v, m[v]]).sort((a, b) => b[1].paid - a[1].paid || b[1].started - a[1].started);
    };
    const tbl = (k, label, name) => PX.table([label, 'Checkouts started', 'Paid', 'Paid of started', 'Money in'], group(k).map(([v, g]) => PX.tr([
      esc(name(v)), String(g.started), String(g.paid), g.started ? Math.round(g.paid / g.started * 100) + '%' : '–',
      esc(Object.keys(g.money).filter(c => g.money[c]).map(c => money(g.money[c], c)).join(' + ') || '–')])));
    box.innerHTML = card('Sales by country and source', 'last 12 months',
      '<div class="r35-acts"><label>Course <select data-oc><option value="">All courses</option>' + keys.map(k => '<option value="' + esc(k) + '"' + (k === origCourse ? ' selected' : '') + '>' + esc(COURSE[k] || k) + '</option>').join('') + '</select></label>' +
      '<label><input type="checkbox" data-ot' + (origTest ? ' checked' : '') + '> Show test-mode checkouts instead</label></div>' +
      (rows.length ? '<h3 class="r20-h">By source</h3>' + tbl('source', 'Source', srcName) + '<h3 class="r20-h">By country</h3>' + tbl('country', 'Country', ctryName)
        : empty(origTest ? 'No test-mode checkouts in the last 12 months.' : 'No live checkouts in the last 12 months.')) +
      '<p class="p-hint">Source is the first outside site or tagged link (utm_source) that brought the buyer, kept 30 days on their device. Country comes from the visit counter or the device’s time zone. Checkouts from before Dec 26, 2026 show as unknown. Paid leaves out refunds, handled purchases and free checkouts. Money is before Polar’s fees.</p>');
    box.querySelector('[data-oc]').addEventListener('change', e => { origCourse = e.target.value; origCard(body); });
    box.querySelector('[data-ot]').addEventListener('change', e => { origTest = e.target.checked; origCard(body); });
  }

  // ---------- A/B test of the sales page ----------
  async function abCard(body){
    let box = body.querySelector('#r37ab');
    if (!box) { box = document.createElement('div'); box.id = 'r37ab'; body.appendChild(box); }
    const [t, c] = await Promise.all([safe(db().from('page_ab_tests').select('*').eq('page', 'acquisitions').order('created_at', { ascending:false }).limit(10)), safe(db().from('page_ab_counts').select('test_id,variant,views,clicks').limit(5000))]);
    if (!box.isConnected) return;
    if (t.error) { box.innerHTML = ''; return; }
    const tests = t.data || [], counts = c.data || [];
    const total = (id, v, k) => counts.filter(x => x.test_id === id && x.variant === v).reduce((s, x) => s + (+x[k] || 0), 0);
    const line = (x, v, label) => { const views = total(x.id, v, 'views'), clicks = total(x.id, v, 'clicks'); return '<p><b>' + label + '</b>: <span>' + views + '</span> <span>views</span>, <span>' + clicks + '</span> <span>Buy clicks</span>' + (views ? ' (' + (clicks / views * 100).toFixed(1) + '%)' : '') + '</p>'; };
    const item = x => '<div data-ab="' + esc(x.id) + '" style="border-top:1px solid var(--border);padding:10px 0">' +
      '<p>' + PX.pill(x.status === 'running' ? 'Running' : x.status === 'draft' ? 'Draft' : 'Stopped', x.status === 'running' ? 'ok' : 'plain') +
      (x.headline_b ? ' <span data-no-ar dir="auto">' + esc(x.headline_b) + '</span>' : '') + (x.note_b ? ' <small data-no-ar dir="auto">' + esc(x.note_b) + '</small>' : '') + '</p>' +
      (x.status === 'draft' ? '' : line(x, 'a', 'Version A') + line(x, 'b', 'Version B')) +
      '<div class="r35-acts">' + (x.status === 'draft' ? '<button type="button" class="p-btn" data-abact="start">Start</button><button type="button" class="p-btn is-ghost" data-abact="del">Delete</button>' : x.status === 'running' ? '<button type="button" class="p-btn" data-abact="stop">Stop</button>' : '') + '</div></div>';
    box.innerHTML = card('Sales page test', '', '<p class="p-hint">Half the visitors see the Acquisitions page as it is (version A), half see your headline and line (version B). Each browser keeps its version. Only daily totals are saved. Do not promise a different price: Polar charges the same for both.</p>' +
      tests.map(item).join('') + (tests.some(x => x.status !== 'stopped') ? '' : '<form class="px-form" novalidate><label class="px-wide">Version B headline<input class="field" name="h" maxlength="120" dir="auto"></label><label class="px-wide">Version B line under the price<input class="field" name="n" maxlength="240" dir="auto"></label><div class="px-wide"><button type="submit" class="p-btn">Save as draft</button></div></form>') +
      '<p class="p-hint" role="status"></p>');
    const msg = s => { box.querySelector('[role=status]').textContent = s; };
    const done = async x => { if (x.error) return msg('Couldn’t save that. Try again.'); await abCard(body); };
    const form = box.querySelector('form');
    if (form) form.addEventListener('submit', async e => {
      e.preventDefault();
      const h = form.elements.h.value.trim(), n = form.elements.n.value.trim();
      if (!h && !n) return msg('Write a headline or a line for version B.');
      done(await safe(db().from('page_ab_tests').insert({ page:'acquisitions', headline_b:h, note_b:n })));
    });
    box.querySelectorAll('[data-abact]').forEach(b => b.addEventListener('click', async () => {
      const id = b.closest('[data-ab]').dataset.ab, a = b.dataset.abact; b.disabled = true;
      done(await safe(a === 'del' ? db().from('page_ab_tests').delete().eq('id', id).eq('status', 'draft')
        : db().from('page_ab_tests').update(a === 'start' ? { status:'running', started_at:new Date().toISOString() } : { status:'stopped', stopped_at:new Date().toISOString() }).eq('id', id)));
    }));
  }

  function draw(body){
    const sold = rows.filter(real), launch = sold.filter(p => p.course === 'course');
    const byCur = {}; sold.forEach(p => { const c = String(p.currency || 'usd').toLowerCase(); byCur[c] = (byCur[c] || 0) + (+p.amount || 0); });
    const cash = Object.keys(byCur).map(c => money(byCur[c], c)).join(' + ') || money(0, 'usd');
    const left = Math.max(0, LAUNCH - launch.length);
    const n = { look:rows.filter(needs).length, open:rows.filter(p => p.status === 'granted').length, other:rows.filter(p => p.status === 'handled' || p.status === 'refunded').length, all:rows.length };
    const list = rows.filter(p => rf === 'all' || (rf === 'look' ? needs(p) : rf === 'open' ? p.status === 'granted' : p.status === 'handled' || p.status === 'refunded'));
    body.innerHTML =
      '<div class="p-tiles r20-tiles">' +
        tile(String(sold.length), plural(sold.length, 'paid sale').replace(/^\d+ /, ''), 'live checkouts, refunds left out') +
        tile(cash, 'money in', 'before Polar’s fees') +
        tile(launch.length + ' of ' + LAUNCH, 'launch spots used', left ? plural(left, 'spot') + ' left at the launch price' : 'Time to raise the price to $297 in Polar', !left) +
        tile(String(n.look), 'need a look', n.look ? 'open them below' : 'nothing waiting', n.look > 0) +
      '</div>' +
      (left && left <= 5 ? '<p class="p-card r37-warn">Only ' + plural(left, 'launch spot') + ' left. When they’re gone, change the Acquisitions Playbook price to $297 in Polar so the page stays true.</p>' : '') +
      seg([['look', 'Needs a look'], ['open', 'Course open'], ['other', 'Handled or refunded'], ['all', 'All']], rf, n) +
      (list.length ? '<div class="r35-list">' + list.map(item).join('') + '</div>'
        : card('Nothing here', '', empty(rf === 'look' ? 'No purchases waiting. The sales page is amrabdelgawad.site/courses/acquisitions/.' : 'No purchases in this list.'))) +
      '<p class="p-hint">Purchases come from the Polar checkout on the sales page. A paid checkout opens the course by itself; this list shows the ones that need you. Refunds are made in Polar, and a refund there doesn’t close course access: turn it off in People and access if it should close.</p>' + unpaidCard() + dash(sold) + '<div id="r37orig"></div>';
    origCard(body);
    abCard(body);
  }
  function item(p){
    const acct = p.member_id ? (!p.member_active ? 'Has a turned-off account' : p.member_has_course ? 'Account has the course' : 'Has an account without this course') : 'No account yet';
    const s = STATUS[p.status] || [p.status, 'plain'];
    let acts = '';
    if (needs(p)) {
      acts = p.member_id && p.member_active ? (p.member_has_course ? '<button type="button" class="p-btn" data-ps="invited" data-id="' + p.id + '">Mark course open</button>' : '<button type="button" class="p-btn" data-ps="grant" data-id="' + p.id + '">Open the course</button>')
        : p.member_id ? '<a class="p-btn" href="#people/' + esc(p.member_id) + '">Open their access</a>'
        : '<button type="button" class="p-btn" data-invite="' + p.id + '">Invite as a student</button>';
      acts += '<button type="button" class="p-btn is-ghost" data-ps="handled" data-id="' + p.id + '">Mark handled</button>';
    } else {
      if (p.status === 'granted') acts += '<button type="button" class="p-btn is-ghost" data-ps="refunded" data-id="' + p.id + '">Mark refunded</button>';
      acts += '<button type="button" class="p-btn is-ghost" data-ps="reopen" data-id="' + p.id + '">Back to needs a look</button>';
    }
    if (p.member_id && p.member_active && p.status !== 'refunded') acts += '<a class="p-btn is-ghost" href="#people/' + esc(p.member_id) + '">Their access</a>';
    return '<section class="p-card r35-item' + (needs(p) ? ' is-new' : '') + '" data-p="' + p.id + '">' +
      '<div class="r35-top"><b>' + esc(p.name || p.email) + '</b>' + PX.pill(s[0], s[1]) + PX.pill(COURSE[p.course] || p.course, 'plain') +
        (p.sandbox ? PX.pill('Test mode', 'plain') : '') + '<span class="r35-when">' + esc(when(p.created_at)) + '</span></div>' +
      '<p class="r35-meta"><a href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a> · ' + esc(money(p.amount, p.currency)) + (+p.amount === 0 ? ' · Free checkout' : '') + ' · ' + esc(acct) + '</p>' +
      (p.note ? '<p class="r35-body">' + esc(p.note) + '</p>' : '') +
      '<div class="r35-acts">' + acts + '</div></section>';
  }
  const DONE = { grant:'Course opened on their account.', invited:'Marked as course open.', handled:'Marked handled.', refunded:'Marked refunded. Their access was left as it is.', reopen:'Back to needs a look.' };
  async function setP(p, action){
    const r = await safe(db().rpc('course_purchase_set', { p_id:p.id, p_action:action }));
    if (r.error) { toast(/no account|turned off/i.test(r.error.message || '') ? r.error.message : 'Couldn’t save that. Try again.'); return false; }
    return true;
  }
  async function load(){
    const r = await safe(db().rpc('course_purchases_admin'));
    if (r.error) throw r.error;
    rows = r.data || [];
    const u = await safe(db().rpc('course_checkouts_unpaid'));
    unpaid = u.data || [];
  }
  // Checkouts started but not paid. Nothing is sent from here: the button opens a draft in your own email app.
  function unpaidCard(){
    if (!unpaid.length) return '';
    const mail = p => { const c = COURSE[p.course] || p.course;
      return 'mailto:' + encodeURIComponent(p.email) + '?subject=' + encodeURIComponent('Your ' + c + ' checkout') +
        '&body=' + encodeURIComponent('Hello,\n\nI saw that you started the checkout for the ' + c + ' course but did not finish it. If something did not work, or you have a question about the course, just reply to this email.\n\nThank you!'); };
    return card('Started checkout, did not pay', '<span class="p-pill">' + unpaid.length + '</span>', unpaid.map(p =>
      '<div class="p-row"><span style="flex:1;min-width:0;overflow-wrap:anywhere"><b data-no-ar dir="ltr">' + esc(p.email) + '</b><br><small>' + esc(COURSE[p.course] || p.course) + ' · ' + esc(when(p.created_at)) + '</small></span>' +
      '<a class="p-btn is-ghost" href="' + esc(mail(p)) + '">Write email</a></div>').join('') +
      '<p class="p-hint">From the last 30 days. Nothing is sent until you press send in your own email app.</p>');
  }
  async function click(e, body){
    const b = e.target.closest('[data-f],[data-ps],[data-invite]'); if (!b) return;
    if (b.dataset.f) { rf = b.dataset.f; return draw(body); }
    const id = +(b.dataset.id || b.dataset.invite), p = rows.find(x => x.id === id); if (!p) return;
    if (b.dataset.invite) {
      if (!window.PortalPeople || !window.PortalPeople.prefill) { toast('People and access didn’t load. Refresh and try again.'); return; }
      const ticks = COURSE[p.course] ? [p.course] : [];
      window.PortalPeople.prefill({ name:p.name || p.email.split('@')[0], email:p.email, ticks, labels:ticks.map(c => COURSE[c]),
        onDone:() => setP(p, 'invited').then(ok => ok && toast('Purchase marked as course open.')) });
      location.hash = '#people';
      return;
    }
    b.disabled = true;
    if (await setP(p, b.dataset.ps)) { try { await load(); } catch (err) {} draw(body); toast(DONE[b.dataset.ps]); counts(); }
    else b.disabled = false;
  }

  V.sales = { title:'Course sales', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'People', 'Course sales', 'Every purchase from the sales page’s Polar checkout. Most open the course by themselves; the ones that need you are first. Nothing here charges, refunds or emails anyone until you press a button that says so.');
    try { await load(); } catch (e) { if (ok()) body.innerHTML = failed(e); return; }
    if (!ok()) return;
    draw(body);
    body.onclick = e => click(e, body);
  }};

  // ---------- command center, search and menu count ----------
  async function waits(d){
    if (!isOwner()) return [];
    const r = await safe((d || db()).rpc('course_purchases_admin'));
    const w = (r.data || []).filter(needs);
    return w.length ? [{ tag:'Sales', text:plural(w.length, 'course purchase') + ' to look at, latest ' + String(w[0].name || w[0].email).split(' ')[0], href:'#sales', act:'Look' }] : [];
  }
  async function search(d){
    if (!isOwner()) return [];
    const r = await safe((d || db()).rpc('course_purchases_admin'));
    return (r.data || []).map(p => ({ kind:'Course purchase', title:p.name || p.email, sub:p.email + ' · ' + (COURSE[p.course] || p.course) + ' · ' + money(p.amount, p.currency), text:p.note || '', href:'#sales' }));
  }
  let busy = false;
  async function counts(){
    if (busy || !T().db || !isOwner()) return; busy = true;
    try {
      const r = await safe(db().rpc('course_purchases_admin'));
      const c = document.getElementById('salesCnt'), n = (r.data || []).filter(needs).length;
      if (c) { c.textContent = n; c.hidden = !n; }
    } finally { busy = false; }
  }
  window.R37Sales = { waits, search, counts };
  addEventListener('hashchange', () => setTimeout(counts, 400));
  setTimeout(counts, 2500);
})();
