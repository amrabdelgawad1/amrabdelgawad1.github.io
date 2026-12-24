// Lane 2 batch 5, team work: daily huddle board, huddle recording and transcript, standing meetings, channel tools
// (announcement channels, a channel per client, shift reports, the daily numbers post, reply reminders) and chat files on #files.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, isoDay, fmtDay, fmtTime, card, empty, f, opt, errText, ZONES, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const oops = () => toast('Couldn’t save that. Try again.');
  const lead = () => isOwner() || ((T().me || {}).role === 'manager');
  const day = d => fmtDay(d, { weekday:'short', month:'short', day:'numeric' });
  const today = () => isoDay(new Date());
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const TZ = [['Africa/Cairo', 'Cairo']].concat(ZONES);
  const box = (el, cls) => { const w = el.querySelector('.p-wrap'); if (!w) return null; const d = document.createElement('div'); d.className = cls; w.appendChild(d); return d; };
  const wrap = (name, after) => { const v = V[name]; if (!v) return; V[name] = Object.assign({}, v, { async open(el, ok){ await v.open.call(this, el, ok); if (!ok || ok()) await after(el, ok || (() => true)); } }); };

  // ---------- huddle board ----------
  async function board(host){
    const [r, p] = await Promise.all([safe(db().from('portal_huddle_updates').select('*').eq('day', today()).order('name')), safe(db().from('portal_huddle_updates').select('*').eq('user_id', uid()).order('day', { ascending:false }).limit(2))]);
    if (!host.isConnected || r.error) return;
    const rows = r.data || [], mine = rows.find(x => x.user_id === uid()), prev = (p.data || []).find(x => x.day < today());
    const col = (label, v) => '<p><b>' + label + '</b><br><span dir="auto" class="l2w-pre">' + esc(v || '-') + '</span></p>';
    host.innerHTML = card('Huddle board', esc(day(today())), '<div class="l2w-board">' + (rows.length ? rows.map(x => '<article><h3 dir="auto">' + esc(x.name) + '</h3>' + col('Yesterday', x.yesterday) + col('Today', x.today) + col('Blockers', x.blockers) + '</article>').join('') : empty('Nothing posted yet today.')) + '</div>' +
      '<form class="px-form" data-mine>' + f('Yesterday', '<textarea name="yesterday" rows="2" maxlength="600">' + esc(mine ? mine.yesterday || '' : (prev || {}).today || '') + '</textarea>', 'px-wide') +
      f('Today', '<textarea name="today" rows="2" maxlength="600">' + esc((mine || {}).today || '') + '</textarea>', 'px-wide') +
      f('Blockers', '<textarea name="blockers" rows="2" maxlength="600">' + esc((mine || {}).blockers || '') + '</textarea>', 'px-wide') +
      '<div class="px-tools px-wide"><button type="submit" class="p-btn">' + (mine ? 'Update my post' : 'Post my update') + '</button></div></form>');
    host.querySelector('[data-mine]').onsubmit = async e => {
      e.preventDefault(); const el = e.target.elements;
      const row = { day:today(), user_id:uid(), yesterday:el.yesterday.value.trim() || null, today:el.today.value.trim() || null, blockers:el.blockers.value.trim() || null, updated_at:new Date().toISOString() };
      if (!row.yesterday && !row.today && !row.blockers) return toast('Write something first.');
      const x = await safe(db().from('portal_huddle_updates').upsert(row, { onConflict:'day,user_id' }));
      if (x.error) return oops(); toast('Posted.'); board(host);
    };
  }

  // ---------- recording and transcript ----------
  async function record(host){
    const r = await safe(db().from('portal_huddle_media').select('*').order('day', { ascending:false }).limit(12));
    if (!host.isConnected || r.error) return;
    const rows = r.data || [], canRec = isOwner() && window.MediaRecorder && navigator.mediaDevices;
    host.innerHTML = card('Huddle recordings and transcripts', '', (rows.length ? rows.map(x => '<details class="l2w-rec"><summary>' + esc(day(x.day)) + '</summary>' +
        (x.file_path ? '<button type="button" class="p-btn is-ghost" data-play="' + esc(x.file_path) + '">Play the recording</button>' : '') + (x.transcript ? '<p class="l2w-pre" dir="auto">' + esc(x.transcript) + '</p>' : '') + '</details>').join('') : empty('None yet.')) +
      (lead() ? '<div class="px-form">' + f('Date', '<input type="date" data-d value="' + today() + '">') + f('Transcript or notes of what was said', '<textarea data-tx rows="4" maxlength="30000"></textarea>', 'px-wide') +
        (isOwner() ? f('Audio file (optional)', '<input type="file" accept="audio/*" data-file>', 'px-wide') : '') +
        '<div class="px-tools px-wide">' + (canRec ? '<button type="button" class="p-btn is-ghost" data-rec>Record now</button>' : '') + '<button type="button" class="p-btn" data-save>Save</button></div></div>' +
        (canRec ? '<p class="p-hint">Tell everyone before you record. The team can play what you save.</p>' : '') : ''));
    const q = s => host.querySelector(s);
    let rec = null, blob = null;
    const fill = () => { const x = rows.find(y => y.day === q('[data-d]').value); q('[data-tx]').value = x ? x.transcript || '' : ''; };
    if (lead()) { fill(); q('[data-d]').onchange = fill; }
    host.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.play) {
        const u = await safe(db().storage.from('files').createSignedUrl(b.dataset.play, 7200));
        if (!(u.data && u.data.signedUrl)) return toast('Couldn’t open the file.');
        const a = document.createElement('audio'); a.controls = true; a.src = u.data.signedUrl; b.replaceWith(a); a.play().catch(() => {});
      } else if (b.matches('[data-rec]')) {
        if (rec) { rec.stop(); return; }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio:true }), parts = [];
          rec = new MediaRecorder(stream, { audioBitsPerSecond:32000 });
          rec.ondataavailable = ev => parts.push(ev.data);
          rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); blob = new Blob(parts, { type:(rec.mimeType || 'audio/webm').split(';')[0] }); rec = null; b.textContent = 'Recorded. Press Save'; b.disabled = true; };
          rec.start(1000); b.textContent = 'Stop recording';
        } catch (err) { toast('Allow the microphone to record.'); }
      } else if (b.matches('[data-save]')) {
        if (rec) return toast('Stop the recording first.');
        const d = q('[data-d]').value, file = blob || (q('[data-file]') && q('[data-file]').files[0]), old = rows.find(y => y.day === d) || {};
        const row = { day:d, transcript:q('[data-tx]').value.trim() || null, file_path:old.file_path || null, updated_at:new Date().toISOString() };
        if (!d || (!row.transcript && !file && !row.file_path)) return toast('Add a transcript or a recording.');
        b.disabled = true;
        if (file) {
          if (file.size > 50 * 1048576) { b.disabled = false; return toast('That file is over 50 MB.'); }
          const path = 'shared/huddles/' + d + '-' + Date.now().toString(36) + (/mp4|m4a/.test(file.type) ? '.m4a' : /mpeg/.test(file.type) ? '.mp3' : '.webm');
          const up = await safe(db().storage.from('files').upload(path, file, { contentType:file.type || 'audio/webm', upsert:false }));
          if (up.error) { b.disabled = false; return toast('Couldn’t upload the file. Try again.'); }
          row.file_path = path;
        }
        const x = await safe(db().from('portal_huddle_media').upsert(row, { onConflict:'day' }));
        if (x.error) { b.disabled = false; return oops(); }
        toast('Saved.'); record(host);
      }
    };
  }

  // ---------- standing meetings ----------
  // the next time a meeting happens: its weekdays and clock time are in its own time zone
  function nextAt(m){
    for (let i = 0; i < 15; i++) {
      const d = new Intl.DateTimeFormat('en-CA', { timeZone:m.tz }).format(new Date(Date.now() + i * 864e5));
      if (!(m.weekdays || []).includes(new Date(d + 'T12:00').getDay())) continue;
      const at = zonedToUtc(d, m.at_time.slice(0, 5), m.tz), t = +new Date(at);
      if (t + (m.minutes || 30) * 60000 > Date.now()) return new Date(t);
    }
    return null;
  }
  const stampUtc = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function ics(list){
    const text = s => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
    const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//portal//meetings//EN'];
    list.forEach(m => {
      const at = nextAt(m); if (!at) return;
      const local = new Intl.DateTimeFormat('en-CA', { timeZone:m.tz }).format(at).replace(/-/g, '') + 'T' + m.at_time.slice(0, 5).replace(':', '') + '00';
      out.push('BEGIN:VEVENT', 'uid:meeting-' + m.id + '@portal', 'DTSTAMP:' + stampUtc(new Date()), 'DTSTART;TZID=' + m.tz + ':' + local, 'duration:' + 'pt'.toUpperCase() + (m.minutes || 30) + 'm'.toUpperCase(),
        'RRULE:FREQ=WEEKLY;BYDAY=' + m.weekdays.map(n => BY[n]).join(','), 'SUMMARY:' + text(m.title), 'DESCRIPTION:' + text([m.note, m.link].filter(Boolean).join('\n')), 'END:VEVENT');
    });
    return out.concat('END:VCALENDAR').join('\r\n');
  }
  async function meetings(host){
    const r = await safe(db().from('portal_standing_meetings').select('*').order('at_time'));
    if (!host.isConnected || r.error) return;
    const rows = r.data || [];
    host.innerHTML = card('Standing meetings', '', (rows.length ? rows.map(m => { const at = nextAt(m); return '<div class="p-row"><span><b dir="auto">' + esc(m.title) + '</b><br><small>' + m.weekdays.map(n => '<span>' + DAYS[n] + '</span>').join(', ') + '</small>' +
        (at ? '<br><small>Next: ' + esc(day(isoDay(at))) + ', ' + esc(fmtTime(at.toISOString())) + '</small>' : '') + (m.note ? '<br><small dir="auto">' + esc(m.note) + '</small>' : '') + '</span><span class="px-tools">' +
        (/^https:\/\//.test(m.link || '') ? '<a class="p-btn is-ghost" href="' + esc(m.link) + '" target="_blank" rel="noopener">Join</a>' : '') + (lead() ? '<button type="button" class="p-btn is-ghost" data-del="' + m.id + '">Delete</button>' : '') + '</span></div>'; }).join('') +
        '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-ics>Add to my calendar</button></div>' : empty('No standing meetings yet.')) +
      (lead() ? '<details><summary>Add a meeting</summary><form class="px-form" data-add novalidate>' + f('Name', '<input type="text" name="title" maxlength="80">') + f('Time', '<input type="time" name="at" value="09:00">') +
        f('Time zone', '<select name="tz">' + TZ.map(z => opt(z[0], z[1])).join('') + '</select>') + f('Minutes', '<input type="number" name="minutes" value="30" min="5" max="480">') +
        '<fieldset class="px-wide l2w-days"><legend>Days</legend>' + DAYS.map((d, i) => '<label class="px-check"><input type="checkbox" name="wd" value="' + i + '"' + (i > 0 && i < 6 ? ' checked' : '') + '> ' + d + '</label>').join('') + '</fieldset>' +
        f('Meeting link (optional)', '<input type="url" name="link" maxlength="300" placeholder="https://">', 'px-wide') + f('Note (optional)', '<input type="text" name="note" maxlength="300">', 'px-wide') +
        '<div class="px-tools px-wide"><button type="submit" class="p-btn">Add meeting</button></div></form></details>' : ''));
    host.onclick = async e => {
      if (e.target.closest('[data-ics]')) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics(rows)], { type:'text/calendar' })); a.download = 'meetings.ics'; document.body.appendChild(a); a.click(); a.remove(); return; }
      const d = e.target.closest('[data-del]'); if (!d) return;
      if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.textContent = 'Sure?'; return; }
      const x = await safe(db().from('portal_standing_meetings').delete().eq('id', +d.dataset.del)); if (x.error) return oops(); meetings(host);
    };
    const form = host.querySelector('[data-add]');
    if (form) form.onsubmit = async e => {
      e.preventDefault(); const el = form.elements;
      const weekdays = [...form.querySelectorAll('[name=wd]:checked')].map(i => +i.value);
      const link = el.link.value.trim();
      if (!el.title.value.trim() || !el.at.value || !weekdays.length) return toast('Give it a name, a time and at least one day.');
      if (link && !/^https:\/\//.test(link)) return toast('The link has to start with https://');
      const x = await safe(db().from('portal_standing_meetings').insert({ title:el.title.value.trim(), at_time:el.at.value, tz:el.tz.value, minutes:+el.minutes.value || 30, weekdays, link:link || null, note:el.note.value.trim() || null }));
      if (x.error) return oops(); toast('Saved.'); meetings(host);
    };
  }
  wrap('huddles', async el => {
    const a = box(el, 'l2w'); if (!a) return;
    const parts = [1, 2, 3].map(() => a.appendChild(document.createElement('div')));
    await Promise.all([board(parts[0]), meetings(parts[1]), record(parts[2])]);
  });

  // ---------- channel tools on #messages ----------
  async function tools(host, el, ok){
    const [ch, set, cos, mem] = await Promise.all([safe(db().from('portal_channels').select('id,name,announce,archived').order('name')), safe(db().from('portal_team_bot').select('*').maybeSingle()),
      safe(db().from('companies').select('id,name').order('name')), safe(db().from('members').select('user_id,company_id,active'))]);
    if (!host.isConnected || ch.error || set.error) return;
    const chans = (ch.data || []).filter(c => !c.archived), s = set.data || {}, members = (mem.data || []).filter(m => m.active);
    const pick = (name, cur) => '<select data-set="' + name + '">' + opt('', 'Off') + chans.map(c => opt(c.id, '#' + c.name, c.id === cur)).join('') + '</select>';
    const slug = n => String(n).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40);
    const hours = [['', 'Off'], [2, '2 hours'], [6, '6 hours'], [12, '12 hours'], [24, '24 hours'], [48, '48 hours']];
    const mailSet = await safe(db().from('fin_b1_daily_email').select('is_on').maybeSingle());
    if (!host.isConnected) return;
    host.innerHTML = '<details class="p-card"><summary>Channel tools</summary>' +
      '<h3>Announcement channels</h3><p class="p-hint">Only you can post in a ticked channel. Everyone in it can read.</p>' + (chans.length ? chans.map(c => '<label class="px-check"><input type="checkbox" data-ann="' + c.id + '"' + (c.announce ? ' checked' : '') + '> #' + esc(c.name) + '</label>').join('') : empty('Make a channel first.')) +
      '<h3>A channel for each client</h3>' + ((cos.data || []).length ? cos.data.map(c => { const n = members.filter(m => m.company_id === c.id).length, has = chans.find(x => slug(x.name) === slug(c.name));
        return '<div class="p-row"><span><b dir="auto">' + esc(c.name) + '</b><br><small>' + n + ' reps</small></span><button type="button" class="p-btn is-ghost" data-co="' + c.id + '"' + (n ? '' : ' disabled') + '>' + (has ? 'Match members to reps' : 'Make the channel') + '</button></div>'; }).join('') : empty('No clients yet.')) +
      '<h3>Automatic posts</h3><div class="px-form">' + f('Post each shift report in', pick('shift_channel', s.shift_channel)) + f('Post the day’s team numbers in', pick('daily_channel', s.daily_channel)) +
        f('Remind me about unanswered messages after', '<select data-set="reply_hours">' + hours.map(h => opt(h[0], h[1], h[0] === (s.reply_hours || ''))).join('') + '</select>') + '</div>' +
      (mailSet.error ? '' : '<label class="px-check"><input type="checkbox" data-mail' + (mailSet.data && mailSet.data.is_on ? ' checked' : '') + '> Also email me the day’s team numbers</label>') +
      '<p class="p-hint">A shift report goes out when a rep saves a shift. The team numbers go out once a day after the last shift, early morning Cairo time. A reminder is a bell for you only.</p><p class="p-hint" data-msg role="status"></p></details>';
    const msg = t => { host.querySelector('[data-msg]').textContent = t; };
    host.onchange = async e => {
      const em = e.target.closest('[data-mail]');
      if (em) { const x = await safe(db().from('fin_b1_daily_email').upsert({ id:1, is_on:em.checked }, { onConflict:'id' })); if (x.error) { em.checked = !em.checked; return msg('Couldn’t save that. Try again.'); } return msg('Saved.'); }
      const a = e.target.closest('[data-ann]');
      if (a) { const x = await safe(db().from('portal_channels').update({ announce:a.checked }).eq('id', +a.dataset.ann)); if (x.error) { a.checked = !a.checked; return msg('Couldn’t save that. Try again.'); } return msg('Saved.'); }
      const sel = e.target.closest('[data-set]');
      if (sel) { const x = await safe(db().from('portal_team_bot').upsert({ id:1, [sel.dataset.set]:sel.value ? +sel.value : null }, { onConflict:'id' })); msg(x.error ? 'Couldn’t save that. Try again.' : 'Saved.'); }
    };
    host.onclick = async e => {
      const b = e.target.closest('[data-co]'); if (!b) return;
      const c = cos.data.find(x => x.id === +b.dataset.co), name = slug(c.name), ids = members.filter(m => m.company_id === c.id).map(m => m.user_id), has = chans.find(x => slug(x.name) === name);
      b.disabled = true;
      const x = await safe(has ? db().rpc('channel_set_members', { p_channel:has.id, p_members:ids }) : db().rpc('channel_create', { p_name:name, p_desc:c.name, p_members:ids }));
      if (x.error) { b.disabled = false; return msg(errText(x, 'Couldn’t save that. Try again.')); }
      toast('Saved.'); history.replaceState(null, '', '#messages/c' + (has ? has.id : x.data)); V.messages.open(el, ok);
    };
  }
  wrap('messages', async (el, ok) => {
    if (isOwner()) { const h = box(el, 'l2w'); if (h) await tools(h, el, ok); return; }
    const r = await safe(db().from('portal_channels').select('id,announce'));
    const ann = new Set((r.data || []).filter(c => c.announce).map(c => 'c' + c.id)), form = el.querySelector('#msForm'), head = el.querySelector('#msHead');
    if (!ok() || !form || !head || !ann.size) return;
    const note = document.createElement('p'); note.classList.add('p-hint', 'l2w-note'); note.textContent = 'Announcements only. Only Amr posts here.'; note.hidden = true; form.before(note);
    const check = () => { const on = el.querySelector('#msThreads .wk-thread.on'), shut = !!on && ann.has(on.dataset.th); note.hidden = !shut; form.parentNode.classList.toggle('l2w-shut', shut); };
    new MutationObserver(check).observe(head, { childList:true }); check();
  });

  // ---------- files dropped in chat, listed in the Files hub ----------
  wrap('files', async (el, ok) => {
    const host = box(el, 'l2w'); if (!host) return;
    const [r, c] = await Promise.all([safe(db().from('portal_messages').select('id,file_path,file_name,sender_name,channel_id,created_at').not('file_path', 'is', null).order('created_at', { ascending:false }).limit(100)), safe(db().from('portal_channels').select('id,name'))]);
    if (!ok() || r.error) return;
    const rows = (r.data || []).filter(x => x.file_path), ch = Object.fromEntries((c.data || []).map(x => [x.id, '#' + x.name]));
    if (!rows.length) return;
    host.innerHTML = '<details class="p-card"><summary>Files sent in chat</summary>' + rows.map(x => '<div class="p-row"><span><b dir="auto">' + esc(x.file_name || 'File') + '</b><br><small dir="auto">' + esc(x.sender_name || '') + (x.channel_id ? ' · ' + esc(ch[x.channel_id] || '') : '') + ' · ' + esc(day(isoDay(new Date(x.created_at)))) + ', ' + esc(fmtTime(x.created_at)) + '</small></span><span class="px-tools">' +
      '<button type="button" class="p-btn is-ghost" data-get="' + x.id + '">Download</button>' + (isOwner() ? '<button type="button" class="p-btn is-ghost" data-keep="' + x.id + '">Save to My files</button>' : '') + '</span></div>').join('') + '</details>';
    host.onclick = async e => {
      const b = e.target.closest('[data-get],[data-keep]'); if (!b) return;
      const x = rows.find(y => y.id === +(b.dataset.get || b.dataset.keep));
      if (b.dataset.get) { const u = await safe(db().storage.from('chat-files').createSignedUrl(x.file_path, 600, { download:x.file_name || true })); if (!(u.data && u.data.signedUrl)) return toast('Couldn’t open the file.'); const a = document.createElement('a'); a.href = u.data.signedUrl; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); return; }
      b.disabled = true;
      const got = await safe(db().storage.from('chat-files').download(x.file_path));
      const name = String(x.file_name || 'file').normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '-').slice(-120) || 'file';
      const up = got.data && !got.error ? await safe(db().storage.from('files').upload('mine/from-chat/' + x.id.toString(36) + 'chat00-' + name, got.data, { contentType:got.data.type || 'application/octet-stream', upsert:false })) : { error:got.error || true };
      if (up.error && !/exist|duplicate/i.test(up.error.message || '')) { b.disabled = false; return toast('Couldn’t save that. Try again.'); }
      b.textContent = 'Saved to My files';
    };
  });
})();
