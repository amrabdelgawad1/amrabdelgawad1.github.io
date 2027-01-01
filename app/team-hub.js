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

  // ---------- the other long sections: same hub, cards made from these lists (anything new lands in the last card) ----------
  const COL = [['#132a46','#5b9be0'], ['#17271f','#2fb574'], ['#3a2a10','#ffb020'], ['#2c1f45','#a58bff'], ['#401522','#ff8a3d'], ['#0f302b','#35d0bd']];
  const ART = G.map(g => g.art);
  const OTHER = [
    ['me', 'Me', [['Daily','life dayplan routine focus worklog logbook'], ['Goals','goals quarters vision year weekreview career'], ['Study and health','mylearning study reading pron gym recall rest'], ['Private','journal selflog trackers mybook rituals playbook'], ['Family and work','family lifedesk contacts clientdesk pdfform jobhunt']]],
    ['work', 'Work', [['Plan','calendar tasks weekplan items emailtasks'], ['Talk','messages huddles meet meetinglibrary kudos inbox'], ['Activity','notifications activity shared undo purchases'], ['Calling','queue callhours callstats voicemails sprint warmup rulesquiz'], ['Guides and files','handbook wiki offline.html sops templates files']]],
    ['auto', 'Automation', [['Rules','autojobs automations automations/drafts automations/friday'], ['Watch','automations/log unusual status']]],
    ['clients', 'Clients', [['Accounts','clients clientinbox clientfiles clientbook clientaccess'], ['Pipeline','winback pipeline outreach proposals'], ['Results','clientreport profit clienttargets clientfeedback clientpulse'], ['Tools','clienttools repmatch']]],
    ['sales', 'Sales and numbers', [['Numbers','weekly leaderboard challenges scorecards trends heatmap funnel bizplan'], ['Leads','scripttest lists listclean postcards sellerfinder dealdesk leadsources sellerleads'], ['Course selling','sales fees coursepages courselists coursereviews courserefs seats talent mockinterviews moddraft'], ['My company','company storefront tcdesk rentals studio publishcal clientjobs events network printing printlab']]],
    ['learning', 'Learning', [['My learning','/app/learn/ learnextra workbook daily studytools studykit studyplan studydesk studyclub community'], ['Courses and reviews','coursedrills modulecerts fasttrack coursemap myreviews courserefer myvideo myseats talentme gradjobs'], ['Learners','progress learnstats cohorts certs review questions coursesurvey alumni'], ['Building','builder learnrules blocklib lessonpreview outline diagrams courselab contentqa lessonstats a11ycheck thumbs arabicq'], ['Course tools','coursechannels coursedrip modulecalls certrenew stories finalexam coursesafe coursecare rpsituations scoresuggest rpreview realobjections scriptbuilder'], ['Practice and media','scoring roleplay callteam practicelab rolescores rpdrills giftcodes library calllib callfind callclips listening cotw voice transcripts txnotes videos musiclib framepick clips medialib']]],
    ['deals', 'Deals', [['Deals','/app/deals/ fsbo sellerlog signs buyers solddeals'], ['Calculators','/land-calculator/ /house-calculator/ creative costdeal rental holding equity offer calcs'], ['Research','comps market compare accuracy bids researchtools markettools'], ['Buyers and selling','dispotools dispoplus dealextras dealpartners buyerplus buyareas buyerwebinar'], ['Public site','events newsletter clickmap publicsite guestpages signedfiles'], ['Paperwork','contracts closingtools esign portals']]],
    ['money', 'Money', [['Everyday','overview income expense receipts scanreceipt subscriptions'], ['Billing','invoices invoicetools gettingpaid quotes'], ['Planning','forecast cashplan wealth investing cashinsights'], ['Records','moneytools mileage bizmoney moneywatch moneyrecords']]],
    ['site', 'Site', [['Traffic and site','visits deadpages sitegoals releases whatsnew help helpdrafts'], ['Pages and email','emails forms pagebuilder campaigns mailpreview theme coursefonts shots'], ['Security','twostep signinrules sessionrules privacy consents audit flags'], ['Data','cleanup recycle restorerow tables warehouse nightlyexport backuplog'], ['Health','logs usage services errorgroups sizegrowth slowpages']]]
  ];
  const HUBS = [{ key:'team', name:'Team', hash:'#teamhub', G }].concat(OTHER.map(([key, name, cards]) => ({ key, name, hash:'#hub-' + key,
    G:cards.map(([n, list], i) => ({ id:key + i, name:n, bg:COL[i % 6][0], hi:COL[i % 6][1], art:ART[i % 6], about:'',
      pages:list.split(' ').map(h => /^\/|\.html$/.test(h) ? h : '#' + h) })) })));
  const ICONS = { team:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.2.1 3.8 1.6 4.5 4.3"/>',
    me:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 3.6-6 7-6s6 2 7 6"/>', work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>', auto:'<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
    clients:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', sales:'<path d="M5 19V11M12 19V5M19 19v-6"/>', learning:'<path d="M4 19.5V5a2 2 0 0 1 2-2h14v18H6.500A2.5 2.5 0 0 1 4 19.500z"/><path d="M4 19.500A2.500 2.500 0 0 1 6.500 17H20"/>',
    deals:'<path d="M3 12l9-8 9 8M6 10v10h12V10"/>', money:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>', site:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>' };
  // Team pages that belong together share one tab; the pages inside it sit on a second, smaller row
  const SETS = {
    today:[['Right now','#teamview #live #wallboard #teammap'], ['Numbers','#apptrates #callmix #myreports #monthly'], ['Health and records','#teamhealth #teampeople #teamrecords']],
    shifts:[['Schedule','#schedule #shiftplanner'], ['Hours','#team #mytime #teamtraining'], ['Requests','#requests']],
    pay:[['Payroll','#payroll #paycal #payplandocs #payextras'], ['Commissions','#commissions #commcalc'], ['Earnings','#earnings'], ['Billing','#billing #payrev']],
    coaching:[['Messages','#announcements #briefing #sendmail'], ['Coaching','#coachhub #coaching'], ['Feedback','#surveys #feedback360']],
    hiring:[['Applicants','#hiring #applications #interviews #signups #bench'], ['Jobs','#jobs #hiresetup #hiretools #rejectmails #referrals'], ['Onboarding','#onboarding #path30 #offboarding'], ['Reports','#hirereports']],
    people:[['Access','#people #bulkinvite #accesssets #newstarters'], ['Files','#person #clientpages'], ['Office','#teamkit #teamoffice']]
  };
  G.forEach(g => { g.sets = SETS[g.id].map(([n, l]) => [n, l.split(' ')]); });

  // ---------- read the menu ----------
  // Everything under a section heading folds away for the owner; one link per section stands for it
  const words = a => { const c = a.cloneNode(true); c.querySelectorAll('svg, .cnt, .nav-star').forEach(x => x.remove()); return c.textContent.trim(); };
  const firstSec = drawer.querySelector('.sec[data-nav]');
  HUBS.forEach(hub => {
    const head = drawer.querySelector('.sec[data-nav="' + hub.key + '"]');
    hub.rows = [];
    if (!head) return;
    for (let n = head.nextElementSibling; n && !n.matches('.sec, .bottom'); n = n.nextElementSibling) hub.rows.push(n);
    [head].concat(hub.rows).forEach(n => n.classList.add('th-in'));
    const a = document.createElement('a'); a.className = 'mi th-hublink'; a.href = hub.hash; a.dataset.sec = 'owner';
    a.innerHTML = '<svg class="i" viewBox="0 0 24 24">' + ICONS[hub.key] + '</svg>'; a.appendChild(document.createTextNode(hub.name));
    firstSec.before(a);
  });
  function pages(hub){
    const seen = new Map();
    hub.rows.forEach(r => {
      const a = r.matches('a.mi[href]') ? r : r.matches('.mi-row') ? r.querySelector('a.mi[href]') : null;
      if (!a || a.hidden || r.hidden || seen.has(a.getAttribute('href'))) return;
      seen.set(a.getAttribute('href'), words(a));
    });
    return seen;
  }
  let HUB = HUBS[0], P = new Map();
  const groupOf = h => HUB.G.find(g => g.pages.includes(h)) || HUB.G[HUB.G.length - 1];
  const inGroup = g => { const list = g.pages.filter(h => P.has(h)); if (g === HUB.G[HUB.G.length - 1]) P.forEach((v, h) => { if (!HUB.G.some(x => x.pages.includes(h))) list.push(h); }); return list; };
  // which hub does this address belong to (the one last used wins when a page sits in two)
  function pick(){
    const full = location.hash, base = (full || '').split('/')[0];
    const own = HUBS.find(x => x.hash === base); if (own) { HUB = own; P = pages(HUB); return base; }
    for (const h of [full, base]) {
      const hit = [HUB].concat(HUBS).find(x => pages(x).has(h));
      if (hit) { HUB = hit; P = pages(HUB); return h; }
    }
    return '';
  }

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
    const h = pick(), hub = h === HUB.hash;
    const on = owner() && !!h;
    bar.hidden = !on; document.body.classList.toggle('th-open', on);
    if (on) document.body.dataset.thBg = 'wash'; else delete document.body.dataset.thBg;
    foot.hidden = true; shut();
    if (!on) return;
    const cur = hub ? null : groupOf(h);
    document.body.style.setProperty('--th-tint', cur ? cur.hi : '#C2410C');
    bar.textContent = '';
    const nav = el('nav', 'th-nav'); nav.setAttribute('aria-label', 'Pages in this section');
    nav.appendChild(link(HUB.hash, 'th-sec' + (hub ? ' on' : ''), 'Home'));
    HUB.G.forEach(g => {
      const list = inGroup(g); if (!list.length) return;
      const items = () => list.map(x => [x, P.get(x)]);
      const b = btn('th-sec th-drop' + (cur === g ? ' on' : ''), null, () => pop(b, items()));
      b.appendChild(el('span', '', g.name));
      const n = HUB.key === 'team' ? waitCount(g.id) : 0; if (n) b.appendChild(el('b', 'th-n', n));
      b.appendChild(el('i', 'th-caret'));
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pop(b, items()); });
      b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') later(); });
      nav.appendChild(b);
    });
    const top = el('div', 'th-top'); top.appendChild(nav);
    if (HUB.key === 'team') {
      const plus = btn('th-plus th-drop', '+ New', () => pop(plus, QUICK.filter(q => P.has(q[0]))));
      plus.setAttribute('aria-label', 'Quick actions'); top.appendChild(plus);
    }
    bar.appendChild(top);
    if (hub) return;
    const band = el('div', 'th-band'); band.style.background = cur.bg; band.style.borderColor = cur.hi;
    const left = el('div');
    const crumb = el('div', 'th-crumb'); crumb.append(link(HUB.hash, '', HUB.name), el('span', '', ' › '), el('span', '', cur.name));
    left.append(crumb, el('h2', '', P.get(h)));
    const pinned = pins().includes(h);
    const pin = btn('th-pin', pinned ? '★ ' + tr('Pinned') : '☆ ' + tr('Pin'), () => { if (window.PortalNav && window.PortalNav.togglePin) window.PortalNav.togglePin(h); drawBar(); });
    pin.setAttribute('aria-pressed', pinned);
    band.append(left, pin); bar.appendChild(band);
    const list = inGroup(cur);
    // merged pages: one tab per set, its pages on a smaller row under it
    const sets = (cur.sets || []).map(([n, l]) => [n, l.filter(x => P.has(x))]).filter(x => x[1].length);
    const active = sets.find(x => x[1].includes(h));
    const row = (cls, items) => { const r = el('div', cls); items.forEach(([x, text, on]) => { const a = link(x, 'th-tab' + (on ? ' on' : ''), text); if (on) a.setAttribute('aria-current', x === h ? 'page' : 'true'); r.appendChild(a); }); bar.appendChild(r); const now = r.querySelector('.on'); if (now) requestAnimationFrame(() => { if (r.isConnected) r.scrollLeft = Math.max(0, now.offsetLeft - r.offsetLeft - 24); }); };   // after layout, so the page isn't laid out twice
    if (active) {
      row('th-tabs', sets.map(x => [x[1][0], x[0], x === active]));
      if (active[1].length > 1) row('th-tabs th-sub', active[1].map(x => [x, P.get(x), x === h]));
    } else row('th-tabs', list.map(x => [x, P.get(x), x === h]));
    const i = list.indexOf(h);
    foot.textContent = '';
    [[list[i - 1], '‹ ', ''], [list[i + 1], '', ' ›']].forEach(([x, a, z]) => foot.appendChild(x ? link(x, '', a + tr(P.get(x)) + z) : el('span')));
    foot.hidden = HUB.key === 'money' || h === '#mytime' || h === '#team';   // those fill the screen with their own frame
    store('th-recent', [h].concat(store('th-recent').filter(x => x !== h)).slice(0, 12));
  }

  // ---------- numbers ----------
  const safe = async q => { try { const r = await q; return r && !r.error ? r : {}; } catch(e) { return {}; } };
  let pending = [];   // requests that can be decided right on the hub
  async function loadWaits(){
    const db = T().db; if (!db) return;
    const [rq, to, sw, ja, su] = await Promise.all([
      safe(db.from('shift_requests').select('id,name,shift_date,work_seconds,note').eq('status', 'pending').order('shift_date')),
      safe(db.from('time_off').select('id,user_id,starts_on,ends_on,reason').eq('status', 'pending').order('starts_on')),
      safe(db.rpc('portal_swaps')),
      safe(db.from('job_applications').select('id').eq('status', 'new')),
      safe(db.rpc('signup_requests_admin'))
    ]);
    const len = r => (r.data || []).length, swaps = (sw.data || []).filter(x => x.status === 'taken');
    pending = [].concat(
      (rq.data || []).map(x => ({ kind:'shift', id:x.id, who:x.name, what:'Missed shift', on:x.shift_date, extra:(Math.round(x.work_seconds / 360) / 10) + ' h', note:x.note })),
      (to.data || []).map(x => ({ kind:'off', id:x.id, user:x.user_id, what:'Time off', on:x.starts_on, to:x.ends_on, note:x.reason })),
      swaps.map(x => ({ kind:'swap', id:x.id, who:x.from_name, what:'Shift swap', on:(x.starts_at || '').slice(0, 10), extra:x.taker_name ? '→ ' + x.taker_name : '', note:x.note })));
    waits = [
      { label:'Shift requests', href:'#requests', n:len(rq) },
      { label:'Time off requests', href:'#schedule', n:len(to) },
      { label:'Shift swaps', href:'#schedule', n:swaps.length },
      { label:'New applications', href:'#applications', n:len(ja) },
      { label:'Sign-up requests', href:'#signups', n:(su.data || []).filter(x => x.status === 'new').length }
    ].filter(w => w.n);
  }
  function decide(p, yes){
    const db = T().db;
    if (p.kind === 'shift') return db.rpc('decide_shift_request', { p_id:p.id, p_approve:yes, p_reason:null });
    if (p.kind === 'off') return db.rpc('time_off_decide', { p_id:p.id, p_status:yes ? 'approved' : 'declined', p_note:'' });
    return db.rpc('portal_swap_decide', { p_id:p.id, p_ok:yes });
  }
  const clockTime = (tz, at) => new Intl.DateTimeFormat('en-US', { timeZone:tz, hour:'numeric', minute:'2-digit' }).format(at || new Date());

  // ---------- a hub page ----------
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const short = d => new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric' }).format(typeof d === 'string' ? new Date(d + 'T12:00') : d);
  const note = text => el('p', 'th-note', text);
  function mkBox(host, title){ const b = el('section', 'p-card th-box'); b.appendChild(el('h3', '', title)); const body = el('div'); body.appendChild(note('Loading…')); b.appendChild(body); host.appendChild(b); return body; }
  function line(href, who, isName, detail){ const r = link(href, 'th-row', ''); const n = el('span', '', who); if (isName) n.setAttribute('translate', 'no'); r.append(n, detail); return r; }
  function bits(parts){ const s = el('span', 'th-note'); parts.filter(Boolean).forEach((t, i) => { if (i) s.appendChild(document.createTextNode(' · ')); s.appendChild(el('span', '', t)); }); return s; }

  function search(){
    const find = el('input', 'th-find'); find.type = 'search'; find.placeholder = 'Search this section'; find.setAttribute('aria-label', 'Search this section');
    const hits = el('div', 'th-hits'); hits.hidden = true;
    find.addEventListener('input', () => {
      const q = find.value.trim().toLowerCase(); hits.textContent = ''; hits.hidden = !q;
      if (!q) return;
      const found = [...P].filter(([h, n]) => (n + ' ' + tr(n) + ' ' + groupOf(h).name).toLowerCase().includes(q)).slice(0, 12);
      found.forEach(([h]) => { const a = link(h, ''); a.appendChild(el('small', '', groupOf(h).name)); hits.appendChild(a); });
      if (!found.length) hits.appendChild(note('No page with that name.'));
    });
    find.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = hits.querySelector('a'); if (a) location.href = a.getAttribute('href'); } });
    return [find, hits];
  }
  function quickRows(){
    const quick = el('div');
    [['Pinned', pins().filter(h => P.has(h))], ['Recent', store('th-recent').filter(h => P.has(h)).slice(0, 4)]].forEach(([name, list]) => {
      if (!list.length) return;
      const r = el('div', 'th-qrow'); r.appendChild(el('small', '', name));
      list.forEach(h => r.appendChild(link(h, 'th-chip'))); quick.appendChild(r);
    });
    return quick;
  }
  // the cards; returns the big number and small label of each so live numbers can replace the page count
  function cardGrid(){
    const cards = el('div', 'th-cards'), panels = [], faces = {};
    const place = () => { const n = window.innerWidth > 1100 ? 3 : window.innerWidth > 640 ? 2 : 1; panels.forEach((p, i) => { p.style.order = (Math.min(panels.length - 1, Math.floor(i / n) * n + n - 1)) * 2 + 1; }); };
    HUB.G.forEach(g => {
      const list = inGroup(g); if (!list.length) return;
      const cell = el('div'); cell.style.order = panels.length * 2;
      const cov = link(list[0], 'th-cov', ''); cov.style.background = g.bg; cov.setAttribute('aria-label', tr(g.name));
      const edge = el('i'); edge.style.background = g.hi;
      const num = el('em', '', list.length); num.style.color = g.hi;
      const label = el('span', '', 'pages');
      cov.append(edge, el('b', '', g.name), num, label);
      cov.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke:' + g.hi + '">' + g.art + '</svg>');
      faces[g.id] = { num, label };
      const panel = el('div', 'th-panel'); panel.hidden = true;
      list.forEach(h => panel.appendChild(link(h, '')));
      const more = btn('th-chip', null, () => {
        const was = !panel.hidden;
        panels.forEach(p => { p.hidden = true; });
        cards.querySelectorAll('[aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        panel.hidden = was; more.setAttribute('aria-expanded', String(!was)); place();
      });
      more.setAttribute('aria-expanded', 'false'); more.append(el('span', '', 'Pages'), el('i', 'th-caret'));
      const under = el('div', 'th-under');
      under.append(el('span', '', g.about || list.slice(0, 3).map(h => tr(P.get(h))).join(', ')), more);
      cell.append(cov, under); cards.append(cell, panel); panels.push(panel);
    });
    place();
    addEventListener('resize', place);
    return { cards, faces };
  }

  async function open(hub, box, ok){
    const T0 = T(), db = T0.db;
    if (!owner()) { box.innerHTML = '<div class="p-wrap"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    HUB = hub; P = pages(HUB); box.textContent = '';
    const wrap = el('div', 'p-wrap th');
    box.appendChild(wrap);
    if (hub.key !== 'team') {
      const { cards } = cardGrid();
      wrap.append(el('h2', 'th-h1', hub.name), ...search(), quickRows(), cards);
      drawBar(); return;
    }
    const hour = +new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', hour:'numeric', hourCycle:'h23' }).format(new Date());
    const hello = el('div', 'th-hello'), left = el('div');
    left.appendChild(el('h2', 'th-h1', (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') + ', Amr'));
    const clocks = el('div', 'th-note');
    clocks.append(el('span', '', 'Cairo'), el('span', '', ' ' + clockTime('Africa/Cairo') + '  ·  '), el('span', '', 'New York'), el('span', '', ' ' + clockTime('America/New_York')));
    left.appendChild(clocks);
    const stats = el('div', 'th-stats');
    const stat = (label, href) => { const a = link(href, '', ''); const b = el('b', '', '–'), t = el('em', ''); a.append(b, el('span', '', label), t); stats.appendChild(a); return [b, t]; };
    const sHours = stat('hours, last 7 days', '#teamview'), sAppts = stat('appointments, last 7 days', '#teamview'), sOn = stat('on shift now', '#live');
    hello.append(left, stats);
    const waitBox = el('div', 'th-waits'), todo = el('div', 'th-two'), now = el('div', 'th-two');
    const askBody = mkBox(todo, 'Waiting for your yes'), warnBody = mkBox(todo, 'Needs attention');
    const { cards, faces } = cardGrid();
    const onBody = mkBox(now, 'On shift'), upBody = mkBox(now, 'Coming up');
    wrap.append(hello, ...search(), waitBox, todo, quickRows(), el('h3', 'th-sh', 'Your team'), cards, now);
    const face = (id, value, label) => { const f = faces[id]; if (f) { f.num.textContent = value; f.label.textContent = label; } };
    const names = {};
    const drawWaits = () => {
      waitBox.textContent = '';
      // the three kinds that have rows below aren't repeated as chips
      waits.filter(w => !['#requests', '#schedule'].includes(w.href)).forEach(w => { const a = link(w.href, 'th-wait', ''); a.append(el('b', '', w.n), el('span', '', w.label)); waitBox.appendChild(a); });
    };
    const drawAsk = () => {
      askBody.textContent = '';
      if (!pending.length) { askBody.appendChild(note('Nothing waiting for you.')); return; }
      pending.slice(0, 6).forEach(p => {
        const r = el('div', 'th-ask'), info = el('div');
        const who = el('b', '', p.who || names[p.user] || 'Someone'); who.setAttribute('translate', 'no');
        info.append(who, bits([p.what, p.on ? short(p.on) + (p.to && p.to !== p.on ? ' – ' + short(p.to) : '') : '', p.extra]));
        if (p.note) { const n = el('small', 'th-note', p.note); n.setAttribute('translate', 'no'); info.appendChild(n); }
        const acts = el('div', 'th-acts'), msg = el('small', 'th-note'); msg.setAttribute('role', 'status');
        const act = async (yes, b) => {
          if (!yes && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Decline'; } }, 4000); return; }
          acts.querySelectorAll('button').forEach(x => { x.disabled = true; });
          let res; try { res = await decide(p, yes); } catch(e) { res = { error:e }; }
          if (res.error) { msg.textContent = /already/i.test(res.error.message || '') ? 'That one was already decided.' : 'Couldn’t save that. Try again.'; acts.querySelectorAll('button').forEach(x => { x.disabled = false; }); return; }
          await loadWaits(); if (!ok()) return; drawWaits(); drawAsk(); drawBar(); faceShifts();
        };
        const yes = btn('th-yes', 'Approve', () => act(true, yes)), no = btn('th-no', 'Decline', () => act(false, no));
        acts.append(yes, no); r.append(info, acts, msg); askBody.appendChild(r);
      });
      if (pending.length > 6) askBody.appendChild(link('#requests', 'th-row', 'See the rest'));
    };
    const faceShifts = () => face('shifts', pending.length, 'waiting for you');
    drawBar();

    const today = new Date(), back = n => ymd(new Date(Date.now() - n * 864e5));
    const cycle = (() => { const start = new Date('2026-09-28T12:00'), n = Math.floor(Math.round((new Date(ymd(today) + 'T12:00') - start) / 864e5) / 14) * 14; start.setDate(start.getDate() + n); return ymd(start); })();
    const [, ov, ov14, live, code, mem, off, slots, sched, pay, apps] = await Promise.all([
      loadWaits(),
      safe(db.rpc('portal_team_overview', { p_days:7 })),
      safe(db.rpc('portal_team_overview', { p_days:14 })),
      safe(db.from('live_status').select('user_id,mode,started_at')),
      safe(db.from('code_live_status').select('name,mode,started_at,updated_at')),
      safe(db.from('members').select('user_id,name,active')),
      safe(db.from('time_off').select('user_id,starts_on,ends_on').eq('status', 'approved').gte('ends_on', ymd(today)).order('starts_on').limit(4)),
      safe(db.from('interview_slots').select('app_id,starts_at').not('app_id', 'is', null).gte('starts_at', today.toISOString()).order('starts_at').limit(4)),
      safe(db.rpc('portal_schedule', { p_from:back(1), p_to:ymd(today) })),
      safe(db.rpc('payroll_preview', { p_from:cycle })),
      safe(db.from('job_applications').select('id').eq('status', 'new'))
    ]);
    if (!ok()) return;
    (mem.data || []).forEach(m => { names[m.user_id] = m.name; });
    drawWaits(); drawAsk(); drawBar();

    // stats, each against the seven days before
    const mine = r => (r.data || []).filter(x => x.role !== 'owner' && x.user_id !== T0.user.id);
    const team = mine(ov), team14 = mine(ov14), total = (rows, k) => rows.reduce((a, x) => a + (Number(x[k]) || 0), 0);
    const trend = (slot, now7, both, unit) => {
      const before = both - now7, d = now7 - before;
      slot[1].textContent = d === 0 ? '= the week before' : (d > 0 ? '▲ ' : '▼ ') + Math.abs(d) + unit + ' vs the week before';
      slot[1].className = d < 0 ? 'th-down' : 'th-up';
    };
    if (Array.isArray(ov.data)) {
      const h7 = Math.round(total(team, 'worked_seconds') / 3600), a7 = total(team, 'appointments');
      sHours[0].textContent = h7; sAppts[0].textContent = a7;
      if (Array.isArray(ov14.data)) { trend(sHours, h7, Math.round(total(team14, 'worked_seconds') / 3600), ' h'); trend(sAppts, a7, total(team14, 'appointments'), ''); }
    }
    const on = (live.data || []).map(x => ({ name:names[x.user_id] || 'Someone', mode:x.mode, at:x.started_at }))
      .concat((code.data || []).filter(r => Date.now() - new Date(r.updated_at).getTime() < 16 * 3600e3).map(x => ({ name:x.name || 'Tracker', mode:x.mode, at:x.started_at })));
    if (live.data) sOn[0].textContent = on.length;

    // live numbers on the cards (a card keeps its page count if its number can't be read)
    if (live.data) face('today', on.length, 'on shift now');
    faceShifts();
    if (pay.data && Array.isArray(pay.data.people)) {
      const owed = pay.data.people.reduce((a, x) => a + (Number(x.owed) || 0), 0);
      face('pay', '$' + Math.round(owed).toLocaleString('en-US'), 'owed this cycle');
      if (pay.data.pay_day) faces.pay.label.textContent = tr('owed, pay day') + ' ' + short(pay.data.pay_day);
    }
    const missing = team.filter(x => Number(x.notes_missing) > 0);
    if (Array.isArray(ov.data)) face('coaching', total(team, 'notes_missing'), 'notes missing');
    if (apps.data) face('hiring', apps.data.length, 'new applicants');
    if (mem.data) face('people', mem.data.filter(m => m.active !== false).length, 'active people');

    warnBody.textContent = '';
    (sched.data || []).filter(x => x.status === 'late' || x.status === 'missed').slice(0, 6).forEach(x => warnBody.appendChild(line('#schedule', x.name || 'Someone', true,
      bits([x.status === 'late' ? 'Late' : 'Missed shift', short(new Date(x.starts_at)), x.status === 'late' && x.late_minutes ? x.late_minutes + ' min' : '']))));
    missing.slice(0, 6).forEach(x => warnBody.appendChild(line('#teamview', x.name || 'Someone', true, bits([x.notes_missing + ' ' + tr('end-of-day notes missing')]))));
    if (!warnBody.childNodes.length) warnBody.appendChild(note('All clear.'));

    onBody.textContent = '';
    on.slice(0, 8).forEach(x => onBody.appendChild(line('#live', x.name, true, bits([x.mode === 'brk' || x.mode === 'break' ? 'On break' : 'Working', x.at ? clockTime('Africa/Cairo', new Date(x.at)) : '']))));
    if (!on.length) onBody.appendChild(note('Nobody is clocked in'));
    upBody.textContent = '';
    if (pay.data && pay.data.pay_day) upBody.appendChild(line('#payroll', 'Pay day', false, bits([short(pay.data.pay_day)])));
    (off.data || []).forEach(x => upBody.appendChild(line('#schedule', names[x.user_id] || 'Someone', true, bits(['Time off', short(x.starts_on)]))));
    (slots.data || []).forEach(x => { const at = new Date(x.starts_at); upBody.appendChild(line('#interviews', 'Interview', false, bits([short(at) + ', ' + clockTime('Africa/Cairo', at)]))); });
    if (!upBody.childNodes.length) upBody.appendChild(note('Nothing coming up.'));
  }

  const V = window.PortalViews = window.PortalViews || {};
  HUBS.forEach(hub => { V[hub.hash.slice(1)] = { title:hub.name, sec:'owner', open:(box, ok) => open(hub, box, ok) }; });

  // number keys on a hub page open a card's first page, in the order shown
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') shut();
    if (!HUBS.some(x => x.hash === here()) || !owner() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || e.target.isContentEditable) return;
    const g = /^[1-9]$/.test(e.key) && HUB.G[+e.key - 1], first = g && inGroup(g)[0];
    if (first) location.href = first;
  });

  function refresh(){
    drawer.classList.toggle('th-on', owner());
    if (!owner()) { bar.hidden = foot.hidden = true; document.body.classList.remove('th-open'); delete document.body.dataset.thBg; return; }
    drawBar();
    const a = bar.hidden ? null : drawer.querySelector('.th-hublink[href="' + HUB.hash + '"]');
    drawer.querySelectorAll('.th-hublink').forEach(x => { if (x !== a) x.classList.remove('on'); });
    if (a) a.classList.add('on');
  }
  addEventListener('hashchange', () => { refresh(); });
  document.addEventListener('talents-signed-in', () => { refresh(); loadWaits().then(() => { if (here() !== '#teamhub') drawBar(); }); });
})();
