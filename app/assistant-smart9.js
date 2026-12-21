// Atlas smartness, round 9, page side (Dec 21 2026, from "Atlas idea bank, part 2").
// A Log it button for quick logs (565); Edit an answer in place, where the edit also teaches Atlas his voice (600, 280);
// counting copies and edits of answers (653); Download an answer as PDF, Word, Markdown or text, and an image converter
// (347, 357); a course certificate maker (526); free pictures (344); the agent scorecard (378); a knowledge graph (269);
// incoming webhooks (353); his last answers readable offline (424); Ctrl K commands for the round 9 modes and logs.
// Loaded after assistant-smart8.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Log it':'سجّله', 'Logged':'تم التسجيل', 'Edit answer':'عدّل الإجابة', 'Save edit':'احفظ التعديل', 'Cancel':'إلغاء', 'Download':'تنزيل', 'Word file':'ملف Word', 'Markdown':'Markdown', 'Text':'نص',
      'Image converter':'محوّل الصور', 'Certificate maker':'صانع الشهادات', 'Make a picture':'اصنع صورة', 'Agent scorecard':'بطاقة أداء الوكلاء', 'Knowledge graph':'خريطة المعرفة', 'Webhooks':'الويب هوك',
      'Last answers (offline)':'آخر الإجابات (بدون إنترنت)', 'Your edit is saved, and Atlas will learn from it.':'تم حفظ تعديلك، وسيتعلم أطلس منه.',
    }, L.AR));
  })();
  (function(){
    if (document.getElementById('sm9-css')) return;
    const st = document.createElement('style'); st.id = 'sm9-css';
    st.textContent = '.sm9-row{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center;margin:.4rem 0}.sm9-edit{width:100%;min-height:9rem;font:inherit}.sm9-dl summary{cursor:pointer;font-size:.8rem;opacity:.75}' +
      '.sm9-form{display:grid;gap:.5rem;max-width:34rem}.sm9-form label{display:grid;gap:.2rem}.sm9-out img,.sm9-out canvas{max-width:100%;height:auto;border-radius:8px}.sm9-graph svg{width:100%;height:auto}.sm9-graph text{fill:currentColor;font-size:11px}' +
      '.sm9-n-person{fill:#5b8def}.sm9-n-deal{fill:#2fae75}.sm9-n-course{fill:#d9822b}.sm9-n-goal{fill:#b35bd6}.sm9-e{stroke:currentColor;opacity:.25}.sm9-key span{display:inline-flex;align-items:center;gap:.25rem;margin-inline-end:.8rem;font-size:.8rem}.sm9-key i{width:.7rem;height:.7rem;border-radius:50%;display:inline-block}';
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

  // ---------------------------------------------------------------- events, Log it, Edit, Download
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r9) { ans.smart = ans.smart || {}; ans.smart.r9 = j.r9; return true; }
    return onEvent0(j, ans, setState);
  };
  const ST = { log:{}, edit:null, err:{} };
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant' || m.live || !m.content) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    let h = '';
    const lg = m.smart && m.smart.r9 && m.smart.r9.log;
    if (lg) { const s = ST.log[i]; h += '<div class="sm9-row">' + (s && s.done ? '<span class="sm5-line">' + C.esc(s.said || C.tr('Logged')) + '</span>' : '<button type="button" class="as-pill" data-sm9="log" data-i="' + i + '"' + (s && s.busy ? ' disabled' : '') + '>' + T(C, 'Log it') + '</button>' + (s && s.err ? '<span class="as-err">' + C.esc(s.err) + '</span>' : '')) + '</div>'; }
    if (ST.edit === i) {
      h += '<div class="sm9-row"><textarea class="sm9-edit am-in" id="sm9Edit" aria-label="' + T(C, 'Edit answer') + '" dir="auto">' + C.esc(m.content) + '</textarea></div><div class="sm9-row"><button type="button" class="as-pill" data-sm9="esave" data-i="' + i + '">' + T(C, 'Save edit') + '</button><button type="button" class="as-link" data-sm9="ecancel">' + T(C, 'Cancel') + '</button>' + (ST.err[i] ? '<span class="as-err">' + C.esc(ST.err[i]) + '</span>' : '') + '</div>';
    } else {
      h += '<details class="sm9-dl"><summary>' + T(C, 'Edit or download') + '</summary><div class="sm9-row"><button type="button" class="as-link" data-sm9="edit" data-i="' + i + '">' + T(C, 'Edit answer') + '</button>' +
        [['pdf', 'PDF'], ['doc', 'Word file'], ['md', 'Markdown'], ['txt', 'Text']].map(([k, l]) => '<button type="button" class="as-link" data-sm9="dl" data-f="' + k + '" data-i="' + i + '">' + T(C, l) + '</button>').join('') + '</div></details>';
    }
    // 424: the last answers stay readable when the internet drops
    saveOffline(C);
    return h;
  });
  const OKEY = 'as-offline';
  let offT = 0;
  function saveOffline(C){
    clearTimeout(offT);
    offT = setTimeout(() => { try { const list = (C.S.msgs || []).filter(x => !x.live && x.content).slice(-30).map(x => ({ role:x.role, content:String(x.content).slice(0, 8000) })); if (list.length) localStorage.setItem(OKEY, JSON.stringify({ at:new Date().toISOString(), list })); } catch (_) {} }, 800);
  }
  const fname = (m, ext) => 'atlas-answer-' + new Date().toISOString().slice(0, 10) + '.' + ext;
  function download(name, text, type){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  function asHtml(C, m){ return '<!doctype html><html><head><meta charset="utf-8"><title>Atlas answer</title><style>body{font:15px/1.6 Arial,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#111}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}p,li{unicode-bidi:plaintext}</style></head><body>' + C.md(m.content) + '</body></html>'; }
  const plain = t => String(t || '').replace(/```[a-z]*\n?/g, '').replace(/[*_#>`]/g, '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)');

  document.addEventListener('click', e => {
    // 653: copies of an answer are counted
    const cp = e.target.closest('[data-copy], [data-sm4="copy"]');
    if (cp && cp.closest('.as-msgs')) { const C = X.ctx && X.ctx(); if (C) call(C, '/draft-use', { kind:'copy' }).catch(() => {}); }
    const b = e.target.closest('[data-sm9]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = b.dataset.sm9, i = +b.dataset.i, m = C.S.msgs[i];
    if (k === 'log' && m) {
      ST.log[i] = { busy:true }; C.drawMsgs();
      call(C, '/quick-log', { text:prevAsk(i), confirmed:true }).then(j => { ST.log[i] = j.ok ? { done:true, said:j.said } : { err:j.said }; }).catch(er => { ST.log[i] = { err:er.message }; }).finally(() => C.drawMsgs());
    } else if (k === 'edit') { ST.edit = i; ST.err[i] = ''; C.drawMsgs(); setTimeout(() => { const t = document.getElementById('sm9Edit'); if (t) t.focus(); }, 0); }
    else if (k === 'ecancel') { ST.edit = null; C.drawMsgs(); }
    else if (k === 'esave' && m) {
      const t = document.getElementById('sm9Edit'), v = t ? t.value.trim() : '';
      if (!v || v === m.content) { ST.edit = null; C.drawMsgs(); return; }
      m.content = v; ST.edit = null; C.drawMsgs();
      if (m.id && C.db) Promise.resolve(C.safe(C.db().from('assistant_messages').update({ content:v }).eq('id', m.id))).catch(() => {});
      call(C, '/edit-example', { q:prevAsk(i), a:v }).then(() => { if (window.AtlasToast) window.AtlasToast(C.tr('Your edit is saved, and Atlas will learn from it.')); }).catch(() => {});
    } else if (k === 'dl' && m) {
      const f = b.dataset.f;
      if (f === 'md') download(fname(m, 'md'), m.content, 'text/markdown');
      else if (f === 'txt') download(fname(m, 'txt'), plain(m.content), 'text/plain');
      else if (f === 'doc') download(fname(m, 'doc'), asHtml(C, m), 'application/msword');
      else if (f === 'pdf') { const w = window.open('', '_blank'); if (w) { w.document.write(asHtml(C, m).replace('</body>', '<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body>')); w.document.close(); } }
    }
  });

  // ---------------------------------------------------------------- 357 image converter and 526 certificate maker
  function drawConvert(panel, C){
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Image converter') + '</h3><p class="am-hint">' + T(C, 'Change a picture to PNG, JPG or WebP and resize it. It stays on your device.') + '</p>' +
      '<div class="sm9-form"><label>' + T(C, 'Picture') + '<input type="file" accept="image/*" id="sm9Img"></label><label>' + T(C, 'Format') + '<select id="sm9Fmt" class="am-in"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label>' +
      '<label>' + T(C, 'Width in pixels (blank keeps it)') + '<input type="number" id="sm9W" class="am-in" min="16" max="8000"></label><button type="button" class="as-pill" data-sm9="conv">' + T(C, 'Convert and download') + '</button></div><div class="sm9-out" id="sm9Out"></div></section>';
  }
  function convert(C){
    const f = document.getElementById('sm9Img').files[0]; if (!f) return;
    const type = document.getElementById('sm9Fmt').value, w0 = +document.getElementById('sm9W').value, img = new Image();
    img.onload = () => { const w = w0 > 0 ? w0 : img.naturalWidth, h = Math.round(img.naturalHeight * w / img.naturalWidth), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } g.drawImage(img, 0, 0, w, h);
      cv.toBlob(bl => { if (!bl) return; const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = f.name.replace(/\.[^.]+$/, '') + '.' + (type.split('/')[1] === 'jpeg' ? 'jpg' : type.split('/')[1]); a.click(); document.getElementById('sm9Out').textContent = C.tr('Done') + ': ' + w + ' x ' + h; }, type, 0.9); };
    img.src = URL.createObjectURL(f);
  }
  X.addView('x-convert', { title:'Image converter', draw:drawConvert });
  X.addCommand({ lab:'Image converter: PNG, JPG, WebP and resize', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-convert'); } });

  function drawCert(panel, C){
    const today = new Date().toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Certificate maker') + '</h3><div class="sm9-form">' +
      '<label>' + T(C, 'Student name') + '<input class="am-in" id="sm9CName" maxlength="60" dir="auto"></label><label>' + T(C, 'Course') + '<input class="am-in" id="sm9CCourse" maxlength="80" value="Acquisitions Playbook"></label>' +
      '<label>' + T(C, 'Date') + '<input class="am-in" id="sm9CDate" maxlength="40" value="' + C.esc(today) + '"></label><label>' + T(C, 'Signed by') + '<input class="am-in" id="sm9CSign" maxlength="60"></label>' +
      '<button type="button" class="as-pill" data-sm9="cert">' + T(C, 'Make the certificate') + '</button></div><div class="sm9-out" id="sm9COut"></div></section>';
  }
  function makeCert(C){
    const v = id => (document.getElementById(id).value || '').trim(), name = v('sm9CName'); if (!name) return;
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1130; const g = cv.getContext('2d');
    g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, 1600, 1130); g.strokeStyle = '#1f3a5f'; g.lineWidth = 14; g.strokeRect(40, 40, 1520, 1050); g.lineWidth = 3; g.strokeStyle = '#c9a44c'; g.strokeRect(70, 70, 1460, 990);
    g.textAlign = 'center'; g.fillStyle = '#1f3a5f'; g.font = 'bold 72px Georgia, serif'; g.fillText('Certificate of Completion', 800, 260);
    g.font = '32px Georgia, serif'; g.fillStyle = '#333'; g.fillText('This certifies that', 800, 380);
    g.font = 'bold 86px Georgia, serif'; g.fillStyle = '#111'; g.fillText(name.slice(0, 40), 800, 500);
    g.font = '32px Georgia, serif'; g.fillStyle = '#333'; g.fillText('has completed the course', 800, 600);
    g.font = 'bold 54px Georgia, serif'; g.fillStyle = '#1f3a5f'; g.fillText(v('sm9CCourse').slice(0, 50), 800, 690);
    g.font = '28px Georgia, serif'; g.fillStyle = '#333'; g.fillText(v('sm9CDate'), 420, 900); g.fillText(v('sm9CSign'), 1180, 900);
    g.strokeStyle = '#999'; g.lineWidth = 2; g.beginPath(); g.moveTo(260, 860); g.lineTo(580, 860); g.moveTo(1020, 860); g.lineTo(1340, 860); g.stroke();
    g.font = '22px Georgia, serif'; g.fillStyle = '#777'; g.fillText('Date', 420, 945); g.fillText('Signed', 1180, 945);
    const out = document.getElementById('sm9COut'); out.innerHTML = ''; const img = new Image(); img.src = cv.toDataURL('image/png'); img.alt = C.tr('Certificate'); out.appendChild(img);
    const a = document.createElement('a'); a.href = img.src; a.download = 'certificate-' + name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() + '.png'; a.textContent = C.tr('Download'); a.className = 'as-pill'; out.appendChild(a);
  }
  X.addView('x-cert', { title:'Certificate maker', draw:drawCert });
  X.addCommand({ lab:'Certificate maker for a student', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-cert'); } });

  // ---------------------------------------------------------------- 344 pictures
  const IM = { busy:false, src:'', err:'', prompt:'' };
  function drawImage(panel, C){
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Make a picture') + '</h3><p class="am-hint">' + T(C, 'Made by a free model on Cloudflare. It uses some of today’s free units.') + '</p><div class="sm9-form">' +
      '<label>' + T(C, 'Describe the picture') + '<textarea class="am-in" id="sm9IP" rows="3" maxlength="600">' + C.esc(IM.prompt) + '</textarea></label><button type="button" class="as-pill" data-sm9="img"' + (IM.busy ? ' disabled' : '') + '>' + T(C, IM.busy ? 'Making…' : 'Make it') + '</button></div>' +
      (IM.err ? '<p class="as-err">' + C.esc(IM.err) + '</p>' : '') + (IM.src ? '<div class="sm9-out"><img alt="' + T(C, 'Picture Atlas made') + '" src="' + IM.src + '"><div class="sm9-row"><a class="as-pill" download="atlas-picture.jpg" href="' + IM.src + '">' + T(C, 'Download') + '</a></div></div>' : '') + '</section>';
  }
  X.addView('x-image', { title:'Make a picture', draw:drawImage });
  X.addCommand({ lab:'Make a picture (thumbnail or post image)', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-image'); } });

  // ---------------------------------------------------------------- 378 agent scorecard, 269 graph, 353 webhooks
  const V = { agents:null, graph:null, hooks:null, err:'' };
  function loader(C, key, path, view, draw){ V.err = ''; call(C, path).then(j => { V[key] = j; }).catch(er => { V[key] = {}; V.err = er.message; }).finally(() => { if (C.S.view === view) draw(C.panel, C); }); }
  function drawAgents(panel, C){
    if (!V.agents) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; loader(C, 'agents', '/agents-score', 'x-agents', drawAgents); return; }
    const l = V.agents.agents || [];
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Agent scorecard') + '</h3><p class="am-hint">' + T(C, 'Last 30 days. Reviewer flags are problems a second brain found in reports. An agent pauses after 2 failed runs in a row.') + '</p>' + (V.err ? '<p class="as-err">' + C.esc(V.err) + '</p>' : '') +
      (l.length ? '<table class="sm5-tbl"><tr><th>' + T(C, 'Agent') + '</th><th>' + T(C, 'Runs') + '</th><th>' + T(C, 'Reports') + '</th><th>' + T(C, 'Needs you') + '</th><th>' + T(C, 'Flags') + '</th><th>' + T(C, 'Status') + '</th></tr>' +
        l.map(a => '<tr><td>' + C.esc(a.name) + '</td><td>' + a.runs + '</td><td>' + a.reports + '</td><td>' + a.needs + '</td><td>' + a.flags + '</td><td' + (a.status === 'paused' || a.status === 'failed' ? ' class="sm5-late"' : '') + '>' + C.esc(C.tr(a.enabled === false ? 'off' : a.status || 'idle')) + (a.why ? '<br><small>' + C.esc(a.why) + '</small>' : '') + '</td></tr>').join('') + '</table>' : '<p class="as-none">' + T(C, 'No agents yet.') + '</p>') + '</section>';
  }
  X.addView('x-agents', { title:'Agent scorecard', draw:drawAgents });
  X.addCommand({ lab:'Agent scorecard: runs, reports and problems', group:'Go', run:() => { const C = X.ctx(); if (C) { V.agents = null; C.setView('x-agents'); } } });
  function drawGraph(panel, C){
    if (!V.graph) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; loader(C, 'graph', '/graph', 'x-graph', drawGraph); return; }
    const n = V.graph.nodes || [], ed = V.graph.edges || [];
    if (!n.length) { panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Knowledge graph') + '</h3><p class="as-none">' + T(C, 'Nothing to draw yet.') + '</p></section>'; return; }
    const W = 760, H = 560, cx = W / 2, cy = H / 2, R = Math.min(cx, cy) - 70, pos = {};
    n.forEach((x, k) => { const a = k / n.length * 2 * Math.PI - Math.PI / 2; pos[x.id] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    const deg = {}; ed.forEach(e => { deg[e.a] = (deg[e.a] || 0) + e.w; deg[e.b] = (deg[e.b] || 0) + e.w; });
    panel.innerHTML = '<section class="as-grp sm9-graph"><h3>' + T(C, 'Knowledge graph') + '</h3><p class="am-hint">' + T(C, 'People, deals, courses and goals from what Atlas knows. A line means they come up together in your saved memories.') + '</p>' +
      '<p class="sm9-key">' + [['person', 'People'], ['deal', 'Deals'], ['course', 'Courses'], ['goal', 'Goals']].map(([k, l]) => '<span><i class="sm9-n-' + k + '" style="background:currentColor"></i>' + T(C, l) + '</span>').join('') + '</p>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + T(C, 'Knowledge graph') + '">' + ed.map(e => pos[e.a] && pos[e.b] ? '<line class="sm9-e" x1="' + pos[e.a][0] + '" y1="' + pos[e.a][1] + '" x2="' + pos[e.b][0] + '" y2="' + pos[e.b][1] + '" stroke-width="' + Math.min(6, e.w) + '"></line>' : '').join('') +
      n.map(x => { const [px, py] = pos[x.id], r = 6 + Math.min(10, deg[x.id] || 0), right = px >= cx; return '<circle class="sm9-n-' + C.esc(x.type) + '" cx="' + px + '" cy="' + py + '" r="' + r + '"><title>' + C.esc(x.label) + '</title></circle><text x="' + (px + (right ? r + 4 : -r - 4)) + '" y="' + (py + 4) + '" text-anchor="' + (right ? 'start' : 'end') + '">' + C.esc(x.label) + '</text>'; }).join('') + '</svg></section>';
  }
  X.addView('x-graph', { title:'Knowledge graph', draw:drawGraph });
  X.addCommand({ lab:'Knowledge graph: people, deals, courses and goals', group:'Go', run:() => { const C = X.ctx(); if (C) { V.graph = null; C.setView('x-graph'); } } });
  function drawHooks(panel, C){
    if (!V.hooks) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; loader(C, 'hooks', '/hook-setup', 'x-hooks', drawHooks); return; }
    const h = V.hooks;
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Webhooks') + '</h3><p class="am-hint">' + T(C, 'Forms and apps can send events to this address. Each event rings your bell in the portal. Keep the address private; make a new one if it leaks.') + '</p>' + (V.err ? '<p class="as-err">' + C.esc(V.err) + '</p>' : '') +
      (h.url ? '<p class="am-code" translate="no">' + C.esc(h.url) + '</p><div class="sm9-row"><button type="button" class="as-pill" data-sm9="hcopy">' + T(C, 'Copy') + '</button><button type="button" class="as-link" data-sm9="hnew">' + T(C, 'Make a new address') + '</button></div>' : '') +
      ((h.log || []).length ? '<h3>' + T(C, 'Last events') + '</h3><ul class="am-steps">' + h.log.map(x => '<li>' + C.esc(String(x.at).slice(0, 16).replace('T', ' ')) + ' ' + C.esc(x.title) + '</li>').join('') + '</ul>' : '') + '</section>';
  }
  X.addView('x-hooks', { title:'Webhooks', draw:drawHooks });
  X.addCommand({ lab:'Webhooks: let forms and apps send Atlas events', group:'Go', run:() => { const C = X.ctx(); if (C) { V.hooks = null; C.setView('x-hooks'); } } });

  // ---------------------------------------------------------------- 424 offline
  function drawOffline(panel, C){
    let o = null; try { o = JSON.parse(localStorage.getItem(OKEY) || 'null'); } catch (_) {}
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Last answers (offline)') + '</h3>' + (navigator.onLine === false ? '<p class="am-hint">' + T(C, 'You are offline. These are the last answers saved on this device.') + '</p>' : '') +
      (o && o.list && o.list.length ? '<p class="am-hint">' + T(C, 'Saved') + ' ' + C.esc(String(o.at).slice(0, 16).replace('T', ' ')) + '</p>' + o.list.map(x => '<div class="as-grp"><b>' + T(C, x.role === 'user' ? 'You' : 'Atlas') + '</b><div dir="auto">' + C.md(x.content) + '</div></div>').join('') : '<p class="as-none">' + T(C, 'Nothing saved yet.') + '</p>') + '</section>';
  }
  X.addView('x-offline', { title:'Last answers (offline)', draw:drawOffline });
  X.addCommand({ lab:'Last answers saved for offline', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-offline'); } });
  window.addEventListener('offline', () => { const C = X.ctx && X.ctx(); if (C && C.S && C.S.view === 'talk' && !C.S.busy) C.setView('x-offline'); });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm9]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = b.dataset.sm9;
    if (k === 'conv') convert(C);
    else if (k === 'cert') makeCert(C);
    else if (k === 'img') { const p = (document.getElementById('sm9IP').value || '').trim(); if (p.length < 3) return; IM.prompt = p; IM.busy = true; IM.err = ''; drawImage(C.panel, C); call(C, '/image', { prompt:p }).then(j => { IM.src = j.image || ''; if (!IM.src) IM.err = C.tr('No picture came back. Try again.'); }).catch(er => { IM.err = er.message; }).finally(() => { IM.busy = false; if (C.S.view === 'x-image') drawImage(C.panel, C); }); }
    else if (k === 'hcopy' && V.hooks && V.hooks.url) { try { navigator.clipboard.writeText(V.hooks.url); } catch (_) {} }
    else if (k === 'hnew') call(C, '/hook-new', {}).then(j => { V.hooks = { ...(V.hooks || {}), url:j.url }; }).catch(er => { V.err = er.message; }).finally(() => { if (C.S.view === 'x-hooks') drawHooks(C.panel, C); });
  });

  // ---------------------------------------------------------------- Ctrl K commands
  function putAsk(text){
    const C = X.ctx && X.ctx(); if (!C) return;
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  [['Mock interview', 'mock interview'], ['Arabic tutor', 'arabic tutor'], ['Course refresh from recordings', 'course refresh'], ['Course gap finder', 'gap finder']]
    .forEach(([lab, word]) => X.addCommand({ lab:'Thinking mode: ' + lab, group:'Do', run:() => putAsk(word + ': ') }));
  [['Log dials', 'log 40 dials 5 convos 1 appt'], ['Log spending', 'spent 200 EGP on '], ['Log the gym', 'gym 45 min'], ['Search my whole portal', 'find everywhere: '], ['Student progress and who is stuck', 'which students are stuck?'],
    ['FSBO freshness and price drops', 'how fresh are my FSBO listings?'], ['Log an Upwork headline test', 'headline test: '], ['Log a caller\'s day', 'caller: '], ['Caller scorecard', 'caller scorecard'],
    ['Log how long a task took', 'took: '], ['My time estimates', 'how accurate are my estimates?'], ['Best time to post', 'when should I post?'], ['Most useful helpers', 'which helpers are most useful?'],
    ['Course sales by month', 'how much did my courses make?'], ['Learn my email tone', 'learn my email tone'], ['How often I use answers as is', 'how often do I use answers as is?'], ['What changed in my portal', 'what changed in my portal this week?']]
    .forEach(([lab, text]) => X.addCommand({ lab, group:'Do', run:() => putAsk(text) }));
})();
