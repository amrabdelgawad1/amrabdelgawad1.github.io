// Lane 6 batch 1 (Dec 22 2026), Home and navigation: #activity (what changed since you last opened, and where to jump back),
// #undo (your last 10 changes), #shared (items shared with a person or a role), first-time page tips and empty-page tips.
// Nothing here emails or texts anyone. A share gives a link and a note only; it opens no data the person could not already see.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, fmtTime, card, empty, failed, say } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const q = p => safe(p);
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch(e){ return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
  const okHref = h => typeof h === 'string' && /^(#|\/)([^/\s]\S{0,400})?$/.test(h);
  const when = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);
  const route = () => (location.hash || '').slice(1).split('/')[0] || (isOwner() ? 'admin' : 'home');
  const line = (label, href, side, extra) => '<div class="p-row l6-row"><span class="l6-grow">' + (extra || '') + (okHref(href) ? '<a href="' + esc(href) + '">' + esc(label) + '</a>' : '<span>' + esc(label) + '</span>') + '</span><span class="l6-side">' + esc(side || '') + '</span></div>';
  const kind = t => '<span class="p-pill is-plain">' + esc(t) + '</span> ';

  // ---------- when you last opened the portal ----------
  // A new visit starts after 30 minutes away; "since" is when the visit before it ended.
  function touch(){
    const s = get('l6-open', {}), now = Date.now();
    if (!s.cur) { set('l6-open', { prev:0, cur:now }); return; }
    set('l6-open', now - s.cur > 30 * 60000 ? { prev:s.cur, cur:now } : { prev:s.prev, cur:now });
  }
  touch(); setInterval(touch, 60000); addEventListener('pagehide', touch);
  // The last file you opened on the Files page, kept on this device
  document.addEventListener('click', e => {
    if (route() !== 'files') return;
    const a = e.target.closest('#pViewBody a, #pViewBody button'); if (!a) return;
    const box = a.closest('.r22-card, li, tr, .p-row, article'); if (!box) return;
    const name = box.querySelector('b, h3, a');
    if (name && name.textContent.trim()) set('l6-file', { label:name.textContent.trim().slice(0, 160), at:Date.now() });
  }, true);

  const dealName = d => [d.kind === 'land' ? 'Land' : d.kind === 'house' ? 'House' : 'Deal', d.county, d.state].filter(Boolean).join(' · ');
  async function jumpBack(){
    const [lesson, ev] = await Promise.all([
      q(db().from('learn_last_place').select('title,sub,href,updated_at').eq('user_id', uid()).order('updated_at', { ascending:false }).limit(1)),
      q(db().from('deal_events').select('deal_id,at').eq('by', uid()).order('at', { ascending:false }).limit(1))
    ]);
    const out = [];
    const le = (lesson.data || [])[0];
    if (le && okHref(le.href)) out.push(line(le.title || le.sub || 'Lesson', le.href, when(le.updated_at), kind('Last lesson')));
    const e = (ev.data || [])[0];
    if (e) {
      const d = await q(db().from('deals').select('kind,county,state').eq('id', e.deal_id).maybeSingle());
      if (d.data) out.push(line(dealName(d.data), '/app/deals/', when(e.at), kind('Last deal you changed')));
    }
    const file = get('l6-file', null);
    if (file) out.push(line(file.label, '#files', when(file.at), kind('Last file')));
    get('nx-places', []).filter(p => p && okHref(p.href) && !/^#(activity|undo|shared)/.test(p.href)).slice(0, 6)
      .forEach(p => out.push(line(p.label, p.href, when(p.at), kind('Page'))));
    return out;
  }

  // ---------- #activity ----------
  V.activity = { title:'Since last time', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Home', 'Since last time', 'What changed since you last opened the portal, and where you left off.');
    const state = get('l6-open', {});
    let span = 'last';
    const sinceOf = () => span === 'week' ? Date.now() - 7 * 864e5 : span === 'day' ? new Date().setHours(0, 0, 0, 0) : (state.prev || Date.now() - 864e5);
    async function draw(){
      const since = new Date(sinceOf()).toISOString();
      const [n, t, ev, sh, jump] = await Promise.all([
        q(db().from('notifications').select('title,body,link,created_at').eq('user_id', uid()).gt('created_at', since).order('created_at', { ascending:false }).limit(50)),
        q(db().from('portal_tasks').select('id,title,created_at,done_at').or('created_at.gt.' + since + ',done_at.gt.' + since).order('created_at', { ascending:false }).limit(50)),
        q(db().from('deal_events').select('deal_id,at,kind,to_value').gt('at', since).order('at', { ascending:false }).limit(30)),
        q(db().from('portal_shares').select('label,href,created_at,from_user').gt('created_at', since).order('created_at', { ascending:false }).limit(30)),
        jumpBack()
      ]);
      const ids = Array.from(new Set((ev.data || []).map(x => x.deal_id)));
      const deals = ids.length ? await q(db().from('deals').select('id,kind,county,state').in('id', ids)) : { data:[] };
      if (!ok()) return;
      const names = new Map((deals.data || []).map(d => [d.id, dealName(d)]));
      const list = [];
      (n.data || []).forEach(x => list.push({ at:x.created_at, k:'Alert', label:x.title, href:x.link }));
      (t.data || []).forEach(x => {
        if (x.done_at && x.done_at > since) list.push({ at:x.done_at, k:'Task done', label:x.title, href:'#tasks/' + x.id });
        else if (x.created_at > since) list.push({ at:x.created_at, k:'New task', label:x.title, href:'#tasks/' + x.id });
      });
      (ev.data || []).forEach(x => list.push({ at:x.at, k:'Deal', label:(names.get(x.deal_id) || 'Deal') + (x.to_value ? ': ' + x.to_value : ''), href:'/app/deals/' }));
      (sh.data || []).filter(x => x.from_user !== uid()).forEach(x => list.push({ at:x.created_at, k:'Shared', label:x.label, href:x.href }));
      list.sort((a, b) => String(b.at).localeCompare(String(a.at)));
      const bad = n.error && t.error;
      body.innerHTML =
        '<div class="l6-tabs" role="group" aria-label="Time range">' + [['last', 'Since last time'], ['day', 'Today'], ['week', 'Last 7 days']].map(([k, l]) => '<button type="button" class="p-btn' + (span === k ? '' : ' is-ghost') + '" aria-pressed="' + (span === k) + '" data-l6-span="' + k + '">' + l + '</button>').join('') + '</div>' +
        card('What changed', '<span>from ' + esc(when(since)) + '</span>', bad ? empty('Couldn’t load. Refresh to try again.') : list.length ? list.map(x => line(x.label, x.href, when(x.at), kind(x.k))).join('') : empty('Nothing new.')) +
        card('Pick up where you left off', '', jump.length ? jump.join('') : empty('Pages you open will show here.'));
    }
    body.addEventListener('click', e => { const b = e.target.closest('[data-l6-span]'); if (b) { span = b.dataset.l6Span; draw(); } });
    await draw();
  } };

  // ---------- #undo ----------
  const WHAT = { me_goals:'Goal', me_goal_steps:'Goal step', me_habits:'Habit', me_habit_log:'Habit tick', me_day_blocks:'Day plan block', me_study_blocks:'Study block', me_reading:'Reading list',
    me_contacts:'Contact', me_gym_sessions:'Gym session', me_gym_sets:'Gym set', me_work_log:'Work log', me_plan:'Quarterly plan', portal_tasks:'Task', portal_promises:'Promise', portal_marks:'Tag or reminder' };
  const DID = { INSERT:'Added', UPDATE:'Changed', DELETE:'Deleted' };
  const nameOf = r => { const x = r.new_row || r.old_row || {}; return String(x.title || x.name || x.caption || x.text || x.what || x.topic || x.label || x.exercise || x.day || '').slice(0, 120); };
  function actions(rows){
    const by = new Map();
    rows.forEach(r => { if (!by.has(r.tx)) by.set(r.tx, []); by.get(r.tx).push(r); });
    return Array.from(by.values()).map(list => { list.sort((a, b) => a.id - b.id); const main = list[0];
      return { tx:main.tx, at:main.at, what:WHAT[main.tbl] || 'Item', did:DID[main.op], name:nameOf(main), more:list.length - 1, undone:list.every(r => r.undone_at) }; });
  }
  V.undo = { title:'Undo history', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Home', 'Undo history', 'Your last 10 changes to tasks, promises, tags and the Me pages. Cash and deals are not included.');
    let list = [], note = '';
    async function load(){
      const r = await q(db().from('portal_undo').select('*').order('id', { ascending:false }).limit(200));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      list = actions(r.data || []).slice(0, 10); draw();
    }
    function draw(){
      body.innerHTML = '<p class="note" role="status">' + esc(note) + '</p>' + card('Last 10 changes', '',
        list.length ? list.map((a, i) => '<div class="p-row l6-row"><span class="l6-grow">' + kind(a.did) + '<b>' + esc(a.what) + '</b> <span>' + esc(a.name) + '</span>' + (a.more ? ' <small>+ ' + a.more + '</small>' : '') + '<br><small>' + esc(when(a.at)) + '</small></span>' +
          (a.undone ? '<span class="p-pill is-plain">Undone</span>' : '<button type="button" class="p-btn is-ghost" data-l6-undo="' + i + '">Undo</button>') + '</div>').join('') : empty('No changes yet. They show up here as you work.'));
    }
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-undo]'); if (!b) return;
      const a = list[+b.dataset.l6Undo]; if (!a) return;
      b.disabled = true;
      const r = await q(db().rpc('portal_undo_apply', { p_tx:a.tx }));
      note = !r.error ? 'Undone.' : /changed since/i.test(r.error.message || '') ? 'That item was changed again afterwards. Undo the newer change first.' : 'Couldn’t undo it. Nothing was changed.';
      await load();
    });
    await load();
  } };

  // ---------- sharing ----------
  const ROLE = { all:'Everyone on the team', manager:'Managers', agent:'Reps' };
  function currentItem(){
    const h = location.hash || '#home';
    const t = document.querySelector('main:not([hidden]) h1');
    return { thing:'page', thing_id:h.slice(0, 400), label:((t && t.textContent) || document.title || h).trim().slice(0, 200), href:h.slice(0, 400) };
  }
  async function findItems(words){
    const like = '%' + words.replace(/[%_\\]/g, '') + '%';
    const [tasks, clients] = await Promise.all([
      q(db().from('portal_tasks').select('id,title').ilike('title', like).limit(6)),
      q(db().from('companies').select('id,name').ilike('name', like).limit(6))
    ]);
    const out = [];
    (tasks.data || []).forEach(x => out.push({ thing:'task', thing_id:String(x.id), label:String(x.title).slice(0, 200), href:'#tasks/' + x.id }));
    (clients.data || []).forEach(x => out.push({ thing:'client', thing_id:String(x.id), label:String(x.name).slice(0, 200), href:'#clients' }));
    const low = words.toLowerCase(), seen = new Set();
    document.querySelectorAll('#drawer a.mi[href]').forEach(a => {
      const href = a.getAttribute('href'), label = a.textContent.replace(/\s+\d+$/, '').trim();
      if (!seen.has(href) && okHref(href) && label.toLowerCase().includes(low)) { seen.add(href); out.push({ thing:'page', thing_id:href, label, href }); }
    });
    return out.slice(0, 12);
  }
  let toShare = null;
  V.shared = { title:'Shared items', sec:'everyone', async open(el, ok){
    const own = isOwner();
    const body = PX.page(el, 'Work', 'Shared items', own ? 'Send a person or a role a link to any item, with a note. It shows on their Shared items page. No email or text is sent.' : 'Links that were shared with you.');
    let list = [], people = [], hits = [], note = '';
    async function load(){
      const [s, p] = await Promise.all([q(db().from('portal_shares').select('*').order('created_at', { ascending:false }).limit(200)), own ? q(db().rpc('mention_people')) : { data:[] }]);
      if (!ok()) return;
      if (s.error) { body.innerHTML = failed(s.error); return; }
      list = s.data || []; people = (p.data || []).filter(x => x.user_id && x.user_id !== uid()); draw();
    }
    const whoOf = s => s.to_role ? ROLE[s.to_role] : ((people.find(p => p.user_id === s.to_user) || {}).name || 'One person');
    function draw(){
      const pick = !own ? '' : card('Share an item', '',
        '<form class="l6-form" data-l6-find><input name="words" maxlength="80" required placeholder="Find a task, client or page" aria-label="Find an item to share"><button class="p-btn" type="submit">Find</button></form>' +
        '<div>' + hits.map((h, i) => '<button type="button" class="p-btn is-ghost l6-hit" data-l6-hit="' + i + '">' + esc(h.label) + '</button>').join('') + '</div>' +
        (toShare ? '<form class="l6-form" data-l6-share><p class="l6-full"><b>' + esc(toShare.label) + '</b></p>' +
          '<select name="to" aria-label="Share with">' + Object.keys(ROLE).map(k => '<option value="role:' + k + '">' + esc(ROLE[k]) + '</option>').join('') + people.map(p => '<option value="user:' + esc(p.user_id) + '">' + esc(p.name) + '</option>').join('') + '</select>' +
          '<input name="note" maxlength="300" placeholder="Note (optional)" aria-label="Note"><button class="p-btn" type="submit">Share</button></form>' : ''));
      body.innerHTML = '<p class="note" role="status">' + esc(note) + '</p>' + pick + card(own ? 'What you shared' : 'Shared with you', '',
        list.length ? list.map(s => '<div class="p-row l6-row"><span class="l6-grow">' + (okHref(s.href) ? '<a href="' + esc(s.href) + '">' + esc(s.label) + '</a>' : '<span>' + esc(s.label) + '</span>') +
          (s.note ? '<br><span>' + esc(s.note) + '</span>' : '') + '<br><small>' + (own ? '<span>' + esc(whoOf(s)) + '</span> · ' : '') + esc(when(s.created_at)) + '</small></span>' +
          (own ? '<button type="button" class="p-btn is-ghost" data-l6-unshare="' + s.id + '">Stop sharing</button>' : '') + '</div>').join('') : empty('Nothing shared yet.'));
    }
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      if (f.matches('[data-l6-find]')) { hits = await findItems(f.elements.words.value.trim()); note = hits.length ? '' : 'Nothing matches.'; return draw(); }
      if (!toShare) return;
      const [type, val] = f.elements.to.value.split(':');
      const r = await q(db().from('portal_shares').insert(Object.assign({}, toShare, { to_role:type === 'role' ? val : null, to_user:type === 'user' ? val : null, note:f.elements.note.value.trim() || null })));
      note = r.error ? 'Couldn’t save. Try again.' : 'Shared.';
      if (!r.error) { toShare = null; hits = []; }
      await load();
    });
    body.addEventListener('click', async e => {
      const h = e.target.closest('[data-l6-hit]'); if (h) { toShare = hits[+h.dataset.l6Hit]; return draw(); }
      const x = e.target.closest('[data-l6-unshare]'); if (!x) return;
      x.disabled = true;
      const r = await q(db().from('portal_shares').delete().eq('id', x.dataset.l6Unshare));
      if (r.error) { x.disabled = false; return; }
      note = ''; await load();
    });
    await load();
  } };
  // "Share" in the round button's menu (item-hub.js): shares the page you are on
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-l6-sharepage]')) return;
    toShare = currentItem(); const m = $('ihMenu'); if (m) m.hidden = true;
    if (route() === 'shared') window.PortalHome.open('shared'); else location.hash = '#shared';
  });
  function addShareButton(){
    const menu = $('ihMenu');
    if (!menu || !isOwner() || menu.querySelector('[data-l6-sharepage]')) return;
    const b = document.createElement('button'); b.type = 'button'; b.dataset.l6Sharepage = '1'; b.textContent = 'Share with the team';
    menu.appendChild(b);
  }

  // ---------- first-time tips, one page at a time ----------
  const TIPS = {
    activity:['This page lists what changed since your last visit.', 'Switch to Today or Last 7 days with the buttons at the top.'],
    undo:['Every save on tasks, promises, tags and the Me pages is listed here.', 'Press Undo to take one back. If the item changed again, undo the newer change first.'],
    shared:['Find an item, pick a person or a role, and press Share.', 'Sharing sends a link only. It does not open private data.'],
    life:['One screen for routine, goals, money and health.', 'Tap a box to open the page behind it.'],
    year:['Each square is a day. Darker means more habits kept.', 'Pick one habit to see its own streak.'],
    vision:['Add a picture for each big goal.', 'Pictures are shrunk on your device and only you can see them.'],
    quarters:['Start with a goal for the quarter.', 'Break it into month steps, then week steps.'],
    items:['Everything you tagged, linked or set a reminder on is here.'],
    notifications:['All your alerts are here, with filters and history.'],
    tasks:['Open a task to add steps, time and templates.'],
    messages:['Messages take files, voice notes, reactions and polls.']
  };
  function tipCard(page){
    const seen = get('l6-tips', {});
    if (!TIPS[page] || seen[page]) return null;
    const box = document.createElement('section'); box.className = 'l6-tip'; box.classList.add('p-card'); box.dataset.l6Tip = page;
    let i = 0;
    const draw = () => { box.innerHTML = '<p class="l6-tipk">New here</p><p>' + esc(TIPS[page][i]) + '</p><button type="button" class="p-btn">' + (i < TIPS[page].length - 1 ? 'Next' : 'Got it') + '</button>'; };
    box.addEventListener('click', e => {
      if (!e.target.closest('button')) return;
      if (i < TIPS[page].length - 1) { i++; return draw(); }
      const s = get('l6-tips', {}); s[page] = 1; set('l6-tips', s); box.remove();
    });
    draw(); return box;
  }

  // ---------- empty pages: a tip and a one-click sample ----------
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone:'Africa/Cairo' });
  const EMPTY = {
    goals:{ table:'me_goals', tip:'A goal works best with small steps under it.', row:() => ({ title:'Sample: save for a new laptop' }) },
    routine:{ table:'me_habits', tip:'Add the few habits you want to tick every day.', row:() => ({ name:'Sample: walk 20 minutes', days:[0, 1, 2, 3, 4, 5, 6] }) },
    reading:{ table:'me_reading', tip:'Keep books and articles here with your notes.', row:() => ({ title:'Sample: a book to try' }) },
    contacts:{ table:'me_contacts', tip:'Note who you met and the next step, so no one is forgotten.', row:() => ({ name:'Sample: Jane Doe', next_step:'Say hello', next_due:today() }) },
    worklog:{ table:'me_work_log', tip:'Jot tasks through the shift and get your report drafts.', row:() => ({ day:today(), text:'Sample: called two vendors' }) },
    dayplan:{ table:'me_day_blocks', tip:'Block your day in Cairo time and see New York beside it.', row:() => ({ day:today(), starts:'16:00', ends:'17:00', title:'Sample: calling block', kind:'calls' }) },
    tasks:{ table:'portal_tasks', tip:'Tasks can repeat, have steps and wait for each other.', row:() => ({ title:'Sample: try a task', assigned_to:uid(), created_by:uid() }) }
  };
  const reopen = () => { if (window.PortalHome) window.PortalHome.open(route()); };
  async function emptyCard(page){
    const c = EMPTY[page]; if (!c || !isOwner()) return null;
    const ids = (get('l6-samples', {})[c.table] || []);
    const r = await q(db().from(c.table).select('id').limit(ids.length + 1));
    if (r.error) return null;
    const rows = r.data || [], mine = rows.filter(x => ids.includes(x.id));
    if (rows.length && !mine.length) return null;
    const box = document.createElement('section'); box.className = 'l6-tip'; box.classList.add('p-card');
    box.innerHTML = '<p>' + esc(rows.length ? 'You are looking at a sample. Remove it when you are done.' : c.tip) + '</p><button type="button" class="p-btn' + (rows.length ? ' is-ghost' : '') + '">' + (rows.length ? 'Remove the sample' : 'Add a sample') + '</button>';
    box.querySelector('button').addEventListener('click', async e => {
      e.target.disabled = true;
      const all = get('l6-samples', {});
      if (rows.length) {
        const x = await q(db().from(c.table).delete().in('id', ids));
        if (x.error) { e.target.disabled = false; return; }
        delete all[c.table];
      } else {
        const x = await q(db().from(c.table).insert(c.row()).select('id').single());
        if (x.error || !x.data) { e.target.disabled = false; return; }
        all[c.table] = [x.data.id];
      }
      set('l6-samples', all); reopen();
    });
    return box;
  }

  // Put the cards under the page heading once the page has drawn
  let timer = 0, busy = false;
  async function decorate(){
    addShareButton();
    if (busy || !uid() || !location.hash) return;
    const page = route();
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap'); if (!wrap || wrap.dataset.l6 === page) return;
    const hero = wrap.querySelector('.p-hero, .p-page-head, h1'); if (!hero || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true; wrap.dataset.l6 = page;
    try {
      const at = hero.closest('.p-wrap > *') || hero;
      const e = await emptyCard(page), t = tipCard(page);
      if (wrap.isConnected && route() === page) { if (e) at.after(e); if (t) at.after(t); }
    } finally { busy = false; }
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(decorate, 500); };
  new MutationObserver(later).observe(document.body, { childList:true, subtree:true });
  addEventListener('hashchange', later);
})();
