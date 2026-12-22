// Home cards (Dec 22 2026): the things that matter today, daily score, prayer times, weather, US holidays, pay day,
// open promises, days since, what you did today and where you left off. Each person picks, orders and sizes them;
// the layout is saved in portal_user_prefs.cards. Also the Notifications page (#notifications).
// Everything is worked out from what is already saved. Nothing is sent to anyone.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, fmtTime, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const say = t => { const m = $('hcMsg'); if (m) m.textContent = t; };

  // ---------- time ----------
  const cairo = (opt, d) => new Intl.DateTimeFormat('en-US', Object.assign({ timeZone:'Africa/Cairo' }, opt)).format(d || new Date());
  const cairoHour = () => +cairo({ hour:'numeric', hourCycle:'h23' }) % 24;
  const today = () => isoDay(new Date());
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDay(d); };
  const between = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };
  const short = iso => fmtDay(iso, { month:'short', day:'numeric' });
  // 4 PM to midnight is the shift, midnight to 5 AM is the wrap-up, the rest is getting ready
  const phase = () => { const h = cairoHour(); return h >= 16 ? 'shift' : h < 5 ? 'wrap' : 'prep'; };

  // ---------- US holidays ----------
  const nth = (y, m, dow, n) => { const d = new Date(y, m, 1); d.setDate(1 + ((dow - d.getDay() + 7) % 7) + (n - 1) * 7); return d; };
  const last = (y, m, dow) => { const d = new Date(y, m + 1, 0); d.setDate(d.getDate() - ((d.getDay() - dow + 7) % 7)); return d; };
  const observed = d => { const x = new Date(d); if (x.getDay() === 6) x.setDate(x.getDate() - 1); if (x.getDay() === 0) x.setDate(x.getDate() + 1); return x; };
  function easter(y){
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  }
  function holidays(y){
    const out = [];
    const add = (d, name, bank, market) => out.push({ day:isoDay(d), name, bank, market });
    add(observed(new Date(y, 0, 1)), 'New Year’s Day', true, new Date(y, 0, 1).getDay() !== 6);
    add(nth(y, 0, 1, 3), 'Martin Luther King Jr. Day', true, true);
    add(nth(y, 1, 1, 3), 'Presidents’ Day', true, true);
    const gf = easter(y); gf.setDate(gf.getDate() - 2); add(gf, 'Good Friday', false, true);
    add(last(y, 4, 1), 'Memorial Day', true, true);
    add(observed(new Date(y, 5, 19)), 'Juneteenth', true, true);
    add(observed(new Date(y, 6, 4)), 'Independence Day', true, true);
    add(nth(y, 8, 1, 1), 'Labor Day', true, true);
    add(nth(y, 9, 1, 2), 'Columbus Day', true, false);
    add(observed(new Date(y, 10, 11)), 'Veterans Day', true, false);
    add(nth(y, 10, 4, 4), 'Thanksgiving', true, true);
    add(observed(new Date(y, 11, 25)), 'Christmas Day', true, true);
    return out;
  }
  const nextHolidays = (from, n) => { const y = +from.slice(0, 4); return holidays(y).concat(holidays(y + 1)).filter(h => h.day >= from).sort((a, b) => a.day.localeCompare(b.day)).slice(0, n); };

  // ---------- prayer times (Egyptian General Authority: Fajr 19.5°, Isha 17.5°, Asr shadow 1) ----------
  function prayerTimes(date, lat, lon, tzHours){
    const rad = Math.PI / 180, deg = 180 / Math.PI, fix = (a, m) => ((a % m) + m) % m;
    const jd = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12) / 864e5 + 2440587.5 - lon / 360;
    const D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * Math.sin(g * rad) + 0.020 * Math.sin(2 * g * rad), 360), e = 23.439 - 0.00000036 * D;
    const RA = fix(Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * deg / 15, 24);
    const decl = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) * deg;
    let eqt = q / 15 - RA; if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
    const noon = 12 + tzHours - lon / 15 - eqt;
    const span = alt => Math.acos((Math.sin(alt * rad) - Math.sin(lat * rad) * Math.sin(decl * rad)) / (Math.cos(lat * rad) * Math.cos(decl * rad))) * deg / 15;
    const asr = Math.atan(1 / (1 + Math.tan(Math.abs(lat - decl) * rad))) * deg;
    return [['Fajr', noon - span(-19.5)], ['Sunrise', noon - span(-0.833)], ['Dhuhr', noon], ['Asr', noon + span(asr)], ['Maghrib', noon + span(-0.833)], ['Isha', noon + span(-17.5)]];
  }
  const cairoOffset = () => { const n = new Date(); return Math.round((new Date(n.toLocaleString('en-US', { timeZone:'Africa/Cairo' })) - new Date(n.toLocaleString('en-US', { timeZone:'UTC' }))) / 36e5); };
  const clockOf = h => { const m = Math.round(((h % 24) + 24) % 24 * 60); const H = Math.floor(m / 60) % 24, M = m % 60; return ((H % 12) || 12) + ':' + String(M).padStart(2, '0') + ' ' + (H < 12 ? 'AM' : 'PM'); };

  // ---------- layout ----------
  const CARDS = { top3:'Three things that matter today', score:'Daily score', start:'Start my shift', today:'What you did today', away:'Where you left off',
    promises:'Open promises', since:'Days since', pay:'Pay day', prayer:'Prayer times', weather:'Weather', holidays:'US holidays' };
  const ORDERS = {
    prep:['away', 'start', 'top3', 'promises', 'prayer', 'weather', 'score', 'since', 'pay', 'holidays', 'today'],
    shift:['start', 'top3', 'score', 'promises', 'away', 'prayer', 'since', 'pay', 'weather', 'holidays', 'today'],
    wrap:['today', 'score', 'top3', 'promises', 'away', 'prayer', 'since', 'pay', 'weather', 'holidays', 'start']
  };
  const PRESETS = {
    owner:{ label:'Owner', show:['top3', 'pay', 'since', 'promises', 'today', 'away', 'holidays'] },
    calling:{ label:'Calling day', show:['start', 'top3', 'score', 'promises', 'holidays', 'prayer'] },
    study:{ label:'Study day', show:['top3', 'score', 'prayer', 'away', 'today', 'weather'] },
    money:{ label:'Money day', show:['pay', 'since', 'score', 'promises', 'holidays', 'top3'] }
  };
  const ALEX = { name:'Alexandria', lat:31.2001, lon:29.9187 };
  let layout = null, layoutBroken = false;
  async function loadLayout(){
    const r = await safe(db().from('portal_user_prefs').select('cards').eq('user_id', uid()).maybeSingle());
    layoutBroken = !!r.error;
    const c = (r.data && r.data.cards) || {};
    layout = {
      order:Array.isArray(c.order) ? c.order.filter(k => CARDS[k]) : [],
      hidden:Array.isArray(c.hidden) ? c.hidden.filter(k => CARDS[k]) : [],
      wide:Array.isArray(c.wide) ? c.wide.filter(k => CARDS[k]) : ['top3'],
      cities:(Array.isArray(c.cities) ? c.cities : [ALEX]).filter(x => x && typeof x.name === 'string' && isFinite(x.lat) && isFinite(x.lon)).slice(0, 5)
    };
  }
  async function saveLayout(){
    if (layoutBroken) return say('Couldn’t load your saved layout, so this change is not saved.');
    const r = await safe(db().from('portal_user_prefs').upsert({ user_id:uid(), cards:layout, updated_at:new Date().toISOString() }, { onConflict:'user_id' }));
    if (r.error) say('Couldn’t save the layout. Try again.');
  }
  const ordered = () => { const base = layout.order.length ? layout.order : ORDERS[phase()]; return base.concat(Object.keys(CARDS).filter(k => !base.includes(k))); };

  // ---------- data ----------
  async function gather(){
    const d = db(), me = uid(), t = today(), owner = isOwner(), none = Promise.resolve({ data:[] });
    const q = await Promise.all([
      safe(d.from('deals').select('id,kind,state,county,stage,follow_up,inspection_ends,closing_on,closed_on,created_at,owner').limit(1000)),
      safe(d.from('portal_tasks').select('id,title,due_on,link,done_at').eq('assigned_to', me).is('done_at', null).lte('due_on', t).order('due_on').limit(50)),
      safe(d.from('portal_promises').select('id,to_whom,what,due,done_at,created_at').order('done_at', { ascending:true, nullsFirst:true }).order('due', { ascending:true, nullsFirst:false }).limit(100)),
      safe(d.rpc('portal_my_today')),
      owner ? safe(d.from('me_study_blocks').select('subject,topic,done,done_minutes').eq('day', t)) : none,
      owner ? safe(d.from('me_gym_sessions').select('minutes').eq('day', t)) : none,
      owner ? safe(d.from('cash_entries').select('kind,category,amount,currency,fx_rate,entry_date').ilike('category', 'savings').gte('entry_date', t.slice(0, 8) + '01').lte('entry_date', t)) : none,
      safe(d.from('portal_tasks').select('title,done_at').eq('assigned_to', me).gte('done_at', dayStart())),
      owner ? safe(d.from('me_work_log').select('text,status,at').eq('day', t).order('at')) : none,
      safe(d.from('shifts').select('shift_date,offers').eq('user_id', me).gt('offers', 0).order('shift_date', { ascending:false }).limit(1)),
      safe(d.from('live_status').select('mode').eq('user_id', me).maybeSingle())
    ]);
    // Only my own deals drive a rep's list. Amr sees everyone's.
    const deals = (q[0].data || []).filter(x => owner || !x.owner || x.owner === me);
    return { deals, dealsErr:!!q[0].error, due:q[1].data || [], promises:q[2].data || [], promisesErr:!!q[2].error, nums:(q[3].data && q[3].data[0]) || null,
      study:q[4].data || [], gym:q[5].data || [], saved:q[6].data || [], done:q[7].data || [], log:q[8].data || [], offer:(q[9].data || [])[0], live:q[10].data };
  }

  // ---------- cards ----------
  const row = (a, b, href) => (href ? '<a class="p-row" href="' + esc(href) + '">' : '<div class="p-row">') + '<span>' + esc(a) + '</span>' + (b ? '<span class="hc-side">' + esc(b) + '</span>' : '') + (href ? '</a>' : '</div>');
  const none = t => '<p class="p-empty">' + esc(t) + '</p>';
  const dealName = d => [d.kind === 'land' ? 'Land' : d.kind === 'house' ? 'House' : 'Deal', d.county, d.state].filter(Boolean).join(' · ');
  function threeThings(D){
    const t = today(), list = [];
    D.deals.filter(d => !d.closed_on && d.stage === 'contract').forEach(d => {
      [['Inspection ends', d.inspection_ends], ['Closing', d.closing_on]].forEach(x => { if (x[1] && x[1] >= t && between(t, x[1]) <= 3) list.push({ w:between(t, x[1]), text:x[0] + ' ' + short(x[1]) + ': ' + dealName(d), tag:'Contract', href:'/app/deals/' }); });
    });
    D.deals.filter(d => !d.closed_on && d.follow_up && d.follow_up <= t).sort((a, b) => a.follow_up.localeCompare(b.follow_up)).forEach(d =>
      list.push({ w:10 - Math.min(9, between(d.follow_up, t)), text:'Follow up: ' + dealName(d), tag:d.follow_up < t ? plural(between(d.follow_up, t), 'day') + ' late' : 'Due today', href:'/app/deals/' }));
    D.due.forEach(x => list.push({ w:x.due_on < t ? 5 : 8, text:x.title, tag:x.due_on < t ? 'Task, late' : 'Task, today', href:'#tasks' }));
    D.promises.filter(p => !p.done_at && p.due && p.due <= t).forEach(p => list.push({ w:6, text:'You promised ' + p.to_whom + ': ' + p.what, tag:p.due < t ? 'Late' : 'Today', href:'' }));
    if (D.lesson) list.push({ w:20, text:'Next lesson: ' + D.lesson.title, tag:'Learning', href:D.lesson.href });
    return list.sort((a, b) => a.w - b.w).slice(0, 3);
  }
  const egp = e => e.currency === 'EGP' ? Number(e.amount) : Number(e.amount) * (Number(e.fx_rate) || 0);
  function scoreParts(D){
    const out = [{ label:'Dials', v:D.nums ? D.nums.dials || 0 : 0, show:D.nums ? String(D.nums.dials || 0) : '–', href:'#track' }];
    if (isOwner()) {
      const mins = D.study.reduce((n, x) => n + (x.done_minutes || 0), 0), gym = D.gym.reduce((n, x) => n + (x.minutes || 0), 0), saved = D.saved.reduce((n, x) => n + egp(x), 0);
      out.push({ label:'Study minutes', v:mins, show:String(mins), href:'#me' }, { label:'Gym minutes', v:gym, show:String(gym), href:'#me' },
        { label:'Saved this month, EGP', v:D.saved.length ? saved : 0, show:Math.round(saved).toLocaleString('en-US'), href:'#overview' });
    }
    return out;
  }
  function didToday(D){
    const items = [];
    D.done.forEach(x => items.push({ at:x.done_at, text:'Finished task: ' + x.title }));
    D.log.forEach(x => items.push({ at:x.at, text:x.text }));
    D.promises.filter(p => p.done_at && p.done_at >= dayStart()).forEach(p => items.push({ at:p.done_at, text:'Kept a promise to ' + p.to_whom + ': ' + p.what }));
    D.study.filter(x => x.done || x.done_minutes).forEach(x => items.push({ at:'', text:'Studied ' + [x.subject, x.topic].filter(Boolean).join(': ') }));
    D.gym.forEach(x => items.push({ at:'', text:'Gym, ' + plural(x.minutes || 0, 'minute') }));
    D.deals.filter(d => d.created_at >= dayStart()).forEach(d => items.push({ at:d.created_at, text:'Added a deal: ' + dealName(d) }));
    return items.sort((a, b) => String(a.at || '9').localeCompare(String(b.at || '9')));
  }
  function body(k, D){
    if (k === 'top3') {
      const l = threeThings(D);
      return l.length ? '<ol class="hc-top">' + l.map(x => '<li>' + (x.href ? '<a href="' + esc(x.href) + '">' + esc(x.text) + '</a>' : '<span>' + esc(x.text) + '</span>') + '<span class="p-pill is-plain">' + esc(x.tag) + '</span></li>').join('') + '</ol>'
        : none(D.dealsErr ? 'Couldn’t load your deals. Refresh to try again.' : 'Nothing is due today.');
    }
    if (k === 'score') {
      const s = scoreParts(D), done = s.filter(x => x.v > 0).length;
      return '<p class="hc-big">' + done + ' <small>of ' + s.length + ' started today</small></p><div class="hc-score">' + s.map(x => '<a href="' + x.href + '"><b>' + esc(x.show) + '</b><span>' + esc(x.label) + '</span></a>').join('') + '</div>';
    }
    if (k === 'start') {
      const on = D.live && D.live.mode;
      return '<button type="button" class="p-btn hc-start" data-hc="start">' + (isOwner() ? 'Start my calling day' : on ? 'Open my queue' : 'Start my shift') + '</button>' +
        '<p class="note">' + (isOwner() ? 'Opens the call queue and reads your three things out loud.' : on ? 'You are already clocked in.' : 'Clocks you in, opens the call queue and reads your three things out loud.') + '</p>';
    }
    if (k === 'today') { const l = didToday(D); return l.length ? l.slice(-10).map(x => row(x.text, x.at ? fmtTime(x.at) : '')).join('') : none('Nothing logged yet today.'); }
    if (k === 'away') {
      const rec = D.recents || [];
      return (D.gap ? '<p class="note">Last time here: ' + esc(fmtDay(D.gap, { month:'short', day:'numeric' }) + ', ' + fmtTime(D.gap)) + '. New notifications since then: ' + D.fresh + '. <a href="#notifications">See them</a></p>' : '') +
        (rec.length ? rec.slice(0, 4).map(x => row(x.label, '', x.href)).join('') : none('Pages you open will show here.'));
    }
    if (k === 'promises') {
      if (D.promisesErr) return none('Couldn’t load your promises. Refresh to try again.');
      const open = D.promises.filter(p => !p.done_at), t = today();
      return (open.length ? open.slice(0, 8).map(p => '<div class="p-row hc-prom"><span><b>' + esc(p.to_whom) + '</b> ' + esc(p.what) + '</span><span class="hc-side">' + (p.due ? '<span class="p-pill' + (p.due < t ? ' is-no' : ' is-plain') + '">' + esc(short(p.due)) + '</span>' : '') +
          '<button type="button" class="p-btn is-ghost" data-hc="kept" data-id="' + p.id + '">Kept</button></span></div>').join('') : none('No open promises.')) +
        '<form class="hc-form" data-hc-form="promise"><input name="who" required maxlength="120" placeholder="Who" aria-label="Who did you promise"><input name="what" required maxlength="300" placeholder="What you promised" aria-label="What you promised">' +
        '<input name="due" type="date" aria-label="By when"><button class="p-btn" type="submit">Add</button></form>';
    }
    if (k === 'since') {
      const t = today(), max = a => a.filter(Boolean).sort().pop();
      const line = (label, iso) => row(label, iso ? (between(iso, t) <= 0 ? 'Today' : plural(between(iso, t), 'day') + ' ago') : 'No record yet');
      return line('Last new deal', max(D.deals.map(d => d.created_at && isoDay(new Date(d.created_at))))) + line('Last offer logged', D.offer && D.offer.shift_date) + line('Last closing', max(D.deals.map(d => d.closed_on)));
    }
    if (k === 'pay') {
      const p = D.pay; if (!p) return none('Couldn’t load pay. Open Payroll to check.');
      const owed = (p.people || []).filter(x => Number(x.owed) > 0);
      return row('Next pay day', p.pay_day ? fmtDay(p.pay_day, { weekday:'short', month:'short', day:'numeric' }) : 'Not set', '#payroll') +
        (owed.length ? owed.map(x => row(x.name, '$' + Number(x.owed).toFixed(2), '#payroll')).join('') : none('Nothing owed for this cycle yet.'));
    }
    if (k === 'prayer') {
      const h = +cairo({ hour:'numeric', hourCycle:'h23' }) % 24 + (+cairo({ minute:'numeric' })) / 60, p = prayerTimes(new Date(), ALEX.lat, ALEX.lon, cairoOffset());
      const next = p.find(x => x[0] !== 'Sunrise' && x[1] > h);
      return p.map(x => '<div class="p-row' + (next && next[0] === x[0] ? ' hc-next' : '') + '"><span>' + x[0] + (next && next[0] === x[0] ? ' <span class="p-pill">Next</span>' : '') + '</span><span class="hc-side">' + clockOf(x[1]) + '</span></div>').join('') +
        '<p class="note">Alexandria, worked out with the Egyptian method. Your mosque may differ by a minute or two.</p>';
    }
    if (k === 'holidays') return nextHolidays(today(), 4).map(x => row(x.name + ' · ' + (x.bank && x.market ? 'banks and markets closed' : x.bank ? 'banks closed' : 'markets closed'),
      between(today(), x.day) === 0 ? 'Today' : short(x.day) + ' · ' + plural(between(today(), x.day), 'day'))).join('');
    if (k === 'weather') return '<div data-hc-weather><p class="p-loading">Loading…</p></div>' +
      '<form class="hc-form" data-hc-form="city"><input name="city" required maxlength="60" placeholder="Add a city, like Detroit" aria-label="Add a city"><button class="p-btn" type="submit">Add</button></form>';
    return '';
  }

  // ---------- weather (open-meteo, free, no key) ----------
  const SKY = c => c === 0 ? 'Clear' : c <= 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Thunderstorm';
  const wCache = {};
  async function weather(el){
    const out = await Promise.all(layout.cities.map(async (c, i) => {
      const key = c.lat + ',' + c.lon;
      try {
        if (!wCache[key] || Date.now() - wCache[key].at > 30 * 60e3) {
          const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + encodeURIComponent(c.lat) + '&longitude=' + encodeURIComponent(c.lon) + '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto');
          if (!r.ok) throw new Error('weather');
          wCache[key] = { at:Date.now(), v:await r.json() };
        }
        const v = wCache[key].v, n = x => Math.round(x) + '°C';
        return '<div class="p-row"><span><b>' + esc(c.name) + '</b> ' + SKY(v.current.weather_code) + '</span><span class="hc-side">' + n(v.current.temperature_2m) + ' <small>' + n(v.daily.temperature_2m_min[0]) + ' to ' + n(v.daily.temperature_2m_max[0]) + '</small>' +
          (i ? '<button type="button" class="hc-x" data-hc="city-x" data-i="' + i + '" aria-label="Remove ' + esc(c.name) + '">×</button>' : '') + '</span></div>';
      } catch(e){ return row(c.name, 'Weather not available'); }
    }));
    el.innerHTML = out.join('');
  }

  // ---------- drawing ----------
  let data = null, host = null, editing = false;
  const PHASE_TXT = { prep:'Getting ready: your shift starts at 4 PM.', shift:'Shift hours.', wrap:'Wrap-up: what got done, and what waits for tomorrow.' };
  const allowed = k => k !== 'pay' || isOwner();
  function panel(){
    const list = ordered().filter(allowed);
    return '<div class="p-card hc-panel"><div class="hc-presets">' + Object.keys(PRESETS).filter(k => k !== 'owner' || isOwner()).map(k => '<button type="button" class="p-btn is-ghost" data-hc="preset" data-k="' + k + '">' + PRESETS[k].label + '</button>').join('') +
      '<button type="button" class="p-btn is-ghost" data-hc="preset" data-k="">By time of day</button></div>' +
      list.map((k, i) => '<div class="hc-edit"><label><input type="checkbox" data-hc-show="' + k + '"' + (layout.hidden.includes(k) ? '' : ' checked') + '> ' + esc(CARDS[k]) + '</label><span>' +
        '<button type="button" class="p-btn is-ghost" data-hc="wide" data-k="' + k + '" aria-pressed="' + layout.wide.includes(k) + '">Wide</button>' +
        '<button type="button" class="p-btn is-ghost" data-hc="up" data-k="' + k + '" aria-label="Move ' + esc(CARDS[k]) + ' up"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button type="button" class="p-btn is-ghost" data-hc="down" data-k="' + k + '" aria-label="Move ' + esc(CARDS[k]) + ' down"' + (i < list.length - 1 ? '' : ' disabled') + '>↓</button></span></div>').join('') + '</div>';
  }
  function draw(){
    if (!host || !host.isConnected || !data) return;
    const list = ordered().filter(k => allowed(k) && !layout.hidden.includes(k));
    host.innerHTML = '<section aria-labelledby="hcH" class="hc"><div class="r59-now-head"><h2 class="p-h2" id="hcH">Your day <small>' + esc(PHASE_TXT[phase()]) + '</small></h2>' +
      '<button type="button" class="p-btn is-ghost" data-hc="custom" aria-expanded="' + editing + '">Change cards</button></div>' +
      '<p class="note" id="hcMsg" role="status"></p>' + (editing ? panel() : '') +
      '<div class="hc-grid">' + list.map(k => '<section class="p-card hc-card' + (layout.wide.includes(k) ? ' is-wide' : '') + '" data-card="' + k + '"><div class="p-card-head"><h2>' + esc(CARDS[k]) + '</h2></div>' + body(k, data) + '</section>').join('') + '</div>' +
      '<div class="hc-thumb">' + (list.includes('start') ? '<button type="button" class="p-btn" data-hc="start">' + (isOwner() ? 'Start calling' : 'Start shift') + '</button>' : '') +
      '<button type="button" class="p-btn is-ghost" data-hc="quick">Quick add</button><button type="button" class="p-btn is-ghost" data-hc="search">Search</button></div></section>';
    const w = host.querySelector('[data-hc-weather]'); if (w) weather(w);
  }
  function speak(){
    const l = threeThings(data);
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(l.length ? 'Your ' + l.length + ' things today. ' + l.map((x, i) => (i + 1) + '. ' + x.text + '. ' + x.tag + '.').join(' ') : 'Nothing is due today.');
    u.lang = 'en-US'; speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  async function onClick(e){
    const b = e.target.closest('[data-hc]'); if (!b) return;
    const a = b.dataset.hc, k = b.dataset.k;
    if (a === 'custom') { editing = !editing; draw(); }
    else if (a === 'start') {
      speak();
      if (!isOwner() && !(data.live && data.live.mode) && T().clock) T().clock('run');
      location.hash = '#queue';
    } else if (a === 'quick') { const q = document.querySelector('[data-quick], #quickAddBtn, button[aria-label="Quick add"]'); if (q) { e.stopPropagation(); q.click(); } }
    else if (a === 'search') { location.hash = '#search'; }
    else if (a === 'preset') {
      if (!k) { layout.order = []; layout.hidden = []; }
      else { const p = PRESETS[k]; layout.order = p.show.concat(Object.keys(CARDS).filter(x => !p.show.includes(x))); layout.hidden = Object.keys(CARDS).filter(x => !p.show.includes(x)); }
      draw(); saveLayout();
    } else if (a === 'wide') { layout.wide = layout.wide.includes(k) ? layout.wide.filter(x => x !== k) : layout.wide.concat(k); draw(); saveLayout(); }
    else if (a === 'up' || a === 'down') {
      const list = ordered(), seen = list.filter(allowed), i = seen.indexOf(k), other = seen[i + (a === 'up' ? -1 : 1)];
      if (!other) return;
      const x = list.indexOf(k), y = list.indexOf(other); list[x] = other; list[y] = k; layout.order = list; draw(); saveLayout();
    } else if (a === 'kept') {
      b.disabled = true;
      const now = new Date().toISOString(), r = await safe(db().from('portal_promises').update({ done_at:now }).eq('id', b.dataset.id));
      if (r.error) { b.disabled = false; return say('Couldn’t save. Try again.'); }
      const p = data.promises.find(x => String(x.id) === b.dataset.id); if (p) p.done_at = now; draw();
    } else if (a === 'city-x') { layout.cities.splice(+b.dataset.i, 1); draw(); saveLayout(); }
  }
  function onChange(e){
    const c = e.target.closest('[data-hc-show]'); if (!c) return;
    const k = c.dataset.hcShow;
    layout.hidden = c.checked ? layout.hidden.filter(x => x !== k) : layout.hidden.concat(k); draw(); saveLayout();
  }
  async function onSubmit(e){
    const f = e.target.closest('[data-hc-form]'); if (!f) return;
    e.preventDefault();
    const btn = f.querySelector('button'); if (btn.disabled) return; btn.disabled = true;
    if (f.dataset.hcForm === 'promise') {
      const row = { to_whom:f.who.value.trim(), what:f.what.value.trim(), due:f.due.value || null };
      if (!row.to_whom || !row.what) { btn.disabled = false; return; }
      const r = await safe(db().from('portal_promises').insert(row).select('id,to_whom,what,due,done_at,created_at').single());
      if (r.error || !r.data) { btn.disabled = false; return say('Couldn’t save the promise. Try again.'); }
      data.promises.push(r.data); draw();
    } else {
      const name = f.city.value.trim();
      if (layout.cities.length >= 5) { btn.disabled = false; return say('Five cities is the limit. Remove one first.'); }
      try {
        const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=' + encodeURIComponent(name));
        const hit = ((await r.json()).results || [])[0];
        if (!hit) { btn.disabled = false; return say('No city found with that name.'); }
        layout.cities.push({ name:hit.name + (hit.admin1 ? ', ' + hit.admin1 : ''), lat:hit.latitude, lon:hit.longitude }); draw(); saveLayout();
      } catch(err){ btn.disabled = false; say('Couldn’t look up the city. Try again.'); }
    }
  }

  // Where did I leave off: when this device was last used, and what arrived since
  const SEEN = 'nx-seen';
  let lastSeen = '';
  try { lastSeen = localStorage.getItem(SEEN) || ''; const mark = () => localStorage.setItem(SEEN, new Date().toISOString()); addEventListener('pagehide', mark); setInterval(mark, 5 * 60e3); setTimeout(mark, 15e3); } catch(e){}

  async function mount(el, opts){
    if (!el || !uid()) return;
    host = el;
    if (!el.dataset.hcOn) { el.dataset.hcOn = '1'; el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit); }
    if (!el.innerHTML) el.innerHTML = '<p class="p-loading">Loading your day…</p>';
    try {
      await loadLayout();
      const D = await gather();
      const prefs = await safe(db().from('portal_user_prefs').select('recents').eq('user_id', uid()).maybeSingle());
      D.recents = ((prefs.data && prefs.data.recents) || []).filter(x => x && /^(#|\/)[^\s]*$/.test(x.href || '') && !/^#(home|admin|portal)$/.test(x.href));
      D.gap = lastSeen && Date.now() - new Date(lastSeen).getTime() > 8 * 36e5 ? lastSeen : '';
      D.fresh = 0;
      if (D.gap) { const n = await safe(db().from('notifications').select('id', { count:'exact', head:true }).eq('user_id', uid()).gt('created_at', D.gap)); D.fresh = n.count || 0; }
      if (isOwner()) { const p = await safe(db().rpc('payroll_preview')); D.pay = p.error ? null : p.data; }
      D.lesson = opts && opts.lesson ? await opts.lesson().catch(() => null) : null;
      if (!el.isConnected) return;
      data = D; host = el; draw();
    } catch(e){ if (el.isConnected) el.innerHTML = '<p class="p-card p-empty">Couldn’t load your day. Refresh to try again.</p>'; }
  }

  // ---------- Notifications page ----------
  const KIND = k => String(k || 'other').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
  const okLink = l => { const h = String(l || '').replace(/^\/app\//, ''); return /^(#|\/)[^\s]{0,200}$/.test(h) && !/^\/\//.test(h) ? h : ''; };
  V.notifications = { title:'Notifications', sec:'everyone', async open(el, ok){
    const bodyEl = PX.page(el, 'Work', 'Notifications', 'Everything the bell has ever told you, newest first.');
    const S = { list:[], kind:'', unread:false, more:false, err:false };
    async function fetchPage(){
      let q = db().from('notifications').select('id,kind,title,body,link,created_at,read_at').eq('user_id', uid()).order('created_at', { ascending:false }).range(S.list.length, S.list.length + 99);
      const r = await safe(q);
      S.err = !!r.error;
      if (!r.error) { S.list = S.list.concat(r.data || []); S.more = (r.data || []).length === 100; }
    }
    function render(){
      const kinds = Array.from(new Set(S.list.map(n => n.kind))).sort();
      const shown = S.list.filter(n => (!S.kind || n.kind === S.kind) && (!S.unread || !n.read_at));
      bodyEl.innerHTML = '<div class="p-card hc-filters"><label>Type <select data-nf="kind"><option value="">All types</option>' + kinds.map(k => '<option value="' + esc(k) + '"' + (k === S.kind ? ' selected' : '') + '>' + esc(KIND(k)) + '</option>').join('') + '</select></label>' +
        '<label><input type="checkbox" data-nf="unread"' + (S.unread ? ' checked' : '') + '> Unread only</label>' +
        '<button type="button" class="p-btn is-ghost" data-nf="all"' + (shown.some(n => !n.read_at) ? '' : ' disabled') + '>Mark these as read</button></div>' +
        '<p class="note" role="status" data-nf-msg></p>' +
        (S.err ? '<p class="p-card p-empty">Couldn’t load notifications. Refresh to try again.</p>' : shown.length ? '<div class="p-card">' + shown.map(n =>
          '<div class="p-row hc-note' + (n.read_at ? '' : ' is-new') + '"><span><b>' + (okLink(n.link) ? '<a href="' + esc(okLink(n.link)) + '">' + esc(n.title) + '</a>' : esc(n.title)) + '</b>' + (n.body ? '<small>' + esc(n.body) + '</small>' : '') + '</span>' +
          '<span class="hc-side"><span class="p-pill is-plain">' + esc(KIND(n.kind)) + '</span><small>' + esc(fmtDay(n.created_at, { month:'short', day:'numeric' }) + ', ' + fmtTime(n.created_at)) + '</small></span></div>').join('') + '</div>'
          : '<p class="p-card p-empty">No notifications here.</p>') +
        (S.more ? '<button type="button" class="p-btn is-ghost" data-nf="more">Show older</button>' : '');
    }
    bodyEl.addEventListener('change', e => { const c = e.target.closest('[data-nf]'); if (!c) return; if (c.dataset.nf === 'kind') S.kind = c.value; else if (c.dataset.nf === 'unread') S.unread = c.checked; render(); });
    bodyEl.addEventListener('click', async e => {
      const b = e.target.closest('button[data-nf]'); if (!b) return;
      b.disabled = true;
      if (b.dataset.nf === 'more') { await fetchPage(); return render(); }
      const ids = S.list.filter(n => !n.read_at && (!S.kind || n.kind === S.kind)).map(n => n.id), now = new Date().toISOString();
      const r = await safe(db().from('notifications').update({ read_at:now }).in('id', ids));
      if (r.error) { b.disabled = false; const m = bodyEl.querySelector('[data-nf-msg]'); if (m) m.textContent = 'Couldn’t save. Try again.'; return; }
      S.list.forEach(n => { if (ids.includes(n.id)) n.read_at = now; }); render();
    });
    await fetchPage(); if (ok()) render();
  } };

  window.HomeCards = { mount, prayerTimes, holidays };
})();
