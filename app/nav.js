// Round 9: two small pieces of the menu on /app. (Part 1 rebuilt Dec 17 2026: sections, groups, pins.)
// 1. The menu is in sections (Me, Work, Team...) and each section can hold folding groups (Hiring, Shifts and pay...).
//    One section is open at a time, and inside it one group. The section and group holding the page you are on open by
//    themselves; your last choice is remembered on this device. Every page keeps its own row: folding hides nothing for
//    good, and app.js still decides who sees which link. The owner also gets Pinned at the top (star any page). The
//    team's menu stays one plain list with no headings (Amr's rule, round 11), busiest pages first.
// 2. On phones, a bottom tab bar with the 4 most used places for each role, then More (round 33). It is built from
//    the links the menu already shows this person, so nobody gets a tab they can't open.
(function(){
  'use strict';
  const drawer = document.getElementById('drawer');
  if (!drawer) return;
  const KEY = 'p-nav2', PKEY = 'p-pins';
  let st = null;
  try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e) {}
  if (!st || typeof st !== 'object') st = { sec:'', grp:{} };
  if (!st.grp || typeof st.grp !== 'object') st.grp = {};
  let pins = null;
  try { pins = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch(e) {}
  if (!Array.isArray(pins)) pins = ['#tasks', '#messages', '/app/deals/', '#overview'];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch(e) {} };
  const savePins = () => { try { localStorage.setItem(PKEY, JSON.stringify(pins)); } catch(e) {} };
  const mk = (d, c) => '<svg class="' + (c || 'i') + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const CHEV = '<path d="M9 6l6 6-6 6"/>';
  const SEC_IC = {
    me: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5"/>',
    work: '<rect x="3.5" y="7" width="17" height="12" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3.5 12.5h17"/>',
    team: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.2.1 3.8 1.6 4.5 4.3"/>',
    clients: '<path d="M4 20V8l8-4 8 4v12"/><path d="M9 20v-5h6v5"/><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01"/>',
    sales: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M7.5 15l3.5-4 3 2.5 4.5-6"/>',
    learning: '<path d="M3 8l9-4 9 4-9 4z"/><path d="M7 10v5c0 1.5 2.2 3 5 3s5-1.5 5-3v-5"/>',
    deals: '<path d="M3 11l9-7 9 7"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>',
    auto: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    money: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    site: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z"/>'
  };
  const STAR = '<path d="M12 4l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/>';
  // headings get an icon and a chevron once (shapes only, so their words stay the same for every script that reads them)
  drawer.querySelectorAll('.sec[data-nav]').forEach(h => {
    if (!h.querySelector('.nav-si')) h.insertAdjacentHTML('afterbegin', mk(SEC_IC[h.dataset.nav] || SEC_IC.site, 'i nav-si'));
    if (!h.querySelector('.nav-chev')) h.insertAdjacentHTML('beforeend', mk(CHEV, 'nav-chev'));
    h.setAttribute('role', 'button'); h.tabIndex = 0;
  });
  drawer.querySelectorAll('.grp[data-grp]').forEach(g => {
    if (!g.querySelector('.nav-chev')) g.insertAdjacentHTML('beforeend', mk(CHEV, 'nav-chev'));
    g.setAttribute('role', 'button'); g.tabIndex = 0;
  });
  const words = el => { const c = el.cloneNode(true); c.querySelectorAll('svg,button,.cnt,.nav-star').forEach(x => x.remove()); return c.textContent.trim(); };
  drawer.querySelectorAll('.sec[data-nav]').forEach(h => { h.title = words(h); });
  // pins: owner only; a star on each row (shown on hover) adds or removes it
  const pinBox = document.createElement('div');
  pinBox.className = 'nav-pins'; pinBox.hidden = true;
  pinBox.innerHTML = '<p class="nav-pins-h">Pinned</p><div class="nav-pins-l"></div>';
  const firstSec = drawer.querySelector('.sec[data-nav]');
  if (firstSec) firstSec.before(pinBox);
  const under = h => { const out = []; let n = h.nextElementSibling; while (n && !n.matches('.sec, .bottom')) { out.push(n); n = n.nextElementSibling; } return out; };
  const isRow = n => n.matches('.mi, .mi-row');
  const shownRow = n => !n.hidden && !(n.closest('[hidden]') && n.closest('[hidden]') !== drawer);
  const owner = () => (window.TalentsApp || {}).role === 'owner';
  const flat = () => drawer.classList.contains('is-flat');
  const nums = rows => rows.reduce((t, n) => { if (!shownRow(n)) return t; n.querySelectorAll('.cnt').forEach(c => { if (!c.hidden && c.closest('[hidden]') == null) { const v = parseInt(c.textContent, 10); if (v > 0) t += v; } }); return t; }, 0);
  const setAttr = (el, k, v) => { if (v == null) { if (el.hasAttribute(k)) el.removeAttribute(k); } else if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v); };
  const cls = (el, c, on) => { if (el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); };
  // where a row sits: its section key and group key
  function placeOf(row){
    let g = '', n = row;
    while ((n = n.previousElementSibling)) {
      if (!g && n.matches('.grp[data-grp]')) g = n.dataset.grp;
      if (n.matches('.sec[data-nav]')) return { sec:n.dataset.nav, grp:g };
    }
    return null;
  }
  // the team's menu: busiest first, then everything else in menu order (only the order on screen changes)
  const REP_FIRST = ['#home', '#track', '#tasks', '#messages', '#queue', '#mylists', '#callbacks', '#callhours', '#schedule', '#huddles', '/app/learn/', '#roleplay', '#scoring', '#earnings', '#mymonth', '#coaching', '#leaderboard', '#scorecards'];
  function orderFlat(on){
    let i = 0, seen = false;
    [...drawer.children].forEach(n => {
      let o = '';
      if (on) {
        if (n.matches('.bottom')) o = '9999';
        else if (isRow(n)) { const a = n.matches('.mi') ? n : n.querySelector('.mi'), r = REP_FIRST.indexOf(a && a.getAttribute('href')); o = String(r > -1 ? 10 + r : 100 + (i++)); }
        else if (n.matches('.sub')) { const p = n.previousElementSibling; o = p && p.style.order || ''; }
        else if (seen) o = '9000';   // headings, groups, the look switch: after the rows, so the rows lead (the header above the first row stays on top)
        if (isRow(n)) seen = true;
      }
      if (n.style.order !== o) n.style.order = o;
    });
  }
  let lastHere = null, busy = false;
  function apply(){
    if (busy) return; busy = true;
    try {
      const isFlat = flat();
      orderFlat(isFlat);
      const on = [...drawer.querySelectorAll('.mi.on[href]')].find(a => !a.closest('.nav-pins'));
      const hereHref = on ? on.getAttribute('href') : '';
      if (hereHref !== lastHere) {
        lastHere = hereHref;
        const p = on && placeOf(on.closest('.mi-row') || on);
        if (p) { st.sec = p.sec; if (p.grp) st.grp[p.sec] = p.grp; }
      }
      drawer.querySelectorAll('.sec[data-nav]').forEach(h => {
        const rows = under(h), open = !isFlat && st.sec === h.dataset.nav;
        cls(h, 'is-shut', !open); setAttr(h, 'aria-expanded', String(open));
        const sum = nums(rows.filter(isRow));
        setAttr(h, 'data-sum', !open && sum ? sum : null);
        let g = null, gOpen = true;
        rows.forEach(n => {
          if (n.matches('.grp[data-grp]')) {
            g = n; gOpen = open && st.grp[h.dataset.nav] === n.dataset.grp;
            const mine = []; let m = n.nextElementSibling; while (m && !m.matches('.sec, .grp, .bottom')) { if (isRow(m)) mine.push(m); m = m.nextElementSibling; }
            const seen = mine.filter(shownRow).length;
            cls(n, 'nav-empty', !seen); setAttr(n, 'data-n', seen); cls(n, 'is-shut', !gOpen); setAttr(n, 'aria-expanded', String(gOpen));
            const gs = nums(mine); setAttr(n, 'data-sum', !gOpen && gs ? gs : null);
            cls(n, 'nav-shut', !isFlat && !open);
            return;
          }
          cls(n, 'nav-in', true); cls(n, 'nav-ing', !!g);
          cls(n, 'nav-shut', !isFlat && (!open || (g && !gOpen)));   // the team's flat menu folds nothing
        });
      });
      drawPins(isFlat);
    } finally { busy = false; }
  }
  // the pinned rows are copies (class nav-pin, not .mi, so no other script counts them twice)
  let pinSig = '';
  function drawPins(isFlat){
    const show = owner() && !isFlat;
    const list = show ? pins.map(h => [...drawer.querySelectorAll('.mi[href]')].find(a => a.getAttribute('href') === h && !a.closest('.nav-pins') && shownRow(a.closest('.mi-row') || a))).filter(Boolean) : [];
    const here = (location.hash || '').split('/')[0];
    const sig = list.map(a => a.getAttribute('href') + ':' + words(a) + ':' + ((a.querySelector('.cnt') || {}).textContent || '')).join('|') + '#' + here;
    drawer.querySelectorAll('.mi[href]').forEach(a => cls(a, 'is-pinned', show && pins.includes(a.getAttribute('href'))));
    if (pinBox.hidden !== !list.length) pinBox.hidden = !list.length;
    if (sig === pinSig) return; pinSig = sig;
    const l = pinBox.querySelector('.nav-pins-l'); l.textContent = '';
    list.forEach(a => {
      const c = document.createElement('a'); c.className = 'nav-pin'; c.href = a.getAttribute('href');
      const ic = a.querySelector('svg.i'); if (ic) c.appendChild(ic.cloneNode(true));
      const t = document.createElement('span'); t.className = 'nav-pt'; t.textContent = words(a); c.appendChild(t);
      const n = a.querySelector('.cnt'); if (n && !n.hidden && parseInt(n.textContent, 10) > 0) { const b = document.createElement('span'); b.className = 'cnt'; b.textContent = n.textContent; c.appendChild(b); }
      c.title = words(a);
      if (c.getAttribute('href') === here || (c.getAttribute('href') === '/app/learn/' && here.startsWith('#learn'))) { c.classList.add('on'); c.setAttribute('aria-current', 'page'); }
      const s = document.createElement('span'); s.className = 'nav-star is-on'; s.title = 'Unpin'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = mk(STAR, 'nav-st'); c.appendChild(s);
      l.appendChild(c);
    });
  }
  // a star on every row inside a section (owner only; CSS shows it on hover)
  drawer.querySelectorAll('.sec[data-nav]').forEach(h => under(h).forEach(n => {
    const a = n.matches('a.mi[href]') ? n : n.querySelector(':scope > a.mi[href]');
    if (!a || a.querySelector('.nav-star')) return;
    const s = document.createElement('span'); s.className = 'nav-star'; s.title = 'Pin to the top'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = mk(STAR, 'nav-st');
    a.appendChild(s);
  }));
  function togglePin(h){
    pins = pins.includes(h) ? pins.filter(x => x !== h) : pins.concat(h).slice(-10);
    savePins(); pinSig = ''; apply();
  }
  function openSec(k){
    // in the icon-only sidebar a section opens the full menu on that section
    if (window.L2Rail && window.L2Rail.active()) { window.L2Rail.set(false); st.sec = k; }
    else st.sec = st.sec === k ? '' : k;
    save(); apply();
  }
  function openGrp(g){
    const p = placeOf(g); if (!p) return;
    st.grp[p.sec] = st.grp[p.sec] === g.dataset.grp ? '' : g.dataset.grp;
    save(); apply();
  }
  drawer.addEventListener('click', e => {
    const star = e.target.closest('.nav-star');
    if (star) { e.preventDefault(); e.stopPropagation(); const a = star.closest('a'); if (a) togglePin(a.getAttribute('href')); return; }
    const h = e.target.closest('.sec[data-nav]'); if (h && !e.target.closest('.l2-all')) { openSec(h.dataset.nav); return; }
    const g = e.target.closest('.grp[data-grp]'); if (g) openGrp(g);
  }, true);
  drawer.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const h = e.target.closest('.sec[data-nav]'), g = e.target.closest('.grp[data-grp]');
    if (h && e.target === h) { e.preventDefault(); openSec(h.dataset.nav); }
    else if (g && e.target === g) { e.preventDefault(); openGrp(g); }
  });
  const applyGroups = apply;
  window.PortalNav = { refresh: () => apply(), pins: () => pins.slice(), togglePin };

  // ---------- bottom tabs (phones; the CSS shows them at 640px and below) ----------
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    home: svg('<path d="M4 11l8-6.5 8 6.5"/><path d="M6 10v9.5h12V10"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    team: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.2.1 3.8 1.6 4.5 4.3"/>'),
    book: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    // round 33 (P16)
    more: svg('<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>'),
    deals: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    cash: svg('<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
    chat: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="18" r="1"/>')
  };
  const tabs = document.createElement('nav');
  tabs.className = 'p-tabs'; tabs.setAttribute('aria-label', 'Main'); tabs.hidden = true;
  document.body.appendChild(tabs);
  const shown = sel => { const a = drawer.querySelector(sel); return !!a && !a.hidden && !(a.closest('[data-sec]') || a).hidden; };
  let sig = '';
  // Round 33 (P16): the 4 most used pages for each role, then More (the whole menu). Each role's list is in order of
  // use; a page this person can't open is skipped and the next one moves up, so the bar always fits what they have.
  const ROLE_TABS = {
    owner:   [['#admin', 'Home', 'home', ['#admin', '#portal']], ['#teamhub', 'Team', 'team', ['#teamhub', '#team', '#teamview', '#live', '#requests', '#schedule', '#mytime', '#payroll', '#commissions', '#billing', '#payrev']], ['/app/deals/', 'Deals', 'deals', []], ['#overview', 'Cash', 'cash', ['#overview', '#income', '#expense', '#invoices', '#receipts', '#subscriptions', '#forecast', '#moneytools', '#invoicetools', '#wealth', '#mileage', '#cashinsights', '#cashplan', '#bizmoney', '#gettingpaid', '#investing', '#moneywatch', '#moneyrecords', '#quotes']], ['#messages', 'Messages', 'chat', ['#messages']]],
    manager: [['#home', 'Home', 'home', ['#home']], ['#teamview', 'Team', 'team', ['#teamview', '#live', '#team', '#requests']], ['#track', 'My hours', 'clock', ['#track']], ['#messages', 'Messages', 'chat', ['#messages']], ['/app/learn/', 'Learning', 'book', []]],
    rep:     [['#home', 'Home', 'home', ['#home']], ['#track', 'My hours', 'clock', ['#track']], ['#mylists', 'My lists', 'list', ['#mylists', '#queue', '#callbacks', '#callhours']], ['/app/deals/', 'Deals', 'deals', []], ['/app/learn/', 'Learning', 'book', []], ['#messages', 'Messages', 'chat', ['#messages']]]
  };
  function buildTabs(){
    const list = [];
    if (!drawer.hidden) {
      const owner = shown('a[href="#admin"]');
      const manager = !owner && shown('a[href="#teamview"]');
      (ROLE_TABS[owner ? 'owner' : manager ? 'manager' : 'rep']).forEach(t => { if (list.length < 4 && shown('a[href="' + t[0] + '"]')) list.push(t); });
    }
    const on = list.length >= 2;
    const next = on ? list.map(t => t[0]).join('|') : '';
    if (next !== sig) {
      sig = next;
      tabs.innerHTML = !on ? '' : list.map(t => '<a class="p-tab" href="' + t[0] + '" data-on="' + t[3].join(' ') + '">' + IC[t[2]] + '<span>' + t[1] + '</span></a>').join('') +
        '<button class="p-tab" type="button" data-menu aria-label="More: the whole menu">' + IC.more + '<span>More</span></button>';
      tabs.hidden = !on;
      document.body.classList.toggle('has-tabs', on);
    }
    const hash = (location.hash || '').split('/')[0];
    tabs.querySelectorAll('a.p-tab').forEach(a => {
      if ((a.dataset.on || '').split(' ').includes(hash)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  tabs.addEventListener('click', e => {
    if (!e.target.closest('[data-menu]')) return;
    const b = document.getElementById('burger'); if (b) b.click();
  });

  let t = 0;
  const refresh = () => { clearTimeout(t); t = setTimeout(() => { applyGroups(); buildTabs(); }, 30); };
  new MutationObserver(refresh).observe(drawer, { attributes:true, attributeFilter:['hidden', 'class'], subtree:true });
  addEventListener('hashchange', refresh);
  refresh();
})();

// Round 10: related pages are grouped. The menu shows one entry per group, and the pages of the group become tabs at
// the top of each of them. Nothing is removed: every page keeps its address (#requests, #schedule...), app.js still
// decides who can see what, and a tab only shows when its page's menu link is there for this person.
(function(){
  'use strict';
  const drawer = document.getElementById('drawer');
  if (!drawer) return;
  const GROUPS = [
    { lead:'#team', label:'Team and shifts', tabs:[['#team','Team hours'], ['#mytime','My time'], ['#requests','Requests'], ['#schedule','Schedule and time off'], ['#payroll','Payroll'], ['#commissions','Commissions'], ['#billing','Hours vs billing'], ['#payrev','Payroll vs revenue']] },
    { lead:'#weekly', label:'Numbers', tabs:[['#weekly','Weekly summary'], ['#leaderboard','Leaderboard'], ['#funnel','Calls to deals'], ['#scripttest','Script testing'], ['#lists','Lead lists']] },
    { lead:'#clients', label:'Clients', owner:true, tabs:[['#clients','Clients'], ['#pipeline','Pipeline'], ['#outreach','Outreach log'], ['#proposals','Proposals'], ['#clientreport','Weekly reports'], ['#profit','Profit per client'], ['#clienttargets','Targets'], ['#clientfeedback','Feedback'], ['#clientpulse','Pulse'], ['#repmatch','Rep matching'], ['#clientaccess','Portal access']] },
    { lead:'#people', label:'People and access', tabs:[['#people','People and access'], ['#person','Person files'], ['#hiring','Applicant board'], ['#applications','Applicants'], ['#jobs','Job posts'], ['#interviews','Interview slots'], ['#hiresetup','Quiz and offer letter'], ['#bench','Bench'], ['#signups','Sign-up requests'], ['#onboarding','Onboarding'], ['#offboarding','Offboarding'], ['#referrals','Refer a friend']] },
    { lead:'#sales', label:'Course selling', owner:true, tabs:[['#sales','Purchases'], ['#coursepages','Course pages'], ['#courselists','Sign-ups'], ['#coursereviews','Reviews'], ['#courserefs','Referral credits'], ['#seats','Team seats'], ['#talent','Wexley Talent']] },
    { lead:'#tasks', label:'Work', owner:true, tabs:[['#tasks','Tasks'], ['#messages','Messages'], ['#inbox','Site messages'], ['#handbook','Handbook'], ['#purchases','Purchase requests']] },
    { lead:'#autojobs', label:'Automation', owner:true, tabs:[['#autojobs','All automations'], ['#automations','Your rules'], ['#unusual','Unusual change alerts'], ['#status','Status']] },
    { lead:'#review', label:'Reviews and scoring', tabs:[['#review','To score'], ['#questions','Lesson questions'], ['#scoring','Call scoring'], ['#roleplay','AI roleplay'], ['#progress','Learner progress'], ['#cotw','Call of the week'], ['#builder','Course builder'], ['#arabicq','Arabic queue'], ['#voice','Voice Studio']] },
    { lead:'#announcements', label:'Team updates', tabs:[['#announcements','Announcements'], ['#coaching','Coaching'], ['#sendmail','Send an email']] },
    { lead:'#overview', label:'Cash', tabs:[['#overview','Overview'], ['#income','Income'], ['#expense','Expenses'], ['#invoices','Invoices'], ['#receipts','Receipts'], ['#scanreceipt','Scan receipt'], ['#subscriptions','Subscriptions'], ['#forecast','Forecast'], ['#moneytools','Money tools'], ['#invoicetools','Invoice tools'], ['#wealth','Net worth'], ['#mileage','Mileage'], ['#cashinsights','Insights'], ['#cashplan','Planning'], ['#bizmoney','Business'], ['#gettingpaid','Getting paid'], ['#investing','Investing'], ['#moneywatch','Watch'], ['#moneyrecords','Records'], ['#quotes','Quotes']] },
    { lead:'#visits', label:'Site and logs', tabs:[['#visits','Visits'], ['#visitorstats','Visitor stats'], ['#emails','Team emails'], ['#whatsnew','What’s new'], ['#cleanup','Data cleanup'], ['#consents','Agreements'], ['#logs','Logs'], ['#audit','Audit log'], ['#errorgroups','Error groups'], ['#sizegrowth','Size and growth'], ['#backuplog','Backup history'], ['#slowpages','Slow pages'], ['#flags','Feature flags'], ['#sessionrules','Session timeout']] }
  ];
  const link = h => drawer.querySelector('.mi[href="' + h + '"]:not(.nav-pin)');
  const row = a => a && (a.closest('.mi-row') || a);
  const can = h => { const a = link(h), r = row(a); return !!a && !a.hidden && !(r && r.hidden) && !(r && r.closest('[hidden]') && r.closest('[hidden]') !== drawer); };
  // a page can sit in two places only once: if the lead is hidden for this person, the first page they can see leads
  function tidy(){
    const owner = (window.TalentsApp || {}).role === 'owner';
    // the team's menu is one plain list: no headings, nothing folded into groups (round 11)
    drawer.classList.toggle('is-flat', !owner && (window.TalentsApp || {}).role === 'member');
    // Dec 17 2026: every page keeps its own row in the menu (Amr: nothing removed); the groups below only draw the tab
    // row at the top of their pages, so related pages stay one tap apart.
    GROUPS.forEach(g => {
      const seen = owner || !g.owner ? g.tabs.filter(t => can(t[0])) : [];
      const leadH = seen.length ? (can(g.lead) ? g.lead : seen[0][0]) : null;
      g.tabs.forEach(t => { const r = row(link(t[0])); if (r && r.classList.contains('nav-grouped')) r.classList.remove('nav-grouped'); });
      g.on = leadH; g.seen = seen;
    });
  }
  // the tab row, shared by every page; it sits above whichever page is open
  const bar = document.createElement('nav');
  bar.className = 'p-ptabs'; bar.setAttribute('aria-label', 'Pages in this section'); bar.hidden = true;
  const anchor = document.getElementById('pView');
  if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor);
  function draw(){
    tidy();
    const here = (location.hash || '').split('/')[0];
    const g = GROUPS.find(x => x.seen && x.seen.length > 1 && x.seen.some(t => t[0] === here));
    document.body.classList.toggle('has-ptabs', !!g);
    bar.hidden = !g;
    if (!g) return;
    bar.innerHTML = '<span class="p-ptabs-t">' + g.label + '</span><div class="p-ptabs-row">' + g.seen.map(t => '<a href="' + t[0] + '"' + (t[0] === here ? ' aria-current="page"' : '') + '>' + t[1] + '</a>').join('') + '</div>';
    const cur = bar.querySelector('[aria-current]'), rowEl = bar.querySelector('.p-ptabs-row'); if (cur && rowEl) rowEl.scrollLeft = Math.max(0, cur.offsetLeft - 24);
  }
  let t = 0;
  const later = () => { clearTimeout(t); t = setTimeout(draw, 40); };
  new MutationObserver(later).observe(drawer, { attributes:true, attributeFilter:['hidden'], subtree:true });
  addEventListener('hashchange', later);
  later();
})();
