// Round 60 of the Portal Master Feature Plan: notices and alerts.
//   H9  Shift-start briefing   #briefing (Amr only) and a box on the Portal home from 4 PM Cairo: who is on, who is scheduled,
//                              who is off, tasks due, what waits for a decision. It only reads; nothing is sent to anyone.
//   H11 Banner announcements   Announcements › Banner notices: a notice across the top of every portal page with an end date.
//                              Shows inside the portal only. No email, text or bell goes out. (Drawn by portal-shell.js.)
//   I27 Bell grouping          Done in portal-shell.js (groups by type, fold, "Mark read" per group).
//   A6  Unusual change alerts  #unusual (Amr only): a daily morning check compares each rep's dials and the month's spending
//                              with their usual and rings Amr's bell only when something moves a lot.
// Database: portal_banners, portal_banners_now(), notifications_read_group(), shift_briefing(), unusual_settings,
// unusual_alerts, unusual_get(), unusual_save(), unusual_check_now().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, fmtTime, plural, card, empty, failed, pill, f, opt, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const notSetUp = e => /does not exist|schema cache|could not find/i.test((e && e.message) || '');
  const sure = (b, text, back) => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = text; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = back; } }, 4000); return false; };
  const cairoHour = () => +new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', hour:'numeric', hourCycle:'h23' }).format(new Date()) % 24;
  const stamp = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);
  const row = (a, b, href) => (href ? '<a class="p-row" href="' + esc(href) + '">' : '<div class="p-row">') + '<span>' + esc(a) + '</span>' + b + (href ? '</a>' : '</div>');
  const muted = t => '<span>' + esc(t) + '</span>';

  // ======================================================================
  // H9 shift-start briefing
  // ======================================================================
  function briefRows(b){
    const sched = b.scheduled || [], on = b.on_now || [], off = b.off_today || [], tasks = b.tasks || [], w = b.waits || {};
    const sec = (title, kick, body) => card(title, kick, body);
    const out = [];
    out.push(sec('Clocked in now', plural(on.length, 'person', 'people'),
      on.length ? on.map(x => row(x.name, muted((x.mode === 'break' ? 'On break' : 'Working') + ' since ' + fmtTime(x.since)))).join('') : empty('Nobody is clocked in.')));
    out.push(sec('Scheduled next', plural(sched.length, 'shift'),
      sched.length ? sched.map(s => row(s.name + (s.client ? ' · ' + s.client : ''), muted(fmtTime(s.starts) + ' to ' + fmtTime(s.ends) + (s.clocked_in ? ' · in' : ''))), '#schedule').join('') : empty('No shifts in the next 14 hours.')));
    if (off.length) out.push(sec('Off today', plural(off.length, 'person', 'people'), off.map(n => row(n, muted('Approved time off'))).join('')));
    out.push(sec('Tasks due or late', (b.tasks_total || 0) + ' open',
      tasks.length ? tasks.map(t => row(t.title, pill(t.who + (t.late ? ' · late' : ' · today'), t.late ? 'no' : ''), '#tasks')).join('') +
        ((b.tasks_total || 0) > tasks.length ? '<p class="p-hint">Plus ' + ((b.tasks_total || 0) - tasks.length) + ' more in <a href="#tasks">Tasks</a>.</p>' : '') : empty('Nothing due today.')));
    const waits = [['Time off requests', w.time_off, '#timeoff'], ['Swaps to approve', w.swaps, '#schedule'], ['Shift requests', w.shift_requests, '#schedule'],
      ['New applicants', w.applicants, '#hiring'], ['Sign-up requests', w.signups, '#people'], ['Unread alerts', w.unread_alerts, '']].filter(x => +x[1] > 0);
    out.push(sec('Waiting for you', waits.length ? waits.length + ' kinds' : 'All clear',
      waits.length ? waits.map(x => row(x[0], pill(String(x[1])), x[2] || '')).join('') : empty('Nothing is waiting for a decision.')));
    return out.join('');
  }

  // The box on the Portal home (portal-home.js calls this). Only from 4 PM until 2 AM Cairo time; otherwise a quiet link.
  async function briefBox(){
    if (!isOwner()) return '';
    const h = cairoHour();
    if (!(h >= 16 || h < 2)) return '';
    const r = await safe(db().rpc('shift_briefing'));
    if (r.error || !r.data) return '';
    const b = r.data, w = b.waits || {};
    const open = (w.time_off || 0) + (w.swaps || 0) + (w.shift_requests || 0);
    return '<section class="p-card r60-brief"><div class="p-card-head"><h2>Shift-start briefing</h2><span>Only you see this</span></div>' +
      row('Clocked in now', muted(plural((b.on_now || []).length, 'person', 'people')), '#briefing') +
      row('Scheduled next', muted(plural((b.scheduled || []).length, 'shift')), '#briefing') +
      row('Tasks due or late', (b.tasks_total || 0) ? pill(String(b.tasks_total), 'no') : muted('None'), '#briefing') +
      row('Waiting for a decision', open ? pill(String(open)) : muted('Nothing'), '#briefing') +
      '<a class="p-btn is-ghost" href="#briefing">Open the full briefing</a></section>';
  }

  V.briefing = { title:'Shift-start briefing', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Portal', 'Shift-start briefing', 'Who is on, who is next, what is due and what waits for you. It is only for you to read. Nothing here is sent to anyone.');
    const r = await safe(db().rpc('shift_briefing'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    body.innerHTML = '<p class="p-hint">Checked ' + esc(stamp(r.data.now)) + ' (your time). <button type="button" class="p-btn is-ghost" id="r60Re">Refresh</button></p>' + briefRows(r.data);
    $('r60Re').addEventListener('click', () => V.briefing.open(el, ok));
  }};

  // ======================================================================
  // H11 banner notices (a card on Announcements)
  // ======================================================================
  const TONES = [['info', 'Info'], ['warn', 'Warning'], ['urgent', 'Urgent (cannot be closed)']];
  const toneName = t => (TONES.find(x => x[0] === t) || [0, t])[1];
  async function bannerCard(){
    const today = isoDay(new Date());
    const r = await safe(db().from('portal_banners').select('id,message,tone,link,audience,starts_on,ends_on').order('ends_on', { ascending:false }).limit(30));
    if (r.error) return notSetUp(r.error) ? '' : card('Banner notices', '', failed(r.error));
    const list = r.data || [];
    const live = x => x.starts_on <= today && x.ends_on >= today;
    return card('Banner notices', 'Shown across the top of every page', '<p class="p-hint">A banner shows inside the portal only. Nothing is emailed, texted or sent to the bell.</p>' +
      '<form id="r60Bf" class="sc-form">' +
        f('Notice', '<input id="r60Bm" maxlength="200" required placeholder="Payroll runs a day late this month">') +
        '<div class="sc-row">' + f('Style', '<select id="r60Bt">' + TONES.map(t => opt(t[0], t[1])).join('') + '</select>') +
        f('Who sees it', '<select id="r60Ba">' + opt('all', 'Everyone') + opt('reps', 'Reps only') + '</select>') + '</div>' +
        '<div class="sc-row">' + f('Starts', '<input id="r60Bs" type="date" value="' + today + '" required>') + f('Ends', '<input id="r60Be" type="date" value="' + today + '" required>') + '</div>' +
        f('Link inside the portal (optional)', '<input id="r60Bl" placeholder="/app/#handbook">') +
        '<button class="p-btn" type="submit">Post the banner</button><span class="p-hint" id="r60Bmsg" role="status"></span></form>' +
      (list.length ? '<ul class="r60-blist">' + list.map(x => '<li><span>' + esc(x.message) + '<small>' + esc(toneName(x.tone)) + ' · ' + (x.audience === 'reps' ? 'Reps only' : 'Everyone') + ' · ' +
        esc(fmtDay(x.starts_on, { month:'short', day:'numeric' })) + ' to ' + esc(fmtDay(x.ends_on, { month:'short', day:'numeric' })) + '</small></span>' +
        (live(x) ? pill('Showing now') : pill(x.ends_on < today ? 'Ended' : 'Scheduled')) +
        '<button type="button" class="p-btn is-ghost" data-r60del="' + x.id + '">Delete</button></li>').join('') + '</ul>' : empty('No banners yet.')), 'r60Banners');
  }
  if (V.announcements) {
    const orig = V.announcements.open;
    V.announcements.open = async function(el, ok){
      await orig.call(this, el, ok);
      if (!isOwner() || !ok()) return;
      const html = await bannerCard();
      if (!html || !ok() || el.querySelector('#r60Banners')) return;
      const body = el.querySelector('.px-body') || el;
      body.insertAdjacentHTML('afterbegin', html);
      wireBanners(el, ok);
    };
  }
  function wireBanners(el, ok){
    const form = $('r60Bf'); if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault(); say('r60Bmsg', '');
      const link = $('r60Bl').value.trim();
      if (link && !/^\/(?![\/\\])/.test(link)) { say('r60Bmsg', 'The link must start with / (a page inside the portal).'); return; }
      if ($('r60Be').value < $('r60Bs').value) { say('r60Bmsg', 'The end date comes before the start date.'); return; }
      const r = await safe(db().from('portal_banners').insert({ message:$('r60Bm').value.trim(), tone:$('r60Bt').value, audience:$('r60Ba').value, link:link || null,
        starts_on:$('r60Bs').value, ends_on:$('r60Be').value, created_by:uid() }));
      if (r.error) { say('r60Bmsg', errText(r, 'Couldn’t post the banner.')); return; }
      if (window.PortalShell && window.PortalShell.refresh) window.PortalShell.refresh();
      V.announcements.open(el, ok);
    });
    el.querySelectorAll('[data-r60del]').forEach(b => b.addEventListener('click', async () => {
      if (!sure(b, 'Sure?', 'Delete')) return;
      const r = await safe(db().from('portal_banners').delete().eq('id', +b.dataset.r60del));
      if (r.error) { say('r60Bmsg', errText(r, 'Couldn’t delete it.')); return; }
      if (window.PortalShell && window.PortalShell.refresh) window.PortalShell.refresh();
      V.announcements.open(el, ok);
    }));
  }

  // ======================================================================
  // A6 unusual change alerts (to Amr only)
  // ======================================================================
  V.unusual = { title:'Unusual change alerts', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Portal', 'Unusual change alerts', 'Every morning the portal compares each rep’s dials over the last 3 shifts with the 10 shifts before, and this month’s spending with the usual for the same day. A big move rings your bell. Only you get these.');
    const r = await safe(db().rpc('unusual_get'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const s = (r.data || {}).settings || {}, list = (r.data || {}).alerts || [];
    body.innerHTML = card('Settings', '', '<form id="r60Uf" class="sc-form">' +
        '<label class="sc-f r60-chk"><input id="r60Uon" type="checkbox"' + (s.is_on ? ' checked' : '') + '> Check every morning and alert me</label>' +
        '<div class="sc-row">' + f('Dials dropped by at least (%)', '<input id="r60Ud" type="number" min="10" max="95" value="' + esc(s.dial_drop_pct == null ? 40 : s.dial_drop_pct) + '">') +
        f('Spending rose by at least (%)', '<input id="r60Us" type="number" min="20" max="500" value="' + esc(s.spend_jump_pct == null ? 50 : s.spend_jump_pct) + '">') + '</div>' +
        f('Ignore reps who averaged fewer dials than this before', '<input id="r60Um" type="number" min="0" max="1000" value="' + esc(s.min_prior_dials == null ? 50 : s.min_prior_dials) + '">') +
        '<div class="sc-row"><button class="p-btn" type="submit">Save</button><button class="p-btn is-ghost" type="button" id="r60Uchk">Check now</button></div>' +
        '<span class="p-hint" id="r60Umsg" role="status"></span></form>') +
      card('Recent alerts', plural(list.length, 'alert'), list.length ? list.map(a => '<div class="p-row"><span><b>' + esc(a.subject) + '</b><small class="r60-sub">' + esc(a.detail || '') + '</small></span>' +
        '<span>' + esc(stamp(a.created_at)) + '</span></div>').join('') : empty('Nothing unusual so far.'));
    $('r60Uf').addEventListener('submit', async e => {
      e.preventDefault(); say('r60Umsg', '');
      const x = await safe(db().rpc('unusual_save', { p_on:$('r60Uon').checked, p_dial:+$('r60Ud').value, p_spend:+$('r60Us').value, p_min:+$('r60Um').value }));
      say('r60Umsg', x.error ? errText(x, 'Couldn’t save.') : 'Saved.');
    });
    $('r60Uchk').addEventListener('click', async () => {
      say('r60Umsg', 'Checking…');
      const x = await safe(db().rpc('unusual_check_now'));
      if (x.error) { say('r60Umsg', errText(x, 'Couldn’t check.')); return; }
      if (window.PortalShell && window.PortalShell.refreshNotes) window.PortalShell.refreshNotes();
      V.unusual.open(el, ok).then(() => say('r60Umsg', (x.data || 0) ? plural(x.data, 'new alert') + ' sent to your bell.' : 'Nothing unusual right now.'));
    });
  }};

  window.R60 = { briefBox };
})();
