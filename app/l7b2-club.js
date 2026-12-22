// Lane 7 batch 2: Study club (#studyclub/<tab>).
//   me        XP, level and title, streak with freeze days, certificates, what others can see
//   challenge one practice question a day from a course you can open
//   games     term match and 60 second speed round
//   board     weekly leaderboard for your group, only people who opt in
//   partners  study buddies with a shared streak, and mentors (graduates) for new learners
(function(){
  'use strict';
  const PX = window.PX;
  if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, table, tr, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const LT = window.LT1 || { COURSES:{} };
  const COURSES = LT.COURSES;
  const cname = id => (COURSES[id] || {}).short || id;
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const shortDay = s => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone:'UTC', month:'short', day:'numeric' });
  const stamp = s => new Date(s).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const LEVELS = [[0, 'Rookie'], [300, 'Caller'], [900, 'Lead Finder'], [2000, 'Closer'], [4000, 'Deal Maker'], [7500, 'Mentor']];
  function level(xp){
    let i = 0; LEVELS.forEach((l, n) => { if (xp >= l[0]) i = n; });
    const next = LEVELS[i + 1];
    return { n:i + 1, title:LEVELS[i][1], next, pct:next ? Math.round((xp - LEVELS[i][0]) / (next[0] - LEVELS[i][0]) * 100) : 100 };
  }
  function streak(days, today){
    const set = new Set(days); let n = 0, d = set.has(today) ? today : addDays(today, -1);
    while (set.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }

  const TABS = [['me', 'My level'], ['challenge', 'Daily challenge'], ['games', 'Term games'], ['board', 'Group leaderboard'], ['partners', 'Buddies and mentors']];
  const PAGES = {};
  let timer = null;

  V.studyclub = { title:'Study club', sec:'hub', async open(el, ok){
    clearInterval(timer);
    const want = location.hash.split('/')[1], cur = TABS.some(t => t[0] === want) ? want : 'me';
    const body = page(el, 'Learning', 'Study club', 'Earn XP, keep your streak and study with others.');
    const nav = document.createElement('nav');
    nav.className = 'l7-tabs'; nav.setAttribute('aria-label', 'Study club');
    nav.innerHTML = TABS.map(t => '<a href="#studyclub/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('');
    body.before(nav);
    try {
      const s = await safe(db().rpc('learn_club_state'));
      if (!ok()) return;
      if (s.error) { body.innerHTML = failed(s.error); return; }
      await PAGES[cur](body, ok, s.data || {});
    } catch(e) { console.warn('studyclub', e); if (ok()) body.innerHTML = failed(e); }
  } };
  const reload = () => { const el = document.querySelector('.l7-tabs'); if (el && location.hash.startsWith('#studyclub')) V.studyclub.open(el.closest('.p-wrap').parentElement, () => location.hash.startsWith('#studyclub')); };

  const widths = body => body.querySelectorAll('.l7-bar i[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });

  async function openCourses(){
    const ids = Object.keys(COURSES).filter(id => COURSES[id].player);
    if (isOwner()) return ids;
    const r = await Promise.all(ids.map(id => safe(db().rpc('l7_course_access', { p_course:id }))));
    return ids.filter((_, i) => r[i].data === true);
  }

  // ---------- my level (profile) ----------
  PAGES.me = async (body, ok, S) => {
    const [p, diff] = await Promise.all([safe(db().from('learn_prefs').select('*').eq('user_id', uid()).maybeSingle()),
      isOwner() ? safe(db().from('learn_difficulty').select('course,lesson,title,level').limit(2000)) : Promise.resolve({ data:[] })]);
    if (!ok()) return;
    const P = p.data || {}, xp = +S.xp || 0, L = level(xp), days = S.days || [], today = S.today, yest = addDays(today, -1);
    const used = (S.freezes || []).filter(d => d.slice(0, 7) === today.slice(0, 7)).length;
    const canFreeze = d => !days.includes(d) && used < 2;
    const certs = S.certs || [], paths = S.paths || [];
    const hard = {};
    (diff.data || []).forEach(r => { const k = r.course + '|' + r.lesson, h = hard[k] = hard[k] || { course:r.course, title:r.title || r.lesson, sum:0, n:0 }; h.sum += r.level; h.n++; });
    const hardest = Object.values(hard).map(h => ({ ...h, avg:h.sum / h.n })).sort((a, b) => b.avg - a.avg || b.n - a.n).slice(0, 15);
    body.innerHTML =
      card('Level ' + L.n + ': ' + L.title, esc(xp + ' XP'), '<div class="l7-bar"><i data-w="' + L.pct + '"></i></div><p class="p-empty">' + esc(L.next ? (L.next[0] - xp) + ' XP to reach ' + L.next[1] : 'Top level reached.') + '</p>' +
        '<p class="p-empty">100 XP for each module passed, 1 for each study minute, 15 for a daily drill, 20 for a roleplay call, up to 20 a day from the challenge and games.</p>') +
      card('Streak', esc(plural(streak(days, today), 'day')), '<p class="p-empty">A freeze day keeps your streak when you miss a day. You get 2 each month; ' + (2 - used) + ' left.</p><div class="px-tools">' +
        (canFreeze(yest) ? btn('Freeze yesterday', 'data-freeze="' + yest + '"', true) : '') + (canFreeze(today) ? btn('Freeze today', 'data-freeze="' + today + '"', true) : '') + '</div><p class="p-empty" role="status" id="l7FMsg"></p>' +
        ((S.freezes || []).length ? '<p class="p-empty">Frozen: ' + esc((S.freezes || []).slice(-6).map(shortDay).join(', ')) + '</p>' : '')) +
      card('Badges and certificates', esc(plural(+S.passed || 0, 'module') + ' passed'), (certs.length || paths.length
        ? certs.map(c => '<div class="p-row"><span><b>' + esc(cname(c.course)) + '</b><br><small>' + esc(c.code) + '</small></span><a class="p-btn is-ghost" href="/cert/?c=' + encodeURIComponent(c.code) + '">Open and share</a></div>').join('') +
          paths.map(c => '<div class="p-row"><span><b>' + esc(c.title) + '</b><br><small>' + esc(c.code) + '</small></span><a class="p-btn is-ghost" href="/cert/?c=' + encodeURIComponent(c.code) + '">Open and share</a></div>').join('')
        : empty('No certificates yet.')) + '<p><a href="#studytools/badges">See all your badges</a></p>') +
      card('What others can see', '', '<form class="px-form" id="l7Pref"><label class="l7-check"><input type="checkbox" name="board_optin"' + (P.board_optin ? ' checked' : '') + '> <span>Show my first name and XP on my group leaderboard</span></label>' +
        '<label class="l7-check"><input type="checkbox" name="buddy_open"' + (P.buddy_open ? ' checked' : '') + '> <span>I am open to a study buddy</span></label>' +
        (S.graduate ? '<label class="l7-check"><input type="checkbox" name="mentor_open"' + (P.mentor_open ? ' checked' : '') + '> <span>I am open to mentor a new learner</span></label>' : '') +
        '<label class="sc-f px-wide">A line about you (optional)<input type="text" name="about" maxlength="160" value="' + esc(P.about || '') + '"></label><button class="p-btn" type="submit">Save</button><p class="p-empty" role="status"></p></form>') +
      (isOwner() ? card('Hardest lessons', 'only you see this', hardest.length ? table(['Lesson', 'Course', 'Difficulty', 'Ratings'], hardest.map(h => tr([esc(h.title), esc(cname(h.course)), esc(h.avg.toFixed(1) + ' of 3'), String(h.n)]))) : empty('No difficulty ratings yet.')) : '');
    widths(body);
    body.onclick = async e => {
      const f = e.target.closest('[data-freeze]'); if (!f) return;
      f.disabled = true;
      const r = await safe(db().rpc('learn_freeze', { p_day:f.dataset.freeze }));
      if (r.error) { f.disabled = false; body.querySelector('#l7FMsg').textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      reload();
    };
    body.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, msg = f.querySelector('[role=status]'), on = n => !!(f.elements[n] && f.elements[n].checked);
      msg.textContent = 'Saving…';
      const r = await safe(db().from('learn_prefs').upsert({ user_id:uid(), board_optin:on('board_optin'), buddy_open:on('buddy_open'), mentor_open:on('mentor_open'), about:f.elements.about.value.trim() || null, updated_at:new Date().toISOString() }));
      msg.textContent = r.error ? errText(r, 'Couldn’t save. Try again.') : 'Saved.';
    };
  };

  // ---------- daily challenge ----------
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  PAGES.challenge = async (body, ok, S) => {
    const open = await openCourses(); if (!ok()) return;
    if (!open.length) { body.innerHTML = card('Daily challenge', '', empty('No courses are open to you yet.')); return; }
    const done = (S.play || []).find(x => x.kind === 'challenge' && x.day === S.today);
    const seed = hash(S.today + uid());
    let q = null, course = null;
    for (let i = 0; i < open.length && !q; i++) {
      course = open[(seed + i) % open.length];
      const C = await LT.content(course), list = [];
      Object.values((C && C.modules) || {}).forEach(m => (m.parts || []).forEach((p, n) => (p.q || []).forEach(x => list.push({ x, m, n }))));
      if (list.length) q = list[(seed >>> 3) % list.length];
    }
    if (!ok()) return;
    if (!q) { body.innerHTML = card('Daily challenge', '', empty('No practice questions yet.')); return; }
    const plain = h => esc(String(h || '').replace(/<[^>]+>/g, ' '));
    let shown = !!done;
    const draw = result => {
      body.innerHTML = card('Today’s question', esc(cname(course) + ' · Module ' + q.m.n), '<p class="l7-big" dir="auto">' + plain(q.x.q) + '</p>' +
        (shown ? '<p dir="auto"><b>A good answer:</b> ' + plain(q.x.a) + '</p>' + (q.x.why ? '<p class="p-empty" dir="auto">' + plain(q.x.why) + '</p>' : '') : '<p class="p-empty">Say your answer out loud or write it down, then check.</p>') +
        '<div class="px-tools">' + (done || result != null ? '<span class="p-empty">Done for today. A new question comes tomorrow.</span>' : shown ? btn('I got it', 'data-ch="1"') + btn('I missed it', 'data-ch="0"', true) : btn('Show the answer', 'data-show')) +
        '<a href="' + esc(COURSES[course].href + '#/' + q.m.id + '/' + (q.n + 1)) + '">Open the lesson</a></div><p class="p-empty" role="status" id="l7CMsg"></p>');
    };
    body.onclick = async e => {
      if (e.target.closest('[data-show]')) { shown = true; return draw(); }
      const c = e.target.closest('[data-ch]'); if (!c) return;
      c.disabled = true;
      const r = await safe(db().rpc('learn_play_save', { p_kind:'challenge', p_score:+c.dataset.ch }));
      if (r.error) { c.disabled = false; body.querySelector('#l7CMsg').textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      draw(+c.dataset.ch);
    };
    draw();
  };

  // ---------- term games ----------
  PAGES.games = async (body, ok, S) => {
    const open = await openCourses(); if (!ok()) return;
    if (!open.length) { body.innerHTML = card('Term games', '', empty('No courses are open to you yet.')); return; }
    const best = (kind, pick) => { const l = (S.play || []).filter(x => x.kind === kind).map(x => x.score); return l.length ? pick(...l) : null; };
    const bm = best('match', Math.min), bs = best('speed', Math.max);
    body.innerHTML = '<label class="sc-f">Course<select id="l7GC">' + open.map(c => '<option value="' + c + '">' + esc(COURSES[c].name) + '</option>').join('') + '</select></label>' +
      '<div class="px-tools">' + btn('Match the terms', 'data-game="match"') + btn('60 second speed round', 'data-game="speed"', true) + '</div>' +
      '<p class="p-empty">' + esc([bm != null ? 'Best match: ' + bm + ' seconds' : '', bs != null ? 'Best speed round: ' + bs + ' right' : ''].filter(Boolean).join(' · ')) + '</p><div id="l7Game" aria-live="polite"></div>';
    let G = null;
    const box = body.querySelector('#l7Game');
    async function terms(id){
      const C = await LT.content(id), seen = new Set(), out = [];
      Object.values((C && C.modules) || {}).forEach(m => (m.parts || []).forEach(p => (p.terms || []).forEach(([t, d]) => { if (t && d && !seen.has(t)) { seen.add(t); out.push({ t:String(t), d:String(d) }); } })));
      return out;
    }
    const save = async (kind, score) => { const r = await safe(db().rpc('learn_play_save', { p_kind:kind, p_score:score })); return r.error ? errText(r, 'Couldn’t save. Try again.') : 'Saved.'; };
    async function start(kind){
      clearInterval(timer);
      box.innerHTML = PX.loading;
      const all = await terms(body.querySelector('#l7GC').value); if (!ok()) return;
      if (all.length < 6) { box.innerHTML = empty('This course does not have enough terms for a game yet.'); return; }
      if (kind === 'match') {
        const set = shuffled(all).slice(0, 6);
        G = { kind, set, defs:shuffled(set), pick:null, got:new Set(), t0:Date.now() };
        drawMatch();
      } else {
        G = { kind, all, score:0, end:Date.now() + 60000 };
        nextSpeed();
        timer = setInterval(() => {
          if (!box.isConnected) return clearInterval(timer);
          const left = Math.max(0, Math.ceil((G.end - Date.now()) / 1000)), c = box.querySelector('#l7Left');
          if (c) c.textContent = left + ' s';
          if (left <= 0) { clearInterval(timer); finishSpeed(); }
        }, 250);
      }
    }
    function drawMatch(msg){
      box.innerHTML = card('Match the terms', esc(G.got.size + ' of 6'), '<p class="p-empty">Tap a term, then tap its meaning.</p><div class="l7-match"><div>' +
        G.set.map((x, i) => '<button type="button" class="l7-tile' + (G.pick === i ? ' is-pick' : '') + '" data-t="' + i + '"' + (G.got.has(x.t) ? ' disabled' : '') + '>' + esc(x.t) + '</button>').join('') + '</div><div>' +
        G.defs.map((x, i) => '<button type="button" class="l7-tile" data-d="' + i + '"' + (G.got.has(x.t) ? ' disabled' : '') + '>' + esc(x.d) + '</button>').join('') + '</div></div><p class="p-empty" role="status">' + esc(msg || '') + '</p>');
    }
    function nextSpeed(){
      const four = shuffled(G.all).slice(0, 4), right = four[Math.floor(Math.random() * 4)];
      G.q = { right, four };
      box.innerHTML = card('Speed round', '<span id="l7Left">' + Math.max(0, Math.ceil((G.end - Date.now()) / 1000)) + ' s</span>', '<p class="l7-big" dir="auto">' + esc(right.t) + '</p><div class="l7-answers">' +
        four.map((x, i) => '<button type="button" class="l7-tile" data-a="' + i + '">' + esc(x.d) + '</button>').join('') + '</div><p class="p-empty">' + esc(G.score + ' right') + '</p>');
    }
    async function finishSpeed(){
      const n = G.score; G = null;
      box.innerHTML = card('Time is up', '', '<p class="l7-big">' + esc(n + ' right') + '</p><p class="p-empty" role="status" id="l7GMsg">Saving…</p>');
      const m = await save('speed', Math.min(n, 100)), at = box.querySelector('#l7GMsg'); if (at) at.textContent = m;
    }
    body.onclick = async e => {
      const g = e.target.closest('[data-game]'); if (g) return start(g.dataset.game);
      if (!G) return;
      const a = e.target.closest('[data-a]'), t = e.target.closest('[data-t]'), d = e.target.closest('[data-d]');
      if (a && G.kind === 'speed') { if (G.q.four[+a.dataset.a] === G.q.right) G.score++; return nextSpeed(); }
      if (t) { G.pick = +t.dataset.t; return drawMatch(); }
      if (d && G.pick != null) {
        const ok2 = G.set[G.pick] === G.defs[+d.dataset.d];
        if (ok2) G.got.add(G.set[G.pick].t);
        G.pick = null;
        if (G.got.size < 6) return drawMatch(ok2 ? 'Right.' : 'Not that one. Try again.');
        const secs = Math.max(1, Math.round((Date.now() - G.t0) / 1000)); G = null;
        box.innerHTML = card('All matched', '', '<p class="l7-big">' + esc(secs + ' seconds') + '</p><p class="p-empty" role="status" id="l7GMsg">Saving…</p>');
        const m = await save('match', Math.min(secs, 3600)), at = box.querySelector('#l7GMsg'); if (at) at.textContent = m;
      }
    };
  };

  // ---------- group leaderboard ----------
  PAGES.board = async (body, ok, S) => {
    const groups = S.cohorts || [];
    if (!groups.length) { body.innerHTML = card('Group leaderboard', '', empty('You are not in a study group yet. Amr adds learners to groups.')); return; }
    const show = async id => {
      const r = await safe(db().rpc('learn_cohort_board', { p_cohort:id })); if (!ok()) return;
      const rows = (r.data || []).slice().sort((a, b) => b.week - a.week || b.xp - a.xp);
      body.querySelector('#l7BB').innerHTML = r.error ? failed(r.error) : card('Last 7 days', '', rows.length ? table(['Place', 'Name', 'XP this week', 'Level'], rows.map((x, i) => tr([String(i + 1), '<b>' + esc(x.name) + '</b>' + (x.me ? ' ' + pill('You', 'ok') : ''), String(x.week), esc(level(x.xp).title)])))
        : empty('Nobody in this group has joined the leaderboard yet.')) + '<p class="p-empty">Only people who switch it on appear here. <a href="#studyclub/me">Change my choice</a></p>';
    };
    body.innerHTML = '<label class="sc-f">Group<select id="l7BG">' + groups.map(g => '<option value="' + esc(g.id) + '">' + esc(g.name) + '</option>').join('') + '</select></label><div id="l7BB">' + PX.loading + '</div>';
    body.onchange = e => { if (e.target.id === 'l7BG') show(e.target.value); };
    await show(groups[0].id);
  };

  // ---------- buddies and mentors ----------
  PAGES.partners = async (body, ok, S) => {
    const pairs = S.pairs || [], people = S.people || [], today = S.today;
    const mine = pairs.filter(p => p.me_in), other = p => p.mine ? p.to : p.from;
    const taken = new Set(mine.map(p => p.kind + '|' + (p.mine ? p.to_id : p.from_id)));
    const person = (x, kind) => '<div class="p-row"><span><b>' + esc(x.name) + '</b>' + (x.about ? '<br><small dir="auto">' + esc(x.about) + '</small>' : '') + '</span>' +
      (taken.has(kind + '|' + x.id) ? pill('Asked or paired', 'plain') : btn(kind === 'buddy' ? 'Ask to be buddies' : 'Ask to mentor me', 'data-ask="' + esc(x.id) + '" data-kind="' + kind + '"', true)) + '</div>';
    const pairCard = p => {
      const head = p.kind === 'buddy' ? 'Study buddy: ' + other(p) : p.mine ? 'My mentor: ' + p.to : 'I mentor: ' + p.from;
      if (p.status === 'asked') return card(head, pill('Waiting', 'plain'), '<div class="px-tools">' + (p.mine ? btn('Take it back', 'data-end="' + p.id + '"', true) : btn('Say yes', 'data-yes="' + p.id + '"') + btn('Say no', 'data-end="' + p.id + '"', true)) + '</div>');
      return card(head, esc(plural(streak(p.shared || [], today), 'day') + ' shared streak'), (p.notes || []).map(n => '<div class="l7-post"><small>' + esc(n.by + ' · ' + stamp(n.at)) + '</small><p class="px-pre" dir="auto">' + esc(n.body) + '</p></div>').join('') +
        '<form class="px-form" data-note="' + p.id + '"><label class="sc-f px-wide">Note<textarea name="body" rows="2" maxlength="500" required></textarea></label><button class="p-btn" type="submit">Send note</button><p class="p-empty" role="status"></p></form>' +
        '<div class="px-tools">' + btn('End this pairing', 'data-end="' + p.id + '" data-confirm="1"', true) + '</div>');
    };
    const buddies = people.filter(x => x.buddy), mentors = people.filter(x => x.mentor);
    body.innerHTML = '<p class="p-empty">Others see your first name only. Amr can read notes between partners. <a href="#studyclub/me">Choose what you are open to</a></p>' +
      mine.map(pairCard).join('') +
      card('Looking for a buddy', '', buddies.length ? buddies.map(x => person(x, 'buddy')).join('') : empty('Nobody is looking right now.')) +
      card('Mentors', 'graduates', mentors.length ? mentors.map(x => person(x, 'mentor')).join('') : empty('No mentors are open right now.')) +
      (isOwner() ? card('All pairs', 'only you see this', pairs.filter(p => !p.me_in).length ? pairs.filter(p => !p.me_in).map(p => '<div class="p-row"><span><b>' + esc(p.from + ' and ' + p.to) + '</b><br><small>' + esc((p.kind === 'buddy' ? 'Study buddy' : 'Mentor') + (p.status === 'asked' ? ' · waiting' : '')) + '</small>' +
        (p.notes || []).slice(-3).map(n => '<br><small dir="auto">' + esc(n.by + ': ' + n.body) + '</small>').join('') + '</span>' + btn('End this pairing', 'data-end="' + p.id + '" data-confirm="1"', true) + '</div>').join('') : empty('No pairs yet.')) : '');
    const act = async (name, args, el) => {
      el.disabled = true;
      const r = await safe(db().rpc(name, args));
      if (r.error) { el.disabled = false; el.textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      reload();
    };
    body.onclick = e => {
      const t = e.target.closest('[data-ask],[data-yes],[data-end]'); if (!t) return;
      if (t.dataset.ask) return act('learn_pair_ask', { p_user:t.dataset.ask, p_kind:t.dataset.kind }, t);
      if (t.dataset.yes) return act('learn_pair_answer', { p_id:+t.dataset.yes, p_action:'yes' }, t);
      if (t.dataset.confirm && !t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'Tap again to end'; return; }
      return act('learn_pair_answer', { p_id:+t.dataset.end, p_action:'end' }, t);
    };
    body.onsubmit = async e => {
      const f = e.target.closest('[data-note]'); if (!f) return;
      e.preventDefault();
      const b = f.querySelector('button'), msg = f.querySelector('[role=status]'); b.disabled = true;
      const r = await safe(db().rpc('learn_pair_note', { p_id:+f.dataset.note, p_body:f.elements.body.value }));
      if (r.error) { b.disabled = false; msg.textContent = errText(r, 'Couldn’t send it. Try again.'); return; }
      reload();
    };
  };
})();
