// Atlas smartness, round 10, page side (Dec 21 2026, from "Atlas idea bank, part 2").
// Make an agent from one sentence (372) or a template (371), only after Create is pressed; a dry run of any agent (377);
// text read off scanned pages (332); a lead form for his site that sends leads to Atlas (362); crop, resize and plain
// background removal for course images (345); hands free talk mode (436); "Read my day" aloud (442); a progress bar while
// Atlas works (608); first time tips on each Atlas screen (615); Ctrl K commands for the round 10 modes and logs.
// Loaded after assistant-smart9.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Make this agent':'أنشئ هذا الوكيل', 'Create agent':'أنشئ الوكيل', 'Agent created. It is in Atlas, Team.':'تم إنشاء الوكيل. تجده في أطلس، الفريق.', 'Agent templates':'قوالب الوكلاء',
      'Agent dry run':'تجربة الوكيل بدون تنفيذ', 'Dry run':'تجربة', 'Read a scan':'اقرأ صفحة ممسوحة', 'Read the text':'اقرأ النص', 'Lead form for your site':'نموذج عملاء لموقعك',
      'Crop and resize':'قص وتغيير الحجم', 'Talk mode':'وضع المحادثة الصوتية', 'Talk mode on: speak after the tone. Press Esc to stop.':'وضع المحادثة يعمل: تكلم بعد النغمة. اضغط Esc للإيقاف.',
      'Talk mode off':'وضع المحادثة متوقف', 'Read my day':'اقرأ يومي', 'Working…':'يعمل…', 'First time here':'أول مرة هنا', 'Got it':'فهمت',
    }, L.AR));
  })();
  (function(){
    if (document.getElementById('sm10-css')) return;
    const st = document.createElement('style'); st.id = 'sm10-css';
    st.textContent = '.sm10-card{border:1px solid currentColor;border-color:color-mix(in srgb,currentColor 18%,transparent);border-radius:10px;padding:.6rem .8rem;margin:.4rem 0;display:grid;gap:.35rem}' +
      '.sm10-prog{height:3px;border-radius:2px;overflow:hidden;background:color-mix(in srgb,currentColor 12%,transparent);margin:.4rem 0}.sm10-prog i{display:block;height:100%;width:35%;background:currentColor;opacity:.55;animation:sm10p 1.3s ease-in-out infinite}' +
      '@keyframes sm10p{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}@media (prefers-reduced-motion:reduce){.sm10-prog i{animation:none;width:100%;opacity:.25}}' +
      '.sm10-tip{position:fixed;inset-inline-end:1rem;bottom:1rem;max-width:22rem;z-index:50;padding:.7rem .9rem;border-radius:10px;background:var(--as-panel,#1d2230);color:inherit;box-shadow:0 6px 24px rgba(0,0,0,.3);display:grid;gap:.4rem}' +
      '.sm10-talk{position:fixed;inset-inline-start:50%;transform:translateX(-50%);top:.8rem;z-index:50;padding:.4rem .8rem;border-radius:999px;background:var(--as-panel,#1d2230);box-shadow:0 4px 16px rgba(0,0,0,.25);font-size:.85rem}' +
      '.sm10-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:.6rem}.sm10-out{white-space:pre-wrap;max-height:24rem;overflow:auto}.sm10-ta{width:100%;min-height:10rem;font:inherit;font-family:ui-monospace,monospace;font-size:.8rem}';
    document.head.appendChild(st);
  })();

  async function call(C, path, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, body ? { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'Content-Type':'application/json' }, body:JSON.stringify(body) } : { headers:{ Authorization:'Bearer ' + tk } }); }
    catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || (j.error ? C.tr(String(j.error).replace(/^bad:\s*/, '')) : C.tr('That didn’t work. Try again in a minute.')));
    return j;
  }
  const T = (C, s) => C.esc(C.tr(s));
  const prevAsk = i => { const C = X.ctx && X.ctx(); if (!C) return ''; for (let k = i - 1; k >= 0; k--) if (C.S.msgs[k] && C.S.msgs[k].role === 'user') return String(C.S.msgs[k].content || ''); return ''; };
  const redraw = () => { const C = X.ctx && X.ctx(); if (C && C.redrawKeep) C.redrawKeep(); else if (C && C.drawMsgs) C.drawMsgs(); };

  // ---------------------------------------------------------------- events, agent card (372), progress bar (608)
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r10) { ans.smart = ans.smart || {}; ans.smart.r10 = j.r10; return true; }
    return onEvent0(j, ans, setState);
  };
  const AG = {};   // per message: { busy, err, prop, done }
  function agentCard(C, key, st){
    if (st.done) return '<div class="sm10-card"><span class="sm5-line">' + T(C, 'Agent created. It is in Atlas, Team.') + '</span></div>';
    if (!st.prop) return '<div class="sm9-row"><button type="button" class="as-pill" data-sm10="aprop" data-k="' + C.esc(key) + '"' + (st.busy ? ' disabled' : '') + '>' + T(C, 'Make this agent') + '</button>' + (st.err ? '<span class="as-err">' + C.esc(st.err) + '</span>' : '') + '</div>';
    const p = st.prop;
    return '<div class="sm10-card"><b>' + C.esc(p.name) + '</b><span>' + C.esc(p.job) + '</span><small>' + T(C, 'Runs') + ': ' + C.esc(p.schedule || C.tr('only when you press Run')) + '</small>' +
      '<div class="sm9-row"><button type="button" class="as-pill" data-sm10="acreate" data-k="' + C.esc(key) + '"' + (st.busy ? ' disabled' : '') + '>' + T(C, 'Create agent') + '</button>' + (st.err ? '<span class="as-err">' + C.esc(st.err) + '</span>' : '') + '</div></div>';
  }
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant') return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    if (m.live) return '<div class="sm10-prog" role="progressbar" aria-label="' + T(C, 'Working…') + '"><i></i></div>';
    if (!m.content) return '';
    const r = m.smart && m.smart.r10;
    if (r && r.agent) { const k = 'm' + i; AG[k] = AG[k] || { sentence:r.agent }; return agentCard(C, k, AG[k]); }
    return '';
  });

  // ---------------------------------------------------------------- 371 templates and 377 dry run
  const TPL = [['deal', 'Deal researcher', 'Weekly look for tax sale, land bank and probate lists in your counties.'], ['course', 'Course writer', 'Weekly lesson idea and a better quiz question from student questions.'],
    ['job', 'Job hunter', 'Daily remote acquisitions and calling jobs that hire from Egypt.'], ['money', 'Money analyst', 'Weekly look at your Cash page with one saving idea.'], ['coach', 'Life coach', 'Evening check in on your day: one win, one fix, one question.']];
  const V = { agents:null, err:'', dry:{}, ocr:{ text:'', busy:false, err:'' }, form:null };
  function drawTemplates(panel, C){
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Agent templates') + '</h3><p class="am-hint">' + T(C, 'Pick one to see its job and schedule. Nothing is made until you press Create agent. You can change or turn it off in Atlas, Team.') + '</p><div class="sm10-grid">' +
      TPL.map(([id, name, what]) => { const k = 't-' + id, st = AG[k] || {}; return '<div class="sm10-card"><b>' + T(C, name) + '</b><span>' + T(C, what) + '</span>' + (st.prop || st.done ? agentCard(C, k, st) : '<div class="sm9-row"><button type="button" class="as-link" data-sm10="tprop" data-t="' + id + '" data-k="' + k + '"' + (st.busy ? ' disabled' : '') + '>' + T(C, 'Show its job') + '</button>' + (st.err ? '<span class="as-err">' + C.esc(st.err) + '</span>' : '') + '</div>') + '</div>'; }).join('') + '</div></section>';
  }
  X.addView('x-agent-tpl', { title:'Agent templates', draw:drawTemplates });
  X.addCommand({ lab:'Agent templates: deal researcher, course writer, job hunter, money analyst, life coach', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-agent-tpl'); } });
  function drawDry(panel, C){
    if (!V.agents) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; call(C, '/agents-score').then(j => { V.agents = j.agents || []; }).catch(er => { V.agents = []; V.err = er.message; }).finally(() => { if (C.S.view === 'x-dry') drawDry(C.panel, C); }); return; }
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Agent dry run') + '</h3><p class="am-hint">' + T(C, 'Shows what an agent would look up and report on its next run, without running it or using its tools.') + '</p>' + (V.err ? '<p class="as-err">' + C.esc(V.err) + '</p>' : '') +
      (V.agents.length ? V.agents.map(a => { const d = V.dry[a.id] || {}; return '<div class="sm10-card"><div class="sm9-row"><b>' + C.esc(a.name) + '</b><button type="button" class="as-link" data-sm10="dry" data-id="' + C.esc(a.id) + '"' + (d.busy ? ' disabled' : '') + '>' + T(C, d.busy ? 'Working…' : 'Dry run') + '</button></div>' + (d.err ? '<p class="as-err">' + C.esc(d.err) + '</p>' : '') + (d.plan ? '<div dir="auto">' + C.md(d.plan) + '</div>' : '') + '</div>'; }).join('') : '<p class="as-none">' + T(C, 'No agents yet.') + '</p>') + '</section>';
  }
  X.addView('x-dry', { title:'Agent dry run', draw:drawDry });
  X.addCommand({ lab:'Agent dry run: what an agent would do, without doing it', group:'Go', run:() => { const C = X.ctx(); if (C) { V.agents = null; V.err = ''; C.setView('x-dry'); } } });

  // ---------------------------------------------------------------- 332 read a scan
  function shrink(file, max){
    return new Promise((res, rej) => { const img = new Image(), u = URL.createObjectURL(file); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.88)); }; img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('bad image')); }; img.src = u; });
  }
  function drawOcr(panel, C){
    const o = V.ocr;
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Read a scan') + '</h3><p class="am-hint">' + T(C, 'Photos or screenshots of up to 3 pages (county records, old letters, a PDF page). Atlas copies out the words it can read and marks what it can’t. For a PDF, take a screenshot of each page.') + '</p>' +
      '<div class="sm9-form"><input type="file" id="sm10OF" accept="image/*" multiple aria-label="' + T(C, 'Pages') + '"><div class="sm9-row"><button type="button" class="as-pill" data-sm10="ocr"' + (o.busy ? ' disabled' : '') + '>' + T(C, o.busy ? 'Working…' : 'Read the text') + '</button>' + (o.text ? '<button type="button" class="as-link" data-sm10="ocopy">' + T(C, 'Copy') + '</button><button type="button" class="as-link" data-sm10="oask">' + T(C, 'Ask Atlas about it') + '</button>' : '') + '</div>' +
      (o.err ? '<p class="as-err">' + C.esc(o.err) + '</p>' : '') + (o.text ? '<div class="sm10-out" dir="auto">' + C.esc(o.text) + '</div>' : '') + '</div></section>';
  }
  X.addView('x-ocr', { title:'Read a scan', draw:drawOcr });
  X.addCommand({ lab:'Read a scan: text off photos of county records or old PDFs', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-ocr'); } });

  // ---------------------------------------------------------------- 362 lead form for his site
  function formHtml(u){
    return '<form id="atlas-lead" style="display:grid;gap:8px;max-width:420px">\n  <input name="name" placeholder="Your name" required>\n  <input name="phone" placeholder="Phone" required>\n  <input name="email" type="email" placeholder="Email">\n  <input name="address" placeholder="Property address">\n  <textarea name="message" placeholder="Tell us about your property"></textarea>\n  <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">\n  <button type="submit">Send</button>\n  <p id="atlas-lead-ok" hidden>Thanks, we got it and will call you soon.</p>\n</form>\n<script>\ndocument.getElementById("atlas-lead").addEventListener("submit", function (e) {\n  e.preventDefault();\n  var f = e.target, d = new URLSearchParams(new FormData(f));\n  if (d.get("website")) return;\n  d.set("title", "New lead from your site");\n  fetch("' + u + '", { method: "POST", mode: "no-cors", body: d }).finally(function () { f.reset(); document.getElementById("atlas-lead-ok").hidden = false; });\n});\n</script>';
  }
  function drawForm(panel, C){
    if (!V.form) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; call(C, '/hook-form').then(j => { V.form = j; }).catch(er => { V.form = { err:er.message }; }).finally(() => { if (C.S.view === 'x-leadform') drawForm(C.panel, C); }); return; }
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Lead form for your site') + '</h3><p class="am-hint">' + T(C, 'Paste this into any page of your site. Each lead rings your bell in the portal through your private webhook. A hidden field stops most spam bots. If the address leaks, make a new one in Webhooks and paste the form again.') + '</p>' +
      (V.form.err ? '<p class="as-err">' + C.esc(V.form.err) + '</p>' : '<textarea class="sm10-ta" id="sm10FH" readonly translate="no">' + C.esc(formHtml(V.form.url)) + '</textarea><div class="sm9-row"><button type="button" class="as-pill" data-sm10="fcopy">' + T(C, 'Copy') + '</button></div>') + '</section>';
  }
  X.addView('x-leadform', { title:'Lead form for your site', draw:drawForm });
  X.addCommand({ lab:'Lead form for your site that sends leads to Atlas', group:'Go', run:() => { const C = X.ctx(); if (C) { V.form = null; C.setView('x-leadform'); } } });

  // ---------------------------------------------------------------- 345 crop, resize and plain background removal
  const CR = { src:'', out:'', w:1280, ratio:'free', bg:false, err:'' };
  function drawCrop(panel, C){
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Crop and resize') + '</h3><p class="am-hint">' + T(C, 'For course images and thumbnails. Everything happens on this device. Plain background removal works best on a white or single colour background.') + '</p>' +
      '<div class="sm9-form"><input type="file" id="sm10CF" accept="image/*" aria-label="' + T(C, 'Image') + '">' +
      '<label>' + T(C, 'Shape') + '<select id="sm10CR">' + [['free', 'Keep as is'], ['1:1', 'Square 1:1'], ['16:9', 'Wide 16:9 (YouTube)'], ['9:16', 'Tall 9:16 (Reels, TikTok)'], ['4:5', 'Portrait 4:5']].map(([v, l]) => '<option value="' + v + '"' + (CR.ratio === v ? ' selected' : '') + '>' + T(C, l) + '</option>').join('') + '</select></label>' +
      '<label>' + T(C, 'Width in pixels') + '<input type="number" id="sm10CW" min="64" max="4000" value="' + CR.w + '"></label>' +
      '<label><span><input type="checkbox" id="sm10CB"' + (CR.bg ? ' checked' : '') + '> ' + T(C, 'Remove a plain background (saves as PNG)') + '</span></label>' +
      '<div class="sm9-row"><button type="button" class="as-pill" data-sm10="crop">' + T(C, 'Make it') + '</button>' + (CR.out ? '<a class="as-link" download="atlas-image.' + (CR.bg ? 'png' : 'jpg') + '" href="' + CR.out + '">' + T(C, 'Download') + '</a>' : '') + '</div>' +
      (CR.err ? '<p class="as-err">' + C.esc(CR.err) + '</p>' : '') + (CR.out ? '<div class="sm9-out"><img alt="" src="' + CR.out + '"></div>' : '') + '</div></section>';
  }
  function crop(C){
    const f = (document.getElementById('sm10CF').files || [])[0];
    CR.ratio = document.getElementById('sm10CR').value; CR.w = Math.max(64, Math.min(4000, +document.getElementById('sm10CW').value || 1280)); CR.bg = document.getElementById('sm10CB').checked; CR.err = '';
    if (!f) { CR.err = C.tr('Pick an image first.'); drawCrop(C.panel, C); return; }
    const img = new Image(), u = URL.createObjectURL(f);
    img.onload = () => {
      let sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (CR.ratio !== 'free') { const [a, b] = CR.ratio.split(':').map(Number), want = a / b; if (sw / sh > want) { sw = Math.round(sh * want); sx = Math.round((img.width - sw) / 2); } else { sh = Math.round(sw / want); sy = Math.round((img.height - sh) / 2); } }
      const w = Math.min(CR.w, sw * 4), h = Math.round(w * sh / sw), c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      if (CR.bg) {
        const d = g.getImageData(0, 0, w, h), p = d.data, cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => { const k = (y * w + x) * 4; return [p[k], p[k + 1], p[k + 2]]; });
        const bg = [0, 1, 2].map(n => Math.round(cs.reduce((s, q) => s + q[n], 0) / 4)), tol = 38;
        // flood from the edges so only background joined to the border goes clear, not the same colour inside the subject
        const seen = new Uint8Array(w * h), st = []; for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
        while (st.length) { const i = st.pop(); if (seen[i]) continue; seen[i] = 1; const k = i * 4; if (Math.abs(p[k] - bg[0]) + Math.abs(p[k + 1] - bg[1]) + Math.abs(p[k + 2] - bg[2]) > tol * 3) continue; p[k + 3] = 0; const x = i % w; if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (h - 1)) st.push(i + w); }
        g.putImageData(d, 0, 0);
      }
      URL.revokeObjectURL(u); CR.out = c.toDataURL(CR.bg ? 'image/png' : 'image/jpeg', 0.9); drawCrop(C.panel, C);
    };
    img.onerror = () => { URL.revokeObjectURL(u); CR.err = C.tr('That file could not be opened as an image.'); drawCrop(C.panel, C); };
    img.src = u;
  }
  X.addView('x-crop', { title:'Crop and resize', draw:drawCrop });
  X.addCommand({ lab:'Crop and resize an image, remove a plain background', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-crop'); } });

  // ---------------------------------------------------------------- 436 talk mode and 442 read my day
  const TK = { on:false, rec:null, stream:null, ctx:null, wantSpeak:false, badge:null, timer:null };
  function badge(text){ if (!TK.badge) { TK.badge = document.createElement('div'); TK.badge.className = 'sm10-talk'; TK.badge.setAttribute('role', 'status'); document.body.appendChild(TK.badge); } TK.badge.textContent = text; TK.badge.hidden = !text; }
  async function listen(){
    const C = X.ctx && X.ctx(); if (!TK.on || !C) return;
    if (C.S.busy || C.S.saying != null) { TK.timer = setTimeout(listen, 500); return; }
    try { TK.stream = TK.stream || await navigator.mediaDevices.getUserMedia({ audio:true }); } catch (_) { stopTalk(C.tr('Allow the microphone for this site to talk to Atlas.')); return; }
    const chunks = [], rec = TK.rec = new MediaRecorder(TK.stream);
    const AC = window.AudioContext || window.webkitAudioContext; TK.ctx = TK.ctx || (AC ? new AC() : null);
    let heard = false, quietSince = 0, startedAt = Date.now();
    if (TK.ctx) {
      const src = TK.ctx.createMediaStreamSource(TK.stream), an = TK.ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
      const buf = new Uint8Array(an.fftSize);
      const check = () => {
        if (rec.state !== 'recording') { try { src.disconnect(); } catch (_) {} return; }
        an.getByteTimeDomainData(buf); let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
        const now = Date.now();
        if (peak > 12) { heard = true; quietSince = 0; } else if (heard && !quietSince) quietSince = now;
        if ((heard && quietSince && now - quietSince > 1400) || now - startedAt > 45000 || (!heard && now - startedAt > 12000)) { rec.stop(); return; }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    } else setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, 8000);
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      TK.rec = null; if (!TK.on) return;
      if (!heard && TK.ctx) { badge(C.tr('Talk mode on: speak after the tone. Press Esc to stop.')); TK.timer = setTimeout(listen, 300); return; }
      badge(C.tr('Working…'));
      try {
        const tk = await C.token(), blob = new Blob(chunks, { type:chunks[0] ? chunks[0].type : 'audio/webm' });
        const r = await fetch(C.API + '/stt', { method:'POST', headers:{ Authorization:'Bearer ' + tk, 'Content-Type':blob.type || 'audio/webm' }, body:blob });
        const j = await r.json().catch(() => ({}));
        const text = String(j.text || '').trim();
        if (!r.ok || text.length < 2) { badge(C.tr('Talk mode on: speak after the tone. Press Esc to stop.')); TK.timer = setTimeout(listen, 300); return; }
        if (/^(stop|stop talk mode|that'?s all|bye)\.?$/i.test(text)) { stopTalk(); return; }
        TK.wantSpeak = true; badge(C.tr('Working…')); C.go(text);
      } catch (_) { TK.timer = setTimeout(listen, 1500); }
    };
    rec.start(); beep(); badge(C.tr('Talk mode on: speak after the tone. Press Esc to stop.'));
  }
  function beep(){ try { const AC = window.AudioContext || window.webkitAudioContext; const a = TK.ctx || new AC(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.05; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.12); } catch (_) {} }
  function startTalk(){
    const C = X.ctx && X.ctx(); if (!C) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) { badge(C.tr('This browser can’t record. Type your question instead.')); setTimeout(() => badge(''), 3000); return; }
    TK.on = true; C.setView('talk'); listen();
  }
  function stopTalk(note){
    TK.on = false; clearTimeout(TK.timer);
    if (TK.rec && TK.rec.state === 'recording') { try { TK.rec.stop(); } catch (_) {} }
    if (TK.stream) { TK.stream.getTracks().forEach(t => t.stop()); TK.stream = null; }
    const C = X.ctx && X.ctx(); badge(note || (C ? C.tr('Talk mode off') : '')); setTimeout(() => { if (!TK.on) badge(''); }, 2500);
  }
  X.hook('done', (ans, err, C) => {
    if (!TK.wantSpeak) return; TK.wantSpeak = false;
    if (!err && ans && ans.content && C.speak) C.speak(ans.content);
    if (TK.on) TK.timer = setTimeout(listen, 600);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && TK.on) stopTalk(); });
  X.addCommand({ lab:'Talk mode: hands free, Atlas listens and answers aloud', group:'Do', run:() => TK.on ? stopTalk() : startTalk() });
  X.addCommand({ lab:'Read my day aloud', group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); TK.wantSpeak = true; C.go('Read me my day: what is due today, my calls and follow ups, and anything that needs me. Short sentences for reading aloud, no tables or links.'); } });

  // ---------------------------------------------------------------- 615 first time tips on each Atlas screen
  const TIPS = { 'x-ocr':'Take each page straight on, in good light. Atlas marks words it can’t read instead of guessing.', 'x-crop':'Wide 16:9 at 1280 pixels fits a YouTube thumbnail.', 'x-leadform':'Paste the whole block, form and script, into your page.',
    'x-dry':'A dry run uses one brain call and changes nothing.', 'x-agent-tpl':'Templates are a start. Edit the job in Atlas, Team after you make one.', 'x-agents':'Flags are problems a second brain found in a report.', 'x-graph':'Hover a dot to see its full name.',
    'x-hooks':'Send {"agent":"Agent name"} in an event to start that agent.', 'x-image':'Short, concrete prompts work best: subject, style, colours.' };
  let lastView = null;
  setInterval(() => {
    const C = X.ctx && X.ctx(); if (!C || !C.S) return;
    const v = C.S.view; if (v === lastView) return; lastView = v;
    if (!v || v === 'talk') return;
    let seen = []; try { seen = JSON.parse(localStorage.getItem('ax-tips-seen') || '[]'); } catch (_) {}
    if (seen.includes(v)) return;
    seen.push(v); try { localStorage.setItem('ax-tips-seen', JSON.stringify(seen.slice(-200))); } catch (_) {}
    const title = (document.querySelector('.as-panel h2, .as-panel h3') || {}).textContent || '';
    const tip = TIPS[v] || C.tr('Press Ctrl K to come back here, or ask Atlas how to use') + ' ' + (title || C.tr('this screen')) + '.';
    const el = document.createElement('div'); el.className = 'sm10-tip'; el.setAttribute('role', 'status');
    el.innerHTML = '<b>' + T(C, 'First time here') + '</b><span>' + C.esc(C.tr(tip)) + '</span><button type="button" class="as-link">' + T(C, 'Got it') + '</button>';
    el.querySelector('button').onclick = () => el.remove(); document.body.appendChild(el); setTimeout(() => el.remove(), 12000);
  }, 800);

  // ---------------------------------------------------------------- clicks
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm10]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = b.dataset.sm10;
    const after = () => { if (C.S.view === 'x-agent-tpl') drawTemplates(C.panel, C); else redraw(); };
    if (k === 'aprop' || k === 'tprop') {
      const key = b.dataset.k, st = AG[key] = AG[key] || {}; st.busy = true; st.err = ''; after();
      call(C, '/agents/make', k === 'tprop' ? { template:b.dataset.t } : { sentence:st.sentence }).then(j => { st.prop = j.agent; }).catch(er => { st.err = er.message; }).finally(() => { st.busy = false; after(); });
    } else if (k === 'acreate') {
      const st = AG[b.dataset.k]; if (!st || !st.prop) return; st.busy = true; st.err = ''; after();
      call(C, '/agents/make', { confirmed:true, agent:st.prop }).then(() => { st.done = true; }).catch(er => { st.err = er.message; }).finally(() => { st.busy = false; after(); });
    } else if (k === 'dry') {
      const id = b.dataset.id, d = V.dry[id] = { busy:true }; drawDry(C.panel, C);
      call(C, '/agents/dry-run', { id }).then(j => { d.plan = j.plan; }).catch(er => { d.err = er.message; }).finally(() => { d.busy = false; if (C.S.view === 'x-dry') drawDry(C.panel, C); });
    } else if (k === 'ocr') {
      const fs = [...(document.getElementById('sm10OF').files || [])].slice(0, 3), o = V.ocr;
      if (!fs.length) { o.err = C.tr('Add a photo or screenshot of the page.'); drawOcr(C.panel, C); return; }
      o.busy = true; o.err = ''; drawOcr(C.panel, C);
      Promise.all(fs.map(f => shrink(f, 1800))).then(images => call(C, '/ocr', { images })).then(j => { o.text = j.text || ''; if (!o.text) o.err = C.tr('No text came back. Try a sharper photo.'); }).catch(er => { o.err = er.message; }).finally(() => { o.busy = false; if (C.S.view === 'x-ocr') drawOcr(C.panel, C); });
    } else if (k === 'ocopy') { try { navigator.clipboard.writeText(V.ocr.text); } catch (_) {} }
    else if (k === 'oask') { C.setView('talk'); setTimeout(() => C.go('Here is text read off a scanned page. Summarise it and list names, dates, amounts and parcel numbers:\n\n' + V.ocr.text.slice(0, 12000)), 0); }
    else if (k === 'fcopy') { const t = document.getElementById('sm10FH'); if (t) { try { navigator.clipboard.writeText(t.value); } catch (_) { t.select(); } } }
    else if (k === 'crop') crop(C);
  });

  // ---------------------------------------------------------------- Ctrl K commands
  function putAsk(text){
    const C = X.ctx && X.ctx(); if (!C) return;
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  [['County data map', 'county data map'], ['Michigan pack', 'michigan pack'], ['Egypt practical pack', 'egypt pack'], ['US business pack', 'us business pack'], ['Property history', 'property history'],
    ['Owner\u2019s other properties', 'owner lookup'], ['Payout platforms for Egypt', 'payout compare'], ['Print price check', 'etsy price check'], ['Shipping inside Egypt', 'shipping compare']]
    .forEach(([lab, word]) => X.addCommand({ lab:'Thinking mode: ' + lab, group:'Do', run:() => putAsk(word + ': ') }));
  [['Make an agent from one sentence', 'make me an agent that '], ['Log a call', 'call: '], ['My calls today', 'my calls today'], ['Save a tax sale date', 'tax sale: '], ['Save a tax deadline', 'tax deadline: '],
    ['Watch a page for changes', 'watch page: https://'], ['Pages Atlas watches', 'which pages are you watching?'], ['Log dispo results', 'dispo: '], ['Dispo results per deal', 'dispo results'],
    ['Save a student win', 'student win: '], ['Student wins', 'student wins'], ['Quiet students', 'which students stopped sending work?'], ['Hardest quiz items', 'which quiz questions are hardest?'],
    ['Note your taste in designs', 'taste: liked '], ['Clean a list of phone numbers', 'format these phone numbers: '], ['Agent priority', 'make  high priority'], ['Daily agent budget', 'agent budget 3000 units a day'],
    ['Instruction versions and scores', 'show my prompt versions'], ['New free models', 'any new free models?']]
    .forEach(([lab, text]) => X.addCommand({ lab, group:'Do', run:() => putAsk(text) }));
})();
