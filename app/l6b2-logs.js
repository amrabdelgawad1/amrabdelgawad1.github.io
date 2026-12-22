// Lane 6 batch 2 (Dec 22 2026), Me area (Amr only): #selflog with one tab per log.
//   sleep, energy, mood (locked with the journal passphrase), gratitude, reflection, wins, decisions, learning, skills, reading goal.
// Database (owner only): me_sleep_log (with rested), me_entries, me_journal_key (read), me_reading (read).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { $, esc, safe, isOwner, fmtDay, fmtTime, card, empty, failed, bar, widths, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const q = p => safe(p);
  const CAI = 'Africa/Cairo';
  const dayIn = d => new Intl.DateTimeFormat('en-CA', { timeZone:CAI, year:'numeric', month:'2-digit', day:'2-digit' }).format(d);
  const today = () => dayIn(new Date());
  // The shift runs past midnight, so until 5 AM it still counts as the day before
  const shiftDay = () => dayIn(new Date(Date.now() - 5 * 36e5));
  const cairoHour = d => +new Intl.DateTimeFormat('en-US', { timeZone:CAI, hour:'numeric', hourCycle:'h23' }).format(d) % 24;
  const day = d => fmtDay(d, { weekday:'short', month:'short', day:'numeric' });
  const hourName = h => ((h % 12) || 12) + ' ' + (h < 12 ? 'AM' : 'PM');
  // A moment as the value of a datetime-local box, in Cairo time
  const boxTime = at => { if (!at) return ''; const d = new Date(at); return dayIn(d) + 'T' + new Intl.DateTimeFormat('en-GB', { timeZone:CAI, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(d); };
  const fromBox = v => zonedToUtc(v.slice(0, 10), v.slice(11, 16), CAI);

  const TABS = [['sleep', 'Sleep'], ['energy', 'Energy'], ['mood', 'Mood'], ['gratitude', 'Gratitude'], ['reflection', 'Reflection'], ['win', 'Wins'], ['decision', 'Decisions'], ['learning', 'Learning'], ['skill', 'Skills'], ['readgoal', 'Reading goal']];
  const PROMPTS = ['What went well tonight, and what would you change?', 'Which call or task are you most glad about?', 'What got in your way, and what will you do about it tomorrow?', 'What did you learn during this shift?', 'What deserves your first hour tomorrow?'];
  const promptFor = d => PROMPTS[Math.abs(Math.floor(Date.parse(d + 'T12:00:00Z') / 864e5)) % PROMPTS.length];
  const ENERGY = ['1 Drained', '2 Low', '3 Fine', '4 Good', '5 Full'];
  const MOOD = ['1 Very low', '2 Low', '3 Okay', '4 Good', '5 Great'];
  const RESTED = ['1 Not at all', '2 A little', '3 Fairly', '4 Well', '5 Very well'];
  const LEARN = { book:'Book', course:'Course', video:'Video', other:'Other' };

  // ---------- small pieces ----------
  const select = (name, label, list, sel, blank) => '<select name="' + name + '" aria-label="' + label + '">' + (blank ? '<option value="">' + blank + '</option>' : '') +
    list.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(sel == null ? '' : sel) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const scale = (name, label, names, sel) => select(name, label, names.map((n, i) => [i + 1, n]), sel, label);
  const input = (name, label, attrs, val) => '<input name="' + name + '" aria-label="' + label + '" placeholder="' + label + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>';
  const dated = (name, label, type, val, attrs) => '<label class="l6-when"><span>' + label + '</span><input type="' + type + '" name="' + name + '" value="' + esc(val || '') + '" ' + (attrs || '') + '></label>';
  const area = (name, label, val, max) => '<textarea name="' + name + '" rows="3" maxlength="' + (max || 4000) + '" aria-label="' + label + '" placeholder="' + label + '">' + esc(val || '') + '</textarea>';
  const form = (inner, btn) => '<form class="l6-form" data-l6-log>' + inner + '<button class="p-btn" type="submit">' + (btn || 'Save') + '</button></form>';
  const rows = (list, html) => list.length ? list.map(x => '<div class="p-row l6-row"><span class="l6-grow">' + html(x) + '</span>' + del(x.id || x.day) + '</div>').join('') : empty('Nothing here yet.');
  let sure = '';
  const del = id => '<button type="button" class="p-btn is-ghost" data-l6-del="' + esc(id) + '">' + (sure === String(id) ? 'Tap again to remove' : 'Remove') + '</button>';
  const text = s => s ? '<br><span class="l6-pre">' + esc(s) + '</span>' : '';

  // ---------- the mood lock (same passphrase and method as the private journal, r64-me.js) ----------
  let moodKey = null, moodTimer = 0;
  const lock = () => { moodKey = null; clearTimeout(moodTimer); };
  const keepOpen = () => { clearTimeout(moodTimer); moodTimer = setTimeout(lock, 15 * 60000); };
  addEventListener('hashchange', () => { if (location.hash !== '#selflog/mood') lock(); });
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function derive(pass, salt, iter){
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name:'PBKDF2', salt, iterations:iter, hash:'SHA-256' }, base, { name:'AES-GCM', length:256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(key, obj){ const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, key, te.encode(JSON.stringify(obj))); return { iv:b64(iv), ct:b64(ct) }; }
  async function unseal(key, iv, ct){ const pt = await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(iv) }, key, unb64(ct)); return JSON.parse(td.decode(pt)); }

  // ---------- the page ----------
  V.selflog = { title:'My logs', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const part = location.hash.split('/')[1];
    const tab = TABS.some(t => t[0] === part) ? part : 'sleep';
    const body = PX.page(el, 'Me', 'My logs', 'Sleep, energy, mood and the things worth remembering. Only you can see them.');
    let list = [], key = null, books = [], note = '', edit = null, pick = '';
    sure = '';

    async function load(){
      let r;
      if (tab === 'sleep') r = await q(db().from('me_sleep_log').select('day,slept_at,woke_at,note,rested').order('day', { ascending:false }).limit(120));
      else r = await q(db().from('me_entries').select('*').eq('kind', tab).order('day', { ascending:false }).order('at', { ascending:false }).limit(500));
      if (tab === 'mood' && !r.error) { const k = await q(db().from('me_journal_key').select('*').eq('id', 1).maybeSingle()); if (k.error) r = k; else key = k.data; }
      if (tab === 'readgoal' && !r.error) { const b = await q(db().from('me_reading').select('title,finished_on').eq('kind', 'book').eq('status', 'done').order('finished_on', { ascending:false }).limit(500)); books = b.data || []; }
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      list = r.data || [];
      if (tab === 'mood' && moodKey) for (const x of list) { try { x.open = await unseal(moodKey, x.iv, x.ct); } catch(e) { x.open = null; } }
      draw();
    }
    const find = id => list.find(x => String(x.id || x.day) === String(id));

    const VIEW = {
      sleep(){
        const e = edit || {}, nights = list.filter(x => x.slept_at && x.woke_at).slice(0, 7);
        const hours = x => (new Date(x.woke_at) - new Date(x.slept_at)) / 36e5;
        const avg = a => a.length ? (a.reduce((n, x) => n + x, 0) / a.length).toFixed(1) : '–';
        return card('Log a night', '<span>Cairo time</span>', form(dated('slept', 'Bed time', 'datetime-local', boxTime(e.slept_at), 'required') + dated('woke', 'Wake time', 'datetime-local', boxTime(e.woke_at) || boxTime(Date.now()), 'required') +
            scale('rested', 'How rested', RESTED, e.rested) + input('note', 'Note (optional)', 'maxlength="500"', e.note))) +
          card('Last 7 nights', '', '<div class="p-tiles"><div class="p-tile"><b>' + avg(nights.map(hours)) + '</b><span>hours a night</span></div><div class="p-tile"><b>' + avg(nights.filter(x => x.rested).map(x => x.rested)) + '</b><span>rested out of 5</span></div></div>') +
          card('Nights', '', rows(list, x => '<b>' + esc(day(x.day)) + '</b> ' + (x.slept_at && x.woke_at ? esc(fmtTime(x.slept_at, CAI)) + ' – ' + esc(fmtTime(x.woke_at, CAI)) + ' · <span>' + hours(x).toFixed(1) + '</span> <span>hours</span>' : '') +
            (x.rested ? ' · <span>' + esc(RESTED[x.rested - 1]) + '</span>' : '') + text(x.note) + ' <button type="button" class="l6-link" data-l6-edit="' + esc(x.day) + '">Edit</button>'));
      },
      energy(){
        const by = {};
        list.forEach(x => { const h = cairoHour(new Date(x.at)); (by[h] = by[h] || []).push(x.num); });
        const hours = Object.keys(by).map(h => ({ h:+h, a:by[h].reduce((n, v) => n + v, 0) / by[h].length, n:by[h].length })).sort((a, b) => b.a - a.a);
        const todays = list.filter(x => x.day === today()).length;
        return card('How is your energy now?', '<span><b>' + todays + '</b> <span>of 3 today</span></span>', '<div class="l6-chips">' + ENERGY.map((n, i) => '<button type="button" class="p-btn is-ghost" data-l6-energy="' + (i + 1) + '">' + n + '</button>').join('') + '</div>') +
          card('Your best hours', '<span>Cairo time</span>', hours.length ? hours.map(x => '<div class="p-row l6-bar"><span>' + hourName(x.h) + '</span>' + bar(x.a, 5) + '<b>' + x.a.toFixed(1) + '</b></div>').join('') : empty('Log a few times to see which hours are strongest.')) +
          card('Recent', '', rows(list.slice(0, 20), x => esc(day(x.day)) + ', ' + esc(fmtTime(x.at, CAI)) + ' · <span>' + esc(ENERGY[x.num - 1] || '') + '</span>'));
      },
      mood(){
        if (!(window.crypto && crypto.subtle)) return '<p class="p-card p-empty">This browser can’t encrypt. Open the portal in an up-to-date browser.</p>';
        if (!key) return card('Set a passphrase first', '', '<p>Your mood log is locked with the same passphrase as your private journal.</p><a class="p-btn" href="#journal">Open the private journal</a>');
        if (!moodKey) return card('Mood log locked', '', '<form class="l6-form" data-l6-log>' + input('pass', 'Journal passphrase', 'type="password" autocomplete="current-password" required') + '<button class="p-btn" type="submit">Unlock</button></form><p class="note">It locks again when you leave this page or after 15 minutes without use.</p>');
        return card('How do you feel?', '', form(scale('level', 'Mood', MOOD) + input('note', 'Note (optional)', 'maxlength="500"'))) +
          card('Recent', '<button type="button" class="p-btn is-ghost" data-l6-lock>Lock now</button>', rows(list, x => esc(day(x.day)) + ', ' + esc(fmtTime(x.at, CAI)) + ' · ' + (x.open ? '<span>' + esc(MOOD[x.open.level - 1] || '') + '</span>' + text(x.open.note) : '<span>Locked with another passphrase.</span>')));
      },
      gratitude(){
        const d = shiftDay(), have = list.find(x => x.day === d);
        return card('One line for today', '<span>' + esc(day(d)) + '</span>', form(input('line', 'I am grateful for', 'maxlength="200" required', have && have.title))) +
          card('Earlier', '', rows(list, x => '<b>' + esc(day(x.day)) + '</b>' + text(x.title)));
      },
      reflection(){
        const d = shiftDay(), have = list.find(x => x.day === d);
        return card('End of shift', '<span>' + esc(day(d)) + '</span>', '<p><b>' + esc(promptFor(d)) + '</b></p>' + form(area('body', 'Your answer', have && have.body))) +
          card('Earlier', '', rows(list, x => '<b>' + esc(day(x.day)) + '</b><br><small>' + esc(x.title || '') + '</small>' + text(x.body)));
      },
      win(){
        const one = list.find(x => x.id === pick);
        return card('Add a win', '', form(input('title', 'What went well', 'maxlength="200" required') + area('body', 'Details (optional)') + dated('day', 'Day', 'date', today(), 'required'))) +
          (list.length ? card('For a hard day', '', '<button type="button" class="p-btn" data-l6-random>Show me a win</button>' + (one ? '<p><b>' + esc(one.title) + '</b><br><small>' + esc(day(one.day)) + '</small>' + text(one.body) + '</p>' : '')) : '') +
          card('All wins', '', rows(list, x => '<b>' + esc(x.title) + '</b> <small>' + esc(day(x.day)) + '</small>' + text(x.body)));
      },
      decision(){
        const e = edit || {}, x = e.data || {};
        const due = list.filter(r => !(r.data || {}).outcome && (r.data || {}).check_on && r.data.check_on <= today()).length;
        return card(edit ? 'Edit decision' : 'Add a decision', due ? '<span><b>' + due + '</b> <span>to look back on</span></span>' : '', form(input('title', 'What you decided', 'maxlength="200" required', e.title) + area('body', 'Why', e.body) +
            dated('day', 'Decided on', 'date', e.day || today(), 'required') + dated('check_on', 'Look back on', 'date', x.check_on) + area('outcome', 'How it turned out (fill in later)', x.outcome, 2000))) +
          card('Decisions', '', rows(list, r => { const d = r.data || {}; return '<b>' + esc(r.title) + '</b> <small>' + esc(day(r.day)) + '</small>' + text(r.body) +
            (d.outcome ? '<br><small>How it turned out</small>' + text(d.outcome) : d.check_on ? '<br><span class="p-pill' + (d.check_on <= today() ? ' is-no' : ' is-plain') + '"><span>Look back</span> ' + esc(day(d.check_on)) + '</span>' : '') +
            ' <button type="button" class="l6-link" data-l6-edit="' + r.id + '">Edit</button>'; }));
      },
      learning(){
        return card('Add what you learned', '', form(input('title', 'Book, course or video', 'maxlength="200" required') + select('type', 'Type', Object.entries(LEARN), 'book') + area('body', 'Key takeaways') + dated('day', 'Day', 'date', today(), 'required'))) +
          card('Learning log', '', (list.length ? '<input type="search" class="l6-search" data-l6-search aria-label="Search your takeaways" placeholder="Search your takeaways">' : '') +
            rows(list, x => '<span class="p-pill is-plain">' + esc(LEARN[(x.data || {}).type] || 'Other') + '</span> <b>' + esc(x.title) + '</b> <small>' + esc(day(x.day)) + '</small>' + text(x.body)));
      },
      skill(){
        const top = list.filter(x => !x.parent_id).sort((a, b) => a.title.localeCompare(b.title));
        const node = (x, depth) => '<div class="l6-skill" data-depth="' + Math.min(depth, 3) + '"><div class="p-row l6-bar"><span>' + esc(x.title) + '</span>' + bar(x.num || 0, 100) + '<b>' + (x.num || 0) + '%</b></div>' +
          '<div class="l6-chips"><button type="button" class="p-btn is-ghost" data-l6-step="' + x.id + '" data-by="-10" aria-label="Lower progress">−10</button><button type="button" class="p-btn is-ghost" data-l6-step="' + x.id + '" data-by="10" aria-label="Raise progress">+10</button>' + del(x.id) + '</div>' +
          list.filter(k => k.parent_id === x.id).map(k => node(k, depth + 1)).join('') + '</div>';
        return card('Add a skill', '', form(input('title', 'Skill', 'maxlength="200" required') + select('parent', 'Part of', list.map(x => [x.id, x.title]), '', 'A main skill') + input('num', 'How far, 0 to 100', 'type="number" min="0" max="100"'))) +
          card('Your skills tree', '', top.length ? top.map(x => node(x, 0)).join('') : empty('Nothing here yet.'));
      },
      readgoal(){
        const year = today().slice(0, 4), goal = list.find(x => x.day === year + '-01-01');
        const done = books.filter(b => (b.finished_on || '').slice(0, 4) === year);
        return card('Books this year', '<span>' + year + '</span>', (goal && goal.num ? '<div class="p-row l6-bar"><span><b>' + done.length + ' / ' + goal.num + '</b></span>' + bar(Math.min(done.length, goal.num), goal.num) + '<b>' + Math.round(done.length / goal.num * 100) + '%</b></div>' : '<p class="p-empty">Set how many books you want to finish.</p>') +
            form(input('num', 'Books this year', 'type="number" min="1" max="500" required', goal && goal.num), 'Set goal')) +
          card('Finished this year', '<a href="#reading">Reading list</a>', done.length ? done.map(b => '<div class="p-row l6-row"><span class="l6-grow">' + esc(b.title) + '</span><span class="l6-side">' + esc(day(b.finished_on)) + '</span></div>').join('') : empty('Books marked finished on your Reading list count here.'));
      }
    };

    function draw(){
      if (tab === 'mood' && moodKey) keepOpen();
      body.innerHTML = '<nav class="l6-tabs" aria-label="Logs">' + TABS.map(([k, n]) => '<a class="p-btn' + (k === tab ? '' : ' is-ghost') + '" href="#selflog/' + k + '"' + (k === tab ? ' aria-current="page"' : '') + '>' + n + '</a>').join('') + '</nav>' +
        '<p class="note" role="status">' + esc(note) + '</p>' + VIEW[tab]();
      widths(body);
    }
    const done = async (r, msg) => { note = r.error ? 'Couldn’t save. Try again.' : (msg || 'Saved.'); if (!r.error) edit = null; await load(); };
    const complain = m => { note = m; const s = body.querySelector('[role=status]'); if (s) s.textContent = m; };
    const add = row => db().from('me_entries').insert(Object.assign({ kind:tab, day:today() }, row));
    // One row a day (gratitude, reflection, reading goal): change it if it is there, else add it
    const once = (d, row) => { const have = list.find(x => x.day === d); return have ? db().from('me_entries').update(row).eq('id', have.id) : add(Object.assign({ day:d }, row)); };
    let replaceOk = '';

    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = f.querySelector('button[type=submit]'), v = n => (f.elements[n] ? String(f.elements[n].value).trim() : '');
      if (btn.disabled) return; btn.disabled = true;
      const stop = m => { btn.disabled = false; complain(m); };
      if (tab === 'sleep') {
        const a = fromBox(v('slept')), b = fromBox(v('woke'));
        if (!(b > a) || b - a > 24 * 36e5) return stop('Wake time must be after bed time, within 24 hours.');
        const d = dayIn(b);
        const have = await q(db().from('me_sleep_log').select('day').eq('day', d).maybeSingle());
        if (have.error) return stop('Couldn’t save. Try again.');
        if (have.data && !(edit && edit.day === d) && replaceOk !== d) { replaceOk = d; return stop('That day already has a night. Press Save again to replace it.'); }
        const row = { slept_at:a.toISOString(), woke_at:b.toISOString(), note:v('note') || null, rested:v('rested') ? +v('rested') : null, updated_at:new Date().toISOString() };
        replaceOk = '';
        return done(await q(have.data ? db().from('me_sleep_log').update(row).eq('day', d) : db().from('me_sleep_log').insert(Object.assign({ day:d }, row))));
      }
      if (tab === 'mood') {
        if (!moodKey) {
          complain('Opening…');
          let k = null;
          try { k = await derive(f.elements.pass.value, unb64(key.salt), key.iter); await unseal(k, key.check_iv, key.check_ct); } catch(err) { return stop('That passphrase doesn’t open the log.'); }
          moodKey = k; note = ''; return load();
        }
        if (!v('level')) return stop('Pick a mood first.');
        const c = await seal(moodKey, { level:+v('level'), note:v('note') });
        return done(await q(add(c)));
      }
      if (tab === 'gratitude') return done(await q(once(shiftDay(), { title:v('line') })));
      if (tab === 'reflection') { if (!v('body')) return stop('Write something first.'); const d = shiftDay(); return done(await q(once(d, { title:promptFor(d), body:v('body') }))); }
      if (tab === 'readgoal') return done(await q(once(today().slice(0, 4) + '-01-01', { num:+v('num') })));
      if (tab === 'win') return done(await q(add({ title:v('title'), body:v('body') || null, day:v('day') })));
      if (tab === 'learning') return done(await q(add({ title:v('title'), body:v('body') || null, day:v('day'), data:{ type:v('type') } })));
      if (tab === 'skill') return done(await q(add({ title:v('title'), parent_id:v('parent') || null, num:Math.max(0, Math.min(100, Math.round(+v('num') || 0))) })));
      if (tab === 'decision') {
        const row = { title:v('title'), body:v('body') || null, day:v('day'), data:{ check_on:v('check_on') || null, outcome:v('outcome') || null } };
        return done(await q(edit ? db().from('me_entries').update(row).eq('id', edit.id) : add(row)));
      }
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.l6Energy) { b.disabled = true; return done(await q(add({ num:+b.dataset.l6Energy }))); }
      if (b.dataset.l6Edit) { edit = find(b.dataset.l6Edit); note = ''; draw(); const first = body.querySelector('form input'); if (first) { first.focus(); first.scrollIntoView({ block:'center' }); } return; }
      if (b.matches('[data-l6-lock]')) { lock(); list.forEach(x => delete x.open); return draw(); }
      if (b.matches('[data-l6-random]')) { const others = list.filter(x => x.id !== pick); pick = (others[Math.floor(Math.random() * others.length)] || list[0]).id; return draw(); }
      if (b.dataset.l6Step) {
        const x = find(b.dataset.l6Step); if (!x) return; b.disabled = true;
        return done(await q(db().from('me_entries').update({ num:Math.max(0, Math.min(100, (x.num || 0) + +b.dataset.by)) }).eq('id', x.id)));
      }
      if (b.dataset.l6Del) {
        const id = b.dataset.l6Del;
        if (sure !== id) { sure = id; return draw(); }
        b.disabled = true; sure = '';
        const r = await q(tab === 'sleep' ? db().from('me_sleep_log').delete().eq('day', id) : db().from('me_entries').delete().eq('id', id));
        note = r.error ? 'Couldn’t remove it. Try again.' : ''; return load();
      }
    });
    body.addEventListener('input', e => {
      if (!e.target.matches('[data-l6-search]')) return;
      const w = e.target.value.trim().toLowerCase();
      e.target.closest('.p-card').querySelectorAll('.l6-row').forEach(r => { r.hidden = !r.textContent.toLowerCase().includes(w); });
    });
    await load();
  } };

  // ---------- the end of shift prompt: on your home, from 11 PM to 5 AM Cairo, until you answer or close it ----------
  let asking = false;
  async function prompt(){
    const h = cairoHour(new Date()), d = shiftDay();
    if (asking || !isOwner() || !(h >= 23 || h < 5) || !/^(#admin|#home)?$/.test(location.hash)) return;
    const main = $('pViewBody'), wrap = main && !$('pView').hidden && main.querySelector('.p-wrap');
    if (!wrap || wrap.querySelector('.l6-ask')) return;
    try { if (localStorage.getItem('l6-reflect') === d) return; } catch(e){}
    asking = true;
    const r = await q(db().from('me_entries').select('id').eq('kind', 'reflection').eq('day', d).limit(1));
    asking = false;
    if (r.error || (r.data || []).length || !wrap.isConnected || wrap.querySelector('.l6-ask')) return;
    const box = document.createElement('section'); box.className = 'l6-ask'; box.classList.add('p-card');
    box.innerHTML = '<p><b>' + esc(promptFor(d)) + '</b></p><div class="l6-chips"><a class="p-btn" href="#selflog/reflection">Write it down</a><button type="button" class="p-btn is-ghost">Not tonight</button></div>';
    box.querySelector('button').addEventListener('click', () => { try { localStorage.setItem('l6-reflect', d); } catch(e){} box.remove(); });
    wrap.prepend(box);
  }
  let timer = 0;
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(prompt, 700); }).observe(document.body, { childList:true, subtree:true });
})();
