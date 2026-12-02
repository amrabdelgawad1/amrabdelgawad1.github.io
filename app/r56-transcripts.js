// Round 56 of the Portal Master Feature Plan (Dec 2 2026): transcripts.
//   #transcripts  A2 call transcription (upload a recording), D20 voice notes (record in the browser), E17 searchable
//                 transcripts (search every word, tap a line to play from there), I21 queue (what the PC has waiting).
// Audio is kept in Cloudflare R2 through the amr-media Worker: voice/transcripts/... for Amr, voice/<user id>/transcripts/...
// for a team member with Voice access. The worker on yukis-pc writes the text with Whisper between narration jobs.
// Database: transcripts (row security: your own; Amr sees all), transcript_retry(); reads voice_worker and voice_jobs.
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
  const KIND = { call:'Call', note:'Voice note', other:'Other' };
  const LANG = { en:'English', ar:'Arabic', auto:'Find out' };
  const STATUS = { queued:['Waiting', 'plain'], working:['Transcribing', 'warn'], done:['Ready', 'ok'], failed:['Didn’t work', 'no'] };
  const MAXSEC = 15 * 60, MAXMB = 300;
  const folder = () => isOwner() ? 'voice/transcripts/' : 'voice/' + uid() + '/transcripts/';
  const newKey = ext => folder() + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const extOf = (name, type) => { const m = /\.([a-z0-9]{2,5})$/i.exec(name || ''); if (m) return m[1].toLowerCase(); return /mp4|m4a|aac/.test(type) ? 'm4a' : /mpeg|mp3/.test(type) ? 'mp3' : /wav/.test(type) ? 'wav' : /ogg/.test(type) ? 'ogg' : 'webm'; };
  // the typed words, marked in a line of text (escaped piece by piece)
  const mark = (s, words) => {
    const str = String(s || ''); if (!words.length) return esc(str);
    const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    return str.split(re).map((p, i) => (i % 2 ? '<mark>' + esc(p) + '</mark>' : esc(p))).join('');
  };

  V.transcripts = { title:'Transcripts', sec:'voice', async open(el, ok){
    const body = PX.page(el, 'Voice', 'Transcripts', 'Upload a call recording or record a voice note. Your PC writes down every word, free, and you can search all of them. Recordings are kept in your private media storage.');
    if (!window.AmrMedia) { body.innerHTML = failed({ message:'Media storage isn’t loaded.' }); return; }
    const M = window.AmrMedia(db());
    const S = { q:'', open:null, rec:null, list:[], queue:null, urls:new Map(), timer:null };

    async function load(){
      let qy = db().from('transcripts').select('id,owner,title,kind,language,r2_key,bytes,status,message,duration_s,created_at,finished_at' + (S.q ? ',text' : '')).order('created_at', { ascending:false }).limit(200);
      if (S.q) qy = qy.textSearch('search', S.q, { type:'websearch', config:'simple' });
      const [x, w, nj, nt] = await Promise.all([
        safe(qy),
        safe(db().from('voice_worker').select('last_seen,busy_job').eq('id', 'main').maybeSingle()),
        safe(db().from('voice_jobs').select('id', { count:'exact', head:true }).in('status', ['queued', 'working'])),
        safe(db().from('transcripts').select('id', { count:'exact', head:true }).in('status', ['queued', 'working']))
      ]);
      if (!ok()) return;
      if (x.error) { body.innerHTML = failed(x.error); return; }
      S.list = x.data || [];
      S.queue = { seen:w.data && w.data.last_seen, jobs:nj.count || 0, tr:nt.count || 0 };
      draw();
      clearTimeout(S.timer);
      if (S.list.some(t => t.status === 'queued' || t.status === 'working')) S.timer = setTimeout(() => { if (ok() && !S.rec) load(); }, 10000);
    }

    function queueCard(){
      const q = S.queue || {}, online = q.seen && Date.now() - new Date(q.seen).getTime() < 120000;
      return card('Queue', online ? 'PC online' : 'PC offline',
        '<div class="p-tiles r20-tiles">' +
          '<div class="p-tile"><b>' + num(q.tr || 0) + '</b><span>transcripts waiting</span></div>' +
          '<div class="p-tile"><b>' + num(q.jobs || 0) + '</b><span>narrations waiting</span><small>these go first</small></div>' +
          '<div class="p-tile"><b>' + esc(online ? 'Online' : 'Offline') + '</b><span>yukis-pc</span>' + (q.seen ? '<small>seen ' + esc(when(q.seen)) + '</small>' : '') + '</div>' +
        '</div>' + (online ? '' : '<p class="p-hint">Transcripts wait until the worker on yukis-pc is running.</p>'));
    }

    function addCard(){
      if (S.rec) return card('Recording a voice note', '', '<div class="r64-timer"><b id="r56Clock">0:00</b><span>' + esc(S.rec.title) + '</span><small>Stops on its own at 15 minutes</small></div>' +
        '<div class="px-tools"><button type="button" class="p-btn" data-r56stop>Stop and save</button><button type="button" class="p-btn is-ghost" data-r56cancel>Cancel</button></div>');
      return card('Add a recording', '',
        '<div class="px-form r20-row">' +
          f('Title', '<input type="text" id="r56T" maxlength="160" placeholder="e.g. Call with Linda, Polk County land">', 'px-wide') +
          f('Type', '<select id="r56K">' + Object.keys(KIND).map(k => opt(k, KIND[k], k === 'call')).join('') + '</select>') +
          f('Language', '<select id="r56L">' + Object.keys(LANG).map(k => opt(k, LANG[k], k === 'en')).join('') + '</select>') +
          f('Recording file', '<input type="file" id="r56F" accept="audio/*,video/mp4,.m4a,.mp3,.wav,.webm,.ogg">', 'px-wide') +
          '<div class="px-tools px-wide"><button type="button" class="p-btn" data-r56up>Upload and transcribe</button><button type="button" class="p-btn is-ghost" data-r56rec>● Record a voice note</button><span class="p-hint" id="r56Msg" role="status"></span></div>' +
        '</div><p class="p-hint">Up to ' + MAXMB + ' MB a file. Get the seller’s OK before recording a call where your state requires it.</p>');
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
        '<small>' + esc(KIND[t.kind] || t.kind) + ' · ' + esc(when(t.created_at)) + (t.duration_s ? ' · ' + esc(clock(t.duration_s)) : '') + '</small></button>' +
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
      box.innerHTML = '<audio controls preload="none" id="r56A"></audio>' +
        (t.status === 'done' ? (segs.length ? '<ol class="r56-segs">' + segs.map(s => '<li><button type="button" class="r56-ts" data-r56seek="' + (+s.start || 0) + '">' + esc(clock(s.start)) + '</button> <span>' + mark(s.text, words) + '</span></li>').join('') + '</ol>' : '<p class="p-empty">Nothing was said in this recording.</p>')
          : '<p class="p-hint">' + esc(t.message || (STATUS[t.status] || [''])[0]) + '</p>') +
        '<div class="px-tools">' + (t.text ? '<button type="button" class="r21-link" data-r56copy>Copy the text</button>' : '') +
          (t.status === 'failed' ? '<button type="button" class="r21-link" data-r56retry="' + t.id + '">Try again</button>' : '') +
          (mine ? '<button type="button" class="r21-link" data-r56ren="' + t.id + '">Rename</button>' : '') +
          '<button type="button" class="r21-link" data-r56del="' + t.id + '">Delete</button></div>';
      box.dataset.text = t.text || '';
      if (!S.urls.has(t.r2_key)) S.urls.set(t.r2_key, await M.url(t.r2_key, false));
      const au = $('r56A'); if (au && S.urls.get(t.r2_key)) au.src = S.urls.get(t.r2_key);
    }

    async function save(blob, title, kind, lang, ext, type){
      if (!blob || blob.size < 500) return say('r56Msg', 'That recording is empty.');
      if (blob.size > MAXMB * 1024 * 1024) return say('r56Msg', 'That file is over ' + MAXMB + ' MB.');
      const key = newKey(ext);
      say('r56Msg', 'Uploading…');
      const up = await M.put(key, blob, type || blob.type || 'application/octet-stream', { upsert:false });
      if (up.error) return say('r56Msg', 'Couldn’t upload it: ' + up.error.message);
      const x = await safe(db().from('transcripts').insert({ title:title.slice(0, 160), kind, language:lang, r2_key:key, bytes:blob.size }));
      if (x.error) { await M.remove(key); return say('r56Msg', errText(x, 'Couldn’t save it.')); }
      S.q = ''; await load(); say('r56Msg', 'Uploaded. Your PC will transcribe it.');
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

    window.addEventListener('hashchange', function off(){ if (S.rec) stopRec(false); clearTimeout(S.timer); window.removeEventListener('hashchange', off); });
    body.addEventListener('submit', e => { if (e.target.closest('[data-r56find]')) { e.preventDefault(); S.q = ($('r56Q').value || '').trim(); S.open = null; load(); } });
    body.addEventListener('click', async e => {
      const t = e.target;
      if (t.closest('[data-r56up]')) {
        const file = $('r56F').files && $('r56F').files[0]; if (!file) return say('r56Msg', 'Pick a recording file first.');
        const title = ($('r56T').value || '').trim() || file.name.replace(/\.[^.]+$/, '');
        return save(file, title, $('r56K').value, $('r56L').value, extOf(file.name, file.type), file.type);
      }
      if (t.closest('[data-r56rec]')) return startRec();
      if (t.closest('[data-r56stop]')) return stopRec(true);
      if (t.closest('[data-r56cancel]')) return stopRec(false);
      if (t.closest('[data-r56clear]')) { S.q = ''; S.open = null; return load(); }
      const op = t.closest('[data-r56open]'); if (op) { S.open = S.open === op.dataset.r56open ? null : op.dataset.r56open; return draw(); }
      const sk = t.closest('[data-r56seek]'); if (sk) { const au = $('r56A'); if (au && au.src) { au.currentTime = +sk.dataset.r56seek; au.play().catch(() => {}); } return; }
      if (t.closest('[data-r56copy]')) { const box = $('r56D'); try { await navigator.clipboard.writeText(box.dataset.text || ''); t.textContent = 'Copied'; } catch (er) { t.textContent = 'Couldn’t copy'; } return; }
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
      const fm = e.target.closest('[data-r56rn]'); if (!fm) return;
      e.preventDefault();
      const v = (fm.querySelector('input').value || '').trim(); if (!v) return;
      await safe(db().from('transcripts').update({ title:v.slice(0, 160) }).eq('id', fm.dataset.r56rn)); load();
    });
    await load();
  } };
})();
