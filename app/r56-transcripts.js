// Round 56 of the Portal Master Feature Plan (Dec 2 2026): transcripts.
//   #transcripts  A2 call transcription (upload a recording), D20 voice notes (record in the browser), E17 searchable
//                 transcripts (search every word, tap a line to play from there), I21 queue (what the PC has waiting).
// Audio is kept in Cloudflare R2 through the amr-media Worker: voice/transcripts/... for Amr, voice/<user id>/transcripts/...
// for a team member with Voice access. The worker on yukis-pc writes the text with Whisper between narration jobs.
// Database: transcripts (row security: your own; Amr sees all), transcript_retry(); reads voice_worker and voice_jobs.
// Dec 9 2026 (part 3): videos too, files of any size up to 2 GB (M.putBig sends 50 MB parts), downloads (text, subtitles,
// the file), who did it (PC or cloud) and a cloud option on Modal for when the PC is offline (transcript_settings,
// transcript_cloud_spent(); Amr sets it). Call summaries are off until Amr ticks the switch in the settings (Modal, same monthly cap).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, fmtTime, num, plural, card, empty, failed, pill, f, opt, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const pad = n => String(n).padStart(2, '0');
  const clock = s => { s = Math.max(0, Math.round(+s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(r); };
  const when = d => fmtDay(d, { month:'short', day:'numeric' }) + ', ' + fmtTime(d);
  const KIND = { call:'Call', note:'Voice note', video:'Video', other:'Other' };
  const MODE = { off:'Off: PC only', pc_first:'When the PC is offline or busy', cloud_first:'Cloud first' };
  const BY = { pc:'PC', cloud:'Cloud' };
  const LANG = { en:'English', ar:'Arabic', auto:'Find out' };
  const STATUS = { queued:['Waiting', 'plain'], working:['Transcribing', 'warn'], done:['Ready', 'ok'], failed:['Didn’t work', 'no'] };
  const MAXSEC = 15 * 60, MAXMB = 2000;
  const isVideo = (key, kind) => kind === 'video' || /\.(mp4|mov|mkv|m4v)$/i.test(key || '');
  const srtTime = s => { const ms = Math.round((+s || 0) * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, x = Math.floor(ms / 1000) % 60; return pad(h) + ':' + pad(m) + ':' + pad(x) + ',' + String(ms % 1000).padStart(3, '0'); };
  const fileName = t => (String(t.title || 'transcript').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'transcript').slice(0, 80);
  const saveText = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:type || 'text/plain;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  const folder = () => isOwner() ? 'voice/transcripts/' : 'voice/' + uid() + '/transcripts/';
  const newKey = ext => folder() + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const extOf = (name, type) => { const m = /\.([a-z0-9]{2,5})$/i.exec(name || ''); if (m) return m[1].toLowerCase(); return /video\/mp4/.test(type) ? 'mp4' : /quicktime/.test(type) ? 'mov' : /matroska/.test(type) ? 'mkv' : /mp4|m4a|aac/.test(type) ? 'm4a' : /mpeg|mp3/.test(type) ? 'mp3' : /wav/.test(type) ? 'wav' : /ogg/.test(type) ? 'ogg' : 'webm'; };
  // the typed words, marked in a line of text (escaped piece by piece)
  const mark = (s, words) => {
    const str = String(s || ''); if (!words.length) return esc(str);
    const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return str.split(re).map((p, i) => (i % 2 ? '<mark>' + esc(p) + '</mark>' : esc(p))).join('');
  };

  V.transcripts = { title:'Transcripts', sec:'voice', async open(el, ok){
    const body = PX.page(el, 'Voice', 'Transcripts', 'Upload a call recording or a video, or record a voice note. Your PC writes down every word for free, the cloud helps when the PC is off, and you can search all of them. Files are kept in your private media storage.');
    if (!window.AmrMedia) { body.innerHTML = failed({ message:'Media storage isn’t loaded.' }); return; }
    const M = window.AmrMedia(db());
    const S = { q:'', open:null, rec:null, list:[], queue:null, set:null, spent:0, urls:new Map(), timer:null };

    async function load(){
      let qy = db().from('transcripts').select('id,owner,title,kind,language,r2_key,bytes,status,message,duration_s,created_at,finished_at,processor,cost_usd' + (S.q ? ',text' : '')).order('created_at', { ascending:false }).limit(200);
      if (S.q) qy = qy.textSearch('search', S.q, { type:'websearch', config:'simple' });
      const [x, w, nj, nt, st, sp] = await Promise.all([
        safe(qy),
        safe(db().from('voice_worker').select('last_seen,transcripts_seen,busy_job').eq('id', 'main').maybeSingle()),
        safe(db().from('voice_jobs').select('id', { count:'exact', head:true }).in('status', ['queued', 'working'])),
        safe(db().from('transcripts').select('id', { count:'exact', head:true }).in('status', ['queued', 'working'])),
        safe(db().from('transcript_settings').select('cloud_mode,cloud_wait_min,cloud_month_cap_usd,summaries_on').eq('id', 1).maybeSingle()),
        isOwner() ? safe(db().rpc('transcript_cloud_spent')) : Promise.resolve({ data:0 })
      ]);
      if (!ok()) return;
      if (x.error) { body.innerHTML = failed(x.error); return; }
      S.list = x.data || [];
      S.queue = { seen:newest(w.data && w.data.last_seen, w.data && w.data.transcripts_seen), jobs:nj.count || 0, tr:nt.count || 0 };
      S.set = st.data || null; S.spent = +sp.data || 0;
      draw();
      clearTimeout(S.timer);
      if (S.list.some(t => t.status === 'queued' || t.status === 'working')) S.timer = setTimeout(() => { if (ok() && !S.rec && !body.querySelector('[data-r56set] :focus') && !(S.busy) && !typing()) load(); }, 10000);
    }

    function queueCard(){
      const q = S.queue || {}, online = q.seen && Date.now() - new Date(q.seen).getTime() < 120000;
      return card('Queue', online ? 'PC online' : 'PC offline',
        '<div class="p-tiles r20-tiles">' +
          '<div class="p-tile"><b>' + num(q.tr || 0) + '</b><span>transcripts waiting</span></div>' +
          '<div class="p-tile"><b>' + num(q.jobs || 0) + '</b><span>narrations waiting</span><small>these go first</small></div>' +
          '<div class="p-tile"><b>' + esc(online ? 'Online' : 'Offline') + '</b><span>yukis-pc</span>' + (q.seen ? '<small>seen ' + esc(when(q.seen)) + '</small>' : '') + '</div>' +
          (S.set ? '<div class="p-tile"><b>' + esc(S.set.cloud_mode === 'off' ? 'Off' : 'On') + '</b><span>cloud backup</span>' + (isOwner() ? '<small>$' + esc(S.spent.toFixed(2)) + ' of $' + esc((+S.set.cloud_month_cap_usd).toFixed(2)) + ' this month</small>' : '') + '</div>' : '') +
        '</div>' + (online ? '' : '<p class="p-hint">' + esc(S.set && S.set.cloud_mode !== 'off' ? 'The PC is offline, so the cloud takes waiting files (it checks every 5 minutes).' : 'Transcripts wait until the worker on yukis-pc is running.') + '</p>') +
        (isOwner() && S.set ? settingsForm() : ''));
    }

    function settingsForm(){
      const s = S.set;
      return '<details class="r56-set"' + (S.setOpen ? ' open' : '') + '><summary>Cloud backup settings</summary>' +
        '<form class="px-form r20-row" data-r56set novalidate>' +
          f('When the cloud helps', '<select id="r56CM">' + Object.keys(MODE).map(k => opt(k, MODE[k], k === s.cloud_mode)).join('') + '</select>', 'px-wide') +
          f('Wait for the PC (minutes)', '<input type="number" id="r56CW" min="0" max="1440" step="1" value="' + esc(s.cloud_wait_min) + '">') +
          f('Monthly cloud cap ($)', '<input type="number" id="r56CC" min="0" max="30" step="0.5" value="' + esc(s.cloud_month_cap_usd) + '">') +
          f('Summaries', '<label class="r56-chk"><input type="checkbox" id="r56SM"' + (s.summaries_on ? ' checked' : '') + '> Write a short summary after each transcript</label>', 'px-wide') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn is-ghost">Save</button><span class="p-hint" id="r56SetMsg" role="status"></span></div>' +
        '</form>' +
        '<p class="p-hint">The cloud runs on Modal (account amrabdelgawad1). It costs about 1 to 3 cents per hour of audio and stops at this cap; the whole Modal account also stops at the $30 limit set in Modal. Encrypted Deal CRM calls never go to the cloud.</p>' +
        '<p class="p-hint">Summaries are written in the cloud by a small AI model on Modal (about 1 to 5 cents a file, counted inside the monthly cap above). They stay off until you tick the box. The PC never writes them.</p></details>';
    }

    function addCard(){
      if (S.rec) return card('Recording a voice note', '', '<div class="r64-timer"><b id="r56Clock">0:00</b><span>' + esc(S.rec.title) + '</span><small>Stops on its own at 15 minutes</small></div>' +
        '<div class="px-tools"><button type="button" class="p-btn" data-r56stop>Stop and save</button><button type="button" class="p-btn is-ghost" data-r56cancel>Cancel</button></div>');
      return card('Add a recording', '',
        '<div class="px-form r20-row">' +
          f('Title', '<input type="text" id="r56T" maxlength="160" placeholder="e.g. Call with Linda, Polk County land">', 'px-wide') +
          f('Type', '<select id="r56K">' + Object.keys(KIND).map(k => opt(k, KIND[k], k === 'call')).join('') + '</select>') +
          f('Language', '<select id="r56L">' + Object.keys(LANG).map(k => opt(k, LANG[k], k === 'en')).join('') + '</select>') +
          f('Recording or video file', '<input type="file" id="r56F" accept="audio/*,video/*,.m4a,.mp3,.wav,.webm,.ogg,.mp4,.mov,.mkv">', 'px-wide') +
          '<div class="px-tools px-wide"><button type="button" class="p-btn" data-r56up>Upload and transcribe</button><button type="button" class="p-btn is-ghost" data-r56rec>● Record a voice note</button><span class="p-hint" id="r56Msg" role="status"></span></div>' +
        '</div><p class="p-hint">Up to 2 GB a file. Big files go up in parts, so keep this page open until it says Uploaded. Get the seller’s OK before recording a call where your state requires it.</p>');
    }

    function row(t){
      const st = STATUS[t.status] || [t.status, 'plain'];
      const words = S.q ? S.q.toLowerCase().split(/\s+/).filter(w => w.length > 1) : [];
      let hit = '';
      if (words.length && t.text) {
        // the whole phrase first, then the longest word as a whole word (so 'all' does not match inside 'call')
        const low = t.text.toLowerCase(), whole = words.join(' '), longest = words.slice().sort((a, b) => b.length - a.length)[0];
        let i = low.indexOf(whole);
        if (i < 0) { const m = new RegExp('\\b' + longest.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').exec(low); i = m ? m.index : low.indexOf(longest); }
        if (i >= 0) hit = '<p class="r56-hit">…' + mark(t.text.slice(Math.max(0, i - 60), i + 120), words) + '…</p>';
      }
      return '<li class="r56-row' + (S.open === t.id ? ' on' : '') + '"><button type="button" class="r56-open" data-r56open="' + t.id + '"><b>' + mark(t.title, words) + '</b>' +
        '<small>' + esc(KIND[t.kind] || t.kind) + ' · ' + esc(when(t.created_at)) + (t.duration_s ? ' · ' + esc(clock(t.duration_s)) : '') + (t.processor && t.status !== 'queued' ? ' · ' + esc(BY[t.processor] || t.processor) : '') + '</small></button>' +
        pill(st[0], st[1]) + hit + (S.open === t.id ? '<div class="r56-detail" id="r56D"><p class="p-hint">Loading…</p></div>' : '') + '</li>';
    }

    function draw(){
      body.innerHTML = addCard() + queueCard() +
        card('Your transcripts', S.list.length ? plural(S.list.length, 'recording') : '',
          '<form class="px-form r20-row" data-r56find><input type="search" id="r56Q" class="wk-find" placeholder="Search every word, e.g. probate or 30 days" aria-label="Search transcripts" value="' + esc(S.q) + '"><button type="submit" class="p-btn is-ghost">Search</button>' + (S.q ? '<button type="button" class="p-btn is-ghost" data-r56clear>Clear</button>' : '') + '</form>' +
          (S.list.length ? '<ul class="r56-list">' + S.list.map(row).join('') + '</ul>' : empty(S.q ? 'Nothing matches that search.' : 'No recordings yet. Upload a call or record a voice note above.')));
      if (S.open) openDetail(S.open);
    }

    async function openDetail(id){
      const box = $('r56D'); if (!box) return;
      const x = await safe(db().from('transcripts').select('*').eq('id', id).maybeSingle());
      if (!ok() || !box.isConnected) return;
      if (x.error || !x.data) { box.innerHTML = failed(x.error || { message:'Not found.' }); return; }
      const t = x.data, words = S.q ? S.q.toLowerCase().split(/\s+/).filter(w => w.length > 1) : [];
      const mine = t.owner === uid();
      const segs = Array.isArray(t.segments) ? t.segments : [];
      const vid = isVideo(t.r2_key, t.kind);
      box.innerHTML = (vid ? '<video controls preload="metadata" playsinline id="r56A" class="r56-video"></video>' : '<audio controls preload="none" id="r56A"></audio>') +
        (t.summary ? '<div class="r56-sum"><b>Summary</b><p>' + esc(t.summary) + '</p></div>' : '') +
        (t.status === 'done' ? (segs.length ? '<ol class="r56-segs">' + segs.map(s => '<li><button type="button" class="r56-ts" data-r56seek="' + (+s.start || 0) + '">' + esc(clock(s.start)) + '</button> <span>' + mark(s.text, words) + '</span></li>').join('') + '</ol>' : '<p class="p-empty">Nothing was said in this recording.</p>')
          : '<p class="p-hint">' + esc(t.message || (STATUS[t.status] || [''])[0]) + '</p>') +
        (t.status === 'done' ? '<p class="p-hint">' + esc((BY[t.processor] ? 'Written by the ' + BY[t.processor] : 'Written') + (t.finished_at ? ', ' + when(t.finished_at) : '') + (t.cost_usd ? ', cost $' + (+t.cost_usd).toFixed(3) : '')) + '</p>' : '') +
        '<div class="px-tools">' + (t.text ? '<button type="button" class="r21-link" data-r56copy>Copy the text</button><button type="button" class="r21-link" data-r56txt>Download text</button>' : '') +
          (segs.length ? '<button type="button" class="r21-link" data-r56srt>Download subtitles (.srt)</button>' : '') +
          '<button type="button" class="r21-link" data-r56file>Download the ' + (vid ? 'video' : 'recording') + '</button>' +
          (t.status === 'failed' ? '<button type="button" class="r21-link" data-r56retry="' + t.id + '">Try again</button>' : '') +
          (mine ? '<button type="button" class="r21-link" data-r56ren="' + t.id + '">Rename</button>' : '') +
          '<button type="button" class="r21-link" data-r56del="' + t.id + '">Delete</button></div>';
      box.dataset.text = t.text || '';
      S.cur = t;
      if (!S.urls.has(t.r2_key)) S.urls.set(t.r2_key, await M.url(t.r2_key, false));
      const au = $('r56A'); if (au && S.urls.get(t.r2_key)) au.src = S.urls.get(t.r2_key);
    }

    // The newer of the two PC heartbeats (narration worker, transcripts-only worker).
    function newest(a, b){ return !a ? (b || null) : !b ? a : (new Date(a) > new Date(b) ? a : b); }
    // Don't redraw the page under someone who is filling in the form (the refresh would clear the title and the chosen file).
    function typing(){ const f = $('r56F'), t = $('r56T'); return !!((f && f.files && f.files.length) || (t && t.value.trim())); }

    async function save(blob, title, kind, lang, ext, type){
      if (!blob || blob.size < 500) return say('r56Msg', 'That recording is empty.');
      if (blob.size > MAXMB * 1024 * 1024) return say('r56Msg', 'That file is over ' + MAXMB + ' MB.');
      const key = newKey(ext);
      say('r56Msg', 'Uploading…'); S.busy = true;
      const up = await M.putBig(key, blob, type || blob.type || 'application/octet-stream', pct => say('r56Msg', 'Uploading… ' + pct + '%'));
      S.busy = false;
      if (up.error) return say('r56Msg', 'Couldn’t upload it: ' + up.error.message);
      const x = await safe(db().from('transcripts').insert({ title:title.slice(0, 160), kind, language:lang, r2_key:key, bytes:blob.size }));
      if (x.error) { await M.remove(key); return say('r56Msg', errText(x, 'Couldn’t save it.')); }
      S.q = ''; await load(); say('r56Msg', 'Uploaded. It will be transcribed soon.');
    }

    async function startRec(){
      const title = ($('r56T').value || '').trim() || 'Voice note ' + when(new Date());
      if (!(navigator.mediaDevices && window.MediaRecorder)) return say('r56Msg', 'This browser can’t record audio.');
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); } catch (er) { return say('r56Msg', 'Allow the microphone for this site, then try again.'); }
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
      const mr = new MediaRecorder(stream, type ? { mimeType:type } : undefined), chunks = [];
      S.rec = { title, lang:$('r56L').value, mr, stream, chunks, t0:Date.now(), keep:true };
      mr.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
      mr.onstop = async () => {
        const r = S.rec; S.rec = null; clearInterval(r.timer); draw();
        if (!r.keep) return;
        const t = (r.mr.mimeType || 'audio/webm').split(';')[0];
        await save(new Blob(r.chunks, { type:t }), r.title, 'note', r.lang, extOf('', t), t);
      };
      mr.start(500); draw();
      S.rec.timer = setInterval(() => { if (!S.rec) return; const s = Math.floor((Date.now() - S.rec.t0) / 1000), c = $('r56Clock'); if (c) c.textContent = clock(s); if (s >= MAXSEC) stopRec(true); }, 250);
    }
    function stopRec(keep){ const r = S.rec; if (!r) return; r.keep = keep; if (r.mr.state !== 'inactive') r.mr.stop(); r.stream.getTracks().forEach(t => t.stop()); }

    body.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('r56-set')) S.setOpen = e.target.open; }, true);
    window.addEventListener('hashchange', function off(){ if (S.rec) stopRec(false); clearTimeout(S.timer); window.removeEventListener('hashchange', off); });
    body.addEventListener('submit', e => { if (e.target.closest('[data-r56find]')) { e.preventDefault(); S.q = ($('r56Q').value || '').trim(); S.open = null; load(); } });
    body.addEventListener('click', async e => {
      const t = e.target;
      if (t.closest('[data-r56up]')) {
        const file = $('r56F').files && $('r56F').files[0]; if (!file) return say('r56Msg', 'Pick a recording file first.');
        const title = ($('r56T').value || '').trim() || file.name.replace(/\.[^.]+$/, '');
        const kind = /^video\//.test(file.type) && $('r56K').value === 'call' ? 'video' : $('r56K').value;
        return save(file, title, kind, $('r56L').value, extOf(file.name, file.type), file.type);
      }
      if (t.closest('[data-r56rec]')) return startRec();
      if (t.closest('[data-r56stop]')) return stopRec(true);
      if (t.closest('[data-r56cancel]')) return stopRec(false);
      if (t.closest('[data-r56clear]')) { S.q = ''; S.open = null; return load(); }
      const op = t.closest('[data-r56open]'); if (op) { S.open = S.open === op.dataset.r56open ? null : op.dataset.r56open; return draw(); }
      const sk = t.closest('[data-r56seek]'); if (sk) { const au = $('r56A'); if (au && au.src) { au.currentTime = +sk.dataset.r56seek; au.play().catch(() => {}); } return; }
      if (t.closest('[data-r56copy]')) { const box = $('r56D'); try { await navigator.clipboard.writeText(box.dataset.text || ''); t.textContent = 'Copied'; } catch (er) { t.textContent = 'Couldn’t copy'; } return; }
      if (t.closest('[data-r56txt]') && S.cur) return saveText(fileName(S.cur) + '.txt', (S.cur.segments || []).length ? S.cur.segments.map(x => '[' + clock(x.start) + '] ' + x.text).join('\n') + '\n' : (S.cur.text || ''));
      if (t.closest('[data-r56srt]') && S.cur) return saveText(fileName(S.cur) + '.srt', S.cur.segments.map((x, i) => (i + 1) + '\n' + srtTime(x.start) + ' --> ' + srtTime(x.end) + '\n' + x.text + '\n').join('\n'), 'application/x-subrip;charset=utf-8');
      if (t.closest('[data-r56file]') && S.cur) {
        const u = await M.url(S.cur.r2_key, false); if (!u) return;
        const a = document.createElement('a'); a.href = u + '&dl=' + encodeURIComponent(fileName(S.cur) + (/\.[a-z0-9]{2,5}$/i.exec(S.cur.r2_key) || [''])[0]); a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); return;
      }
      const rt = t.closest('[data-r56retry]'); if (rt) { await safe(db().rpc('transcript_retry', { p_id:rt.dataset.r56retry })); return load(); }
      const rn = t.closest('[data-r56ren]');
      if (rn) {
        const cur = S.list.find(x => x.id === rn.dataset.r56ren); const box = $('r56D'); if (!box || box.querySelector('form')) return;
        box.insertAdjacentHTML('beforeend', '<form class="r21-minf" data-r56rn="' + cur.id + '" novalidate><input type="text" maxlength="160" value="' + esc(cur.title) + '" aria-label="New title"><button type="submit" class="p-btn is-ghost">Save</button></form>');
        box.querySelector('form input').focus(); return;
      }
      const dl = t.closest('[data-r56del]');
      if (dl) {
        const cur = S.list.find(x => x.id === dl.dataset.r56del);
        if (dl.dataset.sure !== '1') { dl.dataset.sure = '1'; dl.textContent = 'Delete for good?'; return; }
        const x = await safe(db().from('transcripts').delete().eq('id', cur.id));
        if (!x.error) await M.remove(cur.r2_key);
        S.open = null; return load();
      }
    });
    body.addEventListener('submit', async e => {
      if (e.target.closest('[data-r56set]')) {
        e.preventDefault();
        const w = Math.round(+$('r56CW').value), c = +$('r56CC').value;
        if (!(w >= 0 && w <= 1440)) return say('r56SetMsg', 'Wait must be 0 to 1440 minutes.');
        if (!(c >= 0 && c <= 30)) return say('r56SetMsg', 'The cap must be $0 to $30 (the Modal limit).');
        const x = await safe(db().from('transcript_settings').update({ cloud_mode:$('r56CM').value, cloud_wait_min:w, cloud_month_cap_usd:c, summaries_on:$('r56SM').checked, updated_at:new Date().toISOString() }).eq('id', 1));
        if (x.error) return say('r56SetMsg', errText(x, 'Couldn’t save.'));
        S.set = { ...S.set, cloud_mode:$('r56CM').value, cloud_wait_min:w, cloud_month_cap_usd:c, summaries_on:$('r56SM').checked };
        return say('r56SetMsg', 'Saved.');
      }
      const fm = e.target.closest('[data-r56rn]'); if (!fm) return;
      e.preventDefault();
      const v = (fm.querySelector('input').value || '').trim(); if (!v) return;
      await safe(db().from('transcripts').update({ title:v.slice(0, 160) }).eq('id', fm.dataset.r56rn)); load();
    });
    await load();
  } };
})();
