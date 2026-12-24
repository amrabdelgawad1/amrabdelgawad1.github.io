// Lane 3 batch 14: #goalwizard (team) sets this month's goal in three steps; #meetinglibrary (team and Amr) finds any
// saved huddle recording or transcript (the huddles page only shows the latest 12). No new tables.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const METRIC = { dials:'Dials', conversations:'Conversations', offers:'Offers', appointments:'Appointments', hours:'Hours worked' };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const monthName = m => new Intl.DateTimeFormat('en-US', { timeZone:'UTC', month:'long', year:'numeric' }).format(new Date(m + '-15T12:00:00Z'));
  const day = d => new Intl.DateTimeFormat('en-US', { timeZone:'UTC', weekday:'short', month:'short', day:'numeric', year:'numeric' }).format(new Date(d + 'T12:00:00Z'));
  const shift = (m, n) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo - 1 + n, 15)).toISOString().slice(0, 7); };
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';

  // ---------- goal wizard ----------
  V.goalwizard = { title:'Set this month’s goal', sec:'member', async open(el, ok){
    const body = PX.page(el, 'You', 'Set this month’s goal', 'Three short steps: look back, pick one thing, choose a number.');
    const now = today(), month = +now.slice(8) >= 25 ? shift(now.slice(0, 7), 1) : now.slice(0, 7), last = shift(month, -1), me = T().user.id;
    const res = await Promise.all([safe(db().rpc('rep_goals_month', { p_month:last + '-01' })), safe(db().rpc('rep_goals_month', { p_month:month + '-01' })),
      safe(db().from('shifts').select('dials,conversations,offers,appointments,work_seconds').eq('user_id', me).gte('shift_date', last + '-01').lt('shift_date', shift(last, 1) + '-01').limit(1000))]);
    if (!ok()) return;
    const bad = res.find(r => r.error); if (bad) { body.innerHTML = failed(bad.error); return; }
    const [before, mine, shifts] = res.map(r => r.data || []);
    const sum = k => shifts.reduce((t, s) => t + (+s[k] || 0), 0);
    const did = { dials:sum('dials'), conversations:sum('conversations'), offers:sum('offers'), appointments:sum('appointments'), hours:Math.round(sum('work_seconds') / 360) / 10 };
    let step = 1, metric = 'appointments', target = 0;
    const goals = list => list.map(g => '<div class="l3w-item"><b dir="auto">' + esc(g.title) + '</b><br><small>' + esc(Number(g.progress) || 0) + ' / ' + esc(Number(g.target)) + '</small> ' + (g.agreed ? pill('Agreed', 'ok') : pill('Waiting to be agreed', 'plain')) + '</div>').join('');
    const suggestions = () => { const d = did[metric]; return d > 0 ? [...new Set([Math.ceil(d), Math.ceil(d * 1.1), Math.ceil(d * 1.2)])] : []; };
    function draw(){
      const head = card(monthName(month), '', mine.length ? '<p class="p-hint">Already set for this month:</p>' + goals(mine) : '<p class="p-hint">No goal set for this month yet.</p>');
      let part = '';
      if (step === 1) part = card('Step 1 of 3: look back', monthName(last), '<ul class="l3w-list">' + Object.entries(METRIC).map(([k, v]) => '<li><span>' + esc(v) + '</span><b>' + did[k] + '</b></li>').join('') + '</ul>' +
        (before.length ? '<p class="p-hint">Last month’s goals:</p>' + goals(before) : '') + btn('Next', 'data-go="2"'));
      if (step === 2) part = card('Step 2 of 3: pick one thing', '', '<div class="l3w-picks">' + Object.entries(METRIC).map(([k, v]) => btn(v, 'data-pick="' + k + '"', k !== metric)).join('') + '</div>' + btn('Back', 'data-go="1"', true) + ' ' + btn('Next', 'data-go="3"'));
      if (step === 3) part = card('Step 3 of 3: choose a number', METRIC[metric], '<p><span>Last month:</span> <b>' + did[metric] + '</b></p><div class="l3w-picks">' + suggestions().map(n => btn(String(n), 'data-num="' + n + '"', n !== target)).join('') + '</div>' +
        '<form class="px-form" novalidate>' + f('Target', '<input type="number" name="target" min="1" step="any" value="' + (target || '') + '">') +
        f('In your words (optional)', '<input type="text" name="title" maxlength="160" dir="auto">', 'px-wide') +
        '<div class="px-tools px-wide">' + btn('Back', 'data-go="2"', true) + '<button class="p-btn" type="submit">Save my goal</button></div><p class="p-empty px-wide" data-msg role="status"></p></form>');
      body.innerHTML = head + part;
      const fm = body.querySelector('form'); if (!fm) return;
      fm.addEventListener('submit', async e => {
        e.preventDefault();
        const say = t => { fm.querySelector('[data-msg]').textContent = t; }, n = +fm.elements.target.value, b = fm.querySelector('[type=submit]');
        if (!(n > 0 && n <= 1000000)) return say('Choose a number above zero.');
        b.disabled = true; say('Saving…');
        const x = await safe(db().from('rep_goals').insert({ month:month + '-01', metric, target:n, title:(fm.elements.title.value.trim() || METRIC[metric] + ': ' + n).slice(0, 160) }));
        if (x.error) { b.disabled = false; return say(errText(x, 'Couldn’t save. Try again.')); }
        if (ok()) V.goalwizard.open(el, ok);
      });
    }
    body.onclick = e => {
      const b = e.target.closest('button[data-go],button[data-pick],button[data-num]'); if (!b) return;
      if (b.dataset.go) step = +b.dataset.go; else if (b.dataset.pick) { metric = b.dataset.pick; target = 0; } else target = +b.dataset.num;
      draw();
    };
    draw();
  }};

  // ---------- meeting recordings library ----------
  V.meetinglibrary = { title:'Meeting library', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Team', 'Meeting library', 'Every saved huddle recording and transcript. Search for a word or pick a month.');
    const r = await safe(db().from('portal_huddle_media').select('day,file_path,transcript').order('day', { ascending:false }).limit(1000));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const rows = r.data || [];
    const months = [...new Set(rows.map(x => x.day.slice(0, 7)))];
    body.innerHTML = card('Find', '', '<div class="px-form">' + f('Word in the transcript', '<input type="search" data-q dir="auto">') + f('Month', '<select data-m>' + opt('', 'All months', true) + months.map(m => opt(m, monthName(m))).join('') + '</select>') + '</div>') + '<div data-out></div>';
    const out = body.querySelector('[data-out]'), q = body.querySelector('[data-q]'), m = body.querySelector('[data-m]');
    let shown = 30;
    const draw = () => {
      const word = q.value.trim().toLowerCase();
      const hit = rows.filter(x => (!m.value || x.day.startsWith(m.value)) && (!word || String(x.transcript || '').toLowerCase().includes(word)));
      out.innerHTML = card('Meetings', String(hit.length), hit.length ? hit.slice(0, shown).map(x => '<details class="l3w-item"><summary>' + esc(day(x.day)) + '</summary>' +
        (x.file_path ? btn('Play the recording', 'data-play="' + esc(x.file_path) + '"', true) : '') + (x.transcript ? '<p class="l3w-text" dir="auto">' + esc(x.transcript) + '</p>' : '') + '</details>').join('') +
        (hit.length > shown ? btn('Show more', 'data-more', true) : '') : empty(rows.length ? 'Nothing matches.' : 'No recordings saved yet. They are added on the Huddles page.'));
    };
    q.addEventListener('input', () => { shown = 30; draw(); }); m.addEventListener('change', () => { shown = 30; draw(); });
    out.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-more')) { shown += 30; return draw(); }
      b.disabled = true;
      const u = await safe(db().storage.from('files').createSignedUrl(b.dataset.play, 7200));
      if (!(u.data && u.data.signedUrl)) { b.disabled = false; b.textContent = 'Couldn’t open the file.'; return; }
      const a = document.createElement('audio'); a.controls = true; a.src = u.data.signedUrl; a.className = 'l3w-audio'; b.replaceWith(a); a.play().catch(() => {});
    });
    draw();
  }};
})();
