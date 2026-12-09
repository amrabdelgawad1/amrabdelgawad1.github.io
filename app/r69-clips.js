// Plan Round 69, item V5 of the Portal Master Feature Plan (Dec 9 2026): short clips maker. Amr only.
//   #clips   Learning › Clips: pick a course, a lesson and its video, set a start and end (30 to 60 seconds), pick 9:16, 1:1 or 16:9,
//            optionally burn in captions from the lesson's caption file and open with a title card in the course's look.
//            It is cut in this browser with ffmpeg.wasm (no PC and no paid service), saved to R2 under voice/clips/, and listed
//            with Download and Delete. It only reads the lesson video and its .json captions; it never changes them.
// ffmpeg.wasm: the small JavaScript files are kept in app/vendor/ffmpeg/ (the app only allows its own scripts); the 32 MB
// engine file is fetched once from jsDelivr by the ffmpeg worker, and the browser keeps it afterwards.
// Database (talents-database migration round69_social_clips): social_clips (owner only).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, fmtTime, plural, card, empty, failed, pill, f, opt, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const pad = n => String(n).padStart(2, '0');
  const clock = s => { s = Math.max(0, +s || 0); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); };
  const mb = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
  const when = d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) + ', ' + fmtTime(d);
  const byLesson = (a, b) => { const x = a.id.split('.').map(Number), y = b.id.split('.').map(Number); return (x[0] - y[0]) || ((x[1] || 0) - (y[1] || 0)); };
  const SIZES = { '9:16':[720, 1280], '1:1':[720, 720], '16:9':[1280, 720] };
  const MIN = 30, MAX = 60, HARD = 120, CARD_S = 2, MAXSRC = 400 * 1048576;
  const CORE_WASM = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm';
  const COURSES = [{ id:'acq', name:'Acquisitions', code:'ACQ' }];   // the only course with lesson videos in R2 so far (same as the Video library)

  let FF = null;   // one ffmpeg.wasm per page load, loaded on the first render
  async function engine(onNote){
    if (FF && FF.loaded) return FF;
    onNote('Loading the video engine (first time only, about 32 MB)…');
    const mod = await import('/app/vendor/ffmpeg/index.js');
    const ff = new mod.FFmpeg();
    await ff.load({ coreURL:'/app/vendor/ffmpeg/ffmpeg-core.js', wasmURL:CORE_WASM, classWorkerURL:'/app/vendor/ffmpeg/worker.js' });
    return (FF = ff);
  }

  // Caption pieces for a time range: the lesson's captions are [start, text] rows; each runs until the next one starts.
  // Long lines are split into short pieces (at most 8 words) so they read comfortably on a phone.
  function cuesFor(X, lang, a, b, dur){
    const rows = X && X.captions && Array.isArray(X.captions[lang]) ? X.captions[lang].filter(r => Array.isArray(r) && Number.isFinite(+r[0]) && r[1] != null) : [];
    if (!rows.length) return [];
    const last = Math.max.apply(null, rows.map(r => +r[0])), end = +(X.end || 0) || last;
    const k = (Math.max(end, last) > Math.max(dur, 1) * 8) ? 0.001 : 1;   // times saved in milliseconds or seconds
    const out = [];
    rows.forEach((r, i) => {
      const nxt = i + 1 < rows.length ? +rows[i + 1][0] : (X.end ? +X.end : +r[0] + (k === 1 ? 4 : 4000)), s = +r[0] * k, e = nxt * k;
      const ee = Math.min(e, s + 12); if (ee <= a || s >= b) return;
      const words = String(r[1]).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean); if (!words.length) return;
      const n = Math.ceil(words.length / 8), per = Math.ceil(words.length / n);
      for (let j = 0; j < n; j++) {
        const t0 = s + (ee - s) * (j * per / words.length), t1 = s + (ee - s) * (Math.min(words.length, (j + 1) * per) / words.length);
        const c0 = Math.max(a, t0), c1 = Math.min(b, t1); if (c1 - c0 > .15) out.push({ s:c0 - a, e:c1 - a, text:words.slice(j * per, (j + 1) * per).join(' ') });
      }
    });
    return out;
  }
  function wrapLines(ctx, text, maxW){
    const words = text.split(' '), lines = []; let line = '';
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width <= maxW || !line) line = t; else { lines.push(line); line = w; } });
    if (line) lines.push(line); return lines;
  }
  // One caption as a transparent picture W wide (white words on a dark rounded box, text drawn by the browser so any language works)
  function capPng(text, W, H, lang){
    const cv = document.createElement('canvas'), x = cv.getContext('2d'), rtl = lang === 'ar';
    cv.width = W; const size = Math.round(W * (W > H ? .034 : .052)), lh = Math.round(size * 1.3), maxW = W * .86;
    x.font = '800 ' + size + 'px ' + (rtl ? 'Cairo, "IBM Plex Sans Arabic", "Segoe UI", Arial, sans-serif' : 'Inter, "Segoe UI", Arial, sans-serif');
    const lines = wrapLines(x, text, maxW), h = lines.length * lh + Math.round(size * .7);
    cv.height = h; x.font = '800 ' + size + 'px ' + (rtl ? 'Cairo, "IBM Plex Sans Arabic", "Segoe UI", Arial, sans-serif' : 'Inter, "Segoe UI", Arial, sans-serif');
    const bw = Math.min(W, Math.max.apply(null, lines.map(l => x.measureText(l).width)) + size * 1.4), bx = (W - bw) / 2;
    x.fillStyle = 'rgba(0,0,0,.72)'; x.beginPath(); if (x.roundRect) x.roundRect(bx, 0, bw, h, size * .35); else x.rect(bx, 0, bw, h); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = rtl ? 'rtl' : 'ltr';
    lines.forEach((l, i) => x.fillText(l, W / 2, Math.round(size * .35) + lh * i + lh / 2));
    return new Promise(res => cv.toBlob(b => res({ blob:b, h }), 'image/png'));
  }

  V.clips = { title:'Clips', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Learning', 'Clips', 'Cut a 30 to 60 second clip from a lesson video for social media. It is made right here in your browser and saved to your private media storage. The lesson video itself is never changed.');
    if (!window.AmrMedia) { body.innerHTML = failed({ message:'Media storage isn’t loaded.' }); return; }
    const M = window.AmrMedia(db());
    const S = { course:'acq', vid:null, X:null, dur:0, a:0, b:30, ratio:'9:16', caps:false, lang:'en', titleCard:false, title:'', list:[], vids:[], busy:false, urls:new Map(), play:null };
    body.innerHTML = '<p class="p-hint">Loading the lessons…</p>';

    const st = await safe(db().rpc('course_state'));
    if (!ok()) return;
    const mods = (st.data && st.data.modules) || [], titles = new Map();
    mods.forEach(m => (m.items || []).forEach(it => titles.set(m.id + '/' + it.id, it.title || '')));
    const folders = await Promise.all(mods.map(async m => ({ m, files:await M.list('course/content/' + m.id + '/videos/') })));
    if (!ok()) return;
    folders.forEach(({ m, files }) => {
      const names = new Set(files.map(o => o.name));
      files.filter(o => /^[\d.]+\.mp4$/.test(o.name)).forEach(o => {
        const id = o.name.replace(/\.mp4$/, ''), base = 'course/content/' + m.id + '/videos/' + id;
        S.vids.push({ id, mod:m.id, modNum:m.number, modTitle:(m.number ? 'Module ' + m.number + ': ' : '') + (m.title || m.id), key:base + '.mp4', json:names.has(id + '.json') ? base + '.json' : '', size:o.size || 0,
          title:(titles.get(m.id + '/' + id) || '').replace(new RegExp('^' + id.replace(/\./g, '\\.') + '\\s*'), '') || 'Lesson ' + id });
      });
    });
    S.vids.sort((a, b) => byLesson(a, b) || a.mod.localeCompare(b.mod));

    async function loadList(){
      const x = await safe(db().from('social_clips').select('*').order('created_at', { ascending:false }).limit(100));
      if (!ok()) return;
      if (x.error) { S.listErr = x.error; return; }
      S.list = x.data || []; S.listErr = null;
    }
    await loadList(); if (!ok()) return;

    const look = () => (window.R55 && window.R55.LOOK && window.R55.LOOK[S.course]) || { bg:'#13211A' };
    const cur = () => S.vids.find(v => v.key === S.vid);

    function listCard(){
      if (S.listErr) return failed(S.listErr);
      return card('Your clips', S.list.length ? plural(S.list.length, 'clip') : '', S.list.length
        ? '<ul class="r69c-list">' + S.list.map(c => '<li class="r69c-row"><div><b>' + esc((COURSES.find(x => x.id === c.course) || { name:c.course }).name + ' · Lesson ' + c.lesson_id) + '</b>' +
            '<small>' + esc((c.lesson_title || '') + ' · ' + (+c.length_s).toFixed(0) + ' sec · ' + c.ratio + ' · ' + mb(c.bytes) + ' · ' + when(c.created_at)) + '</small></div>' +
            '<div class="px-tools"><button type="button" class="r21-link" data-r69cplay="' + esc(c.id) + '">Play</button><button type="button" class="r21-link" data-r69cdl="' + esc(c.id) + '">Download</button>' +
            '<button type="button" class="r21-link" data-r69cdel="' + esc(c.id) + '">Delete</button></div></li>').join('') + '</ul><div id="r69cPlay"></div>'
        : empty('No clips yet. Make one above and it will show up here.'));
    }

    function draw(){
      const v = cur(), len = S.b - S.a;
      const lessonOpts = S.vids.map(x => opt(x.key, x.id + ' ' + x.title + ' (module ' + (x.modNum || x.mod) + ')', x.key === S.vid)).join('');
      const langs = S.X && S.X.captions ? ['en', 'ar'].filter(k => Array.isArray(S.X.captions[k]) && S.X.captions[k].length) : [];
      body.innerHTML = card('Make a clip', '',
        '<div class="px-form r20-row">' +
          f('Course', '<select id="r69cCo">' + COURSES.map(c => opt(c.id, c.name, c.id === S.course)).join('') + '</select>') +
          f('Lesson video', '<select id="r69cV">' + opt('', S.vids.length ? 'Pick a lesson…' : 'No lesson videos are live yet', !S.vid) + lessonOpts + '</select>', 'px-wide') + '</div>' +
        (v ? '<div class="r69c-stage"><div class="r69c-frame r69c-' + S.ratio.replace(':', 'x') + '" id="r69cFrame"><video id="r69cVid" playsinline controls preload="metadata"></video><div class="r69c-cap" id="r69cCap" aria-hidden="true"><span></span></div></div>' +
          '<div class="r69c-side">' +
            '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-r69cset="a">Start = here</button><button type="button" class="p-btn is-ghost" data-r69cset="b">End = here</button><button type="button" class="p-btn is-ghost" data-r69cplayclip>Play the clip</button></div>' +
            '<div class="px-form r20-row">' + f('Start (seconds)', '<input type="number" id="r69cA" min="0" step="0.1" inputmode="decimal" value="' + S.a.toFixed(1) + '">') + f('End (seconds)', '<input type="number" id="r69cB" min="0" step="0.1" inputmode="decimal" value="' + S.b.toFixed(1) + '">') + '</div>' +
            '<p class="r69c-len' + (len < MIN || len > MAX ? ' is-warn' : '') + '" id="r69cLen" role="status">' + esc(lenText(len)) + '</p>' +
            '<div class="px-form r20-row">' + f('Shape', '<select id="r69cR">' + Object.keys(SIZES).map(k => opt(k, k + (k === '9:16' ? ' (Reels, TikTok, Shorts)' : k === '1:1' ? ' (square)' : ' (wide)'), k === S.ratio)).join('') + '</select>') +
              f('Captions', '<select id="r69cC"' + (langs.length ? '' : ' disabled') + '>' + opt('', langs.length ? 'No captions' : 'No captions in this lesson file', !S.caps) + langs.map(k => opt(k, k === 'en' ? 'English captions' : 'Arabic captions', S.caps && S.lang === k)).join('') + '</select>') + '</div>' +
            '<label class="r69c-chk"><input type="checkbox" id="r69cT"' + (S.titleCard ? ' checked' : '') + '> Open with a title card in the course look (' + CARD_S + ' seconds)</label>' +
            (S.titleCard ? f('Title on the card', '<input type="text" id="r69cTt" maxlength="90" value="' + esc(S.title) + '">') : '') +
            '<div class="px-tools"><button type="button" class="p-btn" data-r69crender' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'Working…' : 'Render the clip') + '</button><span class="p-hint" id="r69cMsg" role="status"></span></div>' +
            '<progress id="r69cProg" class="r69c-prog" max="100" value="0" hidden></progress>' +
          '</div></div><div id="r69cOut"></div>' : '<p class="p-hint">Pick a lesson to start.</p>')) + listCard();
      if (v) attach(v);
      shape();
    }
    const lenText = len => len < MIN ? 'Clip length ' + len.toFixed(1) + ' seconds. That is under ' + MIN + ' seconds; most platforms like ' + MIN + ' to ' + MAX + '.'
      : len > MAX ? 'Clip length ' + len.toFixed(1) + ' seconds. That is over ' + MAX + ' seconds; shorter clips get watched to the end more often.' : 'Clip length ' + len.toFixed(1) + ' seconds.';
    function shape(){
      const fr = $('r69cFrame'); if (!fr) return;
      fr.style.setProperty('--r69c-bg', look().bg);
    }
    async function attach(v){
      const vid = $('r69cVid'); if (!vid) return;
      if (!S.urls.has(v.key)) S.urls.set(v.key, await M.url(v.key, false));
      if (!ok() || !vid.isConnected) return;
      vid.src = S.urls.get(v.key);
      vid.addEventListener('loadedmetadata', () => { S.dur = vid.duration || 0; if (S.b > S.dur) { S.b = Math.max(0, S.dur); S.a = Math.max(0, S.b - 30); upd(); } });
      vid.addEventListener('timeupdate', () => {
        if (S.play && vid.currentTime >= S.b) { vid.pause(); S.play = null; }
        const cap = $('r69cCap'); if (!cap) return;
        const t = vid.currentTime - S.a, c = S.caps ? (S.cues || []).find(q => t >= q.s && t < q.e) : null;
        cap.firstChild.textContent = c ? c.text : ''; cap.hidden = !c;
      });
    }
    function upd(){
      const a = $('r69cA'), b = $('r69cB'), l = $('r69cLen'); if (!a || !b || !l) return;
      a.value = S.a.toFixed(1); b.value = S.b.toFixed(1);
      const len = S.b - S.a; l.textContent = lenText(len); l.classList.toggle('is-warn', len < MIN || len > MAX);
      S.cues = S.caps ? cuesFor(S.X, S.lang, S.a, S.b, S.dur) : [];
    }
    async function pickLesson(key){
      S.vid = key || null; S.X = null; S.caps = false; S.cues = [];
      const v = cur();
      if (v) {
        S.title = v.title; S.a = 0; S.b = 30;
        if (v.json) { try { S.X = await (await fetch(await M.url(v.json, false))).json(); } catch (er) { S.X = null; } }
      }
      if (!ok()) return; draw();
    }

    // ---- render ----
    async function render(){
      const v = cur(), vid = $('r69cVid'), msg = t => say('r69cMsg', t), prog = $('r69cProg');
      const a = Math.max(0, +$('r69cA').value || 0), b = +$('r69cB').value || 0, len = b - a;
      if (!v) return msg('Pick a lesson first.');
      if (!(len > 1)) return msg('The end has to come after the start.');
      if (len > HARD) return msg('A clip can be at most ' + HARD + ' seconds.');
      if (v.size > MAXSRC) return msg('This lesson video is over ' + mb(MAXSRC) + ', too big to cut in the browser.');
      S.a = a; S.b = b; upd(); S.busy = true;
      const btn = body.querySelector('[data-r69crender]'); if (btn) { btn.disabled = true; btn.textContent = 'Working…'; }
      prog.hidden = false; prog.value = 0;
      const t0 = Date.now(), [W, H] = SIZES[S.ratio], lang = S.lang, names = [];
      let ff;
      try {
        ff = await engine(msg); if (!ok()) return;
        msg('Downloading the lesson video…');
        const r = await fetch(await M.url(v.key, false)); if (!r.ok) throw new Error('Couldn’t download the lesson video (' + r.status + ').');
        await ff.writeFile('in.mp4', new Uint8Array(await r.arrayBuffer()));
        // pictures: title card and one per caption piece
        const inputs = ['-ss', a.toFixed(2), '-t', len.toFixed(2), '-i', 'in.mp4'];
        let cardOn = S.titleCard, cues = S.caps ? cuesFor(S.X, lang, a, b, S.dur) : [];
        if (cardOn) {
          msg('Drawing the title card…');
          const cv = document.createElement('canvas'), thumb = document.createElement('canvas'), L = look();
          if (window.R55 && window.R55.drawThumb) {
            const code = (COURSES.find(c => c.id === S.course) || {}).code + ' ' + String(v.modNum || '').padStart(2, '0');
            await window.R55.drawThumb(thumb, { course:S.course, lang:'en', type:'lesson', tag:'Lesson ' + v.id, code, title:($('r69cTt') && $('r69cTt').value) || S.title, sub:'', num:'', label:'' });
          } else { thumb.width = 1280; thumb.height = 720; const x = thumb.getContext('2d'); x.fillStyle = L.bg; x.fillRect(0, 0, 1280, 720); x.fillStyle = '#fff'; x.font = '800 64px sans-serif'; x.fillText(S.title, 80, 360); }
          cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.fillStyle = L.bg; x.fillRect(0, 0, W, H);
          const s = Math.min(W / thumb.width, H / thumb.height); x.drawImage(thumb, (W - thumb.width * s) / 2, (H - thumb.height * s) / 2, thumb.width * s, thumb.height * s);
          await ff.writeFile('card.png', new Uint8Array(await (await new Promise(res => cv.toBlob(res, 'image/png'))).arrayBuffer()));
        }
        const capPos = S.ratio === '9:16' ? Math.round(H * .70) : Math.round(H * .80);
        for (let i = 0; i < cues.length; i++) {
          const p = await capPng(cues[i].text, W, H, lang);
          await ff.writeFile('c' + i + '.png', new Uint8Array(await p.blob.arrayBuffer())); cues[i].y = Math.min(capPos, H - p.h - 12);
        }
        // the filter: fit the lesson video into the shape on the course colour, lay each caption over its time range, then put the card first
        let k = 1; const args = inputs.slice();
        if (cardOn) { args.push('-framerate', '30', '-loop', '1', '-t', String(CARD_S), '-i', 'card.png', '-f', 'lavfi', '-t', String(CARD_S), '-i', 'anullsrc=r=44100:cl=stereo'); k = 3; }
        const capIdx = cues.map((_, i) => { args.push('-i', 'c' + i + '.png'); return k + i; });
        const bg = look().bg.replace('#', '0x');
        let g = '[0:v]scale=' + W + ':' + H + ':force_original_aspect_ratio=decrease,pad=' + W + ':' + H + ':(ow-iw)/2:(oh-ih)/2:color=' + bg + ',setsar=1,fps=30,format=yuv420p[v0];';
        cues.forEach((c, i) => { g += '[v' + i + '][' + capIdx[i] + ':v]overlay=0:' + c.y + ':enable=\'between(t,' + c.s.toFixed(2) + ',' + c.e.toFixed(2) + ')\'[v' + (i + 1) + '];'; });
        const last = 'v' + cues.length;
        if (cardOn) g += '[1:v]scale=' + W + ':' + H + ',setsar=1,fps=30,format=yuv420p[cv];[0:a]aresample=44100,aformat=channel_layouts=stereo[va];[cv][2:a][' + last + '][va]concat=n=2:v=1:a=1[v][a]';
        else g += '[' + last + ']null[v];[0:a]aresample=44100[a]';
        args.push('-filter_complex', g, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '27', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-y', 'out.mp4');
        const onProg = ({ progress }) => { const p = Math.max(0, Math.min(1, progress || 0)); prog.value = Math.round(p * 100); msg('Rendering… ' + Math.round(p * 100) + '% (' + Math.round((Date.now() - t0) / 1000) + ' sec so far)'); };
        ff.on('progress', onProg); msg('Rendering…');
        const code = await ff.exec(args); ff.off('progress', onProg);
        if (code !== 0) throw new Error('The video engine stopped (code ' + code + ').');
        const out = await ff.readFile('out.mp4'); if (!out || out.length < 2000) throw new Error('The clip came out empty.');
        const secs = Math.round((Date.now() - t0) / 1000);
        S.last = { blob:new Blob([out], { type:'video/mp4' }), v, a, b, secs, lang, W, H };
        prog.value = 100; msg('Done in ' + secs + ' seconds. Check it, then save it.');
        const url = URL.createObjectURL(S.last.blob);
        $('r69cOut').innerHTML = '<div class="r69c-result"><video controls playsinline class="r69c-rv r69c-rv-' + S.ratio.replace(':', 'x') + '" src="' + url + '"></video><div class="px-tools"><button type="button" class="p-btn" data-r69csave>Save to my clips</button><button type="button" class="p-btn is-ghost" data-r69cdrop>Throw it away</button><span class="p-hint">' + esc(mb(out.length)) + ' · ' + (b - a).toFixed(0) + ' sec</span></div></div>';
      } catch (er) {
        msg('Couldn’t make the clip: ' + (er && er.message || er)); try { if (FF) FF.terminate(); } catch (e2) { /* start fresh next time */ } FF = null;
      } finally {
        try { if (ff) for (const n of ['in.mp4', 'out.mp4', 'card.png'].concat(names)) { await ff.deleteFile(n).catch(() => {}); } } catch (e3) { /* memory is cleared when the page reloads */ }
        S.busy = false; const bt = body.querySelector('[data-r69crender]'); if (bt) { bt.disabled = false; bt.textContent = 'Render the clip'; }
      }
    }
    async function saveClip(btn){
      const r = S.last; if (!r) return;
      btn.disabled = true; say('r69cMsg', 'Saving to your media storage…');
      const key = 'voice/clips/' + S.course + '-' + r.v.id.replace(/\./g, '-') + '-' + Math.round(r.a) + 's-' + Date.now() + '.mp4';
      const up = await M.put(key, r.blob, 'video/mp4', { upsert:false });
      if (up.error) { btn.disabled = false; return say('r69cMsg', 'Couldn’t upload it: ' + up.error.message); }
      const x = await safe(db().from('social_clips').insert({ course:S.course, module_id:r.v.mod, lesson_id:r.v.id, lesson_title:r.v.title, r2_key:key, start_s:r.a, end_s:r.b, length_s:+(r.b - r.a).toFixed(2), ratio:S.ratio, captions:!!S.caps, title_card:!!S.titleCard, bytes:r.blob.size }));
      if (x.error) { await M.remove(key); btn.disabled = false; return say('r69cMsg', errText(x, 'Couldn’t save it to the list.')); }
      S.last = null; await loadList(); if (!ok()) return; draw(); say('r69cMsg', 'Saved. It is in your clips below.');
    }

    // ---- events ----
    body.addEventListener('change', e => {
      const id = e.target.id;
      if (id === 'r69cV') return pickLesson(e.target.value);
      if (id === 'r69cA') { S.a = Math.max(0, +e.target.value || 0); return upd(); }
      if (id === 'r69cB') { S.b = Math.max(S.a + 1, +e.target.value || 0); return upd(); }
      if (id === 'r69cR') { S.ratio = e.target.value; const fr = $('r69cFrame'); if (fr) fr.className = 'r69c-frame r69c-' + S.ratio.replace(':', 'x'); return; }
      if (id === 'r69cC') { S.caps = !!e.target.value; if (S.caps) S.lang = e.target.value; return upd(); }
      if (id === 'r69cT') { S.titleCard = e.target.checked; return draw(); }
    });
    body.addEventListener('input', e => { if (e.target.id === 'r69cTt') S.title = e.target.value; });
    body.addEventListener('click', async e => {
      const t = e.target, vid = $('r69cVid');
      const st2 = t.closest('[data-r69cset]'); if (st2 && vid) { if (st2.dataset.r69cset === 'a') { S.a = vid.currentTime; if (S.b <= S.a + 1) S.b = Math.min(S.dur || 1e9, S.a + 30); } else S.b = Math.max(vid.currentTime, S.a + 1); return upd(); }
      if (t.closest('[data-r69cplayclip]') && vid) { S.play = true; vid.currentTime = S.a; vid.play().catch(() => {}); return; }
      if (t.closest('[data-r69crender]')) { if (!S.busy) render(); return; }
      const sv = t.closest('[data-r69csave]'); if (sv) return saveClip(sv);
      if (t.closest('[data-r69cdrop]')) { S.last = null; $('r69cOut').innerHTML = ''; return say('r69cMsg', 'Thrown away.'); }
      const pl = t.closest('[data-r69cplay]');
      if (pl) { const c = S.list.find(x => x.id === pl.dataset.r69cplay), box = $('r69cPlay'); if (!c || !box) return; box.innerHTML = '<video controls playsinline autoplay class="r69c-rv r69c-rv-' + c.ratio.replace(':', 'x') + '"></video>'; box.firstChild.src = await M.url(c.r2_key, false); return; }
      const dl = t.closest('[data-r69cdl]');
      if (dl) {
        const c = S.list.find(x => x.id === dl.dataset.r69cdl); if (!c) return; const old = dl.textContent; dl.textContent = 'Getting it…';
        try {
          const r = await fetch(await M.url(c.r2_key, false)); if (!r.ok) throw new Error('not found');
          const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = c.r2_key.replace(/^voice\/clips\//, ''); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
          dl.textContent = old;
        } catch (er) { dl.textContent = 'Couldn’t download'; }
        return;
      }
      const dx = t.closest('[data-r69cdel]');
      if (dx) {
        const c = S.list.find(x => x.id === dx.dataset.r69cdel); if (!c) return;
        if (dx.dataset.sure !== '1') { dx.dataset.sure = '1'; dx.textContent = 'Delete for good?'; return; }
        dx.disabled = true;
        const rm = await M.remove(c.r2_key); if (rm.error) { dx.disabled = false; dx.textContent = 'Couldn’t delete'; return; }
        await safe(db().from('social_clips').delete().eq('id', c.id));
        await loadList(); if (ok()) draw();
      }
    });
    window.addEventListener('hashchange', function off(){ try { if (FF) { FF.terminate(); FF = null; } } catch (e) { /* nothing to stop */ } window.removeEventListener('hashchange', off); });
    draw();
  } };
})();
