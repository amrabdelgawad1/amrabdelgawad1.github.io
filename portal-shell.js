// Portal shell: the same top bar on every signed-in page (logo, page name, Apps menu, the person's photo or initials, and name).
// Each page keeps its own header element and controls (course menu button, search, progress, language, "View as learner");
// the shell adds its pieces around them, so the pages' own scripts keep working by id.
//
//   PortalShell.start({
//     db,            the page's own Supabase client (the shell never makes one, never signs anyone in or out by itself)
//     header,        the page's header element
//     page,          which app this is, so the Apps menu marks it: hours | deals | calc | learn | review | team | people | cash
//     brand,         an element in the header to keep as the logo and name (course pages); otherwise the shell draws "A" + name
//     name,          the page name when the shell draws the brand (an element to reuse, or text)
//     hide,          elements the bar replaces (for example "Back to app" links); hidden, not removed, so page scripts still find them
//     me,            an existing account button to keep (it keeps its own menu); otherwise the shell adds one with
//                    "Go to the app" and "Sign out"
//     admin,         true on the owner's /app page: shows the orange ADMIN label
//     modes,         the owner's Portal / Admin switch on /app: { portal:'#portal', admin:'#admin', current:'admin' }
//     test           test mode: { role, keys, needs_code, name, counts:{ review, requests } } instead of asking the database
//   })
// window.PORTAL_TEST (same shape as test) overrides everything, for checks without signing in (tools/portal-dev).
//
// The Apps menu lists only what this person can open: portal_me() from supabase/migrations/20261030120000_portal_roles.sql.
// Hiding is for tidiness; the database checks every page and table again. Counts show only to people allowed to see them.
// Styles: /portal.css (.p-*). No inline styles anywhere: /course/ forbids them.
(function(){
  'use strict';

  // T8 still-here check: any portal page counts as activity for the clock's "Still working?" question (app.js reads it)
  (function(){
    let t = 0;
    const stamp = () => { const n = Date.now(); if (n - t < 15000) return; t = n; try { localStorage.setItem('talents-active-at', String(n)); } catch(e){} };
    ['pointerdown', 'keydown', 'mousemove', 'touchstart', 'wheel', 'scroll'].forEach(ev => window.addEventListener(ev, stamp, { passive:true, capture:true }));
    stamp();
  })();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    apps:svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
    clock:svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    house:svg('<path d="M4 11l8-6.5 8 6.5"/><path d="M6 10v9.5h12V10"/>'),
    calc:svg('<rect x="6" y="3.5" width="12" height="17" rx="2"/><path d="M9 7.5h6M9 11.5h6M9 15.5h3"/>'),
    book:svg('<path d="M5 5.5h14v10H9l-4 3.5z"/>'),
    mic:svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'),
    person:svg('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5"/>'),
    invite:svg('<circle cx="10" cy="8.5" r="3.5"/><path d="M3.5 20c1-3.6 3.6-5.5 6.5-5.5 1.6 0 3 .5 4.2 1.4M18 9v6M15 12h6"/>'),
    cash:svg('<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
    back:svg('<path d="M15 5l-7 7 7 7"/>'),
    check:svg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
    chat:svg('<path d="M4 5h16v11H9l-5 4z"/>'),
    cards:svg('<rect x="3" y="6" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>'),
    plus:svg('<path d="M12 5v14M5 12h14"/>'),
    help:svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>'),
    bell:svg('<path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5z"/><path d="M10 19.5a2 2 0 0 0 4 0"/>')
  };
  const COURSE_KEYS = ['course', 'mkt', 'psy'];

  // Every app, in the menu's order. can(me) decides if it's listed; needs = keys that open it (for "Needs your code").
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const APPS = [
    { id:'hours', group:'Work', name:'My hours', sub:'Clock in, shifts and requests', href:'/app/#track', icon:'clock', can:me => me.role !== 'owner' },
    { id:'tasks', group:'Work', name:'Tasks', sub:'What needs doing, with due dates', href:'/app/#tasks', icon:'check', can:() => true },
    { id:'messages', group:'Work', name:'Messages', sub:me => me.role === 'owner' ? 'Talk to the team' : 'Talk to Amr and the team', href:'/app/#messages', icon:'chat', can:() => true },
    { id:'handbook', group:'Work', name:'Handbook', sub:'How we work', href:'/app/#handbook', icon:'book', can:() => true },
    { id:'help', group:'Work', name:'Help center', sub:'How each page works', href:'/app/#help', icon:'help', can:() => true },
    { id:'deals', group:'Work', name:'Deal CRM', sub:'Leads, deals and follow-ups', href:'/app/deals/', icon:'house', needs:['deals'] },
    { id:'calc', group:'Work', name:'Land calculator', sub:'Land deals, in its own look', href:'/land-calculator/', icon:'calc', needs:['deals'] },
    { id:'calc-house', group:'Work', name:'House calculator', sub:'House deals, in its own look', href:'/house-calculator/', icon:'calc', needs:['deals'] },
    { id:'learn', group:'Learning', name:'Learning Hub', sub:me => me.role === 'owner' ? 'All 3 courses' : 'Your courses and progress', href:'/app/learn/', icon:'book',
      can:me => me.role === 'owner' || me.keys.includes('learn') || COURSE_KEYS.some(k => me.keys.includes(k)) },
    { id:'daily', group:'Learning', name:'Daily review', sub:'Questions you missed, a few a day', href:'/app/#daily', icon:'cards',
      can:me => me.role === 'owner' || me.keys.includes('learn') || COURSE_KEYS.some(k => me.keys.includes(k)) },
    { id:'builder', group:'Learning', name:'Course builder', sub:'Edit any course, publish when ready', href:'/app/#builder', icon:'book', can:me => me.role === 'owner' },
    { id:'review', group:'Learning', name:'Review center', sub:'Recordings and drills', href:'/app/#review', icon:'mic', can:me => me.role === 'owner',
      count:c => c.review ? { text:c.review + ' waiting' } : null },
    { id:'team', group:'Team', name:'Team and shifts', sub:'Live now, hours, requests', icon:'person', needs:['live', 'requests', 'team'], any:true,
      href:me => me.keys.includes('live') ? '/app/#live' : me.keys.includes('requests') ? '/app/#requests' : '/app/#team',
      count:(c, me) => c.requests && (me.role === 'owner' || me.keys.includes('requests')) ? { text:plural(c.requests, 'request', 'requests') } : null },
    { id:'people', group:'Team', name:'Invite and access', sub:'Who sees which area and course', href:'/app/#people', icon:'invite', can:me => me.role === 'owner' },
    { id:'cash', group:'Money', name:'Cash', sub:'Income, expenses, profit', href:'/app/#overview', icon:'cash', can:me => me.role === 'owner', note:'Only you' }
  ];
  const GROUPS = ['Work', 'Learning', 'Team', 'Money'];

  let me = null, counts = {}, opts = null, bars = [], loading = null, page = '';

  // Back: the portal pages visited in this tab (sessionStorage, this tab only; addresses within the site, nothing else).
  // Going back pops the last one, so Back walks the way you came: Call scoring -> Learning Hub -> Back -> Call scoring.
  const TRAIL = 'p-trail', here = () => location.pathname + location.hash;
  const trailGet = () => { try { const t = JSON.parse(sessionStorage.getItem(TRAIL) || '[]'); return Array.isArray(t) ? t.filter(x => typeof x === 'string' && /^\/(?![\/\\])/.test(x)) : []; } catch (e) { return []; } };   // site paths only, never //other-site
  const trailSet = t => { try { sessionStorage.setItem(TRAIL, JSON.stringify(t.slice(-30))); } catch (e) {} };
  function trailNote(){
    const t = trailGet(), h = here();
    if (t[t.length - 1] === h) return t;
    if (t[t.length - 2] === h) t.pop(); else t.push(h);   // came back one step, or moved forward
    trailSet(t); return t;
  }
  function backDraw(){ const t = trailGet(), show = t.length >= 2; bars.forEach(b => { if (b.back) { b.back.hidden = !show; b.header.classList.toggle('p-has-back', show); } }); }
  function goBack(){
    const t = trailGet();
    if (t.length < 2) return;
    if (history.length > 1) { history.back(); return; }
    t.pop(); const prev = t[t.length - 1]; trailSet(t); location.href = prev;
  }
  trailNote();
  window.addEventListener('hashchange', () => { trailNote(); backDraw(); });
  window.addEventListener('pageshow', () => { trailNote(); backDraw(); });
  let notes = [], unread = 0, notesTimer = null, mail = null;   // mail: the daily alerts email choice (Round 17)

  function listed(a){
    if (!me) return false;
    if (a.can) return a.can(me);
    if (me.role === 'owner') return true;
    return a.any ? a.needs.some(k => me.keys.includes(k)) : a.needs.every(k => me.keys.includes(k));
  }
  // "Needs your code": every key that would open it is still waiting on the authenticator
  const waitsForCode = a => me && me.role !== 'owner' && a.needs && a.needs.filter(k => me.keys.includes(k)).every(k => (me.needs_code || []).includes(k));
  const val = (v, ...args) => typeof v === 'function' ? v(...args) : v;
  const initials = n => String(n || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';

  // ---------- data ----------
  // The person's own profile photo (the one the portal's account circle shows), else the photo Amr set on their agent card.
  // No photo, or any failure: the initials stay.
  async function loadPhoto(db){
    try {
      const s = await db.auth.getSession(), id = s && s.data && s.data.session && s.data.session.user.id;
      if (!id || !me) return;
      const p = await db.from('profiles').select('photo_path').eq('user_id', id).maybeSingle();
      let path = p && p.data && p.data.photo_path;
      if (!path && me.role !== 'owner') { const c = await db.rpc('my_card'); const row = c && (Array.isArray(c.data) ? c.data[0] : c.data); path = row && row.photo_path; }
      if (!path || !me) return;
      me.photo = db.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      drawAll();
    } catch(e) {}
  }
  async function load(){
    const t = window.PORTAL_TEST || (opts && opts.test);
    if (t) {
      me = { role:t.role || 'agent', keys:t.keys || (t.role === 'owner' ? ['course','deals','learn','live','mkt','money','psy','requests','team'] : ['course','deals','learn']),
        needs_code:t.needs_code || [], name:t.name || (t.role === 'owner' ? 'Amr' : 'Team member') };
      counts = t.counts || {};
      return;
    }
    const db = opts.db;
    const r = await db.rpc('portal_me');
    if (r.error || !r.data) { me = null; return; }
    me = Object.assign({ keys:[], needs_code:[] }, r.data);
    if (me.role === 'owner') me.name = opts.ownerName || 'Amr';
    drawAll();
    loadPhoto(db);   // not awaited: the bar shows initials first, then the photo
    // Counts, only for people allowed to see them (the database refuses the rest anyway)
    const jobs = [];
    if (me.role === 'owner') jobs.push(Promise.all([
      db.from('hub_uploads').select('id', { count:'exact', head:true }).eq('status', 'waiting').then(x => x, () => ({})),
      db.rpc('course_admin_waiting').then(x => x, () => ({}))
    ]).then(([u, w]) => { counts.review = (u.count || 0) + ((w && Array.isArray(w.data)) ? w.data.length : 0); }));
    if (me.role === 'owner' || me.keys.includes('requests')) jobs.push(
      db.from('shift_requests').select('id', { count:'exact', head:true }).eq('status', 'pending').then(x => { counts.requests = x.count || 0; }, () => {}));
    await Promise.all(jobs).catch(() => {});
  }

  // ---------- drawing ----------
  function appsHtml(){
    // the team's Apps menu is one plain list (round 11); Amr keeps the groups
    const flat = me.role !== 'owner';
    const groups = (flat ? [null] : GROUPS).map(g => {
      const items = APPS.filter(a => (flat || a.group === g) && listed(a));
      if (!items.length) return '';
      return '<section class="p-apps-group' + (flat ? ' is-flat' : '') + '" aria-label="' + esc(g || 'Apps') + '">' + (g ? '<p class="p-apps-h" role="heading" aria-level="3">' + esc(g) + '</p>' : '') + items.map(a => {
        const c = a.count ? a.count(counts, me) : null, code = waitsForCode(a);
        const right = code ? '<span class="p-pill is-plain">Needs your code</span>' : c ? '<span class="p-pill">' + esc(c.text) + '</span>' : a.note ? '<span class="p-app-note">' + esc(a.note) + '</span>' : '';
        return '<a class="p-app" href="' + esc(val(a.href, me)) + '"' + (a.id === page ? ' aria-current="page"' : '') + '>' +
          '<span class="p-ic">' + IC[a.icon] + '</span><span class="p-app-txt"><b>' + esc(a.name) + '</b><small>' + esc(val(a.sub, me)) + '</small></span>' + right + '</a>';
      }).join('') + '</section>';
    }).join('');
    return '<div class="p-apps-head"><p class="p-apps-title" role="heading" aria-level="2">Go to</p><a href="/app/">Portal home</a></div>' +
      '<div class="p-apps-grid">' + groups + '</div>' +
      (me.role === 'owner' ? '<p class="p-apps-foot">Team members only see the apps you switched on for them in Invite and access.</p>'
        : opts && opts.db && !window.PORTAL_TEST ? '<div class="p-apps-foot"><button type="button" class="p-fb-open" data-fb>Report a problem or idea</button></div>' : '');
  }
  function total(){
    // the dot on the Apps button: things waiting that this person handles
    let n = 0;
    APPS.forEach(a => { if (listed(a) && a.count) { const c = a.count(counts, me); if (c) n++; } });
    return n;
  }

  function mount(header, o){
    if (!header || header.dataset.portal) return;
    header.dataset.portal = '1';
    header.classList.add('p-shelled');
    const b = { header, o };
    // brand: the page's own (course pages), or the shell's "A" + page name
    if (o.brand) { b.brand = o.brand; o.brand.classList.add('p-brand-keep'); }
    else {
      const a = document.createElement('a'); a.className = 'p-brand'; a.href = '/app/';
      a.innerHTML = '<span class="p-logo" aria-hidden="true">A</span>';
      const name = o.name && o.name.nodeType ? o.name : Object.assign(document.createElement('span'), { textContent:o.name || 'Portal' });
      name.classList.add('p-name');
      const lead = o.lead || null;   // a button that stays first (the /app menu button)
      if (lead && lead.parentNode === header) lead.after(a); else header.prepend(a);
      a.after(name);
      b.brand = name; b.logo = a;
    }
    // Back, first in the bar (after the /app menu button)
    const back = document.createElement('button'); back.type = 'button'; back.className = 'p-back'; back.setAttribute('aria-label', 'Back to the page before'); back.title = 'Back';
    back.innerHTML = IC.back; back.hidden = true; back.addEventListener('click', goBack);
    const first = b.logo || b.brand;
    first.before(back); b.back = back;
    let after = b.brand;
    if (o.admin) {
      const tag = document.createElement('span'); tag.className = 'p-admin-tag'; tag.textContent = 'Admin';
      after.after(tag); after = tag;
    }
    if (o.modes) {
      const nav = document.createElement('nav'); nav.className = 'p-mode'; nav.setAttribute('aria-label', 'Portal or Admin');
      nav.innerHTML = '<a href="' + esc(o.modes.portal) + '" data-mode="portal">Portal</a><a href="' + esc(o.modes.admin) + '" data-mode="admin">Admin</a>';
      after.after(nav); after = nav; b.modes = nav;
      setMode(b, o.modes.current);
    }
    // Apps button and menu
    const wrap = document.createElement('div'); wrap.className = 'p-apps-wrap';
    const id = 'pApps' + (bars.length + 1);
    wrap.innerHTML = '<button type="button" class="p-apps-btn" aria-expanded="false" aria-controls="' + id + '" aria-haspopup="true">' + IC.apps + '<span class="p-apps-label">Apps</span><span class="p-dot" hidden></span></button>' +
      '<nav class="p-apps" id="' + id + '" aria-label="Apps" hidden></nav>';
    after.after(wrap);
    b.btn = wrap.querySelector('button'); b.menu = wrap.querySelector('nav');
    b.btn.addEventListener('click', () => toggle(b, b.menu.hidden));
    b.menu.addEventListener('click', e => { if (e.target.closest('a')) toggle(b, false); });
    (o.hide || []).forEach(el => { if (el) { el.hidden = true; el.classList.add('p-replaced'); } });
    // the bell (Phase 1): notifications for this person, newest first
    const bw = document.createElement('div'); bw.className = 'p-bell-wrap'; bw.hidden = true;
    const nid = 'pNotes' + bars.length;
    bw.innerHTML = '<button type="button" class="p-bell" aria-expanded="false" aria-controls="' + nid + '" aria-label="Notifications">' + IC.bell + '<span class="p-badge" hidden></span></button>' +
      '<div class="p-notes" id="' + nid + '" role="dialog" aria-label="Notifications" hidden></div>';
    if (o.me && o.me.parentNode) o.me.before(bw); else header.append(bw);
    // Round 33 (P2): the ? button opens how this page works. On /app it opens a side panel (app/r33-help.js);
    // on the other pages (Deal CRM, Learning Hub, calculators...) it goes to that article in the help center.
    const hb = document.createElement('button'); hb.type = 'button'; hb.className = 'p-help'; hb.hidden = true;
    hb.setAttribute('aria-label', 'Help for this page'); hb.title = 'Help for this page'; hb.innerHTML = IC.help;
    hb.addEventListener('click', () => {
      const key = helpKey();
      if (window.PortalHelp && /^\/app\/?(index\.html)?$/.test(location.pathname)) window.PortalHelp.open(key);
      else location.href = '/app/#help/for/' + encodeURIComponent(key);
    });
    bw.before(hb); b.help = hb;
    // Round 39 (H3): Quick add. The + opens a small panel to add a task, expense, note, lead, deal or file from any page.
    // /quick-add.js loads on the first tap, so pages that never use it don't download it.
    const qb = document.createElement('button'); qb.type = 'button'; qb.className = 'p-help p-qadd'; qb.hidden = true;
    qb.setAttribute('aria-label', 'Quick add'); qb.title = 'Quick add'; qb.setAttribute('aria-haspopup', 'dialog'); qb.innerHTML = IC.plus;
    qb.addEventListener('click', () => quickAdd(qb));
    hb.before(qb); b.qadd = qb;
    b.bell = bw.querySelector('.p-bell'); b.notes = bw.querySelector('.p-notes'); b.bellWrap = bw;
    b.bell.addEventListener('click', () => bellOpen(b, b.notes.hidden));
    b.notes.addEventListener('change', e => { if (e.target.closest('[data-mailme], [data-mailhour]')) saveMail(b); });
    b.notes.addEventListener('click', e => {
      if (e.target.closest('[data-allread]')) { markAll(); return; }
      const gr = e.target.closest('[data-gread]'); if (gr) { markGroup(gr.dataset.gread); return; }
      const gt = e.target.closest('[data-gtoggle]');
      if (gt) {
        const g = gt.dataset.gtoggle, sec = gt.closest('.p-notes-grp'), nowShut = !sec.classList.contains('is-shut');
        sec.classList.toggle('is-shut', nowShut); gt.setAttribute('aria-expanded', String(!nowShut));
        const ul = sec.querySelector('.p-notes-list'); if (ul) ul.hidden = nowShut;
        shutGroups = shut().filter(x => x !== g); if (nowShut) shutGroups.push(g);
        try { localStorage.setItem('pNotesShut', JSON.stringify(shutGroups)); } catch (er) {}
        return;
      }
      const a = e.target.closest('a[data-nid]'); if (!a) return;
      const n = notes.find(x => String(x.id) === a.dataset.nid);
      closeAll(false);
      if (n && !n.read_at) { e.preventDefault(); markOne(n).then(() => { location.href = a.href; }); }
    });
    // me: the page's own account button (it keeps its menu), or the shell's
    if (o.me) {
      b.meName = document.createElement('span'); b.meName.className = 'p-me-name';
      o.me.classList.add('p-me-keep'); o.me.after(b.meName);
    } else {
      const m = document.createElement('div'); m.className = 'p-me-wrap';
      m.innerHTML = '<button type="button" class="p-me" aria-haspopup="true" aria-expanded="false"><span class="p-av"></span><span class="p-me-name"></span></button>' +
        '<div class="p-menu" hidden><a href="/app/">Go to the app</a><button type="button" data-out>Sign out</button></div>';
      header.append(m);
      b.meBtn = m.querySelector('.p-me'); b.meMenu = m.querySelector('.p-menu'); b.meName = m.querySelector('.p-me-name'); b.meAv = m.querySelector('.p-av');
      b.meBtn.addEventListener('click', () => meMenu(b, b.meMenu.hidden));
      b.meMenu.querySelector('[data-out]').addEventListener('click', async () => {
        try { indexedDB.deleteDatabase('talents-crm'); } catch(e){}   // signing out forgets a Deal CRM kept unlocked on this device
        try { if (o.db) await o.db.auth.signOut(); } catch(e){}
        location.href = '/app/';
      });
    }
    bars.push(b);
    draw(b);
    backDraw();
  }
  function draw(b){
    const ok = !!me;
    b.btn.parentElement.hidden = !ok;
    if (b.help) b.help.hidden = !ok;
    if (b.qadd) b.qadd.hidden = !ok || me.role === 'client';
    if (!ok) return;
    b.menu.innerHTML = appsHtml();
    drawBell(b);
    b.btn.querySelector('.p-dot').hidden = !total();
    b.btn.setAttribute('aria-label', 'Apps' + (total() ? ', something is waiting' : ''));
    if (b.meName) b.meName.textContent = me.name || '';
    if (b.meAv) {
      if (me.photo && b.photo && b.photo.src === me.photo && b.photo.complete) b.meAv.replaceChildren(b.photo);   // already loaded: no flash of initials on a redraw
      else {
        b.meAv.textContent = me.role === 'owner' ? 'AA' : initials(me.name);
        if (me.photo) { const img = new Image(); img.alt = ''; img.onload = () => { b.photo = img; if (b.meAv.isConnected && me && me.photo === img.src) b.meAv.replaceChildren(img); }; img.src = me.photo; }   // swaps in only once it has loaded
      }
    }
    if (b.meBtn && b.meBtn.classList.contains('p-me')) {
      b.meBtn.removeAttribute('aria-label');
      if (!b.meBtn.querySelector('.p-me-sr')) { const x = document.createElement('span'); x.className = 'p-me-sr'; x.textContent = 'Your account'; x.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'; b.meBtn.append(x); }
    } else if (b.meBtn) b.meBtn.setAttribute('aria-label', 'Your account' + (me.name ? ': ' + me.name : ''));
  }
  const drawAll = () => bars.forEach(draw);
  // Round 39 (H3): load /quick-add.js once, then open its panel under the + button
  let qaLoading = null;
  function quickAdd(btn){
    if (window.QuickAdd) return window.QuickAdd.open(btn);
    if (!qaLoading) qaLoading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/quick-add.js?v=4'; s.onload = ok; s.onerror = no; document.head.append(s); });
    qaLoading.then(() => window.QuickAdd && window.QuickAdd.open(btn), () => { qaLoading = null; });
  }
  // Which help article the ? opens: the /app page in the address, or the app this page belongs to
  function helpKey(){
    const p = location.pathname;
    if (/^\/app\/?(index\.html)?$/.test(p)) {
      if (document.body.classList.contains('sheet-open')) return 'settings';
      return location.hash.slice(1).split('/')[0] || (me && me.role === 'owner' ? 'admin' : 'home');
    }
    if (p.startsWith('/app/deals')) return 'app:deals';
    if (/calculator/.test(p)) return 'app:calc';
    if (p.startsWith('/app/learn') || p.startsWith('/app/course') || p.startsWith('/app/psychology') || p.startsWith('/course')) return 'app:learn';
    if (p.startsWith('/cash')) return 'overview';
    return 'home';
  }
  function setMode(b, cur){ if (b.modes) b.modes.querySelectorAll('a').forEach(a => a.dataset.mode === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); }

  function toggle(b, open){
    if (open) closeAll();
    b.menu.hidden = !open; b.btn.setAttribute('aria-expanded', open);
    if (open) { const first = b.menu.querySelector('[aria-current="page"]') || b.menu.querySelector('a'); if (first) first.focus(); }
  }
  function meMenu(b, open){
    if (open) closeAll();
    b.meMenu.hidden = !open; b.meBtn.setAttribute('aria-expanded', open);
    if (open) b.meMenu.querySelector('a').focus();
  }
  function closeAll(focusBack){
    bars.forEach(b => {
      if (!b.menu.hidden) { b.menu.hidden = true; b.btn.setAttribute('aria-expanded', 'false'); if (focusBack) b.btn.focus(); }
      if (b.meMenu && !b.meMenu.hidden) { b.meMenu.hidden = true; b.meBtn.setAttribute('aria-expanded', 'false'); if (focusBack) b.meBtn.focus(); }
      if (b.notes && !b.notes.hidden) { b.notes.hidden = true; b.bell.setAttribute('aria-expanded', 'false'); if (focusBack) b.bell.focus(); }
    });
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(true); });
  document.addEventListener('click', e => { if (!e.target.closest('.p-apps-wrap, .p-me-wrap, .p-bell-wrap')) closeAll(false); });

  // ---------- notifications (Phase 1) ----------
  // Rows come from public.notifications under its own rules: each person sees only theirs, and can only mark them read.
  // Only the database writes them. Checked on load, every minute while the page is open, and when you come back to it.
  const ago = d => { const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
    return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : s < 172800 ? 'yesterday' : new Date(d).toLocaleDateString('en-US', { month:'short', day:'numeric' }); };
  const safeLink = l => /^\/(?![\/\\])/.test(String(l || '')) ? l : '/app/';
  async function loadNotes(){
    const t = window.PORTAL_TEST || (opts && opts.test);
    if (t) { notes = (t.notes || []).slice(); unread = notes.filter(n => !n.read_at).length; return; }
    if (!opts || !opts.db || !me) return;
    const db = opts.db;
    const [l, c] = await Promise.all([
      db.from('notifications').select('id,kind,title,body,link,created_at,read_at').order('created_at', { ascending:false }).limit(60).then(x => x, () => ({})),
      db.from('notifications').select('id', { count:'exact', head:true }).is('read_at', null).then(x => x, () => ({}))
    ]);
    if (Array.isArray(l.data)) notes = l.data;
    if (typeof c.count === 'number') unread = c.count; else unread = notes.filter(n => !n.read_at).length;
    if (!mail) { const m = await db.rpc('notify_email_pref').then(x => x, () => ({})); if (m && m.data) mail = m.data; }
  }
  // Round 17: a daily email of the alerts not opened yet (sent by the database at the hour picked, Cairo time)
  const hourName = h => (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM');
  const mailHtml = () => !mail ? '' : '<div class="p-notes-foot"><label class="p-notes-mail"><input type="checkbox" data-mailme' + (mail.daily ? ' checked' : '') + '> Email me a daily list of new alerts</label>' +
    '<label class="p-notes-hour"' + (mail.daily ? '' : ' hidden') + '>at <select data-mailhour aria-label="Email time, Cairo">' +
    Array.from({ length:24 }, (_, h) => '<option value="' + h + '"' + (+mail.hour === h ? ' selected' : '') + '>' + hourName(h) + '</option>').join('') + '</select> Cairo time</label><small data-mailmsg role="status"></small></div>';
  async function saveMail(b){
    const box = b.notes, on = box.querySelector('[data-mailme]').checked, hr = +box.querySelector('[data-mailhour]').value;
    mail = Object.assign({}, mail, { daily:on, hour:hr });
    box.querySelector('.p-notes-hour').hidden = !on;
    const msg = box.querySelector('[data-mailmsg]');
    if (window.PORTAL_TEST || (opts && opts.test) || !opts || !opts.db) return;
    const r = await opts.db.rpc('notify_email_set', { p_daily:on, p_hour:hr }).then(x => x, e => ({ error:e }));
    if (msg) msg.textContent = r.error ? 'Couldn’t save. Try again.' : on ? 'Saved. Only alerts you haven’t opened are sent, once a day.' : 'Daily email off.';
  }
  function drawBell(b, keepList){
    if (!b.bell) return;
    b.bellWrap.hidden = !me;
    const badge = b.bell.querySelector('.p-badge');
    badge.hidden = !unread; badge.textContent = unread > 9 ? '9+' : String(unread);
    b.bell.setAttribute('aria-label', unread ? 'Notifications, ' + unread + ' new' : 'Notifications');
    if (keepList && !b.notes.hidden) return;   // an open panel keeps its list (and keyboard focus); the badge still updates
    b.notes.innerHTML = '<div class="p-notes-head"><p role="heading" aria-level="2">Notifications</p>' +
      (unread ? '<button type="button" data-allread>Mark all read</button>' : '') + '</div>' +
      (notes.length ? groupsHtml() : '<p class="p-notes-empty">Nothing new. Requests, reviews and deal changes show up here.</p>') + mailHtml() +
      '<a class="p-notes-set" href="/app/#notify">Choose which alerts you get</a>';   // round 22 (N4): bell, phone or email per kind
  }
  // Round 60 (I27): the bell groups alerts by type. Each group folds, shows how many are new, and can be marked read on its own.
  // The kinds below mirror private.notify_group() in the database (the same groups as Settings › Notifications).
  const KIND_GROUP = (() => {
    const m = {};
    const put = (g, list) => list.forEach(k => { m[k] = g; });
    put('locked', ['security', 'must_read', 'system']); put('tasks', ['task']); put('mentions', ['mention']); put('messages', ['message']); put('news', ['news']);
    put('pay', ['payment', 'bonus', 'referral']); put('shifts', ['shift_request', 'shift_decided', 'swap', 'schedule', 'late', 'time_off', 'offboarding']);
    put('deals', ['deal', 'deal_stage', 'deal_comment', 'deal_shared', 'deal_stuck', 'speed_to_lead', 'daily_summary', 'pof', 'seller_upload', 'callback', 'lead', 'offer', 'stage', 'deadline']);
    put('learning', ['review_sent', 'review_done', 'access_request', 'coaching', 'qa_question', 'qa_answer', 'study_nudge', 'signup_request', 'cohort_due']);
    put('money', ['budget', 'subscription']); put('clients', ['client_followup', 'contact']); put('team', ['application', 'feedback', 'kudos']);
    put('automations', ['automation', 'weekly_summary', 'unusual']);
    return m;
  })();
  const GROUP_NAME = { locked:'Important', tasks:'Tasks', mentions:'Mentions', messages:'Messages', news:'Announcements', pay:'Pay', shifts:'Shifts and schedule', deals:'Deals',
    learning:'Learning and reviews', money:'Money', clients:'Clients', team:'Team and site', automations:'Automations and summaries', other:'Everything else' };
  const groupOf = n => KIND_GROUP[n.kind] || 'other';
  let shutGroups = null;
  const shut = () => { if (!shutGroups) { try { shutGroups = JSON.parse(localStorage.getItem('pNotesShut') || '[]'); } catch (e) { shutGroups = []; } if (!Array.isArray(shutGroups)) shutGroups = []; } return shutGroups; };
  function groupsHtml(){
    const by = {};
    notes.forEach(n => { (by[groupOf(n)] = by[groupOf(n)] || []).push(n); });
    const order = Object.keys(by).sort((a, b) => {
      const ua = by[a].filter(n => !n.read_at).length, ub = by[b].filter(n => !n.read_at).length;
      if ((ua > 0) !== (ub > 0)) return ua > 0 ? -1 : 1;
      return new Date(by[b][0].created_at) - new Date(by[a][0].created_at);
    });
    return order.map(g => {
      const list = by[g], fresh = list.filter(n => !n.read_at).length, closed = shut().includes(g) && !fresh;
      const id = 'pNotesG' + g;
      return '<section class="p-notes-grp' + (closed ? ' is-shut' : '') + '" data-g="' + esc(g) + '">' +
        '<div class="p-notes-gh"><button type="button" class="p-notes-gt" data-gtoggle="' + esc(g) + '" aria-expanded="' + (closed ? 'false' : 'true') + '" aria-controls="' + id + '">' +
          '<span class="p-notes-gn">' + esc(GROUP_NAME[g] || 'Everything else') + '</span>' + (fresh ? '<span class="p-notes-gc">' + fresh + ' new</span>' : '<span class="p-notes-gz">' + list.length + '</span>') + '</button>' +
          (fresh ? '<button type="button" class="p-notes-gr" data-gread="' + esc(g) + '">Mark read</button>' : '') + '</div>' +
        '<ul class="p-notes-list" id="' + id + '"' + (closed ? ' hidden' : '') + '>' + list.map(n => '<li><a href="' + esc(safeLink(n.link)) + '" data-nid="' + esc(n.id) + '"' + (n.read_at ? '' : ' class="is-new"') + '>' +
          '<b>' + esc(n.title) + '</b>' + (n.body ? '<span>' + esc(n.body) + '</span>' : '') + '<small>' + esc(ago(n.created_at)) + (n.read_at ? '' : ' · New') + '</small></a></li>').join('') + '</ul></section>';
    }).join('');
  }
  async function markGroup(g){
    const now = new Date().toISOString();
    notes.forEach(n => { if (!n.read_at && groupOf(n) === g) { n.read_at = now; unread = Math.max(0, unread - 1); } });
    bars.forEach(drawBell);
    if (opts && opts.db && !window.PORTAL_TEST && !opts.test) { await opts.db.rpc('notifications_read_group', { p_group:g }).then(x => x, () => ({})); refreshNotes(); }
  }
  function bellOpen(b, open){
    if (open) closeAll();
    b.notes.hidden = !open; b.bell.setAttribute('aria-expanded', open);
    if (open) { const f = b.notes.querySelector('a, button'); if (f) f.focus(); }
  }
  // Background refresh (every minute, on coming back to the tab): never redraws a list someone is looking at
  async function refreshNotes(){ await loadNotes().catch(() => {}); bars.forEach(b => drawBell(b, true)); }
  async function markOne(n){
    n.read_at = new Date().toISOString(); unread = Math.max(0, unread - 1); bars.forEach(drawBell);
    if (opts && opts.db && !window.PORTAL_TEST && !opts.test) await opts.db.from('notifications').update({ read_at:n.read_at }).eq('id', n.id).then(x => x, () => ({}));
  }
  async function markAll(){
    notes.forEach(n => { if (!n.read_at) n.read_at = new Date().toISOString(); }); unread = 0; bars.forEach(drawBell);
    if (opts && opts.db && !window.PORTAL_TEST && !opts.test) await opts.db.rpc('notifications_read_all').then(x => x, () => ({}));
  }
  function watchNotes(){
    if (notesTimer) return;
    notesTimer = setInterval(() => { if (!document.hidden) refreshNotes(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshNotes(); });
  }


  // ---------- banner announcements (Round 60, H11) ----------
  // A notice at the top of every portal page, with an end date. Amr writes them in Announcements › Banner. Shown only inside
  // the portal; nothing is emailed, texted or sent to the bell. Info and warning banners can be closed on this device.
  const BANNER_KEY = 'pBannerX';
  const bannerShut = () => { try { const a = JSON.parse(localStorage.getItem(BANNER_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  async function loadBanners(){
    if (!opts || !opts.db || !me || window.PORTAL_TEST || (opts && opts.test)) return;
    const r = await opts.db.rpc('portal_banners_now').then(x => x, () => ({}));
    const list = Array.isArray(r.data) ? r.data : [];
    const head = opts.header && opts.header.isConnected ? opts.header : document.querySelector('header.p-top, .p-top');
    if (!head) return;
    let box = document.getElementById('pBanners');
    if (!box) { box = document.createElement('div'); box.id = 'pBanners'; box.className = 'p-banners'; head.after(box); }
    const closed = bannerShut();
    const show = list.filter(b => b.tone === 'urgent' || !closed.includes(b.id));
    box.hidden = !show.length;
    box.innerHTML = show.map(b => '<div class="p-banner is-' + esc(b.tone) + '" role="' + (b.tone === 'urgent' ? 'alert' : 'status') + '"><span class="p-banner-t">' + esc(b.message) + '</span>' +
      (b.link ? '<a class="p-banner-a" href="' + esc(safeLink(b.link)) + '">Open</a>' : '') +
      (b.tone === 'urgent' ? '' : '<button type="button" class="p-banner-x" data-bx="' + esc(b.id) + '" aria-label="Close this notice">×</button>') + '</div>').join('');
  }
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-bx]'); if (!x) return;
    const id = +x.dataset.bx, list = bannerShut().filter(v => v !== id); list.push(id);
    try { localStorage.setItem(BANNER_KEY, JSON.stringify(list.slice(-40))); } catch (er) {}
    const row = x.closest('.p-banner'); if (row) row.remove();
    const box = document.getElementById('pBanners'); if (box && !box.children.length) box.hidden = true;
  });

  // ---------- error reports (Phase 0) ----------
  // Errors this page hits go to log_app_error() (Amr reads them in /app > Logs). At most 5 per page load, each once,
  // never form contents. Browser extensions' errors and cross-origin "Script error." are skipped.
  let reported = null;
  function reportErrors(db){
    if (reported || !db || !db.rpc || window.PORTAL_TEST) return;
    reported = new Set();
    const send = (message, source, line, stack) => {
      message = String(message || '').slice(0, 500);
      if (!message || message === 'Script error.' || /ResizeObserver loop/.test(message) || /^(chrome|moz|safari)-extension:/.test(source || '')) return;
      if (reported.has(message) || reported.size >= 5) return;
      reported.add(message);
      try { db.rpc('log_app_error', { p_page:location.pathname + location.hash.split('/')[0], p_message:message, p_source:String(source || '').replace(location.origin, ''),
        p_line:Number(line) || null, p_stack:String(stack || '').slice(0, 2000), p_ua:navigator.userAgent.slice(0, 300) }).then(() => {}, () => {}); } catch(e) {}
    };
    // a sign-in line for Amr's activity log, once per browser tab (the database keeps one per person every 6 hours)
    try { if (!sessionStorage.getItem('portalSignin')) { sessionStorage.setItem('portalSignin', '1'); db.rpc('log_sign_in').then(() => {}, () => {}); } } catch(e) {}
    window.addEventListener('error', e => { if (e && e.message) send(e.message, e.filename, e.lineno, e.error && e.error.stack); });
    window.addEventListener('unhandledrejection', e => { const r = e && e.reason; send(r && r.message ? r.message : String(r), '', null, r && r.stack); });
  }

  // ---------- "Report a problem or idea" (send_feedback; Amr reads it in /app > Logs > Feedback) ----------
  let fb = null;
  function openFeedback(){
    if (!opts || !opts.db) return;
    if (!fb) {
      fb = document.createElement('div'); fb.className = 'p-fb'; fb.hidden = true;
      fb.innerHTML = '<form class="p-fb-box" role="dialog" aria-modal="true" aria-labelledby="pFbH">' +
        '<p class="p-fb-h" id="pFbH" role="heading" aria-level="2">Report a problem or idea</p>' +
        '<div class="p-fb-kind"><label><input type="radio" name="pFbKind" value="problem" checked>Something’s wrong</label><label><input type="radio" name="pFbKind" value="idea">An idea</label></div>' +
        '<label class="p-fb-l">What happened, or what would help?<textarea maxlength="2000" rows="5"></textarea></label>' +
        '<p class="p-fb-msg" role="status"></p>' +
        '<div class="p-fb-acts"><button type="button" class="p-btn is-ghost" data-fb-close>Cancel</button><button type="submit" class="p-btn">Send to Amr</button></div></form>';
      document.body.append(fb);
      const say = t => { fb.querySelector('.p-fb-msg').textContent = t; };
      fb.addEventListener('click', e => { if (e.target === fb || e.target.closest('[data-fb-close]')) fb.hidden = true; });
      fb.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const text = fb.querySelector('textarea').value.trim(), kind = fb.querySelector('input[name="pFbKind"]:checked').value;
        if (text.length < 3) { say('Write a few words first.'); return; }
        const btn = fb.querySelector('button[type="submit"]'); btn.disabled = true; say('Sending…');
        let r; try { r = await opts.db.rpc('send_feedback', { p_kind:kind, p_message:text, p_page:location.pathname + location.hash.split('/')[0] }); } catch(err) { r = { error:err }; }
        btn.disabled = false;
        if (r.error) { say(/a lot for one day/.test(r.error.message || '') ? 'That’s a lot for one day. Send the rest tomorrow.' : 'Couldn’t send it. Check your connection and try again.'); return; }
        fb.querySelector('textarea').value = ''; say('Sent. Thank you!');
        setTimeout(() => { fb.hidden = true; say(''); }, 1200);
      });
    }
    closeAll(false); fb.hidden = false; fb.querySelector('textarea').focus();
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-fb]')) openFeedback(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && fb && !fb.hidden) fb.hidden = true; });

  window.PortalShell = {
    // First call: draws the bar and loads who this is. Later calls with another header (a page that rebuilds its frame) reuse the data.
    start(o){
      opts = Object.assign({}, opts || {}, o);
      if (o.page) page = o.page;
      mount(o.header, o);
      reportErrors(o.db);
      if (!loading) loading = load().then(() => loadNotes().catch(() => {})).then(() => { drawAll(); watchNotes(); loadBanners().catch(() => {}); }, () => {});
      return loading;
    },
    // The page moved to another app (/app's hash routes)
    setPage(p){ page = p || ''; drawAll(); },
    // The owner's Portal / Admin switch follows the page: 'portal' or 'admin'
    setMode(cur){ bars.forEach(b => setMode(b, cur)); },
    // A page that already counted something tells the bar (no second query): setCount('requests', 2), setCount('review', 4)
    setCount(name, n){ counts[name] = Number(n) || 0; drawAll(); },
    // Counts changed (a request was decided, a review approved)
    async refresh(){ if (!opts) return; loading = load().then(() => loadNotes().catch(() => {})).then(() => { drawAll(); loadBanners().catch(() => {}); }, () => {}); return loading; },
    // Notifications changed (for example after asking for course access)
    refreshNotes,
    get me(){ return me; },
    get db(){ return opts && opts.db; }   // Round 39: Quick add uses the page's own client
  };
})();
