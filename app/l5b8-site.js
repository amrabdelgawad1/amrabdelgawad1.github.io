// Lane 5 batch 8, owner only: #sitegoals (website pages against goals, and the path visitors took to a goal) and
// #releases (what shipped, from the merged pull requests in the public site repository).
// site_visits (owner reads). Visitor ids change every day, so a path is what one device did on one day.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, table, tr, opt, f, empty, failed, plural, num, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const KEY = 'l5.goals', STEP = 1000, MAX = 30000;
  const looksLikeGoal = s => /book|signup|sign-up|join|buy|checkout|purchase|thank/i.test(s) && !/open|view/i.test(s);

  V.sitegoals = { title:'Site goals', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Site goals', 'Which website pages lead to bookings, sign-ups and purchases. Tick what counts as a goal. Your own signed-in devices are not counted.');
    let days = 30, rows = [], cut = false, picked;
    try { picked = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e) { picked = null; }
    const goalOf = r => r.kind === 'event' ? r.path : 'page ' + r.path;
    function draw(){
      const names = [...new Set(rows.filter(r => r.kind === 'event').map(r => r.path).concat(rows.filter(r => looksLikeGoal(r.path)).map(goalOf), picked || []))].sort();
      const goals = new Set(picked || names.filter(looksLikeGoal));
      const by = new Map();
      rows.forEach(r => { const k = r.visitor + ' ' + String(r.at).slice(0, 10); if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
      const pages = new Map(), totals = new Map(), paths = [];
      by.forEach(list => {
        list.sort((a, b) => a.at < b.at ? -1 : 1);
        const hit = list.findIndex(r => goals.has(goalOf(r)));
        const views = list.filter(r => r.kind === 'view');
        new Set(views.map(r => r.path)).forEach(p => {
          const x = pages.get(p) || { views:0, visitors:0, reached:0 };
          x.views += views.filter(r => r.path === p).length; x.visitors++; if (hit >= 0) x.reached++;
          pages.set(p, x);
        });
        new Set(list.map(goalOf).filter(g => goals.has(g))).forEach(g => totals.set(g, (totals.get(g) || 0) + 1));
        if (hit >= 0) paths.push({ at:list[hit].at, source:(list[0].source || ''), steps:list.slice(0, hit + 1).map(r => r.path).filter((p, i, a) => p !== a[i - 1]) });
      });
      paths.sort((a, b) => a.at < b.at ? 1 : -1);
      const top = [...pages].sort((a, b) => b[1].visitors - a[1].visitors);
      body.innerHTML =
        card('Period', '', '<div class="px-form">' + f('Show', '<select id="l5Days">' + [7, 30, 90].map(d => opt(d, plural(d, 'day'), d === days)).join('') + '</select>') + '</div>' +
          (cut ? '<p class="p-hint">Only the newest visits fit, so older days are left out.</p>' : '')) +
        card('Goals', plural(goals.size, 'goal'), names.length ? names.map(n => '<label class="px-check"><input type="checkbox" data-goal="' + esc(n) + '"' + (goals.has(n) ? ' checked' : '') + '> <span translate="no" style="overflow-wrap:anywhere">' + esc(n) + '</span> <b>' + num(totals.get(n) || 0) + '</b></label>').join('') : empty('No clicks or bookings recorded in this period.')) +
        card('By page', plural(top.length, 'page'), top.length ? table(['Page', 'Views', 'Visitors', 'Reached a goal'], top.map(([p, x]) => tr(['<span translate="no" style="overflow-wrap:anywhere">' + esc(p) + '</span>', num(x.views), num(x.visitors), num(x.reached) + ' (' + Math.round(x.reached / x.visitors * 100) + '%)']))) : empty('No visits in this period.')) +
        card('Paths to a goal', plural(paths.length, 'visit'), paths.length ? paths.slice(0, 50).map(p => '<div class="p-row"><span style="min-width:0;overflow-wrap:anywhere"><b>' + esc(fmtDay(p.at, { month:'short', day:'numeric' })) + '</b>' + (p.source ? ' · <span>from</span> <span translate="no">' + esc(p.source) + '</span>' : '') + '<br><small translate="no" dir="ltr">' + p.steps.map(esc).join(' → ') + '</small></span></div>').join('') : empty('Nobody reached a goal in this period.'));
    }
    async function load(){
      const since = new Date(Date.now() - days * 864e5).toISOString();
      const all = [];
      cut = true;
      for (let at = 0; at < MAX; at += STEP) {
        const r = await safe(T().db.from('site_visits').select('visitor,kind,path,source,at').gte('at', since).order('at', { ascending:false }).range(at, at + STEP - 1));
        if (!ok()) return;
        if (r.error) { body.innerHTML = failed(r.error); return; }
        all.push(...(r.data || []));
        if ((r.data || []).length < STEP) { cut = false; break; }
      }
      rows = all; draw();
    }
    body.addEventListener('change', e => {
      if (e.target.id === 'l5Days') { days = +e.target.value; load(); return; }
      if (!e.target.dataset.goal) return;
      picked = [...body.querySelectorAll('[data-goal]')].filter(x => x.checked).map(x => x.dataset.goal);
      try { localStorage.setItem(KEY, JSON.stringify(picked)); } catch(x) {}
      draw();
    });
    await load();
  }};

  V.releases = { title:'Release notes', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Site', 'Release notes', 'What shipped, newest first, taken from the merged pull requests.');
    let list;
    try {
      const r = await fetch('https://api.github.com/repos/amrabdelgawad1/amrabdelgawad1.github.io/commits?per_page=100', { headers:{ accept:'application/vnd.github+json' }, referrerPolicy:'no-referrer' });
      if (!r.ok) throw new Error(String(r.status));
      list = await r.json();
    } catch(e) { if (ok()) body.innerHTML = card('Release notes', '', empty('GitHub didn’t answer. Try again in a little while.')); return; }
    if (!ok()) return;
    const days = new Map();
    list.forEach(c => {
      const line = String((c.commit && c.commit.message) || '').split('\n')[0], pr = (line.match(/\(#(\d+)\)\s*$/) || [])[1];
      if (!pr) return;
      const at = c.commit.committer.date, day = new Date(at).toLocaleDateString('en-CA');
      if (!days.has(day)) days.set(day, []);
      days.get(day).push({ pr, text:line.replace(/\s*\(#\d+\)\s*$/, '') });
    });
    body.innerHTML = days.size ? [...days].map(([day, items]) => card(fmtDay(day, { weekday:'short', month:'short', day:'numeric', year:'numeric' }), plural(items.length, 'change'),
      items.map(x => '<div class="p-row"><span style="min-width:0;overflow-wrap:anywhere" translate="no" dir="ltr">' + esc(x.text) + '</span><a href="https://github.com/amrabdelgawad1/amrabdelgawad1.github.io/pull/' + x.pr + '" target="_blank" rel="noopener" translate="no">#' + x.pr + '</a></div>').join(''))).join('') : card('Release notes', '', empty('No merged pull requests found.'));
  }};
})();
