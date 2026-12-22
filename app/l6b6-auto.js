// Lane 6 batch 6 (Dec 22 2026), Automation (Amr only).
//   #autojobs     adds: what ran in the last day, next run of every scheduled job, pause and resume all, monthly restore drill.
//   #automations  adds: rule templates. A rule made from a template starts switched off.
// Database: me_know (owner only) keeps what was paused and the drill dates. Switching uses automation_job_set().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, fmtDay, card, empty } = PX;
  const db = () => PX.T().db;
  const q = p => safe(p);
  const CAI = 'Africa/Cairo';
  const dayIn = d => new Intl.DateTimeFormat('en-CA', { timeZone:CAI, year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
  const when = d => new Date(d).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZone:CAI });
  const btn = (act, label, more) => '<button type="button" class="p-btn is-ghost" data-l6-a="' + act + '"' + (more || '') + '>' + label + '</button>';
  const row = (main, side) => '<div class="p-row l6-row"><span class="l6-grow">' + main + '</span>' + (side ? '<span class="l6-acts">' + side + '</span>' : '') + '</div>';

  // ---------- next run of a five-part cron line (UTC) ----------
  function field(text, min, max){
    const out = new Set();
    for (const part of String(text).split(',')) {
      const m = part.match(/^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/); if (!m) return null;
      const step = +(m[2] || 1); let a = min, b = max;
      if (m[1] !== '*') { const r = m[1].split('-'); a = +r[0]; b = r[1] != null ? +r[1] : (m[2] ? max : a); }
      if (!step || a < min || b > max) return null;
      for (let i = a; i <= b; i += step) out.add(i);
    }
    return out;
  }
  function nextRun(cron, from){
    const c = String(cron || '').trim().split(/\s+/); if (c.length !== 5) return null;
    const mi = field(c[0], 0, 59), hr = field(c[1], 0, 23), dom = field(c[2], 1, 31), mon = field(c[3], 1, 12), dow = field(c[4], 0, 7);
    if (!mi || !hr || !dom || !mon || !dow) return null;
    if (dow.has(7)) dow.add(0);
    const start = new Date(Math.floor(from.getTime() / 60000) * 60000 + 60000);
    for (let n = 0; n < 400; n++) {
      const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + n));
      // As cron does it: when both day fields are set, either one is enough
      const dm = dom.has(d.getUTCDate()), dw = dow.has(d.getUTCDay());
      const dayOk = c[2] !== '*' && c[4] !== '*' ? dm || dw : dm && dw;
      if (!dayOk || !mon.has(d.getUTCMonth() + 1)) continue;
      for (const h of [...hr].sort((a, b) => a - b)) for (const m of [...mi].sort((a, b) => a - b)) {
        const t = new Date(d.getTime() + h * 36e5 + m * 60000);
        if (t >= start) return t;
      }
    }
    return null;
  }
  window.L6Cron = { nextRun };

  // Site, security and backup jobs are never paused from here; "checked every 15 minutes" flags only fill the inbox
  const canPause = j => j.switchable && j.on && j.folder !== 'site' && j.kind !== 'flag';

  // ---------- restore drill ----------
  function drillCalendar(){
    const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), start = dayIn(new Date()).slice(0, 8).replace(/-/g, '') + '01';
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//amrabdelgawad.site//portal//EN', 'BEGIN:VEVENT', 'UID:restore-drill@amrabdelgawad.site', 'DTSTAMP:' + stamp,
      'DTSTART:' + start + 'T130000', 'DURATION:PT30M', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=1', 'SUMMARY:Backup restore drill', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Backup restore drill', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  }

  // ---------- #autojobs ----------
  async function controls(box){
    const since = new Date(Date.now() - 24 * 36e5).toISOString();
    const [j, runs, rules, mine] = await Promise.all([
      q(db().rpc('automation_jobs_list')),
      q(db().from('automation_runs').select('id,rule_id,at,event_label,outcome,test').gte('at', since).order('at', { ascending:false }).limit(200)),
      q(db().from('automation_rules').select('id,name,is_on')),
      q(db().from('me_know').select('*').in('kind', ['pause', 'drill']).order('day', { ascending:false }).order('created_at', { ascending:false }).limit(100))]);
    if (!box.isConnected) return;
    if (j.error || mine.error) { box.innerHTML = '<p class="p-card p-empty">These controls could not load. Open the page again.</p>'; return; }
    const jobs = Array.isArray(j.data) ? j.data : [], R = rules.data || [], names = {}; R.forEach(r => { names[r.id] = r.name; });
    const paused = (mine.data || []).find(x => x.kind === 'pause' && !x.done_at), drills = (mine.data || []).filter(x => x.kind === 'drill');
    const ran = jobs.filter(x => x.last_at && x.last_at >= since).sort((a, b) => String(b.last_at).localeCompare(String(a.last_at)));
    const bad = ran.filter(x => /^fail/i.test(x.last_status || ''));
    const real = (runs.data || []).filter(x => !x.test && x.outcome !== 'no_match');
    const now = new Date();
    const coming = jobs.filter(x => x.on && x.kind !== 'flag' && x.cron).map(x => ({ j:x, at:nextRun(x.cron, now) })).filter(x => x.at).sort((a, b) => a.at - b.at);
    const month = dayIn(now).slice(0, 7), done = drills.some(x => x.day.slice(0, 7) === month);
    const many = jobs.filter(canPause).length + R.filter(r => r.is_on).length;
    box.innerHTML =
      card('The last 24 hours', '', '<p><b>' + ran.length + '</b> <span>scheduled jobs ran</span> · <b>' + bad.length + '</b> <span>failed</span> · <b>' + real.length + '</b> <span>rule runs</span></p>' +
        '<details><summary>See what ran</summary>' + (ran.length || real.length ? bad.concat(ran.filter(x => !bad.includes(x))).map(x => row(esc(x.name) + (bad.includes(x) ? ' <span class="p-pill is-no">Failed</span>' : '') + '<br><small>' + esc(when(x.last_at)) + '</small>')).join('') +
          real.map(x => row(esc(names[x.rule_id] || 'A removed rule') + '<br><small>' + esc(when(x.at)) + (x.event_label ? ' · ' + esc(x.event_label) : '') + '</small>')).join('') : empty('Nothing ran.')) + '</details>') +
      card('Next runs', '', '<details><summary><span>Scheduled jobs and when they run next</span> (' + coming.length + ')</summary>' + coming.map(x => row(esc(x.j.name) + '<br><small><span>Next:</span> ' + esc(when(x.at)) + ' · <span>Last:</span> ' + (x.j.last_at ? esc(when(x.j.last_at)) : '<span>Not yet</span>') + '</small>')).join('') + '</details><p class="p-hint">Times are Cairo time.</p>') +
      card('Pause everything', paused ? '<span class="p-pill is-no">Paused</span>' : '', paused ? '<p><b>' + ((paused.data.jobs || []).length + (paused.data.rules || []).length) + '</b> <span>automations and rules are paused since</span> ' + esc(when(paused.created_at)) + '</p>' + btn('resume', 'Turn them back on') :
        '<p class="p-hint">Turns off every switchable automation and rule that is on now, and remembers them so one press brings them back. Backups, security and site jobs keep running.</p>' + btn('pause', 'Pause all automations', many ? '' : ' disabled')) +
      card('Backup restore drill', done ? '<span class="p-pill is-ok">Done this month</span>' : '<span class="p-pill is-no">Due this month</span>', '<p class="p-hint">Once a month, take the latest backup and check that you can open it and read a few records. Never restore over live data.</p>' +
        '<form class="l6-form" data-l6-drill><input name="note" aria-label="What you checked" placeholder="What you checked" maxlength="500" required><button type="submit" class="p-btn">Log the drill</button></form>' +
        '<div class="l6-chips">' + btn('ics', 'Add a monthly reminder to my calendar') + '</div>' + drills.slice(0, 12).map(x => row(esc(x.title) + '<br><small>' + esc(fmtDay(x.day, { month:'short', day:'numeric', year:'numeric' })) + '</small>')).join('')) +
      '<p class="p-hint" role="status"></p>';
    const say = t => { const p = box.querySelector('[role=status]'); if (p) p.textContent = t; };
    box.querySelector('[data-l6-drill]').addEventListener('submit', async e => {
      e.preventDefault();
      const note = e.target.elements.note.value.trim(); if (!note) return;
      const r = await q(db().from('me_know').insert({ kind:'drill', day:dayIn(new Date()), title:note }));
      if (r.error) return say('Couldn’t save it. Try again.');
      controls(box);
    });
    let sure = false;
    box.onclick = async e => {
      const b = e.target.closest('[data-l6-a]'); if (!b) return;
      const act = b.dataset.l6A;
      if (act === 'ics') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([drillCalendar()], { type:'text/calendar' })); a.download = 'restore-drill.ics'; document.body.appendChild(a); a.click(); a.remove(); return; }
      if (act === 'pause') {
        if (!sure) { sure = true; b.textContent = 'Tap again to pause all'; return; }
        b.disabled = true; say('Pausing. This takes a moment.');
        const todo = { jobs:jobs.filter(canPause).map(x => x.key), rules:R.filter(r => r.is_on).map(r => r.id) };
        // Written down first, so it can be undone even if the page is closed half way
        const keep = await q(db().from('me_know').insert({ kind:'pause', day:dayIn(new Date()), data:todo }));
        if (keep.error) { b.disabled = false; return say('Nothing was paused. Try again.'); }
        let fails = 0;
        for (const key of todo.jobs) { const r = await q(db().rpc('automation_job_set', { p_key:key, p_on:false })); if (r.error) fails++; }
        if (todo.rules.length) { const r = await q(db().from('automation_rules').update({ is_on:false }).in('id', todo.rules)); if (r.error) fails += todo.rules.length; }
        reopen(fails ? 'Some could not be paused. Check the list.' : '');
      }
      if (act === 'resume') {
        b.disabled = true; say('Turning them back on. This takes a moment.');
        let fails = 0;
        for (const key of paused.data.jobs || []) { const r = await q(db().rpc('automation_job_set', { p_key:key, p_on:true })); if (r.error) fails++; }
        if ((paused.data.rules || []).length) { const r = await q(db().from('automation_rules').update({ is_on:true }).in('id', paused.data.rules)); if (r.error) fails += paused.data.rules.length; }
        if (fails) { b.disabled = false; return say('Some could not be turned back on. Press the button again.'); }
        await q(db().from('me_know').update({ done_at:new Date().toISOString() }).eq('id', paused.id));
        reopen('');
      }
    };
  }
  // The page draws its own list once, so open it again after switching
  function reopen(){ window.dispatchEvent(new HashChangeEvent('hashchange')); }

  // ---------- #automations templates ----------
  const alert_ = (title, body) => ({ type:'alert', to:'owner', title, body });
  const TEMPLATES = [
    ['Short shift', 'Tell me when someone clocks out after less than 4 hours.', 'clock_out', [{ field:'hours', op:'at_most', value:'4' }], [alert_('Short shift: {person}', '{hours} hours on {day}')]],
    ['Very long shift', 'Tell me when someone clocks out after 10 hours or more.', 'clock_out', [{ field:'hours', op:'at_least', value:'10' }], [alert_('Long shift: {person}', '{hours} hours on {day}')]],
    ['New callback lead', 'Make me a task when a callback is set.', 'callback_added', [], [{ type:'task', to:'owner', title:'Check the callback set by {person}', due_days:1 }]],
    ['New deal', 'Tell me when a deal is added.', 'deal_created', [], [alert_('New deal: {deal}', 'Added by {person}')]],
    ['Deal reaches contract', 'Make me a task when a deal moves to contract.', 'deal_stage', [{ field:'to', op:'has', value:'contract' }], [{ type:'task', to:'owner', title:'Contract checklist for {deal}', due_days:0, priority:'high' }]],
    ['Offer from a lead', 'Tell me when a lead outcome mentions an offer.', 'lead_outcome', [{ field:'outcome', op:'has', value:'offer' }], [alert_('Offer: {owner_name}', '{outcome} in {city}, {state}')]]
  ];
  async function templates(box){
    const r = await q(db().from('automation_rules').select('name'));
    if (!box.isConnected) return;
    const have = new Set((r.data || []).map(x => x.name));
    box.innerHTML = '<details class="p-card"><summary><b>Rule templates</b></summary>' + TEMPLATES.map((t, i) => row('<b>' + t[0] + '</b><br><small>' + t[1] + '</small>', have.has(t[0]) ? '<span class="p-pill is-plain">Added</span>' : btn('use', 'Use it', ' data-i="' + i + '"'))).join('') +
      '<p class="p-hint">A new rule starts switched off. Test it on a past event, then switch it on.</p><p class="p-hint" role="status"></p></details>';
    box.onclick = async e => {
      const b = e.target.closest('[data-l6-a=use]'); if (!b) return;
      b.disabled = true;
      const t = TEMPLATES[+b.dataset.i];
      const x = await q(db().from('automation_rules').insert({ name:t[0], about:t[1], trigger_kind:t[2], conditions:t[3], actions:t[4], is_on:false }));
      if (x.error) { b.disabled = false; box.querySelector('[role=status]').textContent = 'Couldn’t add it. Try again.'; return; }
      reopen();
    };
  }

  function place(){
    if (!isOwner()) return;
    const h = location.hash, view = document.querySelector('#pView:not([hidden]) #pViewBody');
    if (!view) return;
    const at = h === '#autojobs' ? ['#au9Body', 'l6-ctl', controls] : h === '#automations' ? ['#r38Body', 'l6-tpl', templates] : null;
    if (!at) return;
    const main = view.querySelector(at[0]);
    if (!main || main.parentNode.querySelector('.' + at[1]) || main.querySelector('.p-loading, .px-loading')) return;
    const box = document.createElement('div'); box.className = at[1];
    main.parentNode.insertBefore(box, main);
    at[2](box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(place, 400); }).observe(document.body, { childList:true, subtree:true });
  // ---------- restore drill reminder on the home page ----------
  let busy = false;
  async function homeCard(){
    if (busy || !isOwner() || !['', '#admin', '#home'].includes(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .p-wrap');
    if (!wrap || wrap.querySelector('.l6-drill') || !wrap.children.length || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true;
    const from = dayIn(new Date()).slice(0, 8) + '01';
    const r = await q(db().from('me_know').select('id').eq('kind', 'drill').gte('day', from).limit(1));
    busy = false;
    if (r.error || !wrap.isConnected || wrap.querySelector('.l6-drill')) return;
    const box = document.createElement('section'); box.className = 'l6-drill'; box.classList.add('p-card');
    if ((r.data || []).length) box.hidden = true;
    else box.innerHTML = '<div class="p-card-head"><h2>Backup restore drill is due this month</h2><a href="#autojobs">Open</a></div>';
    wrap.appendChild(box);
  }
  let homeTimer = 0;
  new MutationObserver(() => { clearTimeout(homeTimer); homeTimer = setTimeout(homeCard, 600); }).observe(document.body, { childList:true, subtree:true });
})();
