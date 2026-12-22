// Rounds 64 and 65 of the Portal Master Feature Plan (Dec 2 2026): Me area part 2 (Amr only).
//   #dayplan   M5  Day planner: time blocks with Cairo and New York times side by side. Drag or click to add.
//                  Study planner blocks show here too (read only, edit them in the Study planner).
//   #journal   M6  Private journal: encrypted in this browser with a journal passphrase (AES-GCM, key from PBKDF2).
//                  The server only ever holds ciphertext. A lost passphrase can't be recovered.
//   #weekreview M8  Weekly review (was #review until Dec 17 2026, which clashed with the Review center): Friday form for wins, misses and next week's top three; each of the three
//                  can become a Goals step or a Task in one click. History below.
//   #contacts  M12 Networking contacts: who, where you met, last talked, next step (sorted by next step due).
//   #focus     M9  Focus timer on a Task (Round 22) or a goal step; minutes logged to it, with totals.
//   #reading   M10 Reading list: books and articles with notes.
//   #pron      M11 Pronunciation log: record in the browser, saved to Cloudflare R2 (voice/me-pron/..., a folder the amr-media Worker allows; Voice Studio never lists it), old vs new side by side.
//   #gym       M13 Gym log: sessions with exercises, sets, reps and weight. Saving one ticks the Gym habit in Routine.
// Database (owner only, is_tracker_admin()): me_day_blocks, me_journal_key, me_journal, me_weekly_reviews, me_contacts,
// me_focus_log, me_reading, me_pron_clips, me_gym_sessions, me_gym_sets. Reads me_study_blocks, me_goals, me_goal_steps,
// me_habits, me_habit_log and portal_tasks.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, isoDay, fmtDay, fmtTime, num, plural, card, empty, failed, pill, f, opt, table, tr, bar, widths, say, errText, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const pad = n => String(n).padStart(2, '0');
  const CAI = 'Africa/Cairo', NYC = 'America/New_York';
  const dayIn = (tz, d) => new Intl.DateTimeFormat('en-CA', { timeZone:tz, year:'numeric', month:'2-digit', day:'2-digit' }).format(d || new Date());
  const cairo = () => dayIn(CAI);
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoDay(d); };
  const wd = iso => new Date(iso + 'T12:00').getDay();
  const monday = iso => addDays(iso, -((wd(iso) + 6) % 7));
  const friday = iso => addDays(monday(iso), 4);
  const day = d => d ? fmtDay(d, { weekday:'short', month:'short', day:'numeric' }) : '–';
  const longDay = d => fmtDay(d, { weekday:'long', month:'long', day:'numeric', year:'numeric' });
  const t12 = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return ((h % 12) || 12) + ':' + pad(m || 0) + ' ' + ((h % 24) < 12 ? 'AM' : 'PM'); };
  const toMin = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const hm = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
  const mins = m => { m = Math.round(+m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };
  const tile = (v, k, s, hot) => '<div class="p-tile' + (hot ? ' r19-hot' : '') + '"><b>' + esc(v) + '</b><span>' + esc(k) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  const tiles = list => '<div class="p-tiles r20-tiles">' + list.join('') + '</div>';
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
  const ownerOnly = el => { if (isOwner()) return false; el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return true; };
  const undoDel = (b, text, run, after) => {
    const row = b.closest('.r64-row, li, tr, .r21-blk, form, .r64-blk, .p-card') || b;
    if (!window.PortalUI) { b.disabled = true; return Promise.resolve(run()).then(after); }
    window.PortalUI.undo({ text, hide:() => { row.hidden = true; }, restore:() => { row.hidden = false; b.disabled = false; }, commit:run, done:after });
  };
  // Cairo date + time → the same moment in New York, "2:30 PM" (with the weekday when the date differs)
  const nyOf = (d, t) => {
    const u = zonedToUtc(d, t, CAI), nd = dayIn(NYC, u);
    const s = new Intl.DateTimeFormat('en-US', { timeZone:NYC, hour:'numeric', minute:'2-digit' }).format(u);
    return nd === d ? s : s + ' ' + fmtDay(nd, { weekday:'short' });
  };
  const offsetH = d => { const u = zonedToUtc(d, '12:00', CAI); const n = new Intl.DateTimeFormat('en-US', { timeZone:NYC, hourCycle:'h23', hour:'2-digit' }).format(u); return 12 - (+n % 24); };
  const fullTime = t => fmtDay(t, { weekday:'short', month:'short', day:'numeric' }) + ', ' + fmtTime(t);

  // ======================================================================
  // #dayplan  M5
  // ======================================================================
  const KINDS = { work:'Work', study:'Study', gym:'Gym', personal:'Personal', calls:'Calls', rest:'Rest' };
  const SLOT = 15, ROW = 12; // 15-minute slots, 12 px each → 48 px an hour
  V.dayplan = { title:'Day planner', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Day planner', 'Time blocks for your day, with Cairo and New York times side by side. Drag down a day column, or click it, to add a block. Blocks are saved in Cairo time; one that ends after midnight runs into the next day.');
    const S = { start:cairo(), span:window.innerWidth < 760 ? 1 : 3, form:null, scrolled:false };
    let B = [], SB = [];
    async function load(){
      const from = addDays(S.start, -1), to = addDays(S.start, S.span - 1);
      const [b, s] = await Promise.all([safe(db().from('me_day_blocks').select('*').gte('day', from).lte('day', to).order('starts')),
        safe(db().from('me_study_blocks').select('id,subject,day,starts,minutes,topic,done').gte('day', from).lte('day', to))]);
      if (!ok()) return;
      if (b.error) { body.innerHTML = failed(b.error); return; }
      B = b.data || []; SB = s.data || []; draw();
    }
    // Pieces of each block that fall on day d: [{ s, e, blk, study, cont }]
    function pieces(d){
      const out = [], prev = addDays(d, -1);
      B.forEach(b => {
        const s = toMin(b.starts), e = toMin(b.ends), over = e <= s;
        if (b.day === d) out.push({ s, e:over ? 1440 : e, blk:b, more:over });
        if (b.day === prev && over && e > 0) out.push({ s:0, e, blk:b, cont:true });
      });
      SB.forEach(b => {
        if (!b.starts) return;
        const s = toMin(b.starts), e = s + (+b.minutes || 30);
        if (b.day === d) out.push({ s, e:Math.min(e, 1440), study:b, more:e > 1440 });
        if (b.day === prev && e > 1440) out.push({ s:0, e:e - 1440, study:b, cont:true });
      });
      // side-by-side lanes for blocks that overlap
      out.sort((a, b) => a.s - b.s || b.e - a.e);
      let group = [], end = -1;
      const close = () => { const lanes = []; group.forEach(p => { let i = lanes.findIndex(x => x <= p.s); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = p.e; p.lane = i; }); group.forEach(p => { p.lanes = lanes.length; }); };
      out.forEach(p => { if (p.s >= end && group.length) { close(); group = []; } group.push(p); end = Math.max(end, p.e); });
      if (group.length) close();
      return out;
    }
    function draw(){
      const today = cairo(), days = []; for (let i = 0; i < S.span; i++) days.push(addDays(S.start, i));
      const off = offsetH(S.start), allDay = d => SB.filter(b => b.day === d && !b.starts);
      const hrs = []; for (let h = 0; h < 24; h++) hrs.push(h);
      const nyH = h => { const n = ((h - off) % 24 + 24) % 24; return ((n % 12) || 12) + ' ' + (n < 12 ? 'AM' : 'PM'); };
      const todayB = pieces(today).filter(p => p.blk), planned = todayB.reduce((a, p) => a + (p.e - p.s), 0);
      const nowM = toMin(new Intl.DateTimeFormat('en-GB', { timeZone:CAI, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(new Date()));
      const next = pieces(today).filter(p => p.s > nowM).sort((a, b) => a.s - b.s)[0];
      body.innerHTML =
        '<div class="px-tools r21-week"><button type="button" class="p-btn is-ghost" data-r64dp="-' + S.span + '" aria-label="Earlier">‹</button><b>' + esc(S.span === 1 ? longDay(S.start) : fmtDay(S.start, { month:'short', day:'numeric' }) + ' – ' + fmtDay(days[days.length - 1], { month:'short', day:'numeric', year:'numeric' })) + '</b><button type="button" class="p-btn is-ghost" data-r64dp="' + S.span + '" aria-label="Later">›</button>' +
          (S.start !== today ? '<button type="button" class="p-btn is-ghost" data-r64dp="0">Today</button>' : '') +
          '<span class="r64-seg" role="group" aria-label="Days shown">' + [[1, '1 day'], [3, '3 days'], [7, 'Week']].map(([n, l]) => '<button type="button" class="p-btn' + (S.span === n ? '' : ' is-ghost') + '" aria-pressed="' + (S.span === n) + '" data-r64span="' + n + '">' + l + '</button>').join('') + '</span>' +
          '<button type="button" class="p-btn" data-r64dnew>+ Add a block</button></div>' +
        tiles([tile(mins(planned), 'planned today', longDay(today)), tile(next ? t12(hm(next.s)) : '–', 'next block', next ? (next.blk ? next.blk.title : next.study.subject) + ' · ' + nyOf(today, hm(next.s)) + ' New York' : 'Nothing else today'),
          tile(off + ' hours', 'Cairo is ahead of New York', day(S.start))]) +
        (S.form ? card(S.form.id ? 'Edit block' : 'New block', '', blockForm(S.form)) : '') +
        '<section class="p-card r64-plan"><div class="r64-scroll" id="r64Scroll"><div class="r64-grid r64-n' + S.span + '">' +
          '<div class="r64-hd r64-gut">Cairo</div><div class="r64-hd r64-gut">New York</div>' +
          days.map(d => '<div class="r64-hd' + (d === today ? ' r64-today' : '') + '"><b>' + esc(fmtDay(d, { weekday:'short', month:'short', day:'numeric' })) + '</b>' + allDay(d).map(b => '<a class="r64-allday" href="#study">' + esc(b.subject + ' · ' + mins(b.minutes)) + '</a>').join('') + '</div>').join('') +
          '<div class="r64-gcol">' + hrs.map(h => '<span class="r64-hr" data-top="' + h * 4 * ROW + '">' + esc(t12(pad(h) + ':00')) + '</span>').join('') + '</div>' +
          '<div class="r64-gcol r64-ny">' + hrs.map(h => '<span class="r64-hr" data-top="' + h * 4 * ROW + '">' + esc(nyH(h)) + '</span>').join('') + '</div>' +
          days.map(d => '<div class="r64-col' + (d === today ? ' r64-today' : '') + '" data-day="' + d + '" aria-label="' + esc(longDay(d)) + '">' +
            (d === today ? '<span class="r64-now" data-top="' + Math.round(nowM / SLOT * ROW) + '" aria-hidden="true"></span>' : '') +
            pieces(d).map(p => {
              const x = p.blk, s = p.study, title = x ? x.title : s.subject + (s.topic ? ': ' + s.topic : '');
              const sT = x ? x.starts : s.starts, eT = x ? x.ends : hm(toMin(s.starts) + (+s.minutes || 30));
              const label = t12(sT) + ' to ' + t12(eT) + ' Cairo · ' + nyOf(x ? x.day : s.day, String(sT).slice(0, 5)) + ' to ' + nyOf(x ? (p.more || p.cont ? addDays(x.day, 1) : x.day) : s.day, String(eT).slice(0, 5)) + ' New York';
              return '<button type="button" class="r64-blk k-' + (x ? x.kind : 'study') + (s ? ' is-study' : '') + (s && s.done ? ' is-done' : '') + '" data-top="' + Math.round(p.s / SLOT * ROW) + '" data-h="' + Math.max(ROW, Math.round((p.e - p.s) / SLOT * ROW) - 2) + '" data-lane="' + p.lane + '" data-lanes="' + p.lanes + '"' +
                (x ? ' data-r64dedit="' + x.id + '"' : ' data-r64study="1"') + ' title="' + esc(title + '\n' + label) + '"><b>' + esc((p.cont ? '… ' : '') + title) + '</b><small>' + esc(t12(sT) + ' · ' + nyOf(x ? x.day : s.day, String(sT).slice(0, 5)) + ' NY') + '</small>' + (s ? '<small>Study planner</small>' : '') + '</button>';
            }).join('') + '</div>').join('') +
        '</div></div><p class="p-hint">Drag down a day to pick the time, or click a free spot for a 1 hour block. Study blocks come from the Study planner; tap one to open it. New York times follow New York’s own clock changes.</p></section>';
      place();
      if (!S.scrolled) { S.scrolled = true; const sc = $('r64Scroll'), first = pieces(S.start)[0]; if (sc) sc.scrollTop = Math.max(0, (first ? first.s : 9 * 60) / SLOT * ROW - 40); }
    }
    // Positions go in through the DOM (no inline style attributes in the markup)
    function place(){
      body.querySelectorAll('[data-top]').forEach(n => { n.style.top = n.dataset.top + 'px'; if (n.dataset.h) n.style.height = n.dataset.h + 'px'; if (n.dataset.lanes) { const w = 100 / +n.dataset.lanes; n.style.left = 'calc(' + (w * +n.dataset.lane) + '% + 2px)'; n.style.width = 'calc(' + w + '% - 4px)'; } });
    }
    function blockForm(b){
      const ny = 'r64NyHint';
      return '<form class="px-form r20-row" id="r64DForm" data-id="' + (b.id || '') + '" novalidate>' +
        f('Day (Cairo)', '<input type="date" name="day" value="' + esc(b.day) + '">') +
        f('Starts (Cairo)', '<input type="time" name="starts" step="900" value="' + esc(String(b.starts).slice(0, 5)) + '">') +
        f('Ends (Cairo)', '<input type="time" name="ends" step="900" value="' + esc(String(b.ends).slice(0, 5)) + '">') +
        f('Kind', '<select name="kind">' + Object.keys(KINDS).map(k => opt(k, KINDS[k], b.kind === k)).join('') + '</select>') +
        f('What', '<input type="text" name="title" maxlength="160" value="' + esc(b.title || '') + '" placeholder="e.g. TerraCore shift">', 'px-wide') +
        f('Note (optional)', '<input type="text" name="note" maxlength="1000" value="' + esc(b.note || '') + '">', 'px-wide') +
        '<p class="p-hint px-wide" id="' + ny + '" role="status">' + esc(nyHint(b.day, b.starts, b.ends)) + '</p>' +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">' + (b.id ? 'Save block' : 'Add block') + '</button><button type="button" class="p-btn is-ghost" data-r64dx>Cancel</button>' +
        (b.id ? '<button type="button" class="p-btn is-ghost" data-r64ddel="' + b.id + '">Delete</button>' : '') + '<span class="p-hint" id="r64DMsg" role="status"></span></div></form>';
    }
    function nyHint(d, s, e){
      if (!d || !s || !e) return '';
      s = String(s).slice(0, 5); e = String(e).slice(0, 5);
      const over = toMin(e) <= toMin(s), a = nyOf(d, s), b = nyOf(over ? addDays(d, 1) : d, e), len = mins(((toMin(e) - toMin(s)) + 1440) % 1440 || 1440);
      const ny = 'New York: ' + a + ' to ' + b + '.', size = 'Length ' + len + '.';
      return [ny, over ? 'Runs past midnight in Cairo.' : '', size].filter(Boolean).join(' ');
    }
    const newForm = (d, s, e) => ({ day:d, starts:hm(s), ends:hm(e % 1440), kind:'work', title:'' });
    const openForm = fm => { S.form = fm; draw(); const fe = $('r64DForm'); if (fe) { fe.scrollIntoView({ block:'nearest' }); fe.elements.namedItem('title').focus(); } };
    await load();
    // Drag to pick a time range on a day column
    let drag = null;
    const slotAt = (col, y) => Math.max(0, Math.min(96, Math.round((y - col.getBoundingClientRect().top) / ROW)));
    body.addEventListener('pointerdown', e => {
      const col = e.target.closest('.r64-col'); if (!col || e.target.closest('.r64-blk') || e.button) return;
      const s = Math.min(95, Math.floor((e.clientY - col.getBoundingClientRect().top) / ROW));
      drag = { col, s, e:s + 1, ghost:document.createElement('span') };
      drag.ghost.className = 'r64-ghost'; col.appendChild(drag.ghost);
      const g = () => { const a = Math.min(drag.s, drag.e), b = Math.max(drag.s + 1, drag.e); drag.ghost.style.top = a * ROW + 'px'; drag.ghost.style.height = (b - a) * ROW + 'px'; };
      drag.paint = g; g(); col.setPointerCapture && col.setPointerCapture(e.pointerId); e.preventDefault();
    });
    body.addEventListener('pointermove', e => { if (!drag) return; drag.e = slotAt(drag.col, e.clientY); drag.moved = drag.moved || drag.e !== drag.s + 1; drag.paint(); });
    const endDrag = () => {
      if (!drag) return;
      const d = drag; drag = null; d.ghost.remove();
      let a = Math.min(d.s, d.e), b = Math.max(d.s + 1, d.e);
      if (!d.moved) b = Math.min(96, a + 4);      // a click → 1 hour
      openForm(newForm(d.col.dataset.day, a * SLOT, b * SLOT));
    };
    body.addEventListener('pointerup', endDrag);
    body.addEventListener('pointercancel', () => { if (drag) { drag.ghost.remove(); drag = null; } });
    body.addEventListener('input', e => { const fm = e.target.closest('#r64DForm'); if (fm) say('r64NyHint', nyHint(fm.day.value, fm.starts.value, fm.ends.value)); });
    body.addEventListener('click', async e => {
      const p = e.target.closest('[data-r64dp]'); if (p) { S.start = +p.dataset.r64dp ? addDays(S.start, +p.dataset.r64dp) : cairo(); S.scrolled = false; body.innerHTML = PX.loading; load(); return; }
      const sp = e.target.closest('[data-r64span]'); if (sp) { S.span = +sp.dataset.r64span; if (S.span === 7) S.start = monday(S.start); body.innerHTML = PX.loading; load(); return; }
      if (e.target.closest('[data-r64dnew]')) { openForm(newForm(S.start, 10 * 60, 11 * 60)); return; }
      if (e.target.closest('[data-r64dx]')) { S.form = null; draw(); return; }
      if (e.target.closest('[data-r64study]')) { location.hash = '#study'; return; }
      const ed = e.target.closest('[data-r64dedit]'); if (ed) { const b = B.find(x => x.id === ed.dataset.r64dedit); if (b) openForm({ ...b }); return; }
      const dl = e.target.closest('[data-r64ddel]'); if (dl) { const id = dl.dataset.r64ddel; S.form = null; undoDel(dl, 'Block deleted.', () => safe(db().from('me_day_blocks').delete().eq('id', id)), load); }
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'r64DForm') return;
      e.preventDefault();
      const fm = e.target, row = { day:fm.day.value, starts:fm.starts.value, ends:fm.ends.value, kind:fm.kind.value, title:fm.elements.namedItem('title').value.trim(), note:fm.note.value.trim() || null };
      if (!row.title) return say('r64DMsg', 'Say what the block is for.');
      if (!row.day || !row.starts || !row.ends) return say('r64DMsg', 'Pick the day and both times.');
      if (row.starts === row.ends) return say('r64DMsg', 'The block needs a length.');
      const id = fm.dataset.id;
      const x = id ? await safe(db().from('me_day_blocks').update(row).eq('id', id)) : await safe(db().from('me_day_blocks').insert(row));
      if (x.error) return say('r64DMsg', errText(x, 'Couldn’t save it. Try again.'));
      S.form = null; load();
    });
  } };

  // ======================================================================
  // #journal  M6  (Web Crypto, AES-GCM 256, key from PBKDF2-SHA256)
  // ======================================================================
  const CHECK = 'talents-journal-ok';
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function derive(pass, salt, iter){
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name:'PBKDF2', salt, iterations:iter, hash:'SHA-256' }, base, { name:'AES-GCM', length:256 }, false, ['encrypt', 'decrypt']);
  }
  async function seal(key, obj){ const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name:'AES-GCM', iv }, key, te.encode(JSON.stringify(obj))); return { iv:b64(iv), ct:b64(ct) }; }
  async function unseal(key, iv, ct){ const pt = await crypto.subtle.decrypt({ name:'AES-GCM', iv:unb64(iv) }, key, unb64(ct)); return JSON.parse(td.decode(pt)); }
  const J = { key:null, timer:null };   // the key lives only in this tab's memory
  const lockJournal = () => { J.key = null; clearTimeout(J.timer); };
  const touch = () => { clearTimeout(J.timer); J.timer = setTimeout(lockJournal, 15 * 60000); };
  window.addEventListener('hashchange', () => { if (location.hash !== '#journal') lockJournal(); });
  V.journal = { title:'Private journal', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Private journal', 'Notes only you can open. Each entry is locked in this browser with your journal passphrase before it is saved, so the server only keeps scrambled text. This passphrase is separate from the Deal CRM team passphrase.');
    if (!(window.crypto && crypto.subtle)) { body.innerHTML = '<p class="p-card p-empty">This browser can’t encrypt. Open the portal in an up-to-date browser.</p>'; return; }
    const S = { edit:null, changing:false };
    let K = null, E = [];   // key row, decrypted entries
    const warn = '<div class="r64-warn" role="note"><b>A lost passphrase can’t be recovered.</b> Nobody, Amr included, can open the journal without it. Not support, not the database, not a reset. Write it down somewhere safe.</div>';
    async function load(){
      const k = await safe(db().from('me_journal_key').select('*').eq('id', 1).maybeSingle());
      if (!ok()) return;
      if (k.error) { body.innerHTML = failed(k.error); return; }
      K = k.data;
      if (!K) return drawSetup();
      if (!J.key) return drawLock();
      const r = await safe(db().from('me_journal').select('*').order('created_at', { ascending:false }).limit(1000));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      E = [];
      for (const x of r.data || []) { try { E.push({ ...x, ...(await unseal(J.key, x.iv, x.ct)) }); } catch (er) { E.push({ ...x, broken:true }); } }
      draw();
    }
    function drawSetup(){
      body.innerHTML = card('Set your journal passphrase', '', warn +
        '<form class="px-form r20-row" id="r64JSet" novalidate>' +
        f('Journal passphrase (12 characters or more)', '<input type="password" name="p1" autocomplete="new-password" minlength="12">', 'px-wide') +
        f('Type it again', '<input type="password" name="p2" autocomplete="new-password">', 'px-wide') +
        '<label class="r64-ack px-wide"><input type="checkbox" name="ack"> I understand a lost passphrase means the journal can’t be opened again.</label>' +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">Set passphrase</button><span class="p-hint" id="r64JMsg" role="status"></span></div></form>');
    }
    function drawLock(){
      body.innerHTML = card('Journal locked', '', '<form class="px-form r20-row" id="r64JOpen" novalidate>' +
        f('Journal passphrase', '<input type="password" name="p" autocomplete="current-password">', 'px-wide') +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">Open journal</button><span class="p-hint" id="r64JMsg" role="status"></span></div></form>' +
        '<p class="p-hint">It locks again when you leave this page or after 15 minutes without use.</p>');
      const i = body.querySelector('[name=p]'); if (i) i.focus();
    }
    function draw(){
      touch();
      const wk = monday(cairo());
      body.innerHTML =
        '<div class="px-tools"><button type="button" class="p-btn" data-r64jnew>+ New entry</button><button type="button" class="p-btn is-ghost" data-r64jlock>Lock now</button><button type="button" class="p-btn is-ghost" data-r64jchg>' + (S.changing ? 'Keep current passphrase' : 'Change passphrase') + '</button></div>' +
        tiles([tile(num(E.length), 'entries', ''), tile(num(E.filter(x => dayIn(CAI, new Date(x.created_at)) >= wk).length), 'this week', 'Week starts Monday'), tile(E[0] ? day(dayIn(CAI, new Date(E[0].created_at))) : '–', 'last entry', '')]) +
        (S.changing ? card('Change passphrase', '', warn + '<form class="px-form r20-row" id="r64JChg" novalidate>' +
          f('Current passphrase', '<input type="password" name="old" autocomplete="current-password">', 'px-wide') +
          f('New passphrase (12 characters or more)', '<input type="password" name="p1" autocomplete="new-password">', 'px-wide') +
          f('Type the new one again', '<input type="password" name="p2" autocomplete="new-password">', 'px-wide') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Change and re-lock every entry</button><span class="p-hint" id="r64JcMsg" role="status"></span></div></form>') : '') +
        (S.edit === 'new' ? card('New entry', '', entryForm(null)) : '') +
        (E.length ? E.map(x => S.edit === x.id ? card('Edit entry', '', entryForm(x)) :
          '<section class="p-card r64-entry"><div class="p-card-head"><h2>' + esc(x.broken ? 'Can’t open this entry' : (x.title || 'Untitled')) + '</h2><span>' + esc(fullTime(x.created_at)) + '</span></div>' +
          (x.broken ? '<p class="p-hint">It was locked with another passphrase.</p>' : '<div class="r64-jbody">' + esc(x.body || '') + '</div>') +
          '<div class="px-tools">' + (x.broken ? '' : '<button type="button" class="p-btn is-ghost" data-r64jedit="' + x.id + '">Edit</button>') + '<button type="button" class="p-btn is-ghost" data-r64jdel="' + x.id + '">Delete</button></div></section>').join('')
          : '<p class="p-card p-empty">No entries yet. Write the first one.</p>');
    }
    function entryForm(x){
      return '<form class="px-form r20-row" id="r64JForm" data-id="' + (x ? x.id : '') + '" novalidate>' +
        f('Title (optional)', '<input type="text" name="title" maxlength="160" value="' + esc(x ? x.title || '' : '') + '">', 'px-wide') +
        f('Entry', '<textarea name="body" rows="10" maxlength="100000">' + esc(x ? x.body || '' : '') + '</textarea>', 'px-wide') +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">Lock and save</button><button type="button" class="p-btn is-ghost" data-r64jx>Cancel</button><span class="p-hint" id="r64JeMsg" role="status"></span></div></form>';
    }
    async function keyFrom(pass){ return derive(pass, unb64(K.salt), K.iter); }
    async function opens(key){ try { return (await unseal(key, K.check_iv, K.check_ct)) === CHECK; } catch (er) { return false; } }
    await load();
    body.addEventListener('keydown', touch); body.addEventListener('pointerdown', touch);
    body.addEventListener('click', async e => {
      if (e.target.closest('[data-r64jnew]')) { S.edit = 'new'; draw(); body.querySelector('#r64JForm [name=body]').focus(); return; }
      if (e.target.closest('[data-r64jx]')) { S.edit = null; draw(); return; }
      if (e.target.closest('[data-r64jlock]')) { lockJournal(); E = []; drawLock(); return; }
      if (e.target.closest('[data-r64jchg]')) { S.changing = !S.changing; draw(); return; }
      const ed = e.target.closest('[data-r64jedit]'); if (ed) { S.edit = ed.dataset.r64jedit; draw(); return; }
      const dl = e.target.closest('[data-r64jdel]'); if (dl) { const id = dl.dataset.r64jdel; undoDel(dl, 'Entry deleted.', () => safe(db().from('me_journal').delete().eq('id', id)), load); }
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const fm = e.target, btn = fm.querySelector('[type=submit]');
      if (fm.id === 'r64JSet') {
        const p1 = fm.p1.value, p2 = fm.p2.value;
        if (p1.length < 12) return say('r64JMsg', 'Use 12 characters or more.');
        if (p1 !== p2) return say('r64JMsg', 'The two don’t match.');
        if (!fm.ack.checked) return say('r64JMsg', 'Tick the box to confirm you understand.');
        btn.disabled = true; say('r64JMsg', 'Setting it up…');
        const salt = crypto.getRandomValues(new Uint8Array(16)), iter = 250000, key = await derive(p1, salt, iter), c = await seal(key, CHECK);
        const x = await safe(db().from('me_journal_key').insert({ id:1, salt:b64(salt), iter, check_iv:c.iv, check_ct:c.ct }));
        if (x.error) { btn.disabled = false; return say('r64JMsg', errText(x, 'Couldn’t save it. Try again.')); }
        J.key = key; load(); return;
      }
      if (fm.id === 'r64JOpen') {
        btn.disabled = true; say('r64JMsg', 'Opening…');
        const key = await keyFrom(fm.p.value);
        if (!(await opens(key))) { btn.disabled = false; fm.p.value = ''; fm.p.focus(); return say('r64JMsg', 'That passphrase doesn’t open the journal.'); }
        J.key = key; load(); return;
      }
      if (fm.id === 'r64JForm') {
        if (!J.key) return drawLock();
        const t = fm.elements.namedItem('title').value.trim(), b = fm.body.value;
        if (!b.trim() && !t) return say('r64JeMsg', 'Write something first.');
        btn.disabled = true;
        const id = fm.dataset.id, c = await seal(J.key, { title:t, body:b });
        const x = id ? await safe(db().from('me_journal').update({ ...c, updated_at:new Date().toISOString() }).eq('id', id)) : await safe(db().from('me_journal').insert(c));
        if (x.error) { btn.disabled = false; return say('r64JeMsg', errText(x, 'Couldn’t save it. Try again.')); }
        S.edit = null; load(); return;
      }
      if (fm.id === 'r64JChg') {
        const p1 = fm.p1.value;
        if (p1.length < 12) return say('r64JcMsg', 'Use 12 characters or more.');
        if (p1 !== fm.p2.value) return say('r64JcMsg', 'The new ones don’t match.');
        btn.disabled = true; say('r64JcMsg', 'Checking…');
        const oldKey = await keyFrom(fm.old.value);
        if (!(await opens(oldKey))) { btn.disabled = false; return say('r64JcMsg', 'The current passphrase is wrong.'); }
        if (E.some(x => x.broken)) { btn.disabled = false; return say('r64JcMsg', 'Some entries can’t be opened, so nothing was changed.'); }
        say('r64JcMsg', 'Re-locking ' + plural(E.length, 'entry', 'entries') + '…');
        const salt = crypto.getRandomValues(new Uint8Array(16)), iter = 250000, key = await derive(p1, salt, iter), c = await seal(key, CHECK);
        // New ciphertext for every entry first, then swap the key row; an entry that fails stays on the old key, so stop before the key changes
        for (const x of E) { const s2 = await seal(key, { title:x.title, body:x.body }); const r = await safe(db().from('me_journal').update(s2).eq('id', x.id)); if (r.error) { btn.disabled = false; return say('r64JcMsg', 'Stopped partway. Some entries now use the new passphrase. Try again with the new one as current.'); } }
        // The mood log (#selflog) is locked with the same key, so re-lock it too
        const moods = await safe(db().from('me_entries').select('id,iv,ct').eq('kind', 'mood'));
        if (moods.error) { btn.disabled = false; return say('r64JcMsg', 'Couldn’t save the new key.'); }
        for (const x of moods.data || []) {
          let was; try { was = await unseal(oldKey, x.iv, x.ct); } catch (er) { continue; }
          const r = await safe(db().from('me_entries').update(await seal(key, was)).eq('id', x.id));
          if (r.error) { btn.disabled = false; return say('r64JcMsg', 'Couldn’t save the new key.'); }
        }
        const k = await safe(db().from('me_journal_key').update({ salt:b64(salt), iter, check_iv:c.iv, check_ct:c.ct }).eq('id', 1));
        if (k.error) { btn.disabled = false; return say('r64JcMsg', errText(k, 'Couldn’t save the new key.')); }
        J.key = key; S.changing = false; load();
      }
    });
  } };

  // ======================================================================
  // #weekreview  M8
  // ======================================================================
  V.weekreview = { title:'Weekly review', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Weekly review', 'Every Friday: what went well, what didn’t, and the top three for next week. Turn any of the three into a goal step or a task in one click.');
    const S = { wk:friday(cairo()), pick:null, draft:null };
    let R = [], G = [], links = { task:new Map(), step:new Map() };
    async function load(){
      const [r, g] = await Promise.all([safe(db().from('me_weekly_reviews').select('*').order('week_of', { ascending:false }).limit(200)), safe(db().from('me_goals').select('id,title').eq('status', 'active').order('sort'))]);
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      R = r.data || []; G = g.data || [];
      const tids = [], sids = [];
      R.forEach(x => Object.values(x.sent || {}).forEach(v => (v.kind === 'task' ? tids : sids).push(v.id)));
      const [t, s] = await Promise.all([tids.length ? safe(db().from('portal_tasks').select('id,status,done_at').in('id', tids)) : { data:[] }, sids.length ? safe(db().from('me_goal_steps').select('id,done').in('id', sids)) : { data:[] }]);
      links = { task:new Map((t.data || []).map(x => [x.id, x.status === 'done' || !!x.done_at])), step:new Map((s.data || []).map(x => [x.id, x.done])) };
      if (!ok()) return; draw();
    }
    const cur = () => R.find(x => x.week_of === S.wk) || { week_of:S.wk, sent:{} };
    const doneOf = v => v ? (v.kind === 'task' ? links.task.get(v.id) : links.step.get(v.id)) : undefined;
    function draw(){
      const today = cairo(), r = { ...cur(), ...(S.draft && S.draft.wk === S.wk ? S.draft.v : {}) }, prev = R.find(x => x.week_of === addDays(S.wk, -7)), isFri = wd(today) === 5;
      body.innerHTML =
        '<div class="px-tools r21-week"><button type="button" class="p-btn is-ghost" data-r64rw="-7" aria-label="Previous week">‹</button><b>' + esc('Week of Friday ' + fmtDay(S.wk, { month:'short', day:'numeric', year:'numeric' })) + '</b><button type="button" class="p-btn is-ghost" data-r64rw="7" aria-label="Next week">›</button>' +
          (S.wk !== friday(today) ? '<button type="button" class="p-btn is-ghost" data-r64rw="0">This week</button>' : '') + '</div>' +
        (S.wk === friday(today) && !r.id ? '<p class="p-card r64-note">' + esc(isFri ? 'It’s Friday. Ten minutes on this sets up next week.' : today < S.wk ? 'This week’s review opens on Friday, but you can start it now.' : 'This week’s review isn’t done yet.') + '</p>' : '') +
        (prev && (prev.top1 || prev.top2 || prev.top3) ? card('Last week’s top three', 'how did they go?', '<ul class="r64-top">' + [1, 2, 3].filter(i => prev['top' + i]).map(i => { const d = doneOf((prev.sent || {})[i]); return '<li>' + (d === true ? pill('Done', 'ok') : d === false ? pill('Open', 'plain') : pill('Not sent', 'plain')) + ' ' + esc(prev['top' + i]) + '</li>'; }).join('') + '</ul>') : '') +
        card('Review', r.updated_at ? 'saved ' + esc(fullTime(r.updated_at)) : 'not saved yet',
          '<form class="px-form r20-row" id="r64RForm" novalidate>' +
          f('Wins', '<textarea name="wins" rows="4" maxlength="4000" placeholder="What went well this week">' + esc(r.wins || '') + '</textarea>', 'px-wide') +
          f('Misses', '<textarea name="misses" rows="4" maxlength="4000" placeholder="What didn’t go to plan, and why">' + esc(r.misses || '') + '</textarea>', 'px-wide') +
          [1, 2, 3].map(i => { const v = (r.sent || {})[i], d = doneOf(v); return '<div class="r64-topline px-wide">' + f('Top ' + i + ' for next week', '<input type="text" name="top' + i + '" maxlength="200" value="' + esc(r['top' + i] || '') + '">') +
            '<div class="r64-send">' + (v ? '<span>' + pill(v.kind === 'task' ? 'In Tasks' : 'In Goals', d ? 'ok' : 'plain') + ' <a href="' + (v.kind === 'task' ? '#tasks' : '#goals') + '">Open</a></span>'
              : S.pick === i ? '<select data-r64rgoal aria-label="Goal for this step">' + G.map(g => opt(g.id, g.title)).join('') + '</select><button type="button" class="p-btn is-ghost" data-r64rstep="' + i + '"' + (G.length ? '' : ' disabled') + '>Add step</button><button type="button" class="p-btn is-ghost" data-r64rpick="0">Cancel</button>' + (G.length ? '' : '<small>No active goals yet.</small>')
              : '<button type="button" class="p-btn is-ghost" data-r64rpick="' + i + '">→ Goal step</button><button type="button" class="p-btn is-ghost" data-r64rtask="' + i + '">→ Task</button>') + '</div></div>'; }).join('') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Save review</button><span class="p-hint" id="r64RMsg" role="status"></span></div></form>' +
          '<p class="p-hint">A step or task made from here is due the Monday after this Friday.</p>') +
        card('History', plural(R.length, 'review'), R.length ? '<ul class="r64-hist">' + R.map(x => '<li class="r64-row"><button type="button" class="r21-link" data-r64ropen="' + x.week_of + '">' + esc(fmtDay(x.week_of, { month:'short', day:'numeric', year:'numeric' })) + '</button>' +
          '<small>' + esc([x.top1, x.top2, x.top3].filter(Boolean).join(' · ') || 'No top three') + '</small></li>').join('') + '</ul>' : empty('No reviews yet.'));
    }
    const values = () => { const fm = $('r64RForm'); const g = n => fm.elements.namedItem(n).value.trim() || null; return { wins:g('wins'), misses:g('misses'), top1:g('top1'), top2:g('top2'), top3:g('top3') }; };
    async function save(extra){
      const r = cur(), row = { week_of:S.wk, ...values(), sent:{ ...(r.sent || {}), ...(extra || {}) }, updated_at:new Date().toISOString() };
      const x = await safe(db().from('me_weekly_reviews').upsert(row, { onConflict:'week_of' }).select().single());
      if (x.error) { say('r64RMsg', errText(x, 'Couldn’t save it. Try again.')); return null; }
      S.draft = null;
      const i = R.findIndex(y => y.week_of === S.wk); if (i >= 0) R[i] = x.data; else R.unshift(x.data);
      R.sort((a, b) => a.week_of < b.week_of ? 1 : -1);
      return x.data;
    }
    await load();
    body.addEventListener('click', async e => {
      const w = e.target.closest('[data-r64rw]'); if (w) { S.wk = +w.dataset.r64rw ? addDays(S.wk, +w.dataset.r64rw) : friday(cairo()); S.pick = null; draw(); return; }
      const o = e.target.closest('[data-r64ropen]'); if (o) { S.wk = o.dataset.r64ropen; S.pick = null; draw(); window.scrollTo({ top:0 }); return; }
      const pk = e.target.closest('[data-r64rpick]'); if (pk) { S.draft = { wk:S.wk, v:values() }; S.pick = +pk.dataset.r64rpick || null; draw(); return; }
      const ts = e.target.closest('[data-r64rtask], [data-r64rstep]');
      if (ts) {
        const i = +(ts.dataset.r64rtask || ts.dataset.r64rstep), title = values()['top' + i];
        if (!title) return say('r64RMsg', 'Write top ' + i + ' first.');
        ts.disabled = true; say('r64RMsg', 'Adding…');
        const due = addDays(S.wk, 3);
        let made;
        if (ts.dataset.r64rtask) {
          const x = await safe(db().from('portal_tasks').insert({ title, due_on:due, status:'todo', priority:'high', assigned_to:uid(), created_by:uid(), notes:'From the weekly review, week of ' + fmtDay(S.wk, { month:'short', day:'numeric' }) + '.' }).select('id').single());
          if (x.error) { ts.disabled = false; return say('r64RMsg', errText(x, 'Couldn’t add the task.')); }
          made = { kind:'task', id:x.data.id };
        } else {
          const gid = body.querySelector('[data-r64rgoal]').value;
          const n = await safe(db().from('me_goal_steps').select('id', { count:'exact', head:true }).eq('goal_id', gid));
          const x = await safe(db().from('me_goal_steps').insert({ goal_id:gid, title, due, sort:n.count || 0 }).select('id').single());
          if (x.error) { ts.disabled = false; return say('r64RMsg', errText(x, 'Couldn’t add the step.')); }
          made = { kind:'step', id:x.data.id };
        }
        if (await save({ [i]:made })) { (made.kind === 'task' ? links.task : links.step).set(made.id, false); S.pick = null; draw(); say('r64RMsg', made.kind === 'task' ? 'Added to Tasks.' : 'Added to Goals.'); }
      }
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'r64RForm') return;
      e.preventDefault();
      const v = values(); if (!Object.values(v).some(Boolean)) return say('r64RMsg', 'Write something first.');
      if (await save()) { draw(); say('r64RMsg', 'Saved.'); }
    });
  } };

  // ======================================================================
  // #contacts  M12
  // ======================================================================
  V.contacts = { title:'Networking contacts', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Networking contacts', 'People you meet: where you met, when you last talked, and the next step. Sorted by the next step that’s due.');
    const S = { q:'', edit:null };
    let C = [];
    async function load(){
      const x = await safe(db().from('me_contacts').select('*').order('next_due', { ascending:true, nullsFirst:false }).order('name').limit(2000));
      if (!ok()) return;
      if (x.error) { body.innerHTML = failed(x.error); return; }
      C = x.data || []; draw();
    }
    function draw(){
      const today = cairo(), q = S.q.toLowerCase();
      const list = C.filter(c => !q || [c.name, c.company, c.role, c.met_where, c.next_step, c.notes].some(v => (v || '').toLowerCase().includes(q)));
      const due = C.filter(c => c.next_due && c.next_due <= today).length, wk = C.filter(c => c.next_due && c.next_due > today && c.next_due <= addDays(today, 7)).length;
      const cold = C.filter(c => !c.last_talked || c.last_talked < addDays(today, -60)).length;
      body.innerHTML =
        '<div class="px-form r20-row">' + f('Search', '<input type="search" id="r64CQ" value="' + esc(S.q) + '" placeholder="Name, company, where you met">') + '<div class="px-tools"><button type="button" class="p-btn" data-r64cedit="new">+ Add a contact</button></div></div>' +
        tiles([tile(num(C.length), 'contacts', ''), tile(num(due), 'next steps due', 'today or late', due > 0), tile(num(wk), 'due in the next 7 days', ''), tile(num(cold), 'not talked in 60 days', '')]) +
        (S.edit === 'new' ? card('New contact', '', form(null)) : '') +
        card('Next step due', plural(list.length, 'contact'), list.length ? '<div class="p-tablewrap"><table class="p-table px-table"><thead><tr>' + ['Next step', 'Due', 'Who', 'Where you met', 'Last talked', ''].map(h => '<th scope="col">' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
          list.map(c => S.edit === c.id ? '<tr class="r19-detail"><td colspan="6">' + form(c) + '</td></tr>' : '<tr><td>' + esc(c.next_step || '–') + '</td><td>' + (c.next_due ? (c.next_due <= today ? pill(day(c.next_due), '') : esc(day(c.next_due))) : '–') + '</td>' +
            '<td><b>' + (safeUrl(c.link) ? '<a href="' + esc(c.link) + '" target="_blank" rel="noopener noreferrer">' + esc(c.name) + '</a>' : esc(c.name)) + '</b><small class="r19-sub">' + esc([c.role, c.company].filter(Boolean).join(', ')) + '</small>' + (c.notes ? '<small class="r19-sub">' + esc(c.notes.split('\n')[0].slice(0, 120)) + '</small>' : '') + '</td>' +
            '<td>' + esc(c.met_where || '') + (c.met_on ? '<small class="r19-sub">' + esc(day(c.met_on)) + '</small>' : '') + '</td><td>' + esc(c.last_talked ? day(c.last_talked) : 'Not yet') + '</td>' +
            '<td><span class="r17-acts"><button type="button" class="p-btn is-ghost" data-r64ctalk="' + c.id + '">Talked today</button><button type="button" class="p-btn is-ghost" data-r64cedit="' + c.id + '">Edit</button><button type="button" class="p-btn is-ghost" data-r64cdel="' + c.id + '">Delete</button></span></td></tr>').join('') +
          '</tbody></table></div>' : empty(C.length ? 'Nothing matches.' : 'No contacts yet. Add the people you meet at calls, events and online.'));
    }
    function form(c){
      const v = k => esc(c && c[k] != null ? c[k] : '');
      return '<form class="px-form r20-row" data-r64cform="' + (c ? c.id : '') + '" novalidate>' +
        f('Name', '<input type="text" name="name" maxlength="120" value="' + v('name') + '">') + f('Company (optional)', '<input type="text" name="company" maxlength="120" value="' + v('company') + '">') +
        f('Role (optional)', '<input type="text" name="role" maxlength="120" value="' + v('role') + '">') + f('Where you met', '<input type="text" name="met_where" maxlength="200" value="' + v('met_where') + '" placeholder="e.g. LinkedIn, REI meetup">') +
        f('Met on (optional)', '<input type="date" name="met_on" value="' + v('met_on') + '">') + f('Last talked', '<input type="date" name="last_talked" value="' + (c ? v('last_talked') : cairo()) + '">') +
        f('Next step', '<input type="text" name="next_step" maxlength="300" value="' + v('next_step') + '" placeholder="e.g. Send the deal one-pager">', 'px-wide') + f('Next step due', '<input type="date" name="next_due" value="' + v('next_due') + '">') +
        f('Link (optional)', '<input type="url" name="link" maxlength="500" value="' + v('link') + '" placeholder="https://">') +
        f('Notes (optional)', '<textarea name="notes" rows="3" maxlength="4000">' + v('notes') + '</textarea>', 'px-wide') +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">' + (c ? 'Save' : 'Add contact') + '</button><button type="button" class="p-btn is-ghost" data-r64cx>Cancel</button><span class="p-hint" role="status"></span></div></form>';
    }
    await load();
    body.addEventListener('input', e => { if (e.target.id === 'r64CQ') { S.q = e.target.value; const p = e.target.selectionStart; draw(); const i = $('r64CQ'); i.focus(); i.setSelectionRange(p, p); } });
    body.addEventListener('click', async e => {
      const ed = e.target.closest('[data-r64cedit]'); if (ed) { S.edit = ed.dataset.r64cedit; draw(); const fm = body.querySelector('[data-r64cform="' + (S.edit === 'new' ? '' : S.edit) + '"]'); if (fm) { fm.scrollIntoView({ block:'center' }); fm.elements.namedItem('name').focus(); } return; }
      if (e.target.closest('[data-r64cx]')) { S.edit = null; draw(); return; }
      const tk = e.target.closest('[data-r64ctalk]'); if (tk) { tk.disabled = true; await safe(db().from('me_contacts').update({ last_talked:cairo(), updated_at:new Date().toISOString() }).eq('id', tk.dataset.r64ctalk)); load(); return; }
      const dl = e.target.closest('[data-r64cdel]'); if (dl) { const id = dl.dataset.r64cdel; undoDel(dl, 'Contact deleted.', () => safe(db().from('me_contacts').delete().eq('id', id)), load); }
    });
    body.addEventListener('submit', async e => {
      const fm = e.target; if (!fm.hasAttribute('data-r64cform')) return;
      e.preventDefault();
      const g = n => fm.elements.namedItem(n).value.trim() || null, msg = fm.querySelector('[role=status]');
      const row = { name:g('name'), company:g('company'), role:g('role'), met_where:g('met_where'), met_on:g('met_on'), last_talked:g('last_talked'), next_step:g('next_step'), next_due:g('next_due'), link:g('link'), notes:g('notes'), updated_at:new Date().toISOString() };
      if (!row.name) { msg.textContent = 'Write the name first.'; return; }
      if (row.link && !safeUrl(row.link)) { msg.textContent = 'The link should start with https://'; return; }
      const id = fm.dataset.r64cform;
      const x = id ? await safe(db().from('me_contacts').update(row).eq('id', id)) : await safe(db().from('me_contacts').insert(row));
      if (x.error) { msg.textContent = errText(x, 'Couldn’t save it. Try again.'); return; }
      S.edit = null; load();
    });
  } };

  // ======================================================================
  // #focus  M9
  // ======================================================================
  V.focus = { title:'Focus timer', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Focus timer', 'Pick a task or a goal step, start the timer, and the minutes are logged to it when you stop. The timer keeps running if you close the page.');
    const S = { range:'week', manual:false };
    let L = [], Tk = [], St = [], run = null, tick = null;
    async function load(){
      const [l, t, s] = await Promise.all([safe(db().from('me_focus_log').select('*').order('started_at', { ascending:false }).limit(3000)),
        safe(db().from('portal_tasks').select('id,title,due_on,status,assigned_to,done_at').neq('status', 'done').is('done_at', null).order('due_on', { nullsFirst:false }).limit(500)),
        safe(db().from('me_goal_steps').select('id,title,due,done,me_goals!inner(title,status)').eq('done', false).eq('me_goals.status', 'active').order('due', { nullsFirst:false }))]);
      if (!ok()) return;
      if (l.error) { body.innerHTML = failed(l.error); return; }
      L = l.data || []; St = s.data || [];
      Tk = (t.data || []).filter(x => !x.assigned_to || x.assigned_to === uid());
      run = L.find(x => !x.ended_at) || null; draw();
    }
    const keyOf = x => x.task_id ? 't' + x.task_id : x.step_id ? 's' + x.step_id : 'l' + x.label;
    const elapsed = () => run ? Math.max(0, Math.floor((Date.now() - new Date(run.started_at).getTime()) / 1000)) : 0;
    const clock = s => Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
    const picker = (id, sel) => '<select id="' + id + '">' + (Tk.length ? '<optgroup label="Tasks">' + Tk.map(t => opt('t' + t.id, t.title + (t.due_on ? ' (due ' + day(t.due_on) + ')' : ''), sel === 't' + t.id)).join('') + '</optgroup>' : '') +
      (St.length ? '<optgroup label="Goal steps">' + St.map(s => opt('s' + s.id, s.title + ' · ' + s.me_goals.title, sel === 's' + s.id)).join('') + '</optgroup>' : '') + '</select>';
    const srcRow = v => { if (v[0] === 't') { const t = Tk.find(x => 't' + x.id === v); return { task_id:+v.slice(1), step_id:null, label:t ? t.title : 'Task' }; } const s = St.find(x => 's' + x.id === v); return { task_id:null, step_id:v.slice(1), label:s ? s.title : 'Goal step' }; };
    function draw(){
      clearInterval(tick);
      const today = cairo(), since = S.range === 'today' ? today : S.range === 'week' ? monday(today) : S.range === 'month' ? today.slice(0, 8) + '01' : '0000';
      const done = L.filter(x => x.ended_at), inR = done.filter(x => dayIn(CAI, new Date(x.started_at)) >= since);
      const tot = new Map(); inR.forEach(x => { const k = keyOf(x), o = tot.get(k) || { label:x.label, kind:x.task_id ? 'Task' : x.step_id ? 'Goal step' : 'Other', m:0, n:0 }; o.m += +x.minutes || 0; o.n++; tot.set(k, o); });
      const rows = [...tot.values()].sort((a, b) => b.m - a.m), sum = inR.reduce((a, x) => a + (+x.minutes || 0), 0);
      const todayM = done.filter(x => dayIn(CAI, new Date(x.started_at)) === today).reduce((a, x) => a + (+x.minutes || 0), 0);
      body.innerHTML =
        card(run ? 'Running' : 'Start a focus session', '', run
          ? '<div class="r64-timer"><b id="r64Clock" aria-live="off">' + clock(elapsed()) + '</b><span>' + esc(run.label) + '</span><small>Started ' + esc(fmtTime(run.started_at)) + '</small></div><div class="px-tools"><button type="button" class="p-btn" data-r64fstop>Stop and log</button><button type="button" class="p-btn is-ghost" data-r64fdrop>Discard</button><span class="p-hint" id="r64FMsg" role="status"></span></div>'
          : (Tk.length || St.length ? '<div class="px-form r20-row">' + f('Work on', picker('r64FPick'), 'px-wide') + '<div class="px-tools"><button type="button" class="p-btn" data-r64fgo>Start</button><button type="button" class="p-btn is-ghost" data-r64fman>' + (S.manual ? 'Close' : 'Log minutes by hand') + '</button><span class="p-hint" id="r64FMsg" role="status"></span></div></div>' +
            (S.manual ? '<form class="px-form r20-row" id="r64FMan" novalidate>' + f('Minutes', '<input type="number" name="m" min="1" max="1440" value="25">') + f('On', '<input type="date" name="d" value="' + today + '">') + f('Note (optional)', '<input type="text" name="note" maxlength="500">', 'px-wide') + '<div class="px-tools px-wide"><button type="submit" class="p-btn">Log it</button></div></form>' : '')
            : empty('No open tasks or goal steps. Add one in Tasks or Goals first.'))) +
        tiles([tile(mins(todayM), 'focused today', ''), tile(mins(sum), S.range === 'today' ? 'today' : S.range === 'week' ? 'this week' : S.range === 'month' ? 'this month' : 'all time', plural(inR.length, 'session')), tile(rows[0] ? mins(rows[0].m) : '–', 'most time on', rows[0] ? rows[0].label : '')]) +
        card('Totals', '<select id="r64FRange" aria-label="Dates">' + [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['all', 'All time']].map(([v, l]) => opt(v, l, S.range === v)).join('') + '</select>',
          rows.length ? table(['Task or step', 'Kind', 'Sessions', 'Time'], rows.map(r => tr([esc(r.label), esc(r.kind), num(r.n), esc(mins(r.m))]))) + '<div class="r20-prog">' + rows.slice(0, 6).map(r => '<span><b>' + esc(r.label) + '</b> <small>' + esc(mins(r.m)) + '</small></span>' + bar(r.m, rows[0].m)).join('') + '</div>' : empty('Nothing logged in these dates.')) +
        card('Recent sessions', '', done.length ? '<ul class="r64-hist">' + done.slice(0, 30).map(x => '<li class="r64-row"><b>' + esc(mins(x.minutes)) + '</b> ' + esc(x.label) + '<small>' + esc(fullTime(x.started_at)) + (x.note ? ' · ' + esc(x.note) : '') + '</small><button type="button" class="r21-x" data-r64fdel="' + x.id + '" aria-label="Remove this session">×</button></li>').join('') + '</ul>' : empty('No sessions yet.'));
      widths(body);
      if (run) tick = setInterval(() => { const c = $('r64Clock'); if (!c || !ok()) { clearInterval(tick); return; } c.textContent = clock(elapsed()); }, 1000);
    }
    await load();
    body.addEventListener('change', e => { if (e.target.id === 'r64FRange') { S.range = e.target.value; draw(); } });
    body.addEventListener('click', async e => {
      if (e.target.closest('[data-r64fman]')) { S.manual = !S.manual; draw(); return; }
      const go = e.target.closest('[data-r64fgo]');
      if (go) {
        go.disabled = true;
        const live = await safe(db().from('me_focus_log').select('id').is('ended_at', null).limit(1));
        if ((live.data || []).length) return load();   // started on another device
        const x = await safe(db().from('me_focus_log').insert({ ...srcRow($('r64FPick').value), started_at:new Date().toISOString() }));
        if (x.error) { go.disabled = false; return say('r64FMsg', errText(x, 'Couldn’t start it.')); }
        load(); return;
      }
      const st = e.target.closest('[data-r64fstop]');
      if (st && run) {
        st.disabled = true;
        const end = new Date(), m = Math.min(1440, Math.max(1, Math.round((end - new Date(run.started_at)) / 60000)));
        const x = await safe(db().from('me_focus_log').update({ ended_at:end.toISOString(), minutes:m }).eq('id', run.id));
        if (x.error) { st.disabled = false; return say('r64FMsg', errText(x, 'Couldn’t stop it.')); }
        load(); return;
      }
      const dr = e.target.closest('[data-r64fdrop]'); if (dr && run) { const id = run.id; clearInterval(tick); undoDel(dr, 'Session discarded.', () => safe(db().from('me_focus_log').delete().eq('id', id)), load); return; }
      const dl = e.target.closest('[data-r64fdel]'); if (dl) { const id = dl.dataset.r64fdel; undoDel(dl, 'Session removed.', () => safe(db().from('me_focus_log').delete().eq('id', id)), load); }
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'r64FMan') return;
      e.preventDefault();
      const fm = e.target, m = Math.min(1440, Math.max(1, Math.round(+fm.m.value || 0))), d = fm.d.value || cairo();
      const start = zonedToUtc(d, '12:00', CAI);
      const x = await safe(db().from('me_focus_log').insert({ ...srcRow($('r64FPick').value), started_at:start.toISOString(), ended_at:new Date(start.getTime() + m * 60000).toISOString(), minutes:m, note:fm.note.value.trim() || null }));
      if (x.error) return say('r64FMsg', errText(x, 'Couldn’t log it.'));
      S.manual = false; load();
    });
  } };

  // ======================================================================
  // #reading  M10
  // ======================================================================
  const RST = { want:'Want to read', reading:'Reading', done:'Finished', dropped:'Dropped' };
  V.reading = { title:'Reading list', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Reading list', 'Books and articles you want to read, are reading, or finished, with your notes.');
    const S = { st:'', kind:'', edit:null };
    let R = [];
    async function load(){
      const x = await safe(db().from('me_reading').select('*').order('updated_at', { ascending:false }).limit(2000));
      if (!ok()) return;
      if (x.error) { body.innerHTML = failed(x.error); return; }
      R = x.data || []; draw();
    }
    function draw(){
      const y = cairo().slice(0, 4), list = R.filter(r => (!S.st || r.status === S.st) && (!S.kind || r.kind === S.kind));
      body.innerHTML =
        '<div class="px-form r20-row">' + f('Status', '<select id="r64RdSt">' + opt('', 'All', !S.st) + Object.keys(RST).map(k => opt(k, RST[k], S.st === k)).join('') + '</select>') +
          f('Kind', '<select id="r64RdK">' + opt('', 'Books and articles', !S.kind) + opt('book', 'Books', S.kind === 'book') + opt('article', 'Articles', S.kind === 'article') + '</select>') +
          '<div class="px-tools"><button type="button" class="p-btn" data-r64rdedit="new">+ Add a book or article</button></div></div>' +
        tiles([tile(num(R.filter(r => r.status === 'reading').length), 'reading now', ''), tile(num(R.filter(r => r.status === 'want').length), 'want to read', ''),
          tile(num(R.filter(r => r.status === 'done' && (r.finished_on || '').startsWith(y)).length), 'finished in ' + y, '')]) +
        (S.edit === 'new' ? card('Add to the list', '', form(null)) : '') +
        (list.length ? list.map(r => S.edit === r.id ? card('Edit', '', form(r)) :
          '<section class="p-card r64-row"><div class="p-card-head"><h2>' + (safeUrl(r.link) ? '<a href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer">' + esc(r.title) + '</a>' : esc(r.title)) + '</h2><span>' + pill(r.kind === 'book' ? 'Book' : 'Article', 'plain') + ' ' + pill(RST[r.status], r.status === 'done' ? 'ok' : 'plain') + '</span></div>' +
          (r.author ? '<p class="r21-why">' + esc(r.author) + '</p>' : '') + '<p class="p-hint">' + esc([r.started_on ? 'Started ' + day(r.started_on) : '', r.finished_on ? 'Finished ' + day(r.finished_on) : ''].filter(Boolean).join(' · ')) + '</p>' +
          (r.notes ? '<div class="r64-jbody">' + esc(r.notes) + '</div>' : '') +
          '<div class="px-tools">' + (r.status === 'want' ? '<button type="button" class="p-btn is-ghost" data-r64rdst="reading" data-id="' + r.id + '">Start reading</button>' : r.status === 'reading' ? '<button type="button" class="p-btn is-ghost" data-r64rdst="done" data-id="' + r.id + '">Mark finished</button>' : '') +
          '<button type="button" class="p-btn is-ghost" data-r64rdedit="' + r.id + '">Edit and notes</button><button type="button" class="p-btn is-ghost" data-r64rddel="' + r.id + '">Delete</button></div></section>').join('')
          : '<p class="p-card p-empty">' + (R.length ? 'Nothing matches.' : 'Nothing on the list yet.') + '</p>');
    }
    function form(r){
      const v = k => esc(r && r[k] != null ? r[k] : '');
      return '<form class="px-form r20-row" data-r64rdform="' + (r ? r.id : '') + '" novalidate>' +
        f('Kind', '<select name="kind">' + opt('book', 'Book', !r || r.kind === 'book') + opt('article', 'Article', r && r.kind === 'article') + '</select>') + f('Status', '<select name="status">' + Object.keys(RST).map(k => opt(k, RST[k], r ? r.status === k : k === 'want')).join('') + '</select>') +
        f('Title', '<input type="text" name="title" maxlength="200" value="' + v('title') + '">', 'px-wide') + f('Author (optional)', '<input type="text" name="author" maxlength="120" value="' + v('author') + '">') +
        f('Link (optional)', '<input type="url" name="link" maxlength="500" value="' + v('link') + '" placeholder="https://">') + f('Started (optional)', '<input type="date" name="started_on" value="' + v('started_on') + '">') + f('Finished (optional)', '<input type="date" name="finished_on" value="' + v('finished_on') + '">') +
        f('Notes', '<textarea name="notes" rows="6" maxlength="8000" placeholder="Key ideas, quotes in your own words, what to try">' + v('notes') + '</textarea>', 'px-wide') +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">Save</button><button type="button" class="p-btn is-ghost" data-r64rdx>Cancel</button><span class="p-hint" role="status"></span></div></form>';
    }
    await load();
    body.addEventListener('change', e => { if (e.target.id === 'r64RdSt') { S.st = e.target.value; draw(); } if (e.target.id === 'r64RdK') { S.kind = e.target.value; draw(); } });
    body.addEventListener('click', async e => {
      const ed = e.target.closest('[data-r64rdedit]'); if (ed) { S.edit = ed.dataset.r64rdedit; draw(); const fm = body.querySelector('[data-r64rdform="' + (S.edit === 'new' ? '' : S.edit) + '"]'); if (fm) { fm.scrollIntoView({ block:'center' }); fm.elements.namedItem('title').focus(); } return; }
      if (e.target.closest('[data-r64rdx]')) { S.edit = null; draw(); return; }
      const st = e.target.closest('[data-r64rdst]');
      if (st) { st.disabled = true; const s = st.dataset.r64rdst, row = { status:s, updated_at:new Date().toISOString() }; if (s === 'reading') row.started_on = cairo(); if (s === 'done') row.finished_on = cairo(); await safe(db().from('me_reading').update(row).eq('id', st.dataset.id)); load(); return; }
      const dl = e.target.closest('[data-r64rddel]'); if (dl) { const id = dl.dataset.r64rddel; undoDel(dl, 'Removed from the list.', () => safe(db().from('me_reading').delete().eq('id', id)), load); }
    });
    body.addEventListener('submit', async e => {
      const fm = e.target; if (!fm.hasAttribute('data-r64rdform')) return;
      e.preventDefault();
      const g = n => fm.elements.namedItem(n).value.trim() || null, msg = fm.querySelector('[role=status]');
      const row = { kind:g('kind'), status:g('status'), title:g('title'), author:g('author'), link:g('link'), started_on:g('started_on'), finished_on:g('finished_on'), notes:g('notes'), updated_at:new Date().toISOString() };
      if (!row.title) { msg.textContent = 'Write the title first.'; return; }
      if (row.link && !safeUrl(row.link)) { msg.textContent = 'The link should start with https://'; return; }
      if (row.status === 'done' && !row.finished_on) row.finished_on = cairo();
      const id = fm.dataset.r64rdform;
      const x = id ? await safe(db().from('me_reading').update(row).eq('id', id)) : await safe(db().from('me_reading').insert(row));
      if (x.error) { msg.textContent = errText(x, 'Couldn’t save it. Try again.'); return; }
      S.edit = null; load();
    });
  } };

  // ======================================================================
  // #pron  M11  (audio in Cloudflare R2 under voice/me-pron/, never Supabase storage)
  // ======================================================================
  const MAXSEC = 60;
  V.pron = { title:'Pronunciation log', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Pronunciation log', 'Record a phrase, then record it again weeks later and play old and new side by side. Clips are up to a minute and are kept in your private media storage.');
    if (!window.AmrMedia) { body.innerHTML = failed({ message:'Media storage isn’t loaded.' }); return; }
    const M = window.AmrMedia(db());
    const S = { phrase:'', a:null, b:null, rec:null };
    let P = [], urls = new Map();
    async function load(){
      const x = await safe(db().from('me_pron_clips').select('*').order('recorded_at').limit(2000));
      if (!ok()) return;
      if (x.error) { body.innerHTML = failed(x.error); return; }
      P = x.data || [];
      const ph = phrases(); if (!S.phrase || !ph.some(p => p.k === S.phrase)) S.phrase = ph[0] ? ph[0].k : '';
      draw();
    }
    const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    function phrases(){ const m = new Map(); P.forEach(c => { const k = norm(c.phrase), o = m.get(k) || { k, label:c.phrase, list:[] }; o.list.push(c); m.set(k, o); }); return [...m.values()].sort((a, b) => b.list[b.list.length - 1].recorded_at > a.list[a.list.length - 1].recorded_at ? 1 : -1); }
    const player = c => c ? '<div class="r64-clip"><b>' + esc(fmtDay(c.recorded_at, { month:'short', day:'numeric', year:'numeric' }) + ', ' + fmtTime(c.recorded_at)) + '</b>' + (c.seconds ? '<small>' + esc(c.seconds + ' s') + '</small>' : '') +
      '<audio controls preload="none" data-r64key="' + esc(c.r2_key) + '"></audio>' + (c.note ? '<p>' + esc(c.note) + '</p>' : '') +
      '<div class="px-tools"><button type="button" class="r21-link" data-r64pnote="' + c.id + '">' + (c.note ? 'Edit note' : 'Add a note') + '</button><button type="button" class="r21-link" data-r64pdel="' + c.id + '">Delete</button></div></div>' : '<div class="r64-clip p-empty">Record it again to compare.</div>';
    function draw(){
      const ph = phrases(), cur = ph.find(p => p.k === S.phrase), list = cur ? cur.list : [];
      const a = list.find(c => c.id === S.a) || list[0], b = list.find(c => c.id === S.b) || (list.length > 1 ? list[list.length - 1] : null);
      body.innerHTML =
        card('Record', '', S.rec ? '<div class="r64-timer"><b id="r64PClock">0:00</b><span>Recording “' + esc(S.rec.phrase) + '”</span><small>Stops on its own at ' + MAXSEC + ' seconds</small></div><div class="px-tools"><button type="button" class="p-btn" data-r64pstop>Stop and save</button><button type="button" class="p-btn is-ghost" data-r64pcancel>Cancel</button></div>'
          : '<div class="px-form r20-row">' + f('Phrase or sound', '<input type="text" id="r64PPhrase" maxlength="200" list="r64PList" value="' + esc(cur ? cur.label : '') + '" placeholder="e.g. Thirty-three thousand three hundred"><datalist id="r64PList">' + ph.map(p => '<option value="' + esc(p.label) + '"></option>').join('') + '</datalist>', 'px-wide') +
            f('Note (optional)', '<input type="text" id="r64PNote" maxlength="500" placeholder="e.g. focus on the th sound">', 'px-wide') +
            '<div class="px-tools px-wide"><button type="button" class="p-btn" data-r64pgo>● Record</button><span class="p-hint" id="r64PMsg" role="status"></span></div></div>') +
        tiles([tile(num(P.length), 'clips', ''), tile(num(ph.length), 'phrases', ''), tile(P.length ? day(dayIn(CAI, new Date(P[P.length - 1].recorded_at))) : '–', 'last practice', '')]) +
        (cur ? card('Old vs new', esc(cur.label), (list.length > 2 ? '<div class="px-form r20-row">' + f('Left', '<select data-r64pab="a">' + list.map(c => opt(c.id, fullTime(c.recorded_at), a && a.id === c.id)).join('') + '</select>') + f('Right', '<select data-r64pab="b">' + list.map(c => opt(c.id, fullTime(c.recorded_at), b && b.id === c.id)).join('') + '</select>') + '</div>' : '') +
          '<div class="r64-cmp">' + player(a) + player(b) + '</div>') : '') +
        card('Phrases', '', ph.length ? '<ul class="r64-hist">' + ph.map(p => '<li class="r64-row"><button type="button" class="r21-link" data-r64pph="' + esc(p.k) + '">' + esc(p.label) + '</button><small>' + esc(plural(p.list.length, 'clip') + ' · first ' + day(dayIn(CAI, new Date(p.list[0].recorded_at))) + ' · last ' + day(dayIn(CAI, new Date(p.list[p.list.length - 1].recorded_at)))) + '</small></li>').join('') + '</ul>' : empty('No clips yet. Type a phrase and record it.'));
      fill();
    }
    async function fill(){
      for (const au of body.querySelectorAll('audio[data-r64key]')) {
        const k = au.dataset.r64key; if (!urls.has(k)) urls.set(k, await M.url(k, false));
        if (au.isConnected && urls.get(k)) au.src = urls.get(k);
      }
    }
    async function startRec(){
      const phrase = $('r64PPhrase').value.trim(); if (!phrase) return say('r64PMsg', 'Type the phrase first.');
      if (!(navigator.mediaDevices && window.MediaRecorder)) return say('r64PMsg', 'This browser can’t record audio.');
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); } catch (er) { return say('r64PMsg', 'Allow the microphone for this site, then try again.'); }
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
      const mr = new MediaRecorder(stream, type ? { mimeType:type } : undefined), chunks = [];
      S.rec = { phrase, note:$('r64PNote').value.trim(), mr, stream, chunks, t0:Date.now(), keep:true };
      mr.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
      mr.onstop = () => saveRec();
      mr.start(250); draw();
      S.rec.timer = setInterval(() => { const s = Math.floor((Date.now() - S.rec.t0) / 1000), c = $('r64PClock'); if (c) c.textContent = Math.floor(s / 60) + ':' + pad(s % 60); if (s >= MAXSEC) stopRec(true); }, 250);
    }
    function stopRec(keep){ const r = S.rec; if (!r) return; r.keep = keep; clearInterval(r.timer); if (r.mr.state !== 'inactive') r.mr.stop(); r.stream.getTracks().forEach(t => t.stop()); }
    async function saveRec(){
      const r = S.rec; S.rec = null;
      if (!r.keep) return draw();
      const type = (r.mr.mimeType || 'audio/webm').split(';')[0], ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
      const blob = new Blob(r.chunks, { type }), secs = Math.round((Date.now() - r.t0) / 100) / 10;
      draw(); say('r64PMsg', 'Saving…');
      if (blob.size < 500) return say('r64PMsg', 'Nothing was recorded. Check the microphone.');
      const key = 'voice/me-pron/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      const up = await M.put(key, blob, type, { upsert:false });
      if (up.error) return say('r64PMsg', 'Couldn’t upload the clip: ' + up.error.message);
      const x = await safe(db().from('me_pron_clips').insert({ phrase:r.phrase, r2_key:key, seconds:Math.min(MAXSEC, secs), note:r.note || null }));
      if (x.error) { await M.remove(key); return say('r64PMsg', errText(x, 'Couldn’t save the clip.')); }
      S.phrase = norm(r.phrase); S.a = null; S.b = null; load();
    }
    await load();
    window.addEventListener('hashchange', function off(){ if (S.rec) stopRec(false); window.removeEventListener('hashchange', off); });
    body.addEventListener('change', e => { const ab = e.target.closest('[data-r64pab]'); if (ab) { S[ab.dataset.r64pab] = ab.value; draw(); } });
    body.addEventListener('click', async e => {
      if (e.target.closest('[data-r64pgo]')) { startRec(); return; }
      if (e.target.closest('[data-r64pstop]')) { stopRec(true); return; }
      if (e.target.closest('[data-r64pcancel]')) { stopRec(false); return; }
      const ph = e.target.closest('[data-r64pph]'); if (ph) { S.phrase = ph.dataset.r64pph; S.a = S.b = null; draw(); window.scrollTo({ top:0 }); return; }
      const nt = e.target.closest('[data-r64pnote]');
      if (nt) {
        const c = P.find(x => x.id === nt.dataset.r64pnote), box = nt.closest('.r64-clip'); if (box.querySelector('form')) return;
        box.insertAdjacentHTML('beforeend', '<form class="r21-minf" data-r64pn="' + c.id + '" novalidate><input type="text" maxlength="500" value="' + esc(c.note || '') + '" aria-label="Note for this clip"><button type="submit" class="p-btn is-ghost">Save</button></form>');
        box.querySelector('form input').focus(); return;
      }
      const dl = e.target.closest('[data-r64pdel]');
      if (dl) { const c = P.find(x => x.id === dl.dataset.r64pdel); undoDel(dl, 'Clip deleted.', async () => { const x = await safe(db().from('me_pron_clips').delete().eq('id', c.id)); if (!x.error) await M.remove(c.r2_key); return x; }, load); }
    });
    body.addEventListener('submit', async e => {
      const fm = e.target.closest('[data-r64pn]'); if (!fm) return;
      e.preventDefault();
      await safe(db().from('me_pron_clips').update({ note:fm.querySelector('input').value.trim() || null }).eq('id', fm.dataset.r64pn)); load();
    });
  } };

  // ======================================================================
  // #gym  M13
  // ======================================================================
  // Saving a session ticks the active "Gym" habit in Routine for that day; deleting the last session of a day unticks it
  async function gymHabit(d, on){
    const h = await safe(db().from('me_habits').select('id').ilike('name', 'gym%').eq('active', true).order('sort').limit(1));
    const id = ((h.data || [])[0] || {}).id; if (!id) return false;
    if (on) await safe(db().from('me_habit_log').upsert({ habit_id:id, day:d, done:true }, { onConflict:'habit_id,day' }));
    else await safe(db().from('me_habit_log').delete().eq('habit_id', id).eq('day', d));
    return true;
  }
  V.gym = { title:'Gym log', sec:'owner', async open(el, ok){
    if (ownerOnly(el)) return;
    const body = PX.page(el, 'Me', 'Gym log', 'Each session with its exercises, sets, reps and weight in kilograms. Saving a session ticks Gym in your Routine for that day.');
    const S = { edit:null, lines:3 };
    let G = [], X = [];
    async function load(){
      const [g, x] = await Promise.all([safe(db().from('me_gym_sessions').select('*').order('day', { ascending:false }).order('created_at', { ascending:false }).limit(500)), safe(db().from('me_gym_sets').select('*').order('sort').order('set_no').limit(20000))]);
      if (!ok()) return;
      if (g.error) { body.innerHTML = failed(g.error); return; }
      G = g.data || []; X = x.data || []; draw();
    }
    const setsOf = id => X.filter(s => s.session_id === id);
    // Lines for display/edit: consecutive sets of the same exercise, reps and weight fold into one "3 × 10 @ 60 kg"
    function lines(id){
      const out = [];
      setsOf(id).forEach(s => { const l = out[out.length - 1]; if (l && l.exercise === s.exercise && l.reps === s.reps && +l.weight === +s.weight) l.sets++; else out.push({ exercise:s.exercise, sets:1, reps:s.reps, weight:s.weight }); });
      return out;
    }
    const lineText = l => l.exercise + ': ' + l.sets + ' × ' + (l.reps != null ? l.reps : '?') + (l.weight != null && +l.weight ? ' @ ' + (+l.weight) + ' kg' : '');
    function draw(){
      const today = cairo(), wk = monday(today), exs = [...new Set(X.map(s => s.exercise))].sort();
      const best = exs.map(e => { const s = X.filter(x => x.exercise === e && x.weight != null).sort((a, b) => b.weight - a.weight || (b.reps || 0) - (a.reps || 0))[0]; return s ? [e, s] : null; }).filter(Boolean);
      const thisWk = G.filter(g => g.day >= wk).length;
      body.innerHTML =
        '<div class="px-tools"><button type="button" class="p-btn" data-r64gedit="new">+ Log a session</button></div>' +
        tiles([tile(thisWk + ' of 3', 'sessions this week', 'Week starts Monday', thisWk < 3 && wd(today) >= 5), tile(num(G.length), 'sessions logged', ''), tile(G[0] ? day(G[0].day) : '–', 'last session', '')]) +
        (S.edit === 'new' ? card('New session', '', form(null)) : '') +
        card('Sessions', '', G.length ? G.map(g => S.edit === g.id ? form(g) : '<div class="r64-row r64-gs"><div><b>' + esc(longDay(g.day)) + '</b>' + (g.minutes ? ' <small>' + esc(mins(g.minutes)) + '</small>' : '') +
          '<ul>' + lines(g.id).map(l => '<li>' + esc(lineText(l)) + '</li>').join('') + '</ul>' + (g.note ? '<small>' + esc(g.note) + '</small>' : '') + '</div>' +
          '<span class="r17-acts"><button type="button" class="p-btn is-ghost" data-r64gedit="' + g.id + '">Edit</button><button type="button" class="p-btn is-ghost" data-r64gdel="' + g.id + '">Delete</button></span></div>').join('') : empty('No sessions yet.')) +
        (best.length ? card('Heaviest lifts', '', table(['Exercise', 'Weight', 'Reps', 'On'], best.map(([e, s]) => { const g = G.find(x => x.id === s.session_id); return tr([esc(e), esc((+s.weight) + ' kg'), s.reps != null ? num(s.reps) : '–', esc(g ? day(g.day) : '')]); }))) : '') +
        '<datalist id="r64GEx">' + exs.map(e => '<option value="' + esc(e) + '"></option>').join('') + '</datalist>';
    }
    function lineRow(l){
      l = l || {};
      return '<div class="r64-gline"><input type="text" name="ex" maxlength="80" list="r64GEx" value="' + esc(l.exercise || '') + '" placeholder="Exercise" aria-label="Exercise">' +
        '<input type="number" name="sets" min="1" max="20" value="' + esc(l.sets || 3) + '" aria-label="Sets"><span>×</span><input type="number" name="reps" min="0" max="500" value="' + esc(l.reps != null ? l.reps : 10) + '" aria-label="Reps"><span>@</span>' +
        '<input type="number" name="kg" min="0" max="1000" step="0.5" value="' + esc(l.weight != null ? +l.weight : '') + '" placeholder="kg" aria-label="Weight in kg"><button type="button" class="r21-x" data-r64gxl aria-label="Remove this exercise">×</button></div>';
    }
    function form(g){
      const ls = g ? lines(g.id) : [];
      while (ls.length < (g ? Math.max(1, ls.length) : S.lines)) ls.push(null);
      return '<form class="px-form r20-row" data-r64gform="' + (g ? g.id : '') + '" novalidate>' +
        f('Day', '<input type="date" name="day" value="' + esc(g ? g.day : cairo()) + '">') + f('Minutes (optional)', '<input type="number" name="minutes" min="0" max="600" value="' + esc(g && g.minutes != null ? g.minutes : '') + '">') +
        '<fieldset class="r64-glines px-wide"><legend>Exercises: sets × reps @ kg</legend>' + ls.map(lineRow).join('') + '</fieldset>' +
        '<div class="px-tools px-wide"><button type="button" class="p-btn is-ghost" data-r64gaddl>+ Exercise</button></div>' +
        f('Note (optional)', '<input type="text" name="note" maxlength="1000" value="' + esc(g && g.note ? g.note : '') + '">', 'px-wide') +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">Save session</button><button type="button" class="p-btn is-ghost" data-r64gx>Cancel</button><span class="p-hint" role="status"></span></div></form>';
    }
    await load();
    body.addEventListener('click', async e => {
      const ed = e.target.closest('[data-r64gedit]'); if (ed) { S.edit = ed.dataset.r64gedit; draw(); const fm = body.querySelector('[data-r64gform="' + (S.edit === 'new' ? '' : S.edit) + '"]'); if (fm) { fm.scrollIntoView({ block:'center' }); const i = fm.querySelector('[name=ex]'); if (i) i.focus(); } return; }
      if (e.target.closest('[data-r64gx]')) { S.edit = null; draw(); return; }
      const al = e.target.closest('[data-r64gaddl]'); if (al) { const fs = al.closest('form').querySelector('.r64-glines'); fs.insertAdjacentHTML('beforeend', lineRow(null)); fs.lastElementChild.querySelector('input').focus(); return; }
      const xl = e.target.closest('[data-r64gxl]'); if (xl) { const fs = xl.closest('.r64-glines'); if (fs.querySelectorAll('.r64-gline').length > 1) xl.closest('.r64-gline').remove(); else xl.closest('.r64-gline').querySelectorAll('input').forEach(i => { i.value = ''; }); return; }
      const dl = e.target.closest('[data-r64gdel]');
      if (dl) { const g = G.find(x => x.id === dl.dataset.r64gdel); undoDel(dl, 'Session deleted.', async () => { const x = await safe(db().from('me_gym_sessions').delete().eq('id', g.id)); if (!x.error && !G.some(o => o.id !== g.id && o.day === g.day)) await gymHabit(g.day, false); return x; }, load); }
    });
    body.addEventListener('submit', async e => {
      const fm = e.target; if (!fm.hasAttribute('data-r64gform')) return;
      e.preventDefault();
      const msg = fm.querySelector('[role=status]'), id = fm.dataset.r64gform, d = fm.elements.namedItem('day').value;
      const ls = [...fm.querySelectorAll('.r64-gline')].map(r => ({ ex:r.querySelector('[name=ex]').value.trim(), sets:Math.max(1, Math.min(20, Math.round(+r.querySelector('[name=sets]').value || 1))), reps:r.querySelector('[name=reps]').value === '' ? null : Math.max(0, Math.round(+r.querySelector('[name=reps]').value)), kg:r.querySelector('[name=kg]').value === '' ? null : Math.max(0, +r.querySelector('[name=kg]').value) })).filter(l => l.ex);
      if (!d) { msg.textContent = 'Pick the day.'; return; }
      if (!ls.length) { msg.textContent = 'Add at least one exercise.'; return; }
      const row = { day:d, minutes:fm.minutes.value === '' ? null : Math.round(+fm.minutes.value), note:fm.note.value.trim() || null };
      msg.textContent = 'Saving…';
      const old = id ? G.find(x => x.id === id) : null;
      const x = id ? await safe(db().from('me_gym_sessions').update(row).eq('id', id).select().single()) : await safe(db().from('me_gym_sessions').insert(row).select().single());
      if (x.error) { msg.textContent = errText(x, 'Couldn’t save it. Try again.'); return; }
      const sid = x.data.id;
      if (id) await safe(db().from('me_gym_sets').delete().eq('session_id', sid));
      const sets = []; let n = 0;
      ls.forEach(l => { for (let i = 1; i <= l.sets; i++) sets.push({ session_id:sid, exercise:l.ex, set_no:i, reps:l.reps, weight:l.kg, sort:n++ }); });
      const y = await safe(db().from('me_gym_sets').insert(sets));
      if (y.error) { msg.textContent = errText(y, 'The session saved but the sets didn’t. Edit it and save again.'); return; }
      const ticked = await gymHabit(d, true);
      if (old && old.day !== d && !G.some(o => o.id !== id && o.day === old.day)) await gymHabit(old.day, false);
      S.edit = null; await load();
      if (window.PortalUI && PortalUI.toast) PortalUI.toast(ticked ? 'Session saved. Gym is ticked in Routine for ' + day(d) + '.' : 'Session saved. No active Gym habit in Routine to tick.');
    });
  } };
})();
