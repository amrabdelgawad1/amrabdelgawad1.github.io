// Lane 6 batch 4 (Dec 22 2026), Me area (Amr only): #mybook with one tab per part, and "This week in numbers" on #weekreview.
//   trips, vault, notes, ideas, bucket list, letters, time audit (with focus by project and hour), screen time, prayer, Quran, charity.
// Database (owner only): me_book, me_vault. Numbers read the tables the other Me pages already write.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { $, esc, safe, isOwner, fmtDay, fmtTime, card, empty, failed, bar, widths } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const CAI = 'Africa/Cairo';
  const dayIn = d => new Intl.DateTimeFormat('en-CA', { timeZone:CAI, year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
  const today = () => dayIn(new Date());
  const date = iso => new Date(iso + 'T12:00:00Z');
  const addDays = (iso, n) => { const d = date(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const monday = iso => addDays(iso, -((date(iso).getUTCDay() + 6) % 7));
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const n0 = v => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits:2 });
  const hrs = m => (Math.round(m / 6) / 10).toFixed(1);
  const hourName = h => ((h % 12) || 12) + ' ' + (h < 12 ? 'AM' : 'PM');

  const TABS = [['trips', 'Trips'], ['vault', 'Vault'], ['notes', 'Notes'], ['ideas', 'Ideas'], ['bucket', 'Bucket list'], ['letters', 'Letters'], ['time', 'Time audit'], ['screen', 'Screen time'], ['prayer', 'Prayer'], ['quran', 'Quran'], ['charity', 'Charity']];
  const KINDS = { trips:['trip', 'pack'], vault:[], notes:['note'], ideas:['idea'], bucket:['bucket'], letters:['letter'], time:['hours'], screen:['screen', 'goal'], prayer:['prayer'], quran:['quran', 'goal'], charity:['charity'] };
  const PACK = ['Passport', 'Tickets', 'Phone charger', 'Medicine', 'Clothes', 'Laptop and headset', 'Cash and cards'];
  const PRAYERS = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];
  const PSTATE = [['', 'Not marked'], ['ontime', 'On time'], ['late', 'Late'], ['missed', 'Missed']];
  const CATS = [['work', 'Work'], ['calls', 'Calls'], ['study', 'Study'], ['gym', 'Gym'], ['sleep', 'Sleep'], ['personal', 'Personal'], ['rest', 'Rest'], ['focus', 'Focus'], ['other', 'Other']];
  const catName = k => (CATS.find(c => c[0] === k) || CATS[CATS.length - 1])[1];

  // ---------- small pieces ----------
  const inp = (name, label, attrs, val) => '<input name="' + name + '" aria-label="' + label + '" placeholder="' + label + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>';
  const dated = (name, label, val, attrs) => '<label class="l6-when"><span>' + label + '</span><input type="date" name="' + name + '" value="' + esc(val || '') + '" ' + (attrs || '') + '></label>';
  const sel = (name, label, list, val) => '<select name="' + name + '" aria-label="' + label + '">' + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const area = (name, label, val, max) => '<textarea name="' + name + '" rows="4" maxlength="' + (max || 20000) + '" aria-label="' + label + '" placeholder="' + label + '">' + esc(val || '') + '</textarea>';
  const form = (what, inner, btnText) => '<form class="l6-form" data-l6-b="' + what + '">' + inner + '<button class="p-btn" type="submit">' + (btnText || 'Save') + '</button></form>';
  const text = s => s ? '<br><span class="l6-pre">' + esc(s) + '</span>' : '';
  const btn = (act, id, label, more) => '<button type="button" class="p-btn is-ghost" data-l6-bact="' + act + '" data-id="' + id + '"' + (more || '') + '>' + label + '</button>';
  const tile = (v, label, sub) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + esc(label) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';

  // ---------- the vault lock ----------
  const CHECK = 'talents-vault-ok', MAXFILE = 2 * 1024 * 1024;
  let vkey = null, vtimer = 0;
  const lock = () => { vkey = null; clearTimeout(vtimer); };
  const keepOpen = () => { clearTimeout(vtimer); vtimer = setTimeout(lock, 10 * 60000); };
  addEventListener('hashchange', () => { if (location.hash !== '#mybook/vault') lock(); });
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function derive(pass, salt, iter){
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name:'PBKDF2', salt, iterations:iter, hash:'SHA-256' }, base, { name:'AES-GCM', length:256 }, false, ['encrypt', 'decrypt']);
  }
  async function lockBytes(key, bytes){ const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, key, bytes); return { iv:b64(iv), ct:b64(ct) }; }
  const openBytes = (key, iv, ct) => crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(iv) }, key, unb64(ct));
  const lockObj = (key, o) => lockBytes(key, te.encode(JSON.stringify(o)));
  const openObj = async (key, iv, ct) => JSON.parse(td.decode(await openBytes(key, iv, ct)));

  V.mybook = { title:'Notes and plans', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1];
    const tab = KINDS[part] ? part : 'notes';
    const body = PX.page(el, 'Me', 'Notes and plans', 'Trips, documents, notes, ideas and private trackers. Only you can see them.');
    let list = [], extra = {}, vault = [], note = '', sure = '', edit = null, find = '';

    async function load(){
      let r = { data:[] };
      if (tab === 'vault') { r = await q(db().from('me_vault').select('id,is_check,salt,iter,meta_iv,meta_ct,created_at').order('created_at', { ascending:false })); vault = r.data || []; }
      else r = await q(db().from('me_book').select('*').in('kind', KINDS[tab]).order('day', { ascending:false }).order('created_at', { ascending:false }).limit(1000));
      if (tab === 'time' && !r.error) {
        const since = addDays(today(), -27);
        const [blocks, focus, study, gym, sleep] = await Promise.all([
          q(db().from('me_day_blocks').select('day,starts,ends,kind').gte('day', since).limit(1000)),
          q(db().from('me_focus_log').select('label,started_at,minutes').gte('started_at', since + 'T00:00:00Z').limit(1000)),
          q(db().from('me_study_blocks').select('day,done_minutes').gte('day', since).limit(1000)),
          q(db().from('me_gym_sessions').select('day,minutes').gte('day', since).limit(1000)),
          q(db().from('me_sleep_log').select('day,slept_at,woke_at').gte('day', since).limit(100))
        ]);
        extra = { blocks:blocks.data || [], focus:focus.data || [], study:study.data || [], gym:gym.data || [], sleep:sleep.data || [] };
      }
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      if (tab !== 'vault') list = r.data || [];
      draw();
    }
    const of = k => list.filter(x => x.kind === k);
    const del = id => btn('del', id, sure === String(id) ? 'Tap again to remove' : 'Remove');
    const rows = (items, html) => items.length ? items.map(x => '<div class="p-row l6-row" data-find="' + esc([x.title, x.body, (x.data || {}).tags].filter(Boolean).join(' ').toLowerCase()) + '"><span class="l6-grow">' + html(x) + '</span><span class="l6-acts">' + del(x.id) + '</span></div>').join('') : empty('Nothing here yet.');
    const search = () => '<input type="search" class="l6-search" data-l6-find aria-label="Search" placeholder="Search" value="' + esc(find) + '">';

    const VIEW = {
      trips(){
        return of('trip').sort((a, b) => b.day.localeCompare(a.day)).map(t => {
          const items = of('pack').filter(x => x.parent_id === t.id).sort((a, b) => a.created_at.localeCompare(b.created_at)), got = items.filter(x => x.done_at).length;
          return card(t.title, '<span>' + esc(day(t.day)) + (t.due ? ' – ' + esc(day(t.due)) : '') + '</span>', (items.length ? '<div class="p-row l6-bar"><span>Packed</span>' + bar(got, items.length) + '<b>' + got + ' / ' + items.length + '</b></div>' : '') +
            items.map(x => '<div class="p-row l6-row"><label class="l6-grow"><input type="checkbox" data-l6-tick="' + x.id + '"' + (x.done_at ? ' checked' : '') + '> <span>' + esc(x.title) + '</span></label><span class="l6-acts">' + del(x.id) + '</span></div>').join('') + text(t.body) +
            form('pack', '<input type="hidden" name="trip" value="' + t.id + '">' + inp('title', 'Add to pack or to check', 'maxlength="200" required'), 'Add') + '<div class="l6-chips">' + (items.length ? '' : btn('preset', t.id, 'Add the usual list')) + del(t.id) + '</div>');
        }).join('') + card('New trip', '', form('trip', inp('title', 'Where to', 'maxlength="200" required') + dated('day', 'Leaving', today(), 'required') + dated('due', 'Back', '') + area('body', 'Plan, bookings and addresses', ''), 'Create'));
      },
      vault(){
        if (!(window.crypto && crypto.subtle)) return '<p class="p-card p-empty">This browser can’t encrypt. Open the portal in an up-to-date browser.</p>';
        const check = vault.find(x => x.is_check);
        const warn = '<p class="note"><b>A lost passphrase can’t be recovered.</b> <span>Files are locked in this browser before they are saved.</span></p>';
        if (!check) return card('Set your vault passphrase', '', warn + form('vset', inp('p1', 'Passphrase (12 characters or more)', 'type="password" autocomplete="new-password" minlength="12" required') + inp('p2', 'Type it again', 'type="password" autocomplete="new-password" required'), 'Set passphrase'));
        if (!vkey) return card('Vault locked', '', form('vopen', inp('pass', 'Vault passphrase', 'type="password" autocomplete="current-password" required'), 'Unlock') + '<p class="note">It locks again when you leave this page or after 10 minutes without use.</p>');
        const files = vault.filter(x => !x.is_check);
        return card('Add a document', '<button type="button" class="p-btn is-ghost" data-l6-bact="lock">Lock now</button>', warn + form('vadd', '<input type="file" name="file" aria-label="Document" accept="image/*,application/pdf" required>' + inp('label', 'Name (optional)', 'maxlength="120"'), 'Lock and save') + '<p class="note">PDF or picture, up to 2 MB.</p>') +
          card('Your documents', '', files.length ? files.map(x => '<div class="p-row l6-row"><span class="l6-grow"><b>' + esc(x.meta ? x.meta.name : 'Locked with another passphrase.') + '</b><br><small>' + esc(day(x.created_at)) + '</small></span><span class="l6-acts">' + (x.meta ? btn('get', x.id, 'Download') : '') + del(x.id) + '</span></div>').join('') : empty('Nothing here yet.'));
      },
      notes(){
        const e = edit || {}, tags = Array.from(new Set(of('note').flatMap(x => String((x.data || {}).tags || '').split(',').map(t => t.trim()).filter(Boolean)))).sort();
        return card(edit ? 'Edit note' : 'New note', '', form('note', inp('title', 'Title', 'maxlength="200" required', e.title) + inp('tags', 'Tags, separated by commas', 'maxlength="200"', (e.data || {}).tags) + area('body', 'Note', e.body))) +
          card('Your notes', '', search() + (tags.length ? '<div class="l6-chips">' + tags.map(t => btn('tag', esc(t), esc(t))).join('') + '</div>' : '') +
            rows(of('note'), x => '<b>' + esc(x.title) + '</b> ' + String((x.data || {}).tags || '').split(',').filter(t => t.trim()).map(t => '<span class="p-pill is-plain">' + esc(t.trim()) + '</span>').join(' ') + text(x.body) + '<br>' + btn('edit', x.id, 'Edit')));
      },
      ideas(){
        const open = of('idea').filter(x => !x.done_at), sorted = of('idea').filter(x => x.done_at);
        return card('Drop an idea', '', form('idea', inp('title', 'Your idea', 'maxlength="200" required'), 'Drop it')) +
          card('To sort', '<span><b>' + open.length + '</b></span>', rows(open, x => esc(x.title) + '<br><small>' + esc(day(x.day)) + '</small><br>' + btn('tonote', x.id, 'Keep as a note') + btn('totask', x.id, 'Make a task') + btn('done', x.id, 'Sorted'))) +
          (sorted.length ? card('Sorted', '', rows(sorted.slice(0, 30), x => esc(x.title))) : '');
      },
      bucket(){
        const open = of('bucket').filter(x => !x.done_at), done = of('bucket').filter(x => x.done_at).sort((a, b) => String(b.due).localeCompare(String(a.due)));
        return card('Add to your bucket list', '', form('bucket', inp('title', 'Something to do one day', 'maxlength="200" required'), 'Add')) +
          card('Still to do', '', rows(open, x => esc(x.title) + '<br><label class="l6-when"><span>Done on</span><input type="date" data-l6-on="' + x.id + '" max="' + today() + '"></label>')) +
          card('Done', '<span><b>' + done.length + '</b></span>', rows(done, x => esc(x.title) + ' <small>' + esc(day(x.due)) + '</small>'));
      },
      letters(){
        const t = today(), nextYear = (+t.slice(0, 4) + 1) + t.slice(4).replace('-02-29', '-02-28');
        return card('Write to your future self', '', '<p class="note">The portal hides a letter until its date. It is stored unlocked, so it is a promise to yourself rather than a secret.</p>' + form('letter', inp('title', 'Title', 'maxlength="200" required') + area('body', 'Dear future me', '') + dated('due', 'Open on', nextYear, 'required min="' + addDays(t, 1) + '"'), 'Seal it')) +
          card('Your letters', '', rows(of('letter'), x => '<b>' + esc(x.title) + '</b> <small>' + esc(day(x.day)) + '</small>' + (x.due <= t ? text(x.body) : '<br><span class="p-pill is-plain"><span>Sealed until</span> ' + esc(day(x.due)) + '</span>')));
      },
      time(){
        const since = addDays(today(), -6), add = (m, k, v) => { if (v > 0) m[k] = (m[k] || 0) + v; };
        const mins = {}, span = (a, b) => { const p = s => +s.slice(0, 2) * 60 + +s.slice(3, 5); return (p(b) - p(a) + 1440) % 1440; };
        extra.blocks.filter(x => x.day >= since && x.day <= today()).forEach(x => add(mins, x.kind || 'other', span(x.starts, x.ends)));
        // Logged time replaces planned time for the same thing
        const logged = (k, v) => { if (v > 0) mins[k] = v; };
        logged('study', extra.study.filter(x => x.day >= since && x.day <= today()).reduce((a, x) => a + (+x.done_minutes || 0), 0));
        logged('gym', extra.gym.filter(x => x.day >= since).reduce((a, x) => a + (+x.minutes || 0), 0));
        logged('sleep', extra.sleep.filter(x => x.day >= since && x.slept_at && x.woke_at).reduce((a, x) => a + Math.max(0, (new Date(x.woke_at) - new Date(x.slept_at)) / 6e4), 0));
        add(mins, 'focus', extra.focus.filter(x => dayIn(new Date(x.started_at)) >= since).reduce((a, x) => a + (+x.minutes || 0), 0));
        of('hours').filter(x => x.day >= since).forEach(x => add(mins, (x.data || {}).cat || 'other', Number(x.num) * 60));
        const cats = Object.entries(mins).sort((a, b) => b[1] - a[1]), top = cats.length ? cats[0][1] : 1;
        const proj = {}, hours = {};
        extra.focus.forEach(x => { add(proj, x.label || 'Other', +x.minutes || 0); add(hours, +new Intl.DateTimeFormat('en-US', { timeZone:CAI, hour:'numeric', hourCycle:'h23' }).format(new Date(x.started_at)) % 24, +x.minutes || 0); });
        const lines = (entries, name, max) => entries.map(([k, v]) => '<div class="p-row l6-bar"><span>' + name(k) + '</span>' + bar(v, max) + '<b>' + hrs(v) + ' <small>h</small></b></div>').join('');
        const pl = Object.entries(proj).sort((a, b) => b[1] - a[1]).slice(0, 10), hl = Object.entries(hours).sort((a, b) => a[0] - b[0]);
        return card('Where the hours went', '<span>last 7 days</span>', (cats.length ? lines(cats, k => esc(catName(k)), top) : empty('Nothing logged yet.')) + '<p class="note">From your day planner, study, gym, sleep and focus logs. Focus time can overlap with the others.</p>') +
          card('Add hours by hand', '', form('hours', sel('cat', 'Category', CATS, 'work') + inp('num', 'Hours', 'type="number" min="0.25" max="24" step="0.25" required') + dated('day', 'Day', today(), 'required'), 'Add') + rows(of('hours').slice(0, 10), x => '<span>' + esc(catName((x.data || {}).cat)) + '</span> ' + n0(x.num) + ' <small>h · ' + esc(day(x.day)) + '</small>')) +
          card('Focus by project', '<span>last 28 days</span>', pl.length ? lines(pl, esc, pl[0][1]) : empty('Use the focus timer to see this.')) +
          card('Focus by time of day', '<span>Cairo time</span>', hl.length ? lines(hl, k => hourName(+k), Math.max(...hl.map(x => x[1]))) : empty('Use the focus timer to see this.'));
      },
      screen(){
        const goal = of('goal').find(x => x.title === 'screen'), g = goal ? Number(goal.num) : 2, l = of('screen'), now = l.find(x => x.day === today());
        const week = l.filter(x => x.day >= addDays(today(), -6)), met = week.filter(x => Number(x.num) >= g).length;
        return card('Today', '<span><b>' + met + '</b> <span>days met this week</span></span>', form('screen', inp('num', 'Phone-free hours', 'type="number" min="0" max="24" step="0.5" required', now && now.num) + inp('body', 'Screen time note', 'maxlength="500"', now && now.body))) +
          card('Phone-free goal', '', form('screengoal', inp('num', 'Hours a day', 'type="number" min="0" max="24" step="0.5" required', g), 'Set goal')) +
          card('Last days', '', rows(l.slice(0, 14), x => '<b>' + esc(day(x.day)) + '</b> ' + n0(x.num) + ' <span>hours</span> ' + (Number(x.num) >= g ? '✓' : '') + text(x.body)));
      },
      prayer(){
        const l = of('prayer'), t = today(), rowFor = d => l.find(x => x.day === d);
        const full = d => { const r = rowFor(d); return !!r && PRAYERS.every(p => r.data[p[0]] === 'ontime'); };
        let streak = 0; for (let d = full(t) ? t : addDays(t, -1); full(d); d = addDays(d, -1)) streak++;
        const week = []; for (let i = 0; i < 7; i++) week.push(addDays(t, -i));
        const on = week.reduce((a, d) => { const r = rowFor(d); return a + (r ? PRAYERS.filter(p => r.data[p[0]] === 'ontime').length : 0); }, 0);
        const dayForm = (d, label) => { const r = rowFor(d) || { data:{} }; return card(label, '<span>' + esc(day(d)) + '</span>', PRAYERS.map(p => '<label class="p-row l6-row"><span class="l6-grow">' + p[1] + '</span><select data-l6-pray="' + p[0] + '" data-day="' + d + '" aria-label="' + p[1] + '">' + PSTATE.map(s => '<option value="' + s[0] + '"' + ((r.data[p[0]] || '') === s[0] ? ' selected' : '') + '>' + s[1] + '</option>').join('') + '</select></label>').join('')); };
        return '<div class="p-tiles">' + tile(streak, 'days in a row with all five on time') + tile(on + ' / 35', 'on time in 7 days') + '</div>' + dayForm(t, 'Today') + dayForm(addDays(t, -1), 'Yesterday');
      },
      quran(){
        const l = of('quran'), goal = of('goal').find(x => x.title === 'quran'), per = goal ? Number(goal.num) : 4;
        const total = l.reduce((a, x) => a + (+x.num || 0), 0), now = l.find(x => x.day === today()), inKhatma = total % 604;
        let streak = 0; for (let d = now && Number(now.num) ? today() : addDays(today(), -1); l.some(x => x.day === d && Number(x.num) > 0); d = addDays(d, -1)) streak++;
        return '<div class="p-tiles">' + tile(streak, 'days in a row') + tile(Math.floor(total / 604), 'completions') + tile(n0(inKhatma) + ' / 604', 'pages in this one') + '</div>' +
          card('Today', '<span><b>' + n0(now ? now.num : 0) + ' / ' + n0(per) + '</b> <span>pages</span></span>', form('quran', inp('num', 'Pages read today', 'type="number" min="0" max="604" step="0.5" required', now && now.num) + inp('body', 'Where you stopped, or what you memorized', 'maxlength="500"', now && now.body))) +
          card('Daily goal', '', form('qurangoal', inp('num', 'Pages a day', 'type="number" min="0.5" max="604" step="0.5" required', per), 'Set goal')) +
          card('Last days', '', rows(l.slice(0, 14), x => '<b>' + esc(day(x.day)) + '</b> ' + n0(x.num) + ' <span>pages</span>' + text(x.body)));
      },
      charity(){
        const l = of('charity'), year = today().slice(0, 4), inYear = l.filter(x => x.day.slice(0, 4) === year);
        const sum = k => inYear.filter(x => (x.data || {}).type === k).reduce((a, x) => a + (+x.num || 0), 0);
        return '<div class="p-tiles">' + tile(n0(sum('zakat')), 'zakat paid this year, EGP') + tile(n0(sum('sadaqah')), 'charity this year, EGP') + '</div>' +
          card('Log a gift', '', form('charity', sel('type', 'Type', [['sadaqah', 'Charity'], ['zakat', 'Zakat']], 'sadaqah') + inp('num', 'Amount (EGP)', 'type="number" min="0" step="any" required') + inp('title', 'To whom (optional)', 'maxlength="200"') + dated('day', 'Day', today(), 'required'))) +
          card('Zakat estimate', '', '<p class="note">Enter your zakatable savings and today’s nisab, which you check yourself. The estimate is 2.5 percent. Ask a scholar about your own case.</p><form class="l6-form" data-l6-zakat>' + inp('wealth', 'Zakatable savings (EGP)', 'type="number" min="0" step="any" required') + inp('nisab', 'Nisab today (EGP)', 'type="number" min="0" step="any" required') + '<button class="p-btn" type="submit">Calculate</button></form><p role="status" data-l6-zout></p>') +
          card('Log', '', rows(l, x => '<span>' + ((x.data || {}).type === 'zakat' ? 'Zakat' : 'Charity') + '</span> <b>' + n0(x.num) + ' EGP</b> ' + esc(x.title) + ' <small>' + esc(day(x.day)) + '</small>'));
      }
    };

    function applyFind(){ const w = find.trim().toLowerCase(); body.querySelectorAll('[data-find]').forEach(r => { r.hidden = !!w && !r.dataset.find.includes(w); }); }
    function draw(){
      if (tab === 'vault' && vkey) keepOpen();
      body.innerHTML = '<nav class="l6-tabs" aria-label="Notes and plans">' + TABS.map(([k, n]) => '<a class="p-btn' + (k === tab ? '' : ' is-ghost') + '" href="#mybook/' + k + '"' + (k === tab ? ' aria-current="page"' : '') + '>' + n + '</a>').join('') + '</nav>' +
        '<p class="note" role="status">' + esc(note) + '</p>' + VIEW[tab]();
      widths(body); applyFind();
    }
    const complain = m => { note = m; const s = body.querySelector('[role=status]'); if (s) s.textContent = m; };
    const done = async r => { note = r.error ? (/duplicate|unique/i.test(r.error.message || '') ? 'That is already there.' : 'Couldn’t save. Try again.') : 'Saved.'; if (!r.error) edit = null; await load(); };
    const add = (kind, row) => db().from('me_book').insert(Object.assign({ kind, day:today() }, row));
    const change = (id, row) => db().from('me_book').update(row).eq('id', id);
    const once = (have, kind, row) => have ? change(have.id, row) : add(kind, row);
    async function openVault(){ for (const x of vault) { if (x.is_check) continue; try { x.meta = await openObj(vkey, x.meta_iv, x.meta_ct); } catch(e) { x.meta = null; } } }

    async function vaultSubmit(what, f){
      const check = vault.find(x => x.is_check);
      if (what === 'vset') {
        const p1 = f.elements.p1.value;
        if (p1.length < 12) return 'Use 12 characters or more.';
        if (p1 !== f.elements.p2.value) return 'The two don’t match.';
        const salt = crypto.getRandomValues(new Uint8Array(16)), iter = 250000, key = await derive(p1, salt, iter), c = await lockObj(key, CHECK);
        const r = await q(db().from('me_vault').insert({ is_check:true, salt:b64(salt), iter, meta_iv:c.iv, meta_ct:c.ct }));
        if (r.error) return 'Couldn’t save. Try again.';
        vkey = key; note = ''; await load(); return '';
      }
      if (what === 'vopen') {
        complain('Opening…');
        let key;
        try { key = await derive(f.elements.pass.value, unb64(check.salt), check.iter); if (await openObj(key, check.meta_iv, check.meta_ct) !== CHECK) throw 0; }
        catch(e) { return 'That passphrase doesn’t open the vault.'; }
        vkey = key; await openVault(); note = ''; draw(); return '';
      }
      const file = f.elements.file.files[0];
      if (!file) return 'Choose a file.';
      if (file.size > MAXFILE) return 'That file is larger than 2 MB.';
      if (!vkey) { draw(); return ''; }
      complain('Locking…');
      const key = vkey, meta = await lockObj(key, { name:(f.elements.label.value.trim() || file.name).slice(0, 200), file:file.name.slice(0, 200), type:file.type });
      const data = await lockBytes(key, await file.arrayBuffer());
      const r = await q(db().from('me_vault').insert({ salt:check.salt, iter:check.iter, meta_iv:meta.iv, meta_ct:meta.ct, iv:data.iv, ct:data.ct }));
      if (r.error) return 'Couldn’t save. Try again.';
      note = 'Saved.'; await load(); await openVault(); draw(); return '';
    }

    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, b = f.querySelector('button[type=submit]'), v = n => (f.elements[n] ? String(f.elements[n].value).trim() : '');
      if (f.matches('[data-l6-zakat]')) {
        const w = Math.max(0, +v('wealth') || 0), nisab = Math.max(0, +v('nisab') || 0);
        body.querySelector('[data-l6-zout]').innerHTML = w >= nisab && nisab > 0 ? '<span>Estimate</span> <b>' + n0(Math.round(w * 2.5) / 100) + ' EGP</b>' : '<span>Below the nisab you entered, so the estimate is zero.</span>';
        return;
      }
      if (b.disabled) return; b.disabled = true;
      const what = f.dataset.l6B, title = v('title'), save = async p => done(await q(p));
      if (what[0] === 'v') { const m = await vaultSubmit(what, f); if (m) { b.disabled = false; complain(m); } return; }
      if (what === 'trip') return save(add('trip', { title, day:v('day'), due:v('due') || null, body:v('body') || null }));
      if (what === 'pack') return save(add('pack', { title, parent_id:v('trip') }));
      if (what === 'note') { const row = { title, body:v('body') || null, data:{ tags:v('tags') } }; return save(edit ? change(edit.id, row) : add('note', row)); }
      if (what === 'idea') return save(add('idea', { title }));
      if (what === 'bucket') return save(add('bucket', { title }));
      if (what === 'letter') { if (!v('body')) { b.disabled = false; return complain('Write something first.'); } return save(add('letter', { title, body:v('body'), due:v('due') })); }
      if (what === 'hours') return save(add('hours', { day:v('day'), num:+v('num'), data:{ cat:v('cat') } }));
      if (what === 'screen') return save(once(of('screen').find(x => x.day === today()), 'screen', { num:+v('num'), body:v('body') || null }));
      if (what === 'screengoal') return save(once(of('goal').find(x => x.title === 'screen'), 'goal', { title:'screen', num:+v('num') }));
      if (what === 'quran') return save(once(of('quran').find(x => x.day === today()), 'quran', { num:+v('num'), body:v('body') || null }));
      if (what === 'qurangoal') return save(once(of('goal').find(x => x.title === 'quran'), 'goal', { title:'quran', num:+v('num') }));
      if (what === 'charity') return save(add('charity', { day:v('day'), num:+v('num'), title, data:{ type:v('type') } }));
    });
    body.addEventListener('change', async e => {
      const t = e.target;
      if (t.dataset.l6Tick) return done(await q(change(t.dataset.l6Tick, { done_at:t.checked ? new Date().toISOString() : null })));
      if (t.dataset.l6On && t.value) return done(await q(change(t.dataset.l6On, { done_at:new Date().toISOString(), due:t.value })));
      if (t.dataset.l6Pray) {
        const d = t.dataset.day, have = of('prayer').find(x => x.day === d), data = Object.assign({}, have && have.data, { [t.dataset.l6Pray]:t.value });
        body.querySelectorAll('[data-l6-pray]').forEach(s => { s.disabled = true; });
        return done(await q(once(have, 'prayer', { day:d, data })));
      }
    });
    body.addEventListener('input', e => { if (e.target.matches('[data-l6-find]')) { find = e.target.value; applyFind(); } });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-l6-bact]'); if (!b) return;
      const act = b.dataset.l6Bact, id = b.dataset.id, x = list.find(r => String(r.id) === id);
      if (act === 'tag') { find = id; draw(); return; }
      if (act === 'edit') { edit = x; note = ''; draw(); const i = body.querySelector('form [name=title]'); if (i) { i.focus(); i.scrollIntoView({ block:'center' }); } return; }
      if (act === 'lock') { lock(); vault.forEach(r => delete r.meta); return draw(); }
      if (act === 'del') {
        if (sure !== id) { sure = id; return draw(); }
        b.disabled = true; sure = '';
        const r = await q(db().from(tab === 'vault' ? 'me_vault' : 'me_book').delete().eq('id', id));
        note = r.error ? 'Couldn’t remove it. Try again.' : ''; await load(); if (tab === 'vault' && vkey) { await openVault(); draw(); } return;
      }
      b.disabled = true;
      if (act === 'get') {
        const m = vault.find(r => String(r.id) === id);
        const r = await q(db().from('me_vault').select('iv,ct').eq('id', id).maybeSingle());
        if (r.error || !r.data || !vkey || !m || !m.meta) { b.disabled = false; return complain('Couldn’t open it. Unlock the vault again.'); }
        keepOpen();
        // Always saved as a file, never opened inside the portal
        const url = URL.createObjectURL(new Blob([await openBytes(vkey, r.data.iv, r.data.ct)], { type:'application/octet-stream' }));
        const a = document.createElement('a'); a.href = url; a.download = m.meta.file || 'document'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
        b.disabled = false; return;
      }
      if (act === 'preset') { const r = await q(db().from('me_book').insert(PACK.map(title => ({ kind:'pack', day:today(), parent_id:id, title:document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[title] || title })))); return done(r); }
      if (!x) return;
      if (act === 'done') return done(await q(change(id, { done_at:new Date().toISOString() })));
      if (act === 'tonote') return done(await q(change(id, { kind:'note', data:{ tags:'idea' } })));
      if (act === 'totask') {
        const uid = (PX.T().user || {}).id;
        const r = await q(db().from('portal_tasks').insert({ title:x.title, assigned_to:uid, created_by:uid }));
        if (r.error) return done(r);
        return done(await q(change(id, { done_at:new Date().toISOString() })));
      }
    });
    await load();
  } };

  // ---------- "This week in numbers" on the Weekly review page ----------
  let busy = false;
  async function numbers(){
    if (busy || !isOwner() || !/^#weekreview/.test(location.hash)) return;
    const wrap = document.querySelector('#pView:not([hidden]) #pViewBody .px-body');
    if (!wrap || wrap.querySelector('.l6-nums') || !wrap.children.length || wrap.querySelector('.p-loading, .px-loading')) return;
    busy = true;
    const from = monday(today()), at = from + 'T00:00:00Z';
    const [tasks, habits, gym, study, focus, cash, sleep, deals, wins] = await Promise.all([
      q(db().from('portal_tasks').select('id').eq('assigned_to', (PX.T().user || {}).id).gte('done_at', at).limit(1000)),
      q(db().from('me_habit_log').select('done').gte('day', from).limit(1000)),
      q(db().from('me_gym_sessions').select('minutes').gte('day', from).limit(100)),
      q(db().from('me_study_blocks').select('done_minutes').gte('day', from).lte('day', addDays(from, 6)).limit(500)),
      q(db().from('me_focus_log').select('minutes').gte('started_at', at).limit(1000)),
      q(db().from('cash_entries').select('kind,amount,currency').gte('entry_date', from).lte('entry_date', today()).limit(2000)),
      q(db().from('me_sleep_log').select('slept_at,woke_at').gte('day', from).limit(20)),
      q(db().from('deal_events').select('deal_id').gte('at', at).limit(1000)),
      q(db().from('me_entries').select('id').eq('kind', 'win').gte('day', from).limit(100))
    ]);
    busy = false;
    if (!wrap.isConnected || wrap.querySelector('.l6-nums')) return;
    const sum = (r, k) => (r.data || []).reduce((a, x) => a + (+x[k] || 0), 0), count = r => r.error ? '–' : (r.data || []).length;
    const money = kind => { const l = (cash.data || []).filter(x => x.kind === kind); const egp = l.filter(x => x.currency === 'EGP').reduce((a, x) => a + +x.amount, 0), usd = l.filter(x => x.currency !== 'EGP').reduce((a, x) => a + +x.amount, 0);
      return cash.error ? '–' : [egp || !usd ? n0(Math.round(egp)) + ' EGP' : '', usd ? '$' + n0(Math.round(usd)) : ''].filter(Boolean).join(' + '); };
    const nights = (sleep.data || []).filter(x => x.slept_at && x.woke_at).map(x => (new Date(x.woke_at) - new Date(x.slept_at)) / 36e5);
    const box = document.createElement('section'); box.className = 'l6-nums'; box.classList.add('p-card');
    box.innerHTML = '<div class="p-card-head"><h2>This week in numbers</h2><span><span>since</span> ' + esc(fmtDay(from, { month:'short', day:'numeric' })) + '</span></div><div class="p-tiles">' +
      tile(count(tasks), 'tasks done') + tile((habits.data || []).filter(x => x.done !== false).length, 'habit ticks') + tile(count(gym), 'gym sessions') + tile(hrs(sum(study, 'done_minutes')), 'study hours') +
      tile(hrs(sum(focus, 'minutes')), 'focus hours') + tile(nights.length ? (nights.reduce((a, x) => a + x, 0) / nights.length).toFixed(1) : '–', 'hours of sleep a night') +
      tile(money('income'), 'money in') + tile(money('expense'), 'money out') + tile(deals.error ? '–' : new Set((deals.data || []).map(x => x.deal_id)).size, 'deals moved') + tile(count(wins), 'wins written down') + '</div>';
    wrap.prepend(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(numbers, 500); }).observe(document.body, { childList:true, subtree:true });
})();
