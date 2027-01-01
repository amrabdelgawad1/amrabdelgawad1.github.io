// Team Hub (Dec 31 2026): one "Team" link in the owner's menu opens a hub with six groups of cards, in place of the long
// Team list. It reads the menu's own Team rows, so permissions, names and page addresses stay exactly as they are; every
// page opens unchanged, with a group header and tabs on top. The team's own menu (reps, managers) is not touched.
(function(){
  'use strict';
  const drawer = document.getElementById('drawer');
  const anchor = document.getElementById('pView');
  if (!drawer || !anchor) return;
  const T = () => window.TalentsApp || {};
  const L = () => window.AppLang || {};
  const tr = s => (L().t ? L().t(s) : s);
  const owner = () => T().role === 'owner';
  const G = [
    { id:'today', name:'Today', bg:'#132a46', hi:'#5b9be0', about:'Who is working and how it is going',
      pages:['#teamview','#live','#wallboard','#teammap','#teamhealth','#apptrates','#callmix','#myreports','#monthly','#teampeople','#teamrecords'],
      art:'<circle cx="12" cy="12" r="9"/><path d="M5.5 12h3l2-4 3 8 2-4h3"/>' },
    { id:'shifts', name:'Shifts', bg:'#17271f', hi:'#2fb574', about:'Schedule, planner and requests',
      pages:['#team','#requests','#schedule','#shiftplanner','#mytime','#teamtraining'],
      art:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 15l3 3 5-5"/>' },
    { id:'pay', name:'Pay', bg:'#3a2a10', hi:'#ffb020', about:'Payroll, commissions and billing',
      pages:['#payroll','#paycal','#commissions','#commcalc','#earnings','#billing','#payrev','#payplandocs','#payextras'],
      art:'<rect x="2" y="6" width="20" height="13" rx="2.5"/><circle cx="12" cy="12.5" r="3.2"/><path d="M5.5 9.5v.01M18.5 15.5v.01"/>' },
    { id:'coaching', name:'Coaching', bg:'#2c1f45', hi:'#a58bff', about:'Messages, coaching and feedback',
      pages:['#announcements','#briefing','#sendmail','#coachhub','#coaching','#surveys','#feedback360'],
      art:'<path d="M3 4h13v9H9l-4 3.5V13H3z"/><path d="M16 9h5v8h-2v3l-3.5-3H11v-2"/>' },
    { id:'hiring', name:'Hiring', bg:'#401522', hi:'#ff8a3d', about:'Applicants through onboarding',
      pages:['#hiring','#applications','#jobs','#interviews','#signups','#onboarding','#path30','#offboarding','#bench','#referrals','#rejectmails','#hiresetup','#hiretools','#hirereports'],
      art:'<circle cx="9" cy="8" r="4"/><path d="M2 21c.8-4.5 3.6-7 7-7s6.2 2.5 7 7M18 7v7M14.5 10.5h7"/>' },
    { id:'people', name:'People', bg:'#0f302b', hi:'#35d0bd', about:'Access, roles and person files',
      pages:['#people','#bulkinvite','#accesssets','#newstarters','#person','#teamkit','#teamoffice','#clientpages'],
      art:'<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="10" r="3"/><path d="M7.5 18c.8-2.6 2.4-4 4.5-4s3.7 1.4 4.5 4"/>' }
  ];
  const QUICK = [['#people','Invite someone'], ['#sendmail','Send an email'], ['#announcements','New announcement'], ['#jobs','Add a job post'], ['#payroll','Run payroll'], ['#shiftplanner','Plan shifts']];
  const WAIT_GROUP = { '#requests':'shifts', '#schedule':'shifts', '#applications':'hiring', '#signups':'hiring' };

  // ---------- Arabic ----------
  if (L().AR) {
    const add = {"Team":"الفريق","Today":"اليوم","Shifts":"الورديات","Pay":"الأجور","Coaching":"التوجيه","Hiring":"التوظيف","People":"الفريق",
      "Who is working and how it is going":"مين شغال والدنيا ماشية إزاي","Schedule, planner and requests":"الجدول والتخطيط والطلبات","Payroll, commissions and billing":"المرتبات والعمولات والفواتير",
      "Messages, coaching and feedback":"الرسايل والتوجيه والآراء","Applicants through onboarding":"من التقديم لحد التهيئة","Access, roles and person files":"الصلاحيات والأدوار وملفات الأشخاص",
      "Invite someone":"ادعي حد","Send an email":"ابعت إيميل","New announcement":"إعلان جديد","Add a job post":"ضيف إعلان وظيفة","Run payroll":"اعمل المرتبات","Plan shifts":"خطط الورديات",
      "Home":"الرئيسية","Pages":"الصفحات","pages":"صفحة","Your team":"فريقك","On shift":"في الوردية","Coming up":"اللي جاي","Pinned":"المثبتة","Recent":"آخر ما فتحت",
      "Search a team page":"دوّر على صفحة للفريق","No page with that name.":"مفيش صفحة بالاسم ده.","Pin":"ثبّت","Quick actions":"اختصارات","Team pages":"صفحات الفريق",
      "Nothing waiting for you.":"مفيش حاجة مستنياك.","Nobody is clocked in":"مفيش حد فاتح وردية","Nothing coming up.":"مفيش حاجة جاية.",
      "hours, last 7 days":"ساعة في آخر ٧ أيام","appointments, last 7 days":"ميعاد في آخر ٧ أيام","on shift now":"في الوردية دلوقتي",
      "Shift requests":"طلبات الورديات","Time off requests":"طلبات الإجازة","Shift swaps":"تبديل الورديات","New applications":"طلبات توظيف جديدة","Sign-up requests":"طلبات التسجيل",
      "Good morning, Amr":"صباح الخير يا عمرو","Good afternoon, Amr":"مساء الخير يا عمرو","Good evening, Amr":"مساء الخير يا عمرو","Cairo":"القاهرة","New York":"نيويورك",
      "Time off":"إجازة","Interview":"مقابلة","Working":"يعمل","On break":"في استراحة"};
    for (const k in add) if (!L().AR[k]) L().AR[k] = add[k];
  }

  // ---------- read the menu ----------
  // Everything under the Team heading folds away for the owner; the single Team link stands for it
  const head = drawer.querySelector('.sec[data-nav="team"]');
  const rows = [];
  if (head) for (let n = head.nextElementSibling; n && !n.matches('.sec, .bottom'); n = n.nextElementSibling) rows.push(n);
  [head].concat(rows).forEach(n => { if (n) n.classList.add('th-in'); });
  const words = a => { const c = a.cloneNode(true); c.querySelectorAll('svg, .cnt, .nav-star').forEach(x => x.remove()); return c.textContent.trim(); };
  function pages(){
    const seen = new Map();
    rows.forEach(r => {
      const a = r.matches('a.mi[href]') ? r : r.matches('.mi-row') ? r.querySelector('a.mi[href]') : null;
      if (!a || a.hidden || r.hidden || seen.has(a.getAttribute('href'))) return;
      seen.set(a.getAttribute('href'), words(a));
    });
    return seen;
  }
  let P = new Map();
  const groupOf = h => G.find(g => g.pages.includes(h)) || G[G.length - 1];
  const inGroup = g => { const list = g.pages.filter(h => P.has(h)); if (g.id === 'people') P.forEach((v, h) => { if (!G.some(x => x.pages.includes(h))) list.push(h); }); return list; };

  // ---------- small helpers ----------
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const link = (h, cls, text) => { const a = el('a', cls, text != null ? text : P.get(h)); a.href = h; return a; };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || '[]'); localStorage.setItem(k, JSON.stringify(v)); } catch(e) {} return []; };
  const here = () => (location.hash || '').split('/')[0];
  const pins = () => (window.PortalNav && window.PortalNav.pins ? window.PortalNav.pins() : []);

  // ---------- drop-down menu (section buttons and +) ----------
  const menu = el('div', 'th-menu'); menu.hidden = true; document.body.appendChild(menu);
  let timer = 0;
  const shut = () => { clearTimeout(timer); menu.hidden = true; };
  const later = () => { clearTimeout(timer); timer = setTimeout(shut, 280); };
  function pop(from, items){
    clearTimeout(timer); menu.textContent = '';
    items.forEach(([h, t]) => menu.appendChild(link(h, h === here() ? 'on' : '', t)));
    menu.hidden = false;
    const r = from.getBoundingClientRect(), w = menu.offsetWidth;
    const rtl = document.documentElement.dir === 'rtl';
    menu.style.top = (r.bottom + 4) + 'px';
    menu.style.left = Math.max(8, Math.min(rtl ? r.right - w : r.left - 8, window.innerWidth - w - 8)) + 'px';
  }
  menu.addEventListener('pointerenter', () => clearTimeout(timer));
  menu.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later(); });
  menu.addEventListener('click', e => { if (e.target.closest('a')) shut(); });
  document.addEventListener('click', e => { if (!e.target.closest('.th-menu, .th-drop')) shut(); });
  addEventListener('scroll', e => { if (!menu.hidden && e.target !== menu) shut(); }, { passive:true, capture:true });

  // ---------- the bar on top of the hub and of every team page ----------
  const bar = el('div', 'th-bar'); bar.hidden = true;
  anchor.parentNode.insertBefore(bar, anchor);
  const foot = el('nav', 'th-foot'); foot.hidden = true; foot.setAttribute('aria-label', 'Team pages');
  drawer.parentNode.insertBefore(foot, drawer);
  let waits = [];
  const waitCount = id => waits.filter(w => WAIT_GROUP[w.href] === id).reduce((a, w) => a + w.n, 0);
  function drawBar(){
    const h = here(), hub = h === '#teamhub';
    const on = owner() && (hub || P.has(h));
    bar.hidden = !on; document.body.classList.toggle('th-open', on);
    foot.hidden = true; shut();
    if (!on) return;
    const cur = hub ? null : groupOf(h);
    bar.textContent = '';
    const nav = el('nav', 'th-nav'); nav.setAttribute('aria-label', 'Team pages');
    const home = link('#teamhub', 'th-sec' + (hub ? ' on' : ''), 'Home'); nav.appendChild(home);
    G.forEach(g => {
      const list = inGroup(g); if (!list.length) return;
      const items = () => list.map(x => [x, P.get(x)]);
      const b = btn('th-sec th-drop' + (cur === g ? ' on' : ''), null, () => pop(b, items()));
      b.appendChild(el('span', '', g.name));
      const n = waitCount(g.id); if (n) b.appendChild(el('b', 'th-n', n));
      b.appendChild(el('i', 'th-caret'));
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pop(b, items()); });
      b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later(); });
      nav.appendChild(b);
    });
    const plus = btn('th-plus th-drop', '+', () => pop(plus, QUICK.filter(q => P.has(q[0]))));
    plus.setAttribute('aria-label', 'Quick actions');
    const top = el('div', 'th-top'); top.append(nav, plus); bar.appendChild(top);
    if (hub) return;
    const band = el('div', 'th-band'); band.style.background = cur.bg; band.style.borderColor = cur.hi;
    const left = el('div');
    const crumb = el('div', 'th-crumb'); crumb.append(link('#teamhub', '', 'Team'), el('span', '', ' › '), el('span', '', cur.name));
    left.append(crumb, el('h2', '', P.get(h)));
    const pinned = pins().includes(h);
    const pin = btn('th-pin', pinned ? '★ ' + tr('Pinned') : '☆ ' + tr('Pin'), () => { if (window.PortalNav && window.PortalNav.togglePin) window.PortalNav.togglePin(h); drawBar(); });
    pin.setAttribute('aria-pressed', pinned);
    band.append(left, pin); bar.appendChild(band);
    const list = inGroup(cur);
    const tabs = el('div', 'th-tabs');
    list.forEach(x => { const a = link(x, 'th-tab' + (x === h ? ' on' : '')); if (x === h) a.setAttribute('aria-current', 'page'); tabs.appendChild(a); });
    bar.appendChild(tabs);
    const now = tabs.querySelector('.on'); if (now) tabs.scrollLeft = Math.max(0, now.offsetLeft - tabs.offsetLeft - 24);
    const i = list.indexOf(h);
    foot.textContent = '';
    [[list[i - 1], '‹ ', ''], [list[i + 1], '', ' ›']].forEach(([x, a, z]) => foot.appendChild(x ? link(x, '', a + tr(P.get(x)) + z) : el('span')));
    foot.hidden = h === '#mytime' || h === '#team';   // those two fill the screen with their own frame
    store('th-recent', [h].concat(store('th-recent').filter(x => x !== h)).slice(0, 6));
  }

  // ---------- numbers ----------
  const safe = async q => { try { const r = await q; return r && !r.error ? r : {}; } catch(e) { return {}; } };
  async function loadWaits(){
    const db = T().db; if (!db) return;
    const [rq, to, sw, ja, su] = await Promise.all([
      safe(db.from('shift_requests').select('id').eq('status', 'pending')),
      safe(db.from('time_off').select('id').eq('status', 'pending')),
      safe(db.from('shift_swaps').select('id').eq('status', 'taken')),
      safe(db.from('job_applications').select('id').eq('status', 'new')),
      safe(db.rpc('signup_requests_admin'))
    ]);
    const len = r => (r.data || []).length;
    waits = [
      { label:'Shift requests', href:'#requests', n:len(rq) },
      { label:'Time off requests', href:'#schedule', n:len(to) },
      { label:'Shift swaps', href:'#schedule', n:len(sw) },
      { label:'New applications', href:'#applications', n:len(ja) },
      { label:'Sign-up requests', href:'#signups', n:(su.data || []).filter(x => x.status === 'new').length }
    ].filter(w => w.n && P.has(w.href));
  }
  const clockTime = (tz, at) => new Intl.DateTimeFormat('en-US', { timeZone:tz, hour:'numeric', minute:'2-digit' }).format(at || new Date());

  // ---------- the hub page ----------
  async function open(box, ok){
    const T0 = T(), db = T0.db;
    if (!owner()) { box.innerHTML = '<div class="p-wrap"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    P = pages(); box.textContent = '';
    const wrap = el('div', 'p-wrap th');
    const hour = +new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', hour:'numeric', hourCycle:'h23' }).format(new Date());
    const hello = el('div', 'th-hello'), left = el('div');
    left.appendChild(el('h2', 'th-h1', (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') + ', Amr'));
    const clocks = el('div', 'th-note');
    clocks.append(el('span', '', 'Cairo'), el('span', '', ' ' + clockTime('Africa/Cairo') + '  ·  '), el('span', '', 'New York'), el('span', '', ' ' + clockTime('America/New_York')));
    left.appendChild(clocks);
    const stats = el('div', 'th-stats');
    const stat = (label, href) => { const a = link(href, '', ''); const b = el('b', '', '–'); a.append(b, el('span', '', label)); stats.appendChild(a); return b; };
    const sHours = stat('hours, last 7 days', '#teamview'), sAppts = stat('appointments, last 7 days', '#teamview'), sOn = stat('on shift now', '#live');
    hello.append(left, stats);
    const find = el('input', 'th-find'); find.type = 'search'; find.placeholder = 'Search a team page'; find.setAttribute('aria-label', 'Search a team page');
    const hits = el('div', 'th-hits'); hits.hidden = true;
    find.addEventListener('input', () => {
      const q = find.value.trim().toLowerCase(); hits.textContent = ''; hits.hidden = !q;
      if (!q) return;
      const found = [...P].filter(([h, n]) => (n + ' ' + tr(n) + ' ' + groupOf(h).name).toLowerCase().includes(q)).slice(0, 12);
      found.forEach(([h]) => { const a = link(h, ''); const s = el('small', '', groupOf(h).name); a.appendChild(s); hits.appendChild(a); });
      if (!found.length) hits.appendChild(el('p', 'th-note', 'No page with that name.'));
    });
    find.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = hits.querySelector('a'); if (a) location.hash = a.getAttribute('href'); } });
    const waitBox = el('div', 'th-waits');
    const drawWaits = () => {
      waitBox.textContent = '';
      waits.forEach(w => { const a = link(w.href, 'th-wait', ''); a.append(el('b', '', w.n), el('span', '', w.label)); waitBox.appendChild(a); });
    };
    const quick = el('div');
    const drawQuick = () => {
      quick.textContent = '';
      const recent = store('th-recent').filter(h => P.has(h)).slice(0, 4);
      [['Pinned', pins().filter(h => P.has(h))], ['Recent', recent]].forEach(([name, list]) => {
        if (!list.length) return;
        const r = el('div', 'th-qrow'); r.appendChild(el('small', '', name));
        list.forEach(h => r.appendChild(link(h, 'th-chip'))); quick.appendChild(r);
      });
    };
    const cards = el('div', 'th-cards');
    const panels = [];
    const place = () => { const n = window.innerWidth > 1100 ? 3 : window.innerWidth > 640 ? 2 : 1; panels.forEach((p, i) => { p.style.order = (Math.min(panels.length - 1, Math.floor(i / n) * n + n - 1)) * 2 + 1; }); };
    G.forEach(g => {
      const list = inGroup(g); if (!list.length) return;
      const cell = el('div'); cell.style.order = panels.length * 2;
      const cov = link(list[0], 'th-cov', ''); cov.style.background = g.bg; cov.setAttribute('aria-label', tr(g.name));
      const edge = el('i'); edge.style.background = g.hi;
      const num = el('em', '', list.length); num.style.color = g.hi;
      cov.append(edge, el('b', '', g.name), num, el('span', '', 'pages'));
      cov.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke:' + g.hi + '">' + g.art + '</svg>');
      const panel = el('div', 'th-panel'); panel.hidden = true;
      list.forEach(h => panel.appendChild(link(h, '')));
      const more = btn('th-chip', null, () => {
        const was = !panel.hidden;
        panels.forEach(p => { p.hidden = true; });
        cards.querySelectorAll('[aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        panel.hidden = was; more.setAttribute('aria-expanded', String(!was)); place();
      });
      more.setAttribute('aria-expanded', 'false'); more.append(el('span', '', 'Pages'), el('i', 'th-caret'));
      const under = el('div', 'th-under'); under.append(el('span', '', g.about), more);
      cell.append(cov, under); cards.append(cell, panel); panels.push(panel);
    });
    place();
    addEventListener('resize', place);
    const now = el('div', 'th-two');
    const mkBox = title => { const b = el('section', 'p-card th-box'); b.appendChild(el('h3', '', title)); const body = el('div'); body.appendChild(el('p', 'th-note', 'Loading…')); b.appendChild(body); now.appendChild(b); return body; };
    const onBody = mkBox('On shift'), upBody = mkBox('Coming up');
    wrap.append(hello, find, hits, waitBox, quick, el('h3', 'th-sh', 'Your team'), cards, now);
    box.appendChild(wrap);
    drawWaits(); drawQuick(); drawBar();

    const today = new Date(), iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const [, ov, live, code, mem, off, slots] = await Promise.all([
      loadWaits(),
      safe(db.rpc('portal_team_overview', { p_days:7 })),
      safe(db.from('live_status').select('user_id,mode,started_at')),
      safe(db.from('code_live_status').select('name,mode,started_at,updated_at')),
      safe(db.from('members').select('user_id,name')),
      safe(db.from('time_off').select('user_id,starts_on,ends_on').eq('status', 'approved').gte('ends_on', iso(today)).order('starts_on').limit(4)),
      safe(db.from('interview_slots').select('app_id,starts_at').not('app_id', 'is', null).gte('starts_at', today.toISOString()).order('starts_at').limit(4))
    ]);
    if (!ok()) return;
    drawWaits(); drawBar();
    if (!waits.length) waitBox.appendChild(el('p', 'th-note', 'Nothing waiting for you.'));
    const team = (ov.data || []).filter(x => x.role !== 'owner' && x.user_id !== T0.user.id);
    if (Array.isArray(ov.data)) {
      sHours.textContent = Math.round(team.reduce((a, x) => a + (Number(x.worked_seconds) || 0), 0) / 3600);
      sAppts.textContent = team.reduce((a, x) => a + (Number(x.appointments) || 0), 0);
    }
    const names = {}; (mem.data || []).forEach(m => { names[m.user_id] = m.name; });
    const on = (live.data || []).map(x => ({ name:names[x.user_id] || 'Someone', mode:x.mode, at:x.started_at }))
      .concat((code.data || []).filter(r => Date.now() - new Date(r.updated_at).getTime() < 16 * 3600e3).map(x => ({ name:x.name || 'Tracker', mode:x.mode, at:x.started_at })));
    if (live.data) sOn.textContent = on.length;
    const row = (host, href, a, b, note) => { const r = link(href, 'th-row', ''); const n = el('span', '', a); if (note !== true) n.setAttribute('translate', 'no'); r.append(n, b); host.appendChild(r); };
    onBody.textContent = '';
    on.slice(0, 8).forEach(x => { const s = el('span', 'th-note'); s.append(el('span', '', x.mode === 'brk' || x.mode === 'break' ? 'On break' : 'Working'), el('span', '', x.at ? ' · ' + clockTime('Africa/Cairo', new Date(x.at)) : '')); row(onBody, '#live', x.name, s); });
    if (!on.length) onBody.appendChild(el('p', 'th-note', 'Nobody is clocked in'));
    upBody.textContent = '';
    const short = d => new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric' }).format(d);
    (off.data || []).forEach(x => { const s = el('span', 'th-note'); s.append(el('span', '', 'Time off'), el('span', '', ' · ' + short(new Date(x.starts_on + 'T12:00')))); row(upBody, '#schedule', names[x.user_id] || 'Someone', s); });
    (slots.data || []).forEach(x => { const at = new Date(x.starts_at); row(upBody, '#interviews', 'Interview', el('span', 'th-note', short(at) + ', ' + clockTime('Africa/Cairo', at)), true); });
    if (!upBody.childNodes.length) upBody.appendChild(el('p', 'th-note', 'Nothing coming up.'));
  }

  const V = window.PortalViews = window.PortalViews || {};
  V.teamhub = { title:'Team', sec:'owner', open };

  // number keys on the hub: 1 to 6 open a group, as listed on screen
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') shut();
    if (here() !== '#teamhub' || !owner() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || e.target.isContentEditable) return;
    const g = /^[1-6]$/.test(e.key) && G[+e.key - 1], first = g && inGroup(g)[0];
    if (first) location.hash = first;
  });

  function refresh(){
    drawer.classList.toggle('th-on', owner());
    if (!owner()) { bar.hidden = foot.hidden = true; document.body.classList.remove('th-open'); return; }
    P = pages(); drawBar();
    const team = drawer.querySelector('.mi[href="#teamhub"]');
    if (team && (P.has(here()) || here() === '#teamhub')) team.classList.add('on');
  }
  addEventListener('hashchange', () => { refresh(); });
  document.addEventListener('talents-signed-in', () => { refresh(); loadWaits().then(() => { if (here() !== '#teamhub') drawBar(); }); });
})();
