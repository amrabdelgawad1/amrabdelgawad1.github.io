// Extras for Messages (#messages) and comments: files and voice notes, reactions, pins, polls,
// a checklist per channel, search, "seen by", and translation where the browser can do it on the device.
// work.js draws the page and calls into window.MsgPlus.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { $, esc, safe, fmtDay, fmtTime, plural, isoDay } = PX;
  const T = () => window.TalentsApp || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const say = t => { if (T().toast) T().toast(t); };
  const when = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);
  const EMOJI = ['👍', '❤️', '😂', '🎉', '👀', '✅'];
  const MAX = 10 * 1024 * 1024;

  // ---- files (also used by comments) ----
  async function upload(file){
    if (file.size > MAX) { say('That file is over 10 MB.'); return null; }
    const ext = (file.name.match(/\.[A-Za-z0-9]{1,8}$/) || [''])[0].toLowerCase();
    const path = uid() + '/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + ext;
    const r = await db().storage.from('chat-files').upload(path, file, { contentType:file.type || 'application/octet-stream' });
    if (r.error) { say('Couldn’t upload the file. Try again.'); return null; }
    return { file_path:path, file_name:file.name.slice(0, 200), file_type:(file.type || '').slice(0, 100) };
  }
  const fileHtml = m => !m.file_path ? '' : /^audio\//.test(m.file_type || '')
    ? '<span class="mp-file"><button type="button" class="mp-mini" data-mpplay="' + esc(m.file_path) + '">▶ Play voice note</button></span>'
    : '<span class="mp-file"><button type="button" class="mp-mini" data-mpopen="' + esc(m.file_path) + '">📎 ' + esc(m.file_name || 'File') + '</button></span>';
  document.addEventListener('click', async e => {
    const p = e.target.closest('[data-mpplay]');
    if (p) { const r = await db().storage.from('chat-files').createSignedUrl(p.dataset.mpplay, 3600);
      if (r.error) return say('Couldn’t open the file.');
      const a = document.createElement('audio'); a.controls = true; a.autoplay = true; a.src = r.data.signedUrl; p.replaceWith(a); return; }
    const o = e.target.closest('[data-mpopen]');
    if (o) { const w = window.open('', '_blank'); const r = await db().storage.from('chat-files').createSignedUrl(o.dataset.mpopen, 600);
      if (r.error) { if (w) w.close(); return say('Couldn’t open the file.'); }
      if (w) { w.opener = null; w.location = r.data.signedUrl; } else location.href = r.data.signedUrl; }
  });

  // ---- data for the messages on screen ----
  let reacts = [], pins = [], polls = [], votes = [];
  async function load(){
    const q = t => safe(db().from(t).select('*').limit(3000));
    const [a, b, c, d] = await Promise.all([q('portal_message_reactions'), q('portal_message_pins'), q('portal_polls'), q('portal_poll_votes')]);
    const next = [a.data || [], b.data || [], c.data || [], d.data || []];
    const changed = JSON.stringify(next) !== JSON.stringify([reacts, pins, polls, votes]);
    [reacts, pins, polls, votes] = next;
    return changed;
  }
  const pinned = id => pins.some(p => p.message_id === id);
  const canTranslate = () => 'Translator' in self;

  function extras(m){
    const mine = reacts.filter(r => r.message_id === m.id);
    const chips = EMOJI.filter(x => mine.some(r => r.emoji === x)).map(x => { const n = mine.filter(r => r.emoji === x).length, me = mine.some(r => r.emoji === x && r.user_id === uid());
      return '<button type="button" class="mp-chip' + (me ? ' on' : '') + '" data-mpreact="' + x + '" data-id="' + m.id + '" aria-pressed="' + me + '">' + x + ' ' + n + '</button>'; }).join('');
    const poll = polls.find(p => p.message_id === m.id);
    let ph = '';
    if (poll) {
      const vs = votes.filter(v => v.poll_id === poll.id), my = vs.find(v => v.user_id === uid());
      ph = '<span class="mp-poll">' + poll.options.map((o, i) => { const n = vs.filter(v => v.choice === i).length;
        return '<button type="button" class="mp-opt' + (my && my.choice === i ? ' on' : '') + '" data-mpvote="' + i + '" data-poll="' + poll.id + '" aria-pressed="' + !!(my && my.choice === i) + '"><i style="width:' + (vs.length ? n / vs.length * 100 : 0) + '%"></i><span>' + esc(o) + '</span><b>' + n + '</b></button>'; }).join('') +
        '<small>' + plural(vs.length, 'vote') + '</small></span>';
    }
    return fileHtml(m) + ph + (chips ? '<span class="mp-chips">' + chips + '</span>' : '') +
      '<span class="mp-acts"><details class="mp-react"><summary aria-label="React">☺</summary><span>' + EMOJI.map(x => '<button type="button" data-mpreact="' + x + '" data-id="' + m.id + '">' + x + '</button>').join('') + '</span></details>' +
      '<button type="button" class="mp-mini" data-mppin="' + m.id + '" aria-pressed="' + pinned(m.id) + '">' + (pinned(m.id) ? 'Unpin' : 'Pin') + '</button>' +
      (canTranslate() ? '<button type="button" class="mp-mini" data-mptr="' + m.id + '">Translate</button>' : '') + '</span>';
  }

  // ---- header tools and side panel ----
  const headTools = cur => '<span class="mp-head"><button type="button" class="p-btn is-ghost" data-mppanel="search">Search</button><button type="button" class="p-btn is-ghost" data-mppanel="pins">Pinned</button>' +
    (cur.channel ? '<button type="button" class="p-btn is-ghost" data-mppanel="todo">Checklist</button>' : '') + '<button type="button" class="p-btn is-ghost" data-mppanel="seen">Seen by</button></span>';
  const line = (m, keyOf, names) => '<li><button type="button" data-mpjump="' + esc(keyOf(m)) + '"><small>' + esc(names(m)) + ' · ' + esc(when(m.created_at)) + '</small><span>' + esc(m.body.slice(0, 200)) + (m.file_path ? ' 📎' : '') + '</span></button></li>';
  async function panel(kind, box, ctx){
    const cur = ctx.cur();
    if (box.dataset.kind === kind && !box.hidden) { box.hidden = true; box.dataset.kind = ''; return; }
    box.dataset.kind = kind; box.hidden = false;
    const close = '<button type="button" class="p-btn is-ghost" data-mpx>Close</button>';
    const who = m => m.sender === uid() ? 'You' : m.sender_name || 'Team';
    if (kind === 'search') {
      const names = [...new Set(ctx.msgs().map(m => m.sender_name).filter(Boolean))].sort();
      box.innerHTML = '<form class="mp-search" data-mpsearch novalidate><input type="search" name="q" placeholder="Words or a file name" aria-label="Words or a file name"><select name="who" aria-label="From"><option value="">Anyone</option>' + names.map(n => '<option>' + esc(n) + '</option>').join('') + '</select>' +
        '<label>From <input type="date" name="from"></label><label>To <input type="date" name="to"></label><label class="mp-check"><input type="checkbox" name="files"> Has a file</label><button type="submit" class="p-btn">Search</button>' + close + '</form><ul class="mp-list" data-mpresults></ul>';
      box.querySelector('input[name=q]').focus();
    } else if (kind === 'pins') {
      const list = ctx.msgs().filter(m => ctx.keyOf(m) === cur.key && pinned(m.id));
      box.innerHTML = '<div class="mp-ph"><b>Pinned</b>' + close + '</div><ul class="mp-list">' + (list.length ? list.map(m => line(m, ctx.keyOf, who)).join('') : '<li class="p-hint">Nothing pinned here. Press Pin under a message.</li>') + '</ul>';
    } else if (kind === 'seen') {
      box.innerHTML = '<div class="mp-ph"><b>Seen by</b>' + close + '</div><p class="p-hint">Loading…</p>';
      const r = await safe(db().rpc('portal_thread_readers', { p_key:cur.key }));
      const mine = ctx.msgs().filter(m => ctx.keyOf(m) === cur.key && m.sender === uid()).pop();
      const list = (r.data || []).slice().sort((a, b) => b.read_at.localeCompare(a.read_at));
      box.innerHTML = '<div class="mp-ph"><b>Seen by</b>' + close + '</div>' + (mine ? '<p class="p-hint">For your last message.</p>' : '') + '<ul class="mp-list">' +
        (r.error ? '<li class="p-hint">Couldn’t load it.</li>' : list.length ? list.map(x => '<li><b>' + esc(x.name) + '</b> <span>' + (mine && x.read_at >= mine.created_at ? '✓ Seen' : mine ? 'Not yet' : 'Opened') + '</span> <small>' + esc(when(x.read_at)) + '</small></li>').join('') : '<li class="p-hint">Nobody else has opened this conversation yet.</li>') + '</ul>';
    } else {
      const r = await safe(db().from('portal_channel_todos').select('*').eq('channel_id', cur.channel).order('created_at'));
      const list = r.data || [];
      box.innerHTML = '<div class="mp-ph"><b>Checklist</b>' + close + '</div><ul class="mp-list">' + (list.length ? list.map(x => '<li class="mp-todo' + (x.done_at ? ' is-done' : '') + '"><label><input type="checkbox" data-mpdone="' + x.id + '"' + (x.done_at ? ' checked' : '') + '><span>' + esc(x.body) + '</span></label><button type="button" class="mp-mini" data-mpdel="' + x.id + '">Remove</button></li>').join('') : '<li class="p-hint">No items yet. Everyone in the channel can add and tick them.</li>') + '</ul>' +
        '<form class="mp-add" data-mptodo novalidate><input type="text" name="body" maxlength="300" placeholder="New item" aria-label="New item"><button type="submit" class="p-btn is-ghost">Add</button></form>';
    }
  }

  // ---- composer: a file, a voice note or a poll on the next message ----
  let pending = null, rec = null;
  const composer = () => '<div class="mp-compose"><label class="mp-mini mp-up">📎 Attach<input type="file" data-mpfile hidden></label>' +
    (navigator.mediaDevices && window.MediaRecorder ? '<button type="button" class="mp-mini" data-mprec>🎙 Voice note</button>' : '') +
    '<button type="button" class="mp-mini" data-mppoll>📊 Poll</button><span class="p-hint" data-mppending role="status"></span></div>' +
    '<div class="mp-pollform" data-mppollform hidden><input type="text" data-mpq maxlength="200" placeholder="Question" aria-label="Question"><textarea data-mpo rows="3" placeholder="One choice on each line" aria-label="One choice on each line"></textarea><button type="button" class="p-btn" data-mppollsend>Send poll</button></div>';
  function showPending(root){
    const s = root.querySelector('[data-mppending]'); if (!s) return;
    s.innerHTML = pending ? esc(pending.file.name) + ' <button type="button" class="mp-mini" data-mpclear>Remove</button>' : '';
  }
  async function record(btn, root){
    if (rec) { rec.stop(); return; }
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); } catch(e) { return say('Allow the microphone to record a voice note.'); }
    const chunks = [], m = new MediaRecorder(stream);
    // A written copy of what was said, where the browser can make one.
    let heard = '', sr = null;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) { try { sr = new SR(); sr.continuous = true; sr.interimResults = false; sr.lang = document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US'; sr.onresult = ev => { for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) heard += ev.results[i][0].transcript + ' '; }; sr.start(); } catch(e) { sr = null; } }
    m.ondataavailable = ev => chunks.push(ev.data);
    m.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); if (sr) try { sr.stop(); } catch(e) {}
      rec = null; btn.textContent = '🎙 Voice note';
      const type = (m.mimeType || 'audio/webm').split(';')[0];
      pending = { file:new File(chunks, 'voice-note.' + (type.includes('mp4') ? 'm4a' : 'webm'), { type }) };
      setTimeout(() => { showPending(root); const ta = root.querySelector('textarea'); if (ta && heard.trim() && !ta.value.trim()) ta.value = heard.trim(); }, 600);
    };
    m.start(); rec = m; btn.textContent = '■ Stop recording';
    setTimeout(() => { if (rec === m) m.stop(); }, 180000);
  }
  // What to add to the message being sent. Returns null if an upload failed.
  async function take(){
    if (!pending) return {};
    const up = await upload(pending.file); if (!up) return null;
    return up;
  }
  const sent = root => { pending = null; showPending(root); };
  const hasPending = () => !!pending;

  // ---- events on the Messages card ----
  // ctx: { msgs(), cur(), keyOf, redraw(), reload(), go(key), send(row) }
  function bind(root, ctx){
    pending = null;
    const box = root.querySelector('[data-mpbox]');
    root.addEventListener('change', async e => {
      const f = e.target.closest('[data-mpfile]');
      if (f) { if (f.files[0]) { pending = { file:f.files[0] }; showPending(root); } f.value = ''; return; }
      const d = e.target.closest('[data-mpdone]');
      if (d) { const x = await safe(db().from('portal_channel_todos').update({ done_at:d.checked ? new Date().toISOString() : null, done_by:d.checked ? uid() : null }).eq('id', +d.dataset.mpdone)); if (x.error) say('Couldn’t save it. Try again.'); box.dataset.kind = ''; panel('todo', box, ctx); }
    });
    root.addEventListener('submit', async e => {
      const t = e.target.closest('[data-mptodo]');
      if (t) { e.preventDefault(); e.stopPropagation(); const body = t.elements.body.value.trim(); if (!body) return;
        const x = await safe(db().from('portal_channel_todos').insert({ channel_id:ctx.cur().channel, body })); if (x.error) return say('Couldn’t save it. Try again.'); box.dataset.kind = ''; await panel('todo', box, ctx); const i = box.querySelector('[data-mptodo] input'); if (i) i.focus(); return; }
      const s = e.target.closest('[data-mpsearch]');
      if (s) { e.preventDefault(); e.stopPropagation(); const v = n => s.elements[n].value.trim();
        let q = db().from('portal_messages').select('*').order('created_at', { ascending:false }).limit(50);
        const words = v('q').replace(/[%_,()]/g, ' ').trim();
        if (words) q = s.elements.files.checked ? q.ilike('file_name', '%' + words + '%') : q.ilike('body', '%' + words + '%');
        if (v('who')) q = q.eq('sender_name', v('who'));
        if (v('from')) q = q.gte('created_at', new Date(v('from') + 'T00:00').toISOString());
        if (v('to')) q = q.lte('created_at', new Date(v('to') + 'T23:59:59').toISOString());
        const r = await safe(q);
        let list = r.data || []; if (s.elements.files.checked) list = list.filter(m => m.file_path);
        box.querySelector('[data-mpresults]').innerHTML = r.error ? '<li class="p-hint">Couldn’t search. Try again.</li>' : list.length ? list.map(m => line(m, ctx.keyOf, x => x.sender === uid() ? 'You' : x.sender_name || 'Team')).join('') : '<li class="p-hint">No messages match.</li>';
      }
    });
    root.addEventListener('click', async e => {
      const pn = e.target.closest('[data-mppanel]'); if (pn) return void panel(pn.dataset.mppanel, box, ctx);
      if (e.target.closest('[data-mpx]')) { box.hidden = true; box.dataset.kind = ''; return; }
      const j = e.target.closest('[data-mpjump]'); if (j) { box.hidden = true; box.dataset.kind = ''; ctx.go(j.dataset.mpjump); return; }
      const re = e.target.closest('[data-mpreact]');
      if (re) { const id = +re.dataset.id, emoji = re.dataset.mpreact, mine = reacts.some(r => r.message_id === id && r.emoji === emoji && r.user_id === uid());
        const x = await safe(mine ? db().from('portal_message_reactions').delete().eq('message_id', id).eq('user_id', uid()).eq('emoji', emoji) : db().from('portal_message_reactions').insert({ message_id:id, emoji, user_id:uid() }));
        if (x.error) return say('Couldn’t save it. Try again.'); await load(); ctx.redraw(); return; }
      const pi = e.target.closest('[data-mppin]');
      if (pi) { const id = +pi.dataset.mppin;
        const x = await safe(pinned(id) ? db().from('portal_message_pins').delete().eq('message_id', id) : db().from('portal_message_pins').insert({ message_id:id, pinned_by:uid() }));
        if (x.error) return say('Couldn’t save it. Try again.'); await load(); ctx.redraw(); return; }
      const vo = e.target.closest('[data-mpvote]');
      if (vo) { const poll_id = +vo.dataset.poll, choice = +vo.dataset.mpvote, had = votes.find(v => v.poll_id === poll_id && v.user_id === uid());
        const x = await safe(had ? (had.choice === choice ? db().from('portal_poll_votes').delete().eq('poll_id', poll_id).eq('user_id', uid()) : db().from('portal_poll_votes').update({ choice }).eq('poll_id', poll_id).eq('user_id', uid())) : db().from('portal_poll_votes').insert({ poll_id, choice, user_id:uid() }));
        if (x.error) return say('Couldn’t save your vote.'); await load(); ctx.redraw(); return; }
      const tr = e.target.closest('[data-mptr]');
      if (tr) { const m = ctx.msgs().find(x => x.id === +tr.dataset.mptr); if (!m) return;
        const ar = /[\u0600-\u06FF]/.test(m.body); tr.disabled = true; tr.textContent = 'Translating…';
        try { const t = await self.Translator.create({ sourceLanguage:ar ? 'ar' : 'en', targetLanguage:ar ? 'en' : 'ar' }); const out = await t.translate(m.body);
          const p = document.createElement('span'); p.className = 'mp-tr'; p.dir = 'auto'; p.textContent = out; tr.closest('.wk-bubble').querySelector('p').after(p); tr.remove(); }
        catch(x) { tr.textContent = 'Can’t translate on this device'; }
        return; }
      const del = e.target.closest('[data-mpdel]');
      if (del) { await safe(db().from('portal_channel_todos').delete().eq('id', +del.dataset.mpdel)); box.dataset.kind = ''; panel('todo', box, ctx); return; }
      const r = e.target.closest('[data-mprec]'); if (r) return void record(r, root);
      if (e.target.closest('[data-mpclear]')) { sent(root); return; }
      if (e.target.closest('[data-mppoll]')) { const f = root.querySelector('[data-mppollform]'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); return; }
      const ps = e.target.closest('[data-mppollsend]');
      if (ps) { const f = root.querySelector('[data-mppollform]'), q = f.querySelector('[data-mpq]').value.trim(), options = f.querySelector('[data-mpo]').value.split('\n').map(x => x.trim().slice(0, 100)).filter(Boolean).slice(0, 8);
        if (!q || options.length < 2) return say('Write a question and at least two choices.');
        ps.disabled = true;
        const id = await ctx.send({ body:'Poll: ' + q });
        if (id) { const x = await safe(db().from('portal_polls').insert({ message_id:id, options })); if (x.error) say('The message went, but the choices didn’t save.'); f.querySelector('[data-mpq]').value = ''; f.querySelector('[data-mpo]').value = ''; f.hidden = true; await ctx.reload(); }
        ps.disabled = false; }
    });
  }

  window.MsgPlus = { upload, fileHtml, load, extras, headTools, composer, take, sent, hasPending, bind };
})();
