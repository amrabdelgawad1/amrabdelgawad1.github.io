// Lane 6 batch 13 (Dec 23 2026). Database: team_challenge, team_challenge_board().
//   #challenges   team challenges with a shared target, and leaderboard seasons with a prize. Amr sets them; the team reads them.
// A card on #leaderboard links here when something is running.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty, failed, bar, widths } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const n0 = v => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString('en-US');
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const METRICS = [['appointments', 'Appointments'], ['dials', 'Dials'], ['conversations', 'Conversations'], ['offers', 'Offers'], ['hours', 'Hours']];
  const metric = k => (METRICS.find(m => m[0] === k) || METRICS[0])[1];
  const state = c => c.starts_on > nyToday() ? 'soon' : c.ends_on < nyToday() ? 'over' : 'now';

  function block(c, board){
    const s = state(c), total = board.reduce((a, r) => a + Number(r.value || 0), 0), top = Math.max(1, ...board.map(r => Number(r.value || 0)));
    const me = (PX.T().user || {}).id;
    const goal = c.kind === 'challenge' && c.target ? '<div class="p-row l6-bar"><span>Team total</span>' + bar(Math.min(total, c.target), c.target) + '<b>' + n0(total) + ' / ' + n0(c.target) + (total >= c.target ? ' ✓' : '') + '</b></div>' : '';
    const winners = c.kind === 'season' && s === 'over' && board.length && Number(board[0].value) > 0 ? '<p><b>Winner:</b> ' + board.filter(r => Number(r.value) === Number(board[0].value)).map(r => esc(r.name)).join(', ') + '</p>' : '';
    return card(c.title, '<span class="p-pill ' + (s === 'now' ? 'is-ok' : 'is-plain') + '">' + (s === 'now' ? 'Running' : s === 'soon' ? 'Coming' : 'Ended') + '</span>',
      '<p><span>' + metric(c.metric) + '</span> · ' + esc(day(c.starts_on) + ' – ' + day(c.ends_on)) + (c.prize ? '<br><span>Prize:</span> <b>' + esc(c.prize) + '</b>' : '') + '</p>' + winners + goal +
      (s === 'soon' ? '' : board.length ? board.map((r, i) => '<div class="p-row l6-bar"><span>' + (i + 1) + '. ' + (r.user_id === me ? '<b>' + esc(r.name) + '</b>' : esc(r.name)) + '</span>' + bar(Number(r.value), top) + '<b>' + n0(r.value) + '</b></div>').join('') : empty('No shifts in these dates yet.')) +
      (isOwner() ? '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-l6-del="' + c.id + '">Delete</button></div>' : ''));
  }

  const form = () => {
    const field = (label, inner) => '<label class="l6-when"><span>' + label + '</span>' + inner + '</label>';
    return card('New challenge or season', '', '<form class="l6-form" data-l6-challenge>' +
      field('Type', '<select name="kind"><option value="challenge">Team challenge</option><option value="season">Leaderboard season</option></select>') +
      field('Name', '<input name="title" maxlength="120" required>') +
      field('What counts', '<select name="metric">' + METRICS.map(m => '<option value="' + m[0] + '">' + m[1] + '</option>').join('') + '</select>') +
      field('Starts', '<input name="starts_on" type="date" required value="' + nyToday() + '">') + field('Ends', '<input name="ends_on" type="date" required>') +
      field('Team target, optional', '<input name="target" type="number" min="1" step="1">') + field('Prize, optional', '<input name="prize" maxlength="300">') +
      '<button class="p-btn" type="submit">Add</button></form><p class="p-hint">The whole team sees it, with each rep’s total. A target only applies to a team challenge.</p>');
  };

  async function load(){
    const r = await q(db().from('team_challenge').select('*').order('ends_on', { ascending:false }).limit(30));
    if (r.error) return r;
    const list = r.data || [];
    const boards = await Promise.all(list.map(c => state(c) === 'soon' ? { data:[] } : q(db().rpc('team_challenge_board', { p_id:c.id }))));
    return { list, boards:boards.map(b => b.data || []) };
  }

  V.challenges = { title:'Challenges and seasons', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Numbers', 'Challenges and seasons', 'Team targets and leaderboard seasons, with prizes.');
    let msg = '';
    async function draw(){
      const d = await load();
      if (!ok()) return;
      if (d.error) { body.innerHTML = failed(d.error); return; }
      body.innerHTML = '<p class="p-hint" role="status" data-l6-msg>' + esc(msg) + '</p>' + (d.list.length ? d.list.map((c, i) => block(c, d.boards[i])).join('') : empty('No challenges yet.')) + (isOwner() ? form() : '');
      widths(body);
    }
    await draw();
    const say = t => { const m = body.querySelector('[data-l6-msg]'); if (m) m.textContent = ar(t); };
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target.elements, row = { kind:f.kind.value, title:f.title.value.trim(), metric:f.metric.value, starts_on:f.starts_on.value, ends_on:f.ends_on.value,
        target:f.kind.value === 'challenge' && f.target.value ? Number(f.target.value) : null, prize:f.prize.value.trim() || null };
      if (!row.title || !row.starts_on || !row.ends_on) return say('Fill in the form first.');
      if (row.ends_on < row.starts_on) return say('The end date is before the start date.');
      const x = await q(db().from('team_challenge').insert(row));
      if (x.error) return say('Couldn’t save it. Try again.');
      msg = ar('Saved.'); draw();
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-del]'); if (!b || !window.confirm(ar('Delete this entry?'))) return;
      const x = await q(db().from('team_challenge').delete().eq('id', b.dataset.l6Del));
      if (x.error) return say('Couldn’t delete it.');
      msg = ''; draw();
    });
  } };

  // ---------- a pointer on the leaderboard ----------
  let busy = false;
  async function place(){
    if (busy || location.hash !== '#leaderboard') return;
    const view = document.querySelector('#pView:not([hidden]) #pViewBody'); if (!view || view.querySelector('.p-loading, .px-loading')) return;
    const wrap = view.querySelector('.p-wrap');
    if (!wrap || !wrap.children.length || wrap.querySelector('.l6-season')) return;
    busy = true;
    const box = document.createElement('div'); box.className = 'l6-season'; wrap.appendChild(box);
    const r = await q(db().from('team_challenge').select('title,starts_on,ends_on,prize').order('ends_on').limit(30));
    busy = false;
    const running = (r.data || []).filter(c => state(c) === 'now');
    box.innerHTML = card('Challenges and seasons', '<a href="#challenges">Open</a>', running.length ? running.map(c => '<p><b>' + esc(c.title) + '</b> · <span>Ends</span> ' + esc(day(c.ends_on)) + '</p>').join('') : empty('Nothing is running now.'));
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 600); }).observe(document.body, { childList:true, subtree:true });
})();
