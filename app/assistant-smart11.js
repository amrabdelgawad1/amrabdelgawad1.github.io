// Atlas smartness, round 11, page side (Dec 21 2026, from "Atlas idea bank, part 2").
// QR codes for flyers and cards, made on this device (346); the agent room, where agents show what they are doing right
// now (380); a notification center ranked by urgency, with snooze (382, 611); the strength chart from logged lifts (575);
// Ctrl K commands for the round 11 logs and pages.
// Loaded after assistant-smart10.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'QR code maker':'صانع رمز QR', 'Make QR code':'اصنع رمز QR', 'Agent room':'غرفة الوكلاء', 'Notification center':'مركز التنبيهات', 'Snooze 1 hour':'أجّل ساعة', 'Snooze until tomorrow':'أجّل لبكرة',
      'Mark read':'تمت القراءة', 'Strength chart':'رسم القوة', 'Urgent':'عاجل', 'Soon':'قريبًا', 'Later':'لاحقًا', 'Working now':'يعمل الآن', 'Idle':'متوقف', 'Paused':'موقوف مؤقتًا',
    }, L.AR));
  })();
  (function(){
    if (document.getElementById('sm11-css')) return;
    const st = document.createElement('style'); st.id = 'sm11-css';
    st.textContent = '.sm11-qr svg{max-width:100%;height:auto;background:#fff;border-radius:8px}.sm11-room{display:grid;grid-template-columns:repeat(auto-fill,minmax(16rem,1fr));gap:.6rem}' +
      '.sm11-agent{border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:10px;padding:.6rem .8rem;display:grid;gap:.25rem}.sm11-dot{display:inline-block;width:.6rem;height:.6rem;border-radius:50%;margin-inline-end:.35rem;background:#888}' +
      '.sm11-run .sm11-dot{background:#2fae75;animation:sm11b 1.2s ease-in-out infinite}.sm11-bad .sm11-dot{background:#d9822b}@keyframes sm11b{50%{opacity:.3}}@media (prefers-reduced-motion:reduce){.sm11-run .sm11-dot{animation:none}}' +
      '.sm11-n{border-inline-start:3px solid #888;padding:.4rem .7rem;margin:.4rem 0;display:grid;gap:.2rem}.sm11-u3{border-color:#d9534f}.sm11-u2{border-color:#d9822b}.sm11-u1{border-color:#5b8def}.sm11-chart svg{width:100%;height:auto}.sm11-chart text{fill:currentColor;font-size:11px}';
    document.head.appendChild(st);
  })();

  async function call(C, path){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, { headers:{ Authorization:'Bearer ' + tk } }); } catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || (j.error ? C.tr(String(j.error)) : C.tr('That didn’t work. Try again in a minute.')));
    return j;
  }
  const T = (C, s) => C.esc(C.tr(s));
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r11) { ans.smart = ans.smart || {}; ans.smart.r11 = j.r11; return true; }
    return onEvent0(j, ans, setState);
  };

  // ---------------------------------------------------------------- 346 a small QR code maker (byte mode, error level M, versions 1 to 10)
  const QR = (function(){
    const EC = [null, [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0], [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
    const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 255; };
    function rsDiv(deg){ const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = mul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
    function rsRem(data, div){ const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((d, i) => { r[i] ^= mul(d, f); }); } return r; }
    const dataCap = v => { const e = EC[v]; return e[1] * e[2] + e[3] * e[4]; };
    function encode(text, forceMask){
      const bytes = [...new TextEncoder().encode(String(text))];
      let v = 1; for (; v <= 10; v++) if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dataCap(v) * 8) break;
      if (v > 10) return null;
      const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
      const cap = dataCap(v) * 8; put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
      for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
      const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
      const [ecLen, n1, d1, n2, d2] = EC[v], div = rsDiv(ecLen), blocks = []; let k = 0;
      for (let i = 0; i < n1 + n2; i++) { const len = i < n1 ? d1 : d2, d = data.slice(k, k + len); k += len; blocks.push({ d, e:rsRem(d, div) }); }
      const all = []; for (let i = 0; i < Math.max(d1, d2); i++) blocks.forEach(b => { if (i < b.d.length) all.push(b.d[i]); });
      for (let i = 0; i < ecLen; i++) blocks.forEach(b => all.push(b.e[i]));
      const size = 17 + 4 * v, M = [...Array(size)].map(() => new Array(size).fill(false)), F = [...Array(size)].map(() => new Array(size).fill(false));
      const set = (x, y, dark) => { M[y][x] = !!dark; F[y][x] = true; };
      for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
      const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4); } };
      finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
      const al = ALIGN[v], na = al.length;
      for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
      const format = mask => { const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412, g = i => ((b >>> i) & 1) === 1;
        for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
        for (let i = 0; i < 8; i++) set(size - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, g(i)); set(8, size - 8, true); };
      format(0);
      if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const bit = (b >>> i) & 1, a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bit); set(c, a, bit); } }
      let i = 0;
      for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert; if (!F[y][x] && i < all.length * 8) { M[y][x] = ((all[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
      const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
        (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
      const applyMask = m => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!F[y][x] && MASKS[m](x, y)) M[y][x] = !M[y][x]; };
      const penalty = () => { let p = 0, dark = 0;
        const line = get => { let run = 1, s = 0, str = ''; for (let a = 0; a < size; a++) { const c = get(a); str += c ? '1' : '0'; if (a && c === get(a - 1)) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } s += 40 * ((str.match(/(?=10111010000)/g) || []).length + (str.match(/(?=00001011101)/g) || []).length); return s; };
        for (let y = 0; y < size; y++) { p += line(x => M[y][x]); for (let x = 0; x < size; x++) if (M[y][x]) dark++; }
        for (let x = 0; x < size; x++) p += line(y => M[y][x]);
        for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
        return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10; };
      let best = forceMask != null ? forceMask : 0;
      if (forceMask == null) { let low = Infinity; for (let m = 0; m < 8; m++) { applyMask(m); format(m); const s = penalty(); if (s < low) { low = s; best = m; } applyMask(m); } }
      applyMask(best); format(best);
      return { size, mask:best, version:v, modules:M };
    }
    function svg(q, scale, label){
      const b = 4, n = q.size + b * 2; let d = '';
      for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.modules[y][x]) d += 'M' + (x + b) + ',' + (y + b) + 'h1v1h-1z';
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" width="' + n * scale + '" height="' + n * scale + '" shape-rendering="crispEdges" role="img" aria-label="' + (label || 'QR code') + '"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
    }
    return { encode, svg };
  })();
  const Q = { text:'', svg:'', err:'' };
  function drawQr(panel, C){
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'QR code maker') + '</h3><p class="am-hint">' + T(C, 'For flyers and cards. Made on this device; nothing is sent anywhere. Up to about 200 characters, like a link, a phone number or a short note.') + '</p>' +
      '<div class="sm9-form"><label>' + T(C, 'Link or text') + '<input class="am-in" id="sm11QT" maxlength="210" value="' + C.esc(Q.text) + '" dir="auto"></label><div class="sm9-row"><button type="button" class="as-pill" data-sm11="qr">' + T(C, 'Make QR code') + '</button>' +
      (Q.svg ? '<a class="as-link" download="qr-code.svg" href="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Q.svg) + '">' + T(C, 'Download') + '</a>' : '') + '</div>' + (Q.err ? '<p class="as-err">' + C.esc(Q.err) + '</p>' : '') + (Q.svg ? '<div class="sm11-qr">' + Q.svg + '</div>' : '') + '</div></section>';
  }
  X.addView('x-qr', { title:'QR code maker', draw:drawQr });
  X.addCommand({ lab:'QR code maker for flyers and cards', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-qr'); } });
  window.AtlasQR = QR;

  // ---------------------------------------------------------------- 380 the agent room
  let roomTimer = null; const RM = { list:null, err:'' };
  function drawRoom(panel, C){
    const l = RM.list;
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Agent room') + '</h3><p class="am-hint">' + T(C, 'Your agents and what each is doing right now. It refreshes every few seconds while it is open.') + '</p>' + (RM.err ? '<p class="as-err">' + C.esc(RM.err) + '</p>' : '') +
      (!l ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' : !l.length ? '<p class="as-none">' + T(C, 'No agents yet.') + '</p>' : '<div class="sm11-room">' + l.map(a => { const run = a.status === 'running', bad = a.status === 'paused' || a.status === 'failed' || a.enabled === false;
        return '<div class="sm11-agent' + (run ? ' sm11-run' : bad ? ' sm11-bad' : '') + '"><b><span class="sm11-dot" aria-hidden="true"></span>' + C.esc(a.name) + '</b><span>' + T(C, run ? 'Working now' : a.enabled === false ? 'Off' : a.status === 'paused' ? 'Paused' : a.status === 'failed' ? 'Failed' : 'Idle') + (a.current_task ? ': ' + C.esc(a.current_task) : '') + '</span>' +
          '<small>' + (a.last_run ? T(C, 'Last run') + ' ' + C.esc(String(a.last_run).slice(0, 16).replace('T', ' ')) : '') + (a.next_run ? (a.last_run ? ' · ' : '') + T(C, 'Next') + ' ' + C.esc(String(a.next_run).slice(0, 16).replace('T', ' ')) : '') + '</small></div>'; }).join('') + '</div>') + '</section>';
  }
  async function loadRoom(C){
    try { const r = await C.db().from('assistant_agents').select('id,name,status,enabled,current_task,last_run,next_run').order('sort', { ascending:true }).limit(50); if (r.error) throw r.error; RM.list = r.data || []; RM.err = ''; }
    catch (er) { RM.err = C.tr('The agents could not be read just now.'); RM.list = RM.list || []; }
    if (C.S.view === 'x-room') drawRoom(C.panel, C); else { clearInterval(roomTimer); roomTimer = null; }
  }
  X.addView('x-room', { title:'Agent room', draw:(panel, C) => { drawRoom(panel, C); if (!roomTimer) { loadRoom(C); roomTimer = setInterval(() => loadRoom(C), 5000); } } });
  X.addCommand({ lab:'Agent room: what each agent is doing right now', group:'Go', run:() => { const C = X.ctx(); if (C) { RM.list = null; C.setView('x-room'); } } });

  // ---------------------------------------------------------------- 382 and 611 notification center: ranked by urgency, with snooze
  const URG = [[3, /\b(needs you|today|overdue|paused|failed|new sign-?in|stopped|due now|tomorrow:|today:)\b/i], [2, /\b(stuck|price drop|tomorrow|in 7 days|deadline|quiet|changed|spending higher)\b/i], [1, /./]];
  const urgency = n => (URG.find(([, re]) => re.test((n.title || '') + ' ' + (n.body || ''))) || [1])[0];
  const snoozed = () => { try { return JSON.parse(localStorage.getItem('ax-snooze') || '{}'); } catch (_) { return {}; } };
  const NC = { list:null, err:'' };
  function drawNotes(panel, C){
    const sz = snoozed(), now = Date.now();
    const l = (NC.list || []).filter(n => !(sz[n.id] > now)).map(n => ({ ...n, u:urgency(n) })).sort((a, b) => b.u - a.u || String(b.created_at).localeCompare(String(a.created_at)));
    const hidden = (NC.list || []).length - l.length;
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Notification center') + '</h3><p class="am-hint">' + T(C, 'Unread notifications, most urgent first. Snooze hides one on this device until the time you pick.') + (hidden ? ' ' + hidden + ' ' + T(C, 'snoozed') + '.' : '') + '</p>' + (NC.err ? '<p class="as-err">' + C.esc(NC.err) + '</p>' : '') +
      (!NC.list ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' : !l.length ? '<p class="as-none">' + T(C, 'Nothing waiting.') + '</p>' : l.map(n => '<div class="sm11-n sm11-u' + n.u + '"><b dir="auto">' + C.esc(n.title || '') + '</b>' + (n.body ? '<span dir="auto">' + C.esc(String(n.body).slice(0, 400)) + '</span>' : '') +
        '<small>' + T(C, n.u === 3 ? 'Urgent' : n.u === 2 ? 'Soon' : 'Later') + ' · ' + C.esc(String(n.created_at).slice(0, 16).replace('T', ' ')) + '</small><div class="sm9-row"><button type="button" class="as-link" data-sm11="nread" data-id="' + C.esc(n.id) + '">' + T(C, 'Mark read') + '</button><button type="button" class="as-link" data-sm11="nsnz" data-h="1" data-id="' + C.esc(n.id) + '">' + T(C, 'Snooze 1 hour') + '</button><button type="button" class="as-link" data-sm11="nsnz" data-h="24" data-id="' + C.esc(n.id) + '">' + T(C, 'Snooze until tomorrow') + '</button></div></div>').join('')) + '</section>';
  }
  async function loadNotes(C){
    try { const r = await C.db().from('notifications').select('id,kind,title,body,link,created_at').is('read_at', null).order('created_at', { ascending:false }).limit(80); if (r.error) throw r.error; NC.list = r.data || []; NC.err = ''; }
    catch (_) { NC.list = NC.list || []; NC.err = C.tr('Notifications could not be read just now.'); }
    if (C.S.view === 'x-notes') drawNotes(C.panel, C);
  }
  X.addView('x-notes', { title:'Notification center', draw:(panel, C) => { drawNotes(panel, C); if (!NC.list) loadNotes(C); } });
  X.addCommand({ lab:'Notification center: most urgent first, with snooze', group:'Go', run:() => { const C = X.ctx(); if (C) { NC.list = null; C.setView('x-notes'); } } });

  // ---------------------------------------------------------------- 575 strength chart
  const SC = { data:null, err:'' };
  function drawStrength(panel, C){
    if (!SC.data) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; call(C, '/lifts').then(j => { SC.data = j.lifts || []; }).catch(er => { SC.data = []; SC.err = er.message; }).finally(() => { if (C.S.view === 'x-strength') drawStrength(C.panel, C); }); return; }
    const l = SC.data, months = [...new Set(l.flatMap(x => x.months.map(m => m.m)))].sort(), max = Math.max(1, ...l.flatMap(x => x.months.map(m => m.v)));
    const W = 640, H = 260, P = 34, xs = i => P + (months.length > 1 ? i * (W - 2 * P) / (months.length - 1) : (W - 2 * P) / 2), ys = v => H - P - v / max * (H - 2 * P), COL = ['#5b8def', '#2fae75', '#d9822b', '#b35bd6', '#d9534f', '#3bb3c3'];
    panel.innerHTML = '<section class="as-grp sm11-chart"><h3>' + T(C, 'Strength chart') + '</h3><p class="am-hint">' + T(C, 'Best estimated one rep max per month, from the lifts you log (for example "lift: bench 60 kg x 8").') + '</p>' + (SC.err ? '<p class="as-err">' + C.esc(SC.err) + '</p>' : '') +
      (!l.length ? '<p class="as-none">' + T(C, 'No lifts logged yet.') + '</p>' : '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + T(C, 'Strength chart') + '">' + months.map((m, i) => '<text x="' + xs(i) + '" y="' + (H - 10) + '" text-anchor="middle">' + m + '</text>').join('') +
        l.map((x, k) => { const pts = x.months.map(m => xs(months.indexOf(m.m)) + ',' + ys(m.v)).join(' '); return '<polyline fill="none" stroke="' + COL[k % COL.length] + '" stroke-width="2.5" points="' + pts + '"></polyline>' + x.months.map(m => '<circle cx="' + xs(months.indexOf(m.m)) + '" cy="' + ys(m.v) + '" r="3.5" fill="' + COL[k % COL.length] + '"><title>' + C.esc(x.lift + ' ' + m.m + ': ' + m.v + ' kg') + '</title></circle>').join(''); }).join('') + '</svg>' +
        '<p class="sm9-key">' + l.map((x, k) => '<span><i style="background:' + COL[k % COL.length] + '"></i>' + C.esc(x.lift) + ' ' + x.months[x.months.length - 1].v + ' kg</span>').join('') + '</p>') + '</section>';
  }
  X.addView('x-strength', { title:'Strength chart', draw:drawStrength });
  X.addCommand({ lab:'Strength chart from logged lifts', group:'Go', run:() => { const C = X.ctx(); if (C) { SC.data = null; SC.err = ''; C.setView('x-strength'); } } });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm11]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = b.dataset.sm11;
    if (k === 'qr') { Q.text = (document.getElementById('sm11QT').value || '').trim(); Q.err = ''; Q.svg = ''; if (!Q.text) Q.err = C.tr('Type a link or some text first.'); else { const q = QR.encode(Q.text); if (!q) Q.err = C.tr('That is too long for a QR code here. Keep it under about 200 characters.'); else Q.svg = QR.svg(q, 6, C.tr('QR code')); } drawQr(C.panel, C); }
    else if (k === 'nread') { const id = b.dataset.id; NC.list = (NC.list || []).filter(n => String(n.id) !== id); drawNotes(C.panel, C); C.db().from('notifications').update({ read_at:new Date().toISOString() }).eq('id', id).then(() => {}, () => {}); }
    else if (k === 'nsnz') { const sz = snoozed(), now = Date.now(); for (const [kk, v] of Object.entries(sz)) if (v < now) delete sz[kk]; sz[b.dataset.id] = now + (+b.dataset.h || 1) * 3600e3; try { localStorage.setItem('ax-snooze', JSON.stringify(sz)); } catch (_) {} drawNotes(C.panel, C); }
  });

  function putAsk(text){
    const C = X.ctx && X.ctx(); if (!C) return;
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  [['Log a lift', 'lift: '], ['My strength', 'my strength'], ['Project page for a deal or course', 'project page for '], ['Monthly voice check', 'monthly voice check']]
    .forEach(([lab, text]) => X.addCommand({ lab, group:'Do', run:() => putAsk(text) }));
})();
