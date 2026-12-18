// Round AU9 (Dec 18 2026): Automation › All automations (#autojobs). Amr only.
// Every automation the portal runs, in one list, sorted into folders like GoHighLevel's: what it does, when it runs
// (Cairo time), when it last ran and how that went, and an on/off switch. Tapping a row shows its recent runs.
// Database (migrations au9_automation_jobs, au9_automation_jobs_seed, au9_trigger_switches):
//   automation_jobs (98 rows), automation_job_runs, automation_jobs_list(), automation_job_history(key),
//   automation_job_set(key, on). Scheduled jobs pause through pg_cron; flag checks and the 4 database triggers check
//   private.automation_on(); the GitHub jobs ask automation_gate() first and report back with automation_report().
// The rule engine, the change log and the sitemap stay always on (each rule has its own switch on Your rules).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (window.PortalUI) window.PortalUI.toast(t); };
  const AR = () => { try { return localStorage.getItem('appLang') === 'ar'; } catch(e) { return false; } };
  const tr = s => (window.AppLang && window.AppLang.t) ? window.AppLang.t(s) : s;
  const FOLDERS = [
    ['inbox', 'Inbox and alerts'], ['deals', 'Deals and sales'], ['team', 'Team and pay'], ['money', 'Clients and money'],
    ['learning', 'Learning'], ['arabic', 'Arabic'], ['site', 'Site, security and backups']
  ];
  const S = { jobs:[], q:'', show:'all', open:{}, hist:{} };

  // ------------------------------------------------------------------------------------------------- when it runs
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const cairo = d => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', weekday:'short', hour:'numeric', minute:'2-digit', hour12:true }).formatToParts(d);
    const g = k => (p.find(x => x.type === k) || {}).value || '';
    return { day:['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday')), time:g('hour') + ':' + g('minute') + ' ' + g('dayPeriod').toUpperCase() };
  };
  const arTime = t => t.replace('AM', 'ص').replace('PM', 'م');
  // a UTC time on a given UTC weekday, shown in Cairo time (Cairo can be a day later)
  function at(h, m, dow){
    const d = new Date(); d.setUTCHours(h, m, 0, 0);
    if (dow != null) d.setUTCDate(d.getUTCDate() + ((dow - d.getUTCDay() + 7) % 7));
    return cairo(d);
  }
  function whenText(j){
    const ar = AR();
    if (ar && j.when_ar) return j.when_ar;
    if (!ar && j.when_text) return j.when_text;
    if (j.kind === 'flag') return ar ? 'يُفحص كل 15 دقيقة' : 'Checked every 15 minutes';
    const c = (j.cron || '').trim().split(/\s+/);
    if (c.length !== 5) return ar ? (j.when_ar || '') : (j.when_text || '');
    const [mi, hr, dom, mon, dow] = c;
    if (/^\*\/\d+$/.test(mi) && hr === '*') { const n = mi.slice(2); return ar ? 'كل ' + n + ' دقيقة' : 'Every ' + n + ' minutes'; }
    if (/^\d+$/.test(mi) && hr === '*' && dow === '*') return ar ? 'كل ساعة' : 'Every hour';
    if (/^\d+$/.test(mi) && /^\*\/\d+$/.test(hr)) { const n = hr.slice(2); return ar ? 'كل ' + n + ' ساعات' : 'Every ' + n + ' hours'; }
    if (!/^\d+$/.test(mi) || !/^\d+$/.test(hr) || mon !== '*') return j.cron;
    const H = +hr, M = +mi;
    if (dom === '*' && dow === '*') { const x = at(H, M); return ar ? 'كل يوم الساعة ' + arTime(x.time) : 'Every day at ' + x.time; }
    if (dom === '*' && /^\d$/.test(dow)) { const x = at(H, M, +dow); return ar ? 'كل ' + DAYS_AR[x.day] + ' الساعة ' + arTime(x.time) : 'Every ' + DAYS[x.day] + ' at ' + x.time; }
    if (/^\d+$/.test(dom) && dow === '*') {
      const d = new Date(Date.UTC(2026, 0, +dom, H, M)), x = cairo(d);
      const day = +new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', day:'numeric' }).format(d);
      return ar ? 'يوم ' + day + ' من كل شهر الساعة ' + arTime(x.time) : 'Day ' + day + ' of each month at ' + x.time;
    }
    return j.cron;
  }
  const ago = iso => {
    if (!iso) return '';
    return new Date(iso).toLocaleString(AR() ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZone:'Africa/Cairo' });
  };
  const STATUS = { worked:['Ran OK', 'ok'], failed:['Failed', 'no'], skipped:['Skipped', 'plain'], switched:['Switched', 'plain'], running:['Running', 'plain'],
    success:['Ran OK', 'ok'], failure:['Failed', 'no'], succeeded:['Ran OK', 'ok'], cancelled:['Skipped', 'plain'] };
  function statusPill(j){
    if (!j.on) return '';
    const s = STATUS[(j.last_status || '').toLowerCase()];
    if (!s) return pill(j.kind === 'trigger' || j.kind === 'event' ? 'Waits for its event' : 'Not run yet', 'plain');
    return pill(s[0], s[1]);
  }
  const nm = j => (AR() && j.name_ar) || j.name;
  const about = j => (AR() && j.about_ar) || j.about || '';

  // --------------------------------------------------------------------------------------------------------- page
  V.autojobs = { title:'All automations', sec:'owner', async open(el){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    el.innerHTML = '<div class="p-wrap px">' + PX.hero('Automation', 'All automations', 'Everything the portal does on its own, sorted into folders. Each one shows when it runs (Cairo time), how its last run went, and a switch to turn it off or back on.') +
      '<div class="px-body" id="au9Body">' + PX.loading + '</div></div>';
    const B = $('au9Body');
    const r = await safe(db().rpc('automation_jobs_list'));
    if (r.error) { B.innerHTML = PX.failed(r.error); return; }
    S.jobs = Array.isArray(r.data) ? r.data : [];
    draw(B);
  } };

  function counts(){
    const on = S.jobs.filter(j => j.on).length;
    return { all:S.jobs.length, on, off:S.jobs.length - on, failed:S.jobs.filter(j => +j.fails_7d > 0 || (j.on && /^fail/i.test(j.last_status || ''))).length };
  }
  function match(j){
    if (S.show === 'on' && !j.on) return false;
    if (S.show === 'off' && j.on) return false;
    if (S.show === 'failed' && !(+j.fails_7d > 0 || /^fail/i.test(j.last_status || ''))) return false;
    if (!S.q) return true;
    const q = S.q.toLowerCase();
    return [j.name, j.name_ar, j.about, j.about_ar, j.key].some(x => x && String(x).toLowerCase().includes(q));
  }
  function draw(B){
    const c = counts();
    const chips = [['all', 'All', c.all], ['on', 'On', c.on], ['off', 'Off', c.off], ['failed', 'Failed this week', c.failed]];
    B.innerHTML =
      '<div class="au9-sum">' +
        '<div class="au9-stat"><b>' + c.all + '</b><span>' + esc(tr('Automations')) + '</span></div>' +
        '<div class="au9-stat"><b>' + c.on + '</b><span>' + esc(tr('On')) + '</span></div>' +
        '<div class="au9-stat"><b>' + c.off + '</b><span>' + esc(tr('Off')) + '</span></div>' +
        '<div class="au9-stat' + (c.failed ? ' is-no' : '') + '"><b>' + c.failed + '</b><span>' + esc(tr('Failed this week')) + '</span></div>' +
      '</div>' +
      '<div class="au9-tools"><label class="au9-search"><span class="au9-vh">Search automations</span><input type="search" id="au9Q" placeholder="Search automations" value="' + esc(S.q) + '"></label>' +
      '<div class="au9-chips" role="group" aria-label="Show">' + chips.map(([k, t, n]) => '<button type="button" class="au9-chip' + (S.show === k ? ' on' : '') + '" data-show="' + k + '" aria-pressed="' + (S.show === k) + '">' + esc(t) + ' <span>' + n + '</span></button>').join('') + '</div></div>' +
      '<div id="au9List"></div>';
    list();
    const q = $('au9Q');
    q.addEventListener('input', () => { S.q = q.value.trim(); list(); });
    B.querySelectorAll('.au9-chip').forEach(b => b.addEventListener('click', () => { S.show = b.dataset.show; draw(B); }));
  }
  function list(){
    const L = $('au9List'); if (!L) return;
    const shown = S.jobs.filter(match);
    if (!shown.length) { L.innerHTML = '<p class="p-card p-empty">No automations match.</p>'; return; }
    const searching = !!S.q || S.show !== 'all';
    L.innerHTML = FOLDERS.map(([k, t]) => {
      const js = shown.filter(j => j.folder === k);
      if (!js.length) return '';
      const all = S.jobs.filter(j => j.folder === k), on = all.filter(j => j.on).length, bad = all.filter(j => j.on && /^fail/i.test(j.last_status || '')).length;
      const open = searching || S.open[k] !== false;
      return '<details class="p-card au9-fold" data-folder="' + k + '"' + (open ? ' open' : '') + '><summary><span class="au9-ft">' + esc(t) + '</span>' +
        '<span class="au9-fn"><span>' + on + ' / ' + all.length + ' on</span>' + (bad ? '<em>' + bad + ' failed</em>' : '') + '</span></summary>' +
        '<ul class="au9-rows">' + js.map(row).join('') + '</ul></details>';
    }).join('');
    L.querySelectorAll('.au9-fold').forEach(d => d.addEventListener('toggle', () => { if (!searching) S.open[d.dataset.folder] = d.open; }));
    L.querySelectorAll('.au9-sw input').forEach(i => i.addEventListener('change', () => flip(i)));
    L.querySelectorAll('.au9-more').forEach(b => b.addEventListener('click', () => history_(b)));
  }
  function row(j){
    const last = j.last_at ? ago(j.last_at) : '';
    const showing = j.showing && j.showing.n ? '<span class="au9-show">' + esc(AR() ? 'ظاهر الآن' : 'Showing now') + ': ' + esc(j.showing.title || '') + '</span>' : '';
    const ab = about(j);
    return '<li class="au9-row' + (j.on ? '' : ' is-off') + '" data-key="' + esc(j.key) + '">' +
      '<div class="au9-main"><div class="au9-name">' + esc(nm(j)) + (j.missing ? ' ' + pill('Not found', 'no') : '') + '</div>' +
        (ab ? '<p class="au9-about">' + esc(ab) + '</p>' : '') +
        '<div class="au9-meta"><span>' + esc(whenText(j)) + '</span>' + (last ? '<span>' + esc(AR() ? 'آخر تشغيل' : 'Last run') + ' ' + esc(last) + '</span>' : '') + showing + '</div>' +
        (j.on && /^fail/i.test(j.last_status || '') && j.last_msg ? '<p class="au9-err">' + esc(String(j.last_msg).slice(0, 220)) + '</p>' : '') +
      '</div>' +
      '<div class="au9-side">' + statusPill(j) +
        (j.switchable ? '<label class="au9-sw"><input type="checkbox"' + (j.on ? ' checked' : '') + ' data-key="' + esc(j.key) + '"><span>' + esc(tr(j.on ? 'On' : 'Off')) + '</span></label>' : '<span class="au9-always">Always on</span>') +
        '<div class="au9-acts"><button type="button" class="au9-more" data-key="' + esc(j.key) + '" aria-expanded="false">Recent runs</button>' +
        (j.link ? '<a class="au9-link" href="' + esc(j.link) + '">Open page</a>' : '') + '</div>' +
      '</div><div class="au9-hist" hidden></div></li>';
  }
  async function flip(i){
    const j = S.jobs.find(x => x.key === i.dataset.key); if (!j) return;
    const on = i.checked;
    if (!on && (j.folder === 'site' || j.key === 'assistant-collect')) {
      const msg = j.key === 'assistant-collect' ? 'Turning this off pauses every “Flagged for you” check. Turn it off?' : 'This one keeps the site safe or backed up. Turn it off anyway?';
      if (!confirm(tr(msg))) { i.checked = true; return; }
    }
    i.disabled = true;
    const r = await safe(db().rpc('automation_job_set', { p_key:j.key, p_on:on }));
    i.disabled = false;
    if (r.error) { i.checked = !on; toast(PX.errText(r, 'Couldn’t change that. Try again.')); return; }
    j.on = on; delete S.hist[j.key];
    toast(tr(on ? 'Turned on' : 'Turned off') + ': ' + nm(j));
    list();
  }
  async function history_(b){
    const li = b.closest('.au9-row'), box = li.querySelector('.au9-hist'), key = b.dataset.key;
    if (!box.hidden) { box.hidden = true; b.setAttribute('aria-expanded', 'false'); return; }
    box.hidden = false; b.setAttribute('aria-expanded', 'true');
    if (!S.hist[key]) {
      box.innerHTML = PX.loading;
      const r = await safe(db().rpc('automation_job_history', { p_key:key }));
      if (r.error) { box.innerHTML = '<p class="p-empty">' + esc(PX.errText(r, 'Couldn’t load the runs.')) + '</p>'; return; }
      S.hist[key] = Array.isArray(r.data) ? r.data : [];
    }
    const h = S.hist[key];
    box.innerHTML = h.length ? '<ul class="au9-runs">' + h.map(x => {
      const s = STATUS[(x.status || '').toLowerCase()] || [x.status || '', 'plain'];
      return '<li><span class="au9-rt">' + esc(ago(x.at)) + '</span>' + pill(s[0], s[1]) + (x.msg ? '<span class="au9-rm">' + esc(String(x.msg).slice(0, 200)) + '</span>' : '') +
        (x.url && /^https:\/\/github\.com\/amrabdelgawad1\/portal-backups\/actions\/runs\/\d+$/.test(x.url) ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">Details</a>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="p-empty">No runs saved yet.</p>';
  }
})();
