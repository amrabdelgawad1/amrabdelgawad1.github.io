// Tags, linked items, comments, follow and reminders on any item (Dec 22 2026).
// ItemHub.open({ thing, id, label, href }) opens the panel. #items lists everything you marked.
// Marks are private to each person (portal_marks). Reminders show inside the portal while it is open; nothing is emailed.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const THING = { task:'Task', file:'File', deal:'Deal', page:'Page', client:'Client' };
  const okHref = h => typeof h === 'string' && /^(#|\/)[^/\s]?[^\s]{0,400}$/.test(h);
  const when = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);
  const q = p => safe(p);
  const marks = () => db().from('portal_marks');
  const link = (href, text) => okHref(href) ? '<a href="' + esc(href) + '">' + esc(text) + '</a>' : '<span>' + esc(text) + '</span>';
  const openBtn = (x, pre) => '<button type="button" class="p-btn is-ghost" data-ih-open="' + esc(JSON.stringify({ thing:x[pre + 'thing'], id:x[pre + 'id'], label:x[pre + 'label'], href:x[pre + 'href'] })) + '">Open tags and notes</button>';

  // ---------- the page you are on, as an item ----------
  function pageItem(){
    const h = location.hash || '#home';
    const t = document.querySelector('main:not([hidden]) h1');
    const label = ((t && t.textContent) || document.title || h).trim().slice(0, 200);
    return { thing:'page', id:h.slice(0, 400), label, href:h.slice(0, 400) };
  }

  // ---------- things you can link to ----------
  async function findItems(words){
    const like = '%' + words.replace(/[%_\\]/g, '') + '%', low = words.toLowerCase();
    const [tasks, deals, clients] = await Promise.all([
      q(db().from('portal_tasks').select('id,title').ilike('title', like).limit(8)),
      q(db().from('deals').select('id,kind,state,county').limit(500)),
      q(db().from('companies').select('id,name').ilike('name', like).limit(8))
    ]);
    const out = [];
    (tasks.data || []).forEach(x => out.push({ thing:'task', id:String(x.id), label:x.title, href:'#tasks/' + x.id }));
    (deals.data || []).forEach(d => {
      const label = [d.kind === 'land' ? 'Land' : d.kind === 'house' ? 'House' : 'Deal', d.county, d.state].filter(Boolean).join(' · ');
      if (label.toLowerCase().includes(low)) out.push({ thing:'deal', id:String(d.id), label, href:'/app/deals/' });
    });
    (clients.data || []).forEach(x => out.push({ thing:'client', id:String(x.id), label:x.name, href:'#clients' }));
    const seen = new Set();
    document.querySelectorAll('#drawer a.mi[href]').forEach(a => {
      if (a.hidden || (a.closest('[data-sec]') || a).hidden) return;
      const href = a.getAttribute('href'), label = a.textContent.replace(/\s+\d+$/, '').trim();
      if (!seen.has(href) && label.toLowerCase().includes(low) && okHref(href)) { seen.add(href); out.push({ thing:'page', id:href, label, href }); }
    });
    return out.slice(0, 20);
  }

  // ---------- the panel ----------
  let dlg = null, item = null, rows = [], back = [], found = [], returnFocus = null;
  function close(){
    if (!dlg) return;
    dlg.remove(); dlg = null;
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
    if ((location.hash || '') === '#items') dispatchEvent(new Event('ih-changed'));
  }
  const say = t => { const m = dlg && dlg.querySelector('#ihMsg'); if (m) m.textContent = t; };
  async function load(){
    const [mine, rev] = await Promise.all([
      q(marks().select('*').eq('thing', item.thing).eq('thing_id', item.id).order('created_at')),
      q(marks().select('*').eq('kind', 'link').eq('to_thing', item.thing).eq('to_id', item.id).order('created_at'))
    ]);
    rows = mine.data || []; back = rev.data || [];
    return !mine.error && !rev.error;
  }
  function draw(){
    if (!dlg) return;
    const tags = rows.filter(r => r.kind === 'tag'), links = rows.filter(r => r.kind === 'link'), rem = rows.filter(r => r.kind === 'reminder' && !r.done_at), follow = rows.find(r => r.kind === 'follow');
    dlg.querySelector('#ihBody').innerHTML =
      '<p class="note">' + esc(THING[item.thing] || 'Item') + (okHref(item.href) && item.href !== location.hash ? ' · ' + link(item.href, 'Go to it') : '') + '</p>' +
      (item.thing !== 'page' ? '<button type="button" class="p-btn is-ghost" data-ih="follow" aria-pressed="' + !!follow + '">' + (follow ? 'Following. Tap to stop' : 'Follow: ring my bell on new comments') + '</button>' : '') +
      '<h3>Tags</h3><div class="ih-chips">' + tags.map(t => '<span class="ih-chip">' + esc(t.tag) + '<button type="button" data-ih="del" data-id="' + t.id + '" aria-label="Remove tag ' + esc(t.tag) + '">×</button></span>').join('') + '</div>' +
      '<form class="ih-form" data-ih-form="tag"><input name="tag" required maxlength="40" placeholder="Add a tag" aria-label="Add a tag"><button class="p-btn" type="submit">Add</button></form>' +
      '<h3>Linked items</h3>' + (links.length || back.length ? '' : '<p class="note">Nothing linked yet.</p>') +
      links.map(l => '<div class="p-row"><span>' + esc(THING[l.to_thing]) + ': ' + link(l.to_href, l.to_label) + '</span><button type="button" class="p-btn is-ghost" data-ih="del" data-id="' + l.id + '">Unlink</button></div>').join('') +
      back.map(l => '<div class="p-row"><span>' + esc(THING[l.thing]) + ': ' + link(l.href, l.label) + ' <small>links here</small></span><button type="button" class="p-btn is-ghost" data-ih="del" data-id="' + l.id + '">Unlink</button></div>').join('') +
      '<form class="ih-form" data-ih-form="find"><input name="words" required maxlength="80" placeholder="Find a task, deal, client or page" aria-label="Find an item to link"><button class="p-btn" type="submit">Find</button></form><div id="ihFound"></div>' +
      '<h3>Reminders</h3>' + rem.map(r => '<div class="p-row"><span>' + esc(when(r.due_at)) + (r.note ? ': ' + esc(r.note) : '') + '</span><button type="button" class="p-btn is-ghost" data-ih="done" data-id="' + r.id + '">Done</button></div>').join('') +
      '<form class="ih-form" data-ih-form="remind"><input name="at" type="datetime-local" required aria-label="Remind me at"><input name="note" maxlength="300" placeholder="Note (optional)" aria-label="Reminder note"><button class="p-btn" type="submit">Remind me</button></form>' +
      '<p class="note">Reminders show inside the portal. No email or text is sent.</p>' +
      '<h3>Comments</h3><div id="ihThread"></div>';
    const box = dlg.querySelector('#ihThread');
    if (window.R22Comments) window.R22Comments.thread(box, item.thing, item.id);
  }
  async function open(x){
    if (!x || !x.thing || !x.id || !uid()) return;
    close();
    item = { thing:x.thing, id:String(x.id).slice(0, 400), label:String(x.label || 'Item').slice(0, 200), href:okHref(x.href) ? x.href : '' };
    returnFocus = document.activeElement;
    dlg = document.createElement('div');
    dlg.className = 'ih-back';
    dlg.innerHTML = '<div class="ih-panel" role="dialog" aria-modal="true" aria-labelledby="ihH"><div class="ih-head"><h2 id="ihH">' + esc(item.label) + '</h2><button type="button" class="p-btn is-ghost" data-ih="close">Close</button></div>' +
      '<p class="note" id="ihMsg" role="status"></p><div id="ihBody"><p class="p-loading">Loading…</p></div></div>';
    document.body.appendChild(dlg);
    dlg.querySelector('[data-ih="close"]').focus();
    dlg.addEventListener('click', onClick);
    dlg.addEventListener('submit', onSubmit);
    if (!(await load())) { if (dlg) dlg.querySelector('#ihBody').innerHTML = '<p class="p-empty">Couldn’t load. Close and try again.</p>'; return; }
    draw();
  }
  const base = () => ({ thing:item.thing, thing_id:item.id, label:item.label, href:item.href });
  async function add(row){
    const r = await q(marks().insert(Object.assign(base(), row)));
    if (r.error) { say(/duplicate/i.test(r.error.message || '') ? 'That is already there.' : 'Couldn’t save. Try again.'); return false; }
    await load(); draw(); return true;
  }
  async function onClick(e){
    if (e.target === dlg) return close();
    const b = e.target.closest('[data-ih]'); if (!b) return;
    const a = b.dataset.ih;
    if (a === 'close') return close();
    if (a === 'pick') { const f = found[+b.dataset.i]; if (f) { b.disabled = true; await add({ kind:'link', to_thing:f.thing, to_id:f.id, to_label:f.label.slice(0, 200), to_href:f.href }); } return; }
    b.disabled = true;
    if (a === 'follow') {
      const f = rows.find(r => r.kind === 'follow');
      if (!f) return add({ kind:'follow' });
      const r = await q(marks().delete().eq('id', f.id));
      if (r.error) { b.disabled = false; return say('Couldn’t save. Try again.'); }
    } else if (a === 'del') {
      const r = await q(marks().delete().eq('id', b.dataset.id));
      if (r.error) { b.disabled = false; return say('Couldn’t remove it. Try again.'); }
    } else if (a === 'done') {
      const r = await q(marks().update({ done_at:new Date().toISOString() }).eq('id', b.dataset.id));
      if (r.error) { b.disabled = false; return say('Couldn’t save. Try again.'); }
    }
    await load(); draw();
  }
  async function onSubmit(e){
    const f = e.target.closest('[data-ih-form]'); if (!f) return;   // the comment form is handled by r22-alerts.js
    e.preventDefault(); e.stopPropagation();
    const kind = f.dataset.ihForm;
    if (kind === 'tag') { const tag = f.elements.tag.value.trim(); if (tag) await add({ kind:'tag', tag }); }
    else if (kind === 'remind') {
      const at = new Date(f.elements.at.value);
      if (isNaN(at)) return say('Pick a day and time.');
      if (await add({ kind:'reminder', due_at:at.toISOString(), note:f.elements.note.value.trim() || null })) { say('Reminder saved.'); checkDue(); }
    } else {
      const out = dlg.querySelector('#ihFound'); out.innerHTML = '<p class="p-loading">Loading…</p>';
      found = (await findItems(f.elements.words.value.trim())).filter(x => !(x.thing === item.thing && x.id === item.id));
      out.innerHTML = found.length ? found.map((x, i) => '<button type="button" class="ih-pick" data-ih="pick" data-i="' + i + '"><small>' + esc(THING[x.thing]) + '</small> ' + esc(x.label) + '</button>').join('') : '<p class="note">Nothing matches.</p>';
    }
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && dlg && !e.defaultPrevented) { e.preventDefault(); close(); } });
  addEventListener('hashchange', close);

  // ---------- the #items page ----------
  V.items = { title:'Tags and reminders', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Work', 'Tags and reminders', 'Everything you tagged, linked, followed or set a reminder on. Only you see this.');
    let list = [], err = false, tag = '', hits = [];
    async function fetch(){ const r = await q(marks().select('*').order('created_at', { ascending:false }).limit(1000)); err = !!r.error; list = r.data || []; }
    function render(){
      const tags = Array.from(new Set(list.filter(r => r.kind === 'tag').map(r => r.tag))).sort();
      const items = new Map();
      list.forEach(r => { const k = r.thing + '|' + r.thing_id; if (!items.has(k)) items.set(k, { thing:r.thing, id:r.thing_id, label:r.label, href:r.href, tags:[], links:0, follow:false }); const it = items.get(k);
        if (r.kind === 'tag') it.tags.push(r.tag); else if (r.kind === 'link') it.links++; else if (r.kind === 'follow') it.follow = true; });
      const rem = list.filter(r => r.kind === 'reminder' && !r.done_at).sort((a, b) => a.due_at.localeCompare(b.due_at));
      const shown = Array.from(items.values()).filter(it => !tag || it.tags.includes(tag));
      body.innerHTML = err ? '<p class="p-card p-empty">Couldn’t load. Refresh to try again.</p>' :
        '<section class="p-card"><div class="p-card-head"><h2>Reminders</h2></div>' + (rem.length ? rem.map(r => '<div class="p-row"><span>' + link(r.href, r.label) + (r.note ? ': ' + esc(r.note) : '') + ' <span class="p-pill' + (new Date(r.due_at) < new Date() ? ' is-no' : ' is-plain') + '">' + esc(when(r.due_at)) + '</span></span><button type="button" class="p-btn is-ghost" data-it-done="' + r.id + '">Done</button></div>').join('') : '<p class="p-empty">No open reminders.</p>') + '</section>' +
        '<section class="p-card"><div class="p-card-head"><h2>Your items</h2></div>' + (tags.length ? '<div class="ih-chips"><button type="button" class="ih-chip" data-it-tag="" aria-pressed="' + !tag + '">All</button>' + tags.map(t => '<button type="button" class="ih-chip" data-it-tag="' + esc(t) + '" aria-pressed="' + (tag === t) + '">' + esc(t) + '</button>').join('') + '</div>' : '') +
        (shown.length ? shown.map(it => '<div class="p-row ih-row"><span>' + esc(THING[it.thing]) + ': ' + link(it.href, it.label) + ' ' + it.tags.map(t => '<span class="p-pill is-plain">' + esc(t) + '</span>').join(' ') + (it.follow ? ' <span class="p-pill">Following</span>' : '') + '</span>' + openBtn(it, '') + '</div>').join('') : '<p class="p-empty">Nothing yet. Open any page and press the round button at the bottom.</p>') + '</section>' +
        '<section class="p-card"><div class="p-card-head"><h2>Add to any item</h2></div><form class="ih-form" data-it-find><input name="words" required maxlength="80" placeholder="Find a task, deal, client or page" aria-label="Find an item"><button class="p-btn" type="submit">Find</button></form><div data-it-hits></div></section>';
    }
    body.addEventListener('click', async e => {
      const t = e.target.closest('[data-it-tag]'); if (t) { tag = t.dataset.itTag; return render(); }
      const h = e.target.closest('[data-it-hit]'); if (h) return open(hits[+h.dataset.itHit]);
      const d = e.target.closest('[data-it-done]'); if (!d) return;
      d.disabled = true;
      const r = await q(marks().update({ done_at:new Date().toISOString() }).eq('id', d.dataset.itDone));
      if (r.error) { d.disabled = false; return; }
      await fetch(); render(); checkDue();
    });
    body.addEventListener('submit', async e => {
      const f = e.target.closest('[data-it-find]'); if (!f) return;
      e.preventDefault();
      hits = await findItems(f.elements.words.value.trim());
      body.querySelector('[data-it-hits]').innerHTML = hits.length ? hits.map((x, i) => '<button type="button" class="ih-pick" data-it-hit="' + i + '"><small>' + esc(THING[x.thing]) + '</small> ' + esc(x.label) + '</button>').join('') : '<p class="note">Nothing matches.</p>';
    });
    const again = async () => { if (!body.isConnected) return removeEventListener('ih-changed', again); await fetch(); render(); };
    addEventListener('ih-changed', again);
    await fetch(); if (ok()) render();
  } };

  // ---------- buttons on tasks and files, and the round button on every page ----------
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-ih-open]');
    if (o) { e.preventDefault(); try { open(JSON.parse(o.dataset.ihOpen)); } catch(err){} return; }
    const fab = e.target.closest('[data-ih-fab]');
    const menu = $('ihMenu');
    if (fab && menu) { menu.hidden = !menu.hidden; fab.setAttribute('aria-expanded', String(!menu.hidden)); return; }
    const m = e.target.closest('[data-ih-menu]');
    if (menu && !menu.hidden) menu.hidden = true;
    if (!m) return;
    const it = pageItem();
    if (m.dataset.ihMenu === 'atlas') { if (window.HomeNav && window.HomeNav.askAtlas) window.HomeNav.askAtlas('About the page "' + it.label + '": '); }
    else open(it);
  });
  function decorate(){
    document.querySelectorAll('.wk-task[data-tid]:not([data-ih]), .r22-card[data-tid]:not([data-ih])').forEach(el => {
      el.dataset.ih = '1';
      const b = el.querySelector('.r22-tt b'); if (!b) return;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'ih-mini'; x.textContent = '#'; x.title = 'Tags, links and reminders';
      x.setAttribute('aria-label', 'Tags, links and reminders for ' + b.textContent);
      x.dataset.ihOpen = JSON.stringify({ thing:'task', id:el.dataset.tid, label:b.textContent, href:'#tasks/' + el.dataset.tid });
      el.appendChild(x);
    });
    document.querySelectorAll('[data-r22fnote]:not([data-ih])').forEach(el => {
      el.dataset.ih = '1';
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'p-btn is-ghost'; x.textContent = 'Tags';
      x.dataset.ihOpen = JSON.stringify({ thing:'file', id:'files|' + el.dataset.r22fnote, label:el.dataset.r22ftitle || el.dataset.r22fnote, href:'#files' });
      el.after(x);
    });
  }
  function fab(){
    if ($('ihFab') || !uid()) return;
    const w = document.createElement('div');
    w.id = 'ihFab'; w.className = 'ih-fab';
    w.innerHTML = '<div id="ihMenu" class="ih-menu" hidden>' + (isOwner() ? '<button type="button" data-ih-menu="atlas">Ask Atlas about this page</button>' : '') +
      '<button type="button" data-ih-menu="marks">Tags, links and reminders</button><a href="#items">All my marks</a></div>' +
      '<button type="button" class="ih-fab-btn" data-ih-fab aria-expanded="false" aria-label="' + (isOwner() ? 'Ask Atlas, tags and reminders' : 'Tags and reminders') + '">' + (isOwner() ? 'Ask' : '#') + '</button>';
    document.body.appendChild(w);
  }

  // ---------- due reminders, while the portal is open ----------
  async function checkDue(){
    if (!uid()) return;
    const r = await q(marks().select('id,label,href,note,due_at').eq('kind', 'reminder').is('done_at', null).lte('due_at', new Date().toISOString()).order('due_at').limit(5));
    let bar = $('ihDue');
    const list = r.data || [];
    document.body.classList.toggle('ih-has-due', !!list.length);
    if (!list.length) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'ihDue'; bar.className = 'ih-due'; bar.setAttribute('role', 'status'); document.body.appendChild(bar);
      bar.addEventListener('click', async e => {
        const d = e.target.closest('[data-due]'); if (!d) return;
        if (d.dataset.due === 'later') { document.body.classList.remove('ih-has-due'); return bar.remove(); }
        d.disabled = true;
        const x = await q(marks().update({ done_at:new Date().toISOString() }).eq('id', d.dataset.due));
        if (x.error) { d.disabled = false; return; }
        checkDue();
      });
    }
    const x = list[0];
    bar.innerHTML = '<span>Reminder: ' + link(x.href, x.label) + (x.note ? ', ' + esc(x.note) : '') + (list.length > 1 ? ' <a href="#items">and ' + (list.length - 1) + ' more</a>' : '') + '</span>' +
      '<button type="button" class="p-btn" data-due="' + x.id + '">Done</button><button type="button" class="p-btn is-ghost" data-due="later">Later</button>';
  }
  let pending = 0;
  new MutationObserver(() => { if (pending) return; pending = setTimeout(() => { pending = 0; decorate(); }, 200); }).observe(document.body, { childList:true, subtree:true });
  const start = setInterval(() => { if (!uid() || !db()) return; clearInterval(start); fab(); decorate(); checkDue(); setInterval(checkDue, 5 * 60e3); }, 700);
  setTimeout(() => clearInterval(start), 60000);

  window.ItemHub = { open };
})();
