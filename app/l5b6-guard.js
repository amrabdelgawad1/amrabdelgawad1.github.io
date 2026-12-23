// Lane 5 batch 6, runs for everyone signed in: idle sign-out per role (#sessionrules), pages still "only me" (#flags),
// page load timing for the slow page report (#slowpages), and the app version under the menu.
// Database: session_rules, feature_flags, page_timings. Idle sign-out and hidden pages happen in this browser only;
// the database rules stay the real protection for data.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc } = PX;
  const db = () => T().db;
  const SEEN = 'l5.seen', KEEP_PAGES = ['home', 'admin', 'account', 'flags', 'twostep', 'sessionrules'];
  const S = window.PortalGuard = { idle:0, hidden:[], uid:null };
  const roleKey = () => T().role === 'owner' ? 'owner' : ((T().me && T().me.role) || 'agent');
  const pageNow = () => location.hash.slice(1).split('/')[0] || (T().role === 'owner' ? 'admin' : 'home');

  // ---------- idle sign-out ----------
  const read = () => { try { return JSON.parse(localStorage.getItem(SEEN) || 'null'); } catch(e) { return null; } };
  let wrote = 0, warn = null;
  function seen(force){
    const now = Date.now();
    if (!S.uid || !S.ready || (!force && now - wrote < 5000)) return;
    wrote = now;
    try { localStorage.setItem(SEEN, JSON.stringify({ u:S.uid, t:now })); } catch(e) {}
  }
  function lastActive(){
    const x = read(), signedAt = Date.parse((T().user || {}).last_sign_in_at || '') || 0;
    return Math.max(x && x.u === S.uid ? x.t : 0, signedAt);
  }
  // Someone on the clock, or playing a lesson or a recording, is not idle
  function busy(){
    try { const c = T().clockState && T().clockState(); if (c && c.live) return true; } catch(e) {}
    return [...document.querySelectorAll('video,audio')].some(m => !m.paused && !m.ended);
  }
  function hideWarn(){ if (warn) { warn.remove(); warn = null; } }
  function showWarn(left){
    if (!warn) {
      warn = document.createElement('div'); warn.className = 'l5-idle'; warn.setAttribute('role', 'alertdialog'); warn.setAttribute('aria-label', 'Signing out soon');
      warn.innerHTML = '<span>Signing out soon because this device has been quiet.</span><button type="button" class="p-btn">Stay signed in</button><b aria-hidden="true"></b>';
      warn.querySelector('button').addEventListener('click', () => { seen(true); hideWarn(); });
      document.body.appendChild(warn);
    }
    warn.querySelector('b').textContent = Math.max(0, Math.ceil(left / 1000)) + 's';
  }
  let leaving = false;
  function check(){
    if (!S.idle || !S.uid || !S.ready || leaving || !T().user) return hideWarn();
    if (busy()) { seen(); return hideWarn(); }
    const last = lastActive();
    if (!last) return seen(true);
    const left = last + S.idle * 60000 - Date.now();
    if (left > 60000) return hideWarn();
    if (left > 0) return showWarn(left);
    leaving = true; hideWarn();
    try { localStorage.removeItem(SEEN); } catch(e) {}
    signOutHere().then(() => { leaving = false; }, () => { leaving = false; });
  }
  // This device only (the menu's Sign out ends every device). Same local clean-up as app.js signOut().
  async function signOutHere(){
    try { Object.keys(localStorage).forEach(k => { if (k.indexOf('lh-tools:') === 0 || k.indexOf('lh-psy-sync:') === 0) localStorage.removeItem(k); }); } catch(e) {}
    try { indexedDB.deleteDatabase('talents-crm'); indexedDB.deleteDatabase('talents-offline'); } catch(e) {}
    await safe(db().auth.signOut({ scope:'local' }));
    document.dispatchEvent(new Event('talents-signed-out'));
    location.reload();
  }
  ['pointerdown', 'keydown', 'mousemove', 'touchstart', 'wheel', 'scroll'].forEach(ev => document.addEventListener(ev, () => {
    // once the limit has passed, waking the screen does not restart it
    if (!warn && S.idle && lastActive() + S.idle * 60000 <= Date.now()) return check();
    if (!warn) seen();
  }, { passive:true, capture:true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });

  // ---------- pages only Amr sees for now ----------
  function paintHidden(){
    let st = document.getElementById('l5Hidden');
    if (!st) { st = document.createElement('style'); st.id = 'l5Hidden'; document.head.appendChild(st); }
    st.textContent = S.hidden.length ? S.hidden.map(p => 'a[href="#' + p + '"],a[href^="#' + p + '/"]').join(',') + '{display:none !important}' : '';
  }
  function gate(){
    const p = pageNow();
    if (!S.hidden.includes(p)) return;
    location.replace('#home');
    if (T().toast) T().toast('That page is not open yet.');
  }
  S.apply = list => {
    S.hidden = T().role === 'owner' ? [] : list.filter(p => /^[a-z0-9-]+$/.test(p) && !KEEP_PAGES.includes(p));
    paintHidden(); gate();
  };

  // ---------- how long pages take ----------
  const timed = new Set();
  let sawLogin = false;
  function time(from){
    const page = pageNow();
    if (timed.has(page) || document.hidden || !/^[a-z0-9-]{1,40}$/.test(page)) return;
    const start = from === undefined ? performance.now() : from;
    const tick = () => {
      if (pageNow() !== page || document.hidden) return;
      const waiting = [...document.querySelectorAll('#vApp .p-loading')].some(e => e.offsetParent);
      const ms = Math.round(performance.now() - start);
      if (waiting && ms < 30000) return setTimeout(tick, 100);
      if (!T().user || timed.has(page)) return;
      timed.add(page);
      safe(db().from('page_timings').insert({ page, ms:Math.min(ms, 120000), phone:window.innerWidth < 700 }));
    };
    setTimeout(tick, 150);
  }

  // ---------- version under the menu ----------
  async function version(){
    const box = document.querySelector('#drawer .bottom');
    if (!box || box.querySelector('.l5-ver')) return;
    try {
      const txt = await (await fetch('/app/sw.js')).text(), v = (txt.match(/VERSION = '([^']+)'/) || [])[1];
      if (v && !box.querySelector('.l5-ver')) box.insertAdjacentHTML('beforeend', '<p class="l5-ver" translate="no">' + esc(v) + '</p>');
    } catch(e) {}
  }

  // ---------- start once someone is signed in ----------
  async function load(){
    const [r, f] = await Promise.all([safe(db().from('session_rules').select('role,idle_minutes')), safe(db().from('feature_flags').select('page'))]);
    const rule = (r.data || []).find(x => x.role === roleKey());
    S.idle = rule && rule.idle_minutes >= 5 ? rule.idle_minutes : 0;
    S.apply((f.data || []).map(x => x.page));
    S.ready = true;
    check();
  }
  S.reload = load;
  function watch(){
    const id = T().role && T().user ? T().user.id : null;
    if (id === S.uid) return check();
    S.uid = id; S.idle = 0; S.ready = false; hideWarn();
    if (!id) { const l = document.getElementById('vLogin'); if (l && !l.hidden) sawLogin = true; return; }
    load(); version();
    // time the first page from the start of the visit, unless a sign-in form sat in between
    time(!sawLogin && performance.now() < 15000 ? 0 : undefined);
  }
  window.addEventListener('hashchange', () => { if (!S.uid) return; gate(); time(); });
  document.addEventListener('talents-signed-in', () => setTimeout(watch, 0));
  setInterval(watch, 1000);
})();
