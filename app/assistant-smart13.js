// Atlas, checklist round 1, page side (Dec 22 2026, open Atlas items in the "Website, Portal and Atlas feature checklist").
// Under each answer: follow up questions as buttons (173), a note when a backup brain answered, an answer check score with a
// confidence label (172), "Why this answer?" (brain, sources, checks, memories), turn the answer into a checklist, a chart from a
// table in the answer (180), a star for the favorite answers wall (197) and a Compare pick for comparing two answers.
// Views from Ctrl K: Atlas health (key health 205, the morning self-test, the permission list 208), favorite answers, clear old
// chats (207), memory export and import, export all Atlas data (206), PIN lock (200), comfort settings (big text 194, high
// contrast, keyboard only mode 195), and export this chat as PDF (198). A home card shows the one thing to do today.
// Loaded after assistant-smart12.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Why this answer?':'ليه الإجابة دي؟', 'Checklist':'قائمة مهام', 'Chart':'رسم بياني', 'Compare':'قارن', 'Star':'نجمة', 'Starred':'متنجمة', 'Answer check':'فحص الإجابة',
      'High confidence':'ثقة عالية', 'Medium confidence':'ثقة متوسطة', 'Low confidence':'ثقة منخفضة', 'Ask next':'اسأل بعدها', 'Atlas health':'صحة أطلس', 'Favorite answers':'الإجابات المفضلة',
      'Clear old chats':'امسح المحادثات القديمة', 'Memory export and import':'تصدير واستيراد الذاكرة', 'Export all my Atlas data':'صدّر كل بيانات أطلس', 'PIN lock':'قفل برقم سري',
      'Comfort settings':'إعدادات الراحة', 'Big text':'خط كبير', 'High contrast':'تباين عالي', 'Keyboard only':'لوحة المفاتيح فقط', 'One thing today':'أهم حاجة النهارده',
      'Compare these two answers':'قارن الإجابتين دول', 'Copy checklist':'انسخ القائمة', 'Unlock':'افتح', 'Enter your PIN':'اكتب الرقم السري', 'Atlas is locked':'أطلس مقفول',
    }, L.AR));
  })();
  (function(){
    if (document.getElementById('sm13-css')) return;
    const st = document.createElement('style'); st.id = 'sm13-css';
    st.textContent = '.sm13-acts{display:flex;flex-wrap:wrap;gap:.35rem;margin:.35rem 0 0;align-items:center}.sm13-b{font:inherit;font-size:.76rem;padding:.22rem .6rem;border-radius:999px;border:1px solid color-mix(in srgb,currentColor 30%,transparent);background:transparent;color:inherit;cursor:pointer;opacity:.85}' +
      '.sm13-b:hover,.sm13-b.is-on{opacity:1;border-color:currentColor}.sm13-b.is-on{background:color-mix(in srgb,currentColor 12%,transparent)}.sm13-next{display:flex;flex-wrap:wrap;gap:.35rem;margin:.4rem 0 0}' +
      '.sm13-next button{font:inherit;font-size:.82rem;padding:.3rem .7rem;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 25%,transparent);background:color-mix(in srgb,currentColor 5%,transparent);color:inherit;cursor:pointer;text-align:start}' +
      '.sm13-score{font-size:.76rem;padding:.15rem .55rem;border-radius:999px;border:1px solid currentColor}.sm13-hi{color:#0e9f6e}.sm13-md{color:#b45309}.sm13-lo{color:#dc2626}' +
      '.sm13-card{border:1px solid color-mix(in srgb,currentColor 18%,transparent);border-radius:10px;padding:.6rem .8rem;margin:.45rem 0;font-size:.88rem}.sm13-card h4{margin:0 0 .35rem;font-size:.92rem}.sm13-card ul{margin:.2rem 0;padding-inline-start:1.1rem}' +
      '.sm13-cl li{list-style:none;margin:.2rem 0}.sm13-cl label{display:flex;gap:.5rem;align-items:flex-start}.sm13-cl input{margin-top:.25rem}.sm13-done{text-decoration:line-through;opacity:.6}' +
      '.sm13-out{font-size:.78rem;opacity:.8;margin:.3rem 0 0}.sm13-cmpbar{position:fixed;inset-inline:0;bottom:5.5rem;margin:auto;max-width:26rem;z-index:2147482000;display:flex;gap:.5rem;justify-content:center;align-items:center;background:var(--panel2,#1b1f27);color:var(--ink,#fff);border:1px solid var(--line2,#555);border-radius:12px;padding:.5rem .8rem;box-shadow:0 8px 30px rgba(0,0,0,.3)}' +
      '.sm13-tbl{width:100%;border-collapse:collapse;font-size:.85rem}.sm13-tbl th,.sm13-tbl td{padding:.3rem .4rem;text-align:start;border-bottom:1px solid color-mix(in srgb,currentColor 14%,transparent);vertical-align:top}' +
      '.sm13-ok{color:#0e9f6e}.sm13-bad{color:#dc2626}.sm13-row{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin:.45rem 0}.sm13-row input[type=text],.sm13-row input[type=password],.sm13-row select,.sm13-row textarea{font:inherit;padding:.35rem .5rem;border-radius:6px}' +
      '.sm13-row textarea{width:100%;min-height:8rem}.sm13-lock{position:absolute;inset:0;z-index:2147483100;display:grid;place-items:center;background:var(--bg,#07101c);color:var(--ink,#e6f1ff)}.sm13-lock form{display:grid;gap:.6rem;text-align:center;max-width:18rem}' +
      '.sm13-lock input{font:inherit;font-size:1.4rem;letter-spacing:.4em;text-align:center;padding:.5rem;border-radius:10px;width:100%}' +
      // 194 big text, high contrast, 195 keyboard only
      '.as-stage.sm13-big{font-size:1.18em}.as-stage.sm13-big .as-bub{font-size:1.15em;line-height:1.65}.as-stage.sm13-big :is(button,input,textarea,select){font-size:1.05em}' +
      '.as-stage.sm13-hc{--bg:#000!important;--deco:none!important;--ink:#fff!important;--ink2:#fff!important;--mut:#e5e5e5!important;--line:#fff!important;--line2:#fff!important;--panel:#000!important;--panel2:#000!important;--rail:#000!important;--acc:#ffd400!important;--ai-bg:#000!important;--ai-line:2px solid #fff!important;--me-bg:#ffd400!important;--me-ink:#000!important;--go-bg:#ffd400!important;--go-ink:#000!important;--blur:none!important;--glow1:none!important;--glow2:none!important}' +
      '.as-stage.sm13-hc a{color:#7fdbff!important;text-decoration:underline}.as-stage.sm13-hc :is(button,input,textarea,select){border-color:#fff!important}' +
      '.as-stage.sm13-kbd :focus-visible,.as-stage.sm13-kbd :focus{outline:3px solid #ffd400!important;outline-offset:2px}.as-stage.sm13-kbd .as-m:focus{border-radius:12px}' +
      '@media print{.sm13-cmpbar{display:none}}';
    document.head.appendChild(st);
  })();

  async function call(C, path, method, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, { method:method || 'GET', headers:Object.assign({ Authorization:'Bearer ' + tk }, body ? { 'Content-Type':'application/json' } : {}), body:body ? JSON.stringify(body) : undefined }); } catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || (j.error ? C.tr(String(j.error)) : C.tr('That didn’t work. Try again in a minute.')));
    return j;
  }
  const T = (C, s) => C.esc(C.tr(s));
  const PKEY = 'sm13-prefs';
  const prefs = () => { try { return Object.assign({ big:false, hc:false, kbd:false }, JSON.parse(localStorage.getItem(PKEY) || '{}')); } catch (_) { return { big:false, hc:false, kbd:false }; } };
  const setPrefs = p => { try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch (_) {} };
  function applyPrefs(C){
    const p = prefs(), st = C && (C.stage || C.el && C.el.querySelector('.as-stage')); if (!st) return;
    st.classList.toggle('sm13-big', !!p.big); st.classList.toggle('sm13-hc', !!p.hc); st.classList.toggle('sm13-kbd', !!p.kbd);
    if (p.kbd) markFocusable(C);
  }
  function markFocusable(C){ if (C && C.msgsEl) C.msgsEl.querySelectorAll('.as-m.as-ai').forEach(el => { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0'); }); }
  const hash = s => { let h = 0; for (let k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) | 0; return 'h' + (h >>> 0).toString(36); };
  const prevQ = (C, i) => { for (let k = i - 1; k >= 0; k--) { const m = C.S.msgs[k]; if (m && m.role === 'user') return String(m.content || ''); } return ''; };
  const download = (name, text, type) => { const b = new Blob([text], { type:type || 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };

  // ---------------------------------------------------------------- stream event: follow ups, backup brain, places
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r13) {
      ans.smart = ans.smart || {}; ans.smart.r13 = { next:(j.r13.next || []).slice(0, 3).map(String), outage:j.r13.outage || null, places:(j.r13.places || []).slice(0, 5).map(String) };
      // the NEXT line came through the stream; it comes off the answer before it is saved
      if (typeof ans.content === 'string') ans.content = ans.content.replace(/\n?[ \t]*[*_]*\s*NEXT\s*:[^\n]*(?=\n|$)/gi, '').replace(/\n{3,}/g, '\n\n').trimEnd();
      return true;
    }
    return onEvent0(j, ans, setState);
  };

  // ---------------------------------------------------------------- answer check score (172) and "Why this answer?"
  function scoreOf(m){
    const s0 = m.smart || {}, f = s0.facts || {}, r2 = s0.r2 || {}, c = m.check;
    if (!c && !s0.facts && !s0.r13 && !s0.r2) return null;
    let s = 100; const why = [];
    if (c && !c.none) { if (c.ok) why.push('A second brain checked it and found nothing wrong.'); else { s -= 35; why.push('A second brain thinks something may be off.'); } }
    else { s -= 5; why.push('No second brain check on this answer.'); }
    if (f.removed && f.removed.length) { s -= Math.min(20, 10 * f.removed.length); why.push(f.removed.length + ' link(s) taken out because they did not open.'); }
    if (f.math) { s -= 10; why.push('A sum was fixed by the calculator.'); }
    if (f.names) { s -= 15; why.push('Some names or numbers could not be found in what Atlas read.'); }
    if (f.totals) { s -= 10; why.push('A total did not add up.'); }
    if (f.quotes) { s -= 10; why.push('A quote did not match its source word for word.'); }
    if (f.currency) { s -= 5; why.push('Dollars and pounds were mixed without a rate.'); }
    if (/_\s*Check: I could not find|nothing I read backs/i.test(m.content || '')) { s -= 10; why.push('Part of it is not backed by what Atlas read.'); }
    if (r2.escalated) { s -= 10; why.push('The Quick brain sounded unsure, so the Deep brain added a second look.'); }
    if (m.sources && m.sources.length) why.push(m.sources.length + ' source(s) cited.');
    s = Math.max(5, Math.min(100, Math.round(s)));
    return { s, label:s >= 80 ? 'High confidence' : s >= 60 ? 'Medium confidence' : 'Low confidence', cls:s >= 80 ? 'sm13-hi' : s >= 60 ? 'sm13-md' : 'sm13-lo', why };
  }
  function whyHtml(C, m){
    const s0 = m.smart || {}, E = C.esc, L = [];
    L.push('<li><b>' + T(C, 'Brain') + ':</b> <span translate="no">' + E(m.model || m.pick || m.brain || '?') + '</span>' + (m.service ? ' (' + E(m.service) + ')' : '') + (m.ms ? ', ' + (Math.round(m.ms / 100) / 10) + ' s' : '') + '</li>');
    if (s0.r13 && s0.r13.outage) L.push('<li>' + E(s0.r13.outage.missed.join(', ')) + ' ' + T(C, 'did not answer, so') + ' ' + E(s0.r13.outage.by) + ' ' + T(C, 'answered.') + '</li>');
    if (s0.r3 && s0.r3.mode) L.push('<li><b>' + T(C, 'Mode') + ':</b> ' + T(C, s0.r3.mode) + '</li>');
    if (s0.r2 && s0.r2.plan) L.push('<li>' + T(C, 'It planned the answer before writing it.') + '</li>');
    if (m.tools && m.tools.length) L.push('<li><b>' + T(C, 'Tools used') + ':</b> ' + m.tools.map(t => '<span translate="no">' + E(t.name) + '</span>' + (t.what ? ' (' + E(t.what) + ')' : '')).join(', ') + '</li>');
    if (m.used && m.used.length) L.push('<li><b>' + T(C, 'Memories used') + ':</b> ' + m.used.slice(0, 5).map(u => E(String(u.text || '').slice(0, 80))).join('; ') + '</li>');
    if (s0.people && s0.people.length) L.push('<li><b>' + T(C, 'People cards') + ':</b> ' + E(s0.people.join(', ')) + '</li>');
    if (s0.r13 && s0.r13.places && s0.r13.places.length) L.push('<li><b>' + T(C, 'Local times worked out for') + ':</b> ' + E(s0.r13.places.join(', ')) + '</li>');
    if (s0.research) L.push('<li><b>' + T(C, 'Research') + ':</b> ' + s0.research.pages + ' ' + T(C, 'pages read') + '</li>');
    if (s0.duel) L.push('<li>' + T(C, 'Two brains answered and the better answer was kept') + ': ' + E(s0.duel.by) + '</li>');
    if (m.sources && m.sources.length) L.push('<li><b>' + T(C, 'Sources') + ':</b><ol>' + m.sources.slice(0, 8).map(x => '<li>' + (x.url ? '<a href="' + E(x.url) + '" target="_blank" rel="noopener">' + E(x.title || x.url) + '</a>' : E(x.title || '')) + '</li>').join('') + '</ol></li>');
    else L.push('<li>' + T(C, 'No web sources: it answered from what it knows, your notes or your portal.') + '</li>');
    const sc = scoreOf(m);
    if (sc) L.push('<li><b>' + T(C, 'Answer check') + ' ' + sc.s + '/100:</b><ul>' + sc.why.map(w => '<li>' + T(C, w) + '</li>').join('') + '</ul></li>');
    return '<div class="sm13-card"><h4>' + T(C, 'Why this answer?') + '</h4><ul>' + L.join('') + '</ul></div>';
  }

  // ---------------------------------------------------------------- answer to checklist
  function checklistItems(text){
    const lines = String(text || '').replace(/```[\s\S]*?```/g, '').split('\n').map(l => l.trim());
    let items = lines.filter(l => /^([-*•]|\d+[.)])\s+/.test(l) || /^- \[[ x]\]/i.test(l)).map(l => l.replace(/^(- \[[ x]\]|[-*•]|\d+[.)])\s+/i, '').replace(/\*\*/g, '').trim()).filter(l => l.length > 2);
    if (items.length < 2) items = String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z\u0600-\u06ff])/).map(s => s.replace(/\*\*/g, '').trim()).filter(s => s.length > 12);
    return items.slice(0, 40);
  }
  const CL = new Map();   // message key -> { items, done:Set }
  function checklistHtml(C, key){
    const c = CL.get(key); if (!c) return '';
    return '<div class="sm13-card sm13-cl"><h4>' + T(C, 'Checklist') + '</h4><ul>' + c.items.map((t, k) => '<li><label><input type="checkbox" data-sm13cl="' + C.esc(key) + '" data-k="' + k + '"' + (c.done.has(k) ? ' checked' : '') + '><span dir="auto" class="' + (c.done.has(k) ? 'sm13-done' : '') + '">' + C.esc(t) + '</span></label></li>').join('') + '</ul>' +
      '<div class="sm13-row"><button type="button" class="sm13-b" data-sm13="clcopy" data-key="' + C.esc(key) + '">' + T(C, 'Copy checklist') + '</button></div></div>';
  }

  // ---------------------------------------------------------------- chart from a table in the answer (180)
  const num = s => { const t = String(s || '').replace(/[,$€£%\s]|EGP|USD|ج\.?م/gi, ''); return /^-?\d+(\.\d+)?$/.test(t) ? +t : null; };
  function tableIn(text){
    const lines = String(text || '').split('\n').map(l => l.trim());
    for (let k = 0; k < lines.length - 2; k++) {
      if (!/^\|.*\|$/.test(lines[k]) || !/^\|[\s:|-]+\|$/.test(lines[k + 1])) continue;
      const cells = l => l.replace(/^\||\|$/g, '').split('|').map(x => x.replace(/\*\*/g, '').trim());
      const head = cells(lines[k]), rows = [];
      for (let r = k + 2; r < lines.length && /^\|.*\|$/.test(lines[r]); r++) rows.push(cells(lines[r]));
      const numCols = head.map((h, c) => c).filter(c => rows.filter(r => num(r[c]) != null).length >= Math.max(2, Math.ceil(rows.length * 0.6)));
      const labCol = head.findIndex((h, c) => !numCols.includes(c));
      if (numCols.length && rows.length >= 2) return { head, rows:rows.filter(r => !/^total/i.test(r[labCol < 0 ? 0 : labCol] || '')).slice(0, 24), numCols, labCol:labCol < 0 ? 0 : labCol };
    }
    return null;
  }
  const CH = new Map();   // message key -> column index shown
  function chartHtml(C, key, t){
    const col = CH.get(key) != null ? CH.get(key) : t.numCols[0];
    const data = t.rows.map(r => ({ lab:String(r[t.labCol] || '').slice(0, 28), v:num(r[col]) })).filter(d => d.v != null);
    const max = Math.max(...data.map(d => Math.abs(d.v)), 1), rowH = 26, W = 560, labW = 150, H = data.length * rowH + 10;
    const bars = data.map((d, k) => { const w = Math.max(2, Math.round(Math.abs(d.v) / max * (W - labW - 70))); return '<text x="' + (labW - 8) + '" y="' + (k * rowH + 18) + '" text-anchor="end" font-size="12" fill="currentColor">' + C.esc(d.lab) + '</text>' +
      '<rect x="' + labW + '" y="' + (k * rowH + 5) + '" width="' + w + '" height="16" rx="3" fill="' + (d.v < 0 ? '#dc2626' : 'var(--acc,#2E8BFF)') + '"></rect><text x="' + (labW + w + 6) + '" y="' + (k * rowH + 18) + '" font-size="12" fill="currentColor">' + C.esc(d.v.toLocaleString()) + '</text>'; }).join('');
    return '<div class="sm13-card"><h4>' + T(C, 'Chart') + ': ' + C.esc(t.head[col] || '') + '</h4>' + (t.numCols.length > 1 ? '<div class="sm13-row"><select data-sm13col="' + C.esc(key) + '">' + t.numCols.map(c => '<option value="' + c + '"' + (c === col ? ' selected' : '') + '>' + C.esc(t.head[c] || ('#' + (c + 1))) + '</option>').join('') + '</select></div>' : '') +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + C.esc(C.tr('Bar chart of') + ' ' + (t.head[col] || '')) + '">' + bars + '</svg></div>';
  }

  // ---------------------------------------------------------------- under each answer
  const OPEN = { why:new Set(), cl:new Set(), ch:new Set() };
  let CMP = [];   // message keys picked for Compare
  const keyOf = (m, i) => m.id || hash(String(m.content || '').slice(0, 400) + ':' + i);
  let favIds = null;
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant' || m.live || !m.content) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const s0 = m.smart || {}, r13 = s0.r13, key = keyOf(m, i), sc = scoreOf(m), tbl = tableIn(m.content);
    let h = '';
    if (r13 && r13.outage) h += '<p class="sm13-out">' + C.esc(r13.outage.missed.join(', ')) + ' ' + T(C, 'didn’t answer just now, so') + ' <span translate="no">' + C.esc(r13.outage.by) + '</span> ' + T(C, 'answered.') + '</p>';
    if (r13 && r13.next && r13.next.length && i === C.S.msgs.length - 1) h += '<div class="sm13-next" aria-label="' + T(C, 'Ask next') + '">' + r13.next.map(q => '<button type="button" data-sm13ask="' + C.esc(q) + '" dir="auto">' + C.esc(q) + '</button>').join('') + '</div>';
    const fav = favIds && favIds.has(key);
    h += '<div class="sm13-acts">' + (sc ? '<span class="sm13-score ' + sc.cls + '" title="' + C.esc(sc.why.map(w => C.tr(w)).join(' ')) + '">' + T(C, 'Answer check') + ' ' + sc.s + ' · ' + T(C, sc.label) + '</span>' : '') +
      '<button type="button" class="sm13-b' + (OPEN.why.has(key) ? ' is-on' : '') + '" data-sm13="why" data-key="' + C.esc(key) + '" data-i="' + i + '">' + T(C, 'Why this answer?') + '</button>' +
      (m.content.length > 300 || (m.content.match(/^\s*([-*•]|\d+[.)])\s+/gm) || []).length >= 3 ? '<button type="button" class="sm13-b' + (OPEN.cl.has(key) ? ' is-on' : '') + '" data-sm13="cl" data-key="' + C.esc(key) + '" data-i="' + i + '">' + T(C, 'Checklist') + '</button>' : '') +
      (tbl ? '<button type="button" class="sm13-b' + (OPEN.ch.has(key) ? ' is-on' : '') + '" data-sm13="ch" data-key="' + C.esc(key) + '" data-i="' + i + '">' + T(C, 'Chart') + '</button>' : '') +
      '<button type="button" class="sm13-b' + (fav ? ' is-on' : '') + '" data-sm13="star" data-key="' + C.esc(key) + '" data-i="' + i + '" aria-pressed="' + (fav ? 'true' : 'false') + '">' + (fav ? '★ ' + T(C, 'Starred') : '☆ ' + T(C, 'Star')) + '</button>' +
      '<button type="button" class="sm13-b' + (CMP.includes(key) ? ' is-on' : '') + '" data-sm13="cmp" data-key="' + C.esc(key) + '" data-i="' + i + '" aria-pressed="' + (CMP.includes(key) ? 'true' : 'false') + '">' + T(C, 'Compare') + '</button></div>';
    if (OPEN.why.has(key)) h += whyHtml(C, m);
    if (OPEN.cl.has(key)) h += checklistHtml(C, key);
    if (OPEN.ch.has(key) && tbl) h += chartHtml(C, key, tbl);
    return h;
  });
  function cmpBar(C){
    document.querySelectorAll('.sm13-cmpbar').forEach(x => x.remove());
    if (CMP.length !== 2) return;
    const b = document.createElement('div'); b.className = 'sm13-cmpbar';
    b.innerHTML = '<button type="button" class="as-btn" data-sm13="cmpgo">' + T(C, 'Compare these two answers') + '</button><button type="button" class="as-link" data-sm13="cmpclear">' + T(C, 'Cancel') + '</button>';
    document.body.appendChild(b);
  }
  function msgByKey(C, key){ const msgs = C.S.msgs; for (let i = 0; i < msgs.length; i++) if (msgs[i].role === 'assistant' && keyOf(msgs[i], i) === key) return { m:msgs[i], i }; return null; }

  // ---------------------------------------------------------------- favorites (197)
  async function loadFavs(C){ try { const j = await call(C, '/favorites'); FV.list = j.items || []; favIds = new Set(FV.list.map(x => x.id)); } catch (er) { FV.list = FV.list || []; FV.err = er.message; } }
  const FV = { list:null, err:'', q:'' };
  function drawFavs(panel, C){
    if (FV.list == null) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; loadFavs(C).then(() => { if (C.S.view === 'x-favs') drawFavs(C.panel, C); }); return; }
    const q = FV.q.trim().toLowerCase(), l = FV.list.filter(x => !q || (x.q + ' ' + x.text).toLowerCase().includes(q));
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Favorite answers') + ' <span>' + FV.list.length + '</span></h3><p class="am-hint">' + T(C, 'Answers you starred, newest first. Star any answer with the Star button under it.') + '</p>' +
      (FV.err ? '<p class="as-err">' + C.esc(FV.err) + '</p>' : '') + '<div class="sm13-row"><input type="text" data-sm13favq placeholder="' + T(C, 'Search favorites') + '" value="' + C.esc(FV.q) + '" style="flex:1"></div>' +
      (!l.length ? '<p class="as-none">' + T(C, FV.list.length ? 'Nothing matches.' : 'No favorites yet.') + '</p>' : l.map(x => '<div class="sm13-card">' + (x.q ? '<h4 dir="auto">' + C.esc(x.q) + '</h4>' : '') + '<div dir="auto">' + C.md(x.text.length > 1500 ? x.text.slice(0, 1500) + '…' : x.text) + '</div>' +
        '<div class="sm13-row"><small>' + C.esc(String(x.at).slice(0, 10)) + '</small>' + (x.chat_id ? '<button type="button" class="as-link" data-axchat="' + C.esc(x.chat_id) + '">' + T(C, 'Open the chat') + '</button>' : '') +
        '<button type="button" class="as-link" data-sm13="favcopy" data-id="' + C.esc(x.id) + '">' + T(C, 'Copy') + '</button><button type="button" class="as-link" data-sm13="favdel" data-id="' + C.esc(x.id) + '">' + T(C, 'Remove star') + '</button></div></div>').join('')) + '</section>';
  }
  X.addView('x-favs', { title:'Favorite answers', draw:drawFavs });

  // ---------------------------------------------------------------- Atlas health: keys (205), self-test, permissions (208)
  const HL = { k:null, p:null, err:'' };
  const when = (C, iso) => { try { return new Date(iso).toLocaleString(document.documentElement.lang === 'ar' ? 'ar-EG' : 'en-US', { timeZone:'Africa/Cairo', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }); } catch (_) { return String(iso || ''); } };
  function drawHealth(panel, C){
    if (!HL.k) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; Promise.all([call(C, '/keys'), call(C, '/permissions')]).then(([k, p]) => { HL.k = k; HL.p = p; }).catch(er => { HL.err = er.message; HL.k = HL.k || { keys:[], services:[], expiries:[] }; HL.p = HL.p || { tools:[], acts:[], never:[] }; }).finally(() => { if (C.S.view === 'x-health') drawHealth(C.panel, C); }); return; }
    const k = HL.k, p = HL.p || { tools:[], acts:[], never:[] }, st = k.selftest, bad = st ? Object.entries(st.checks || {}).filter(([, v]) => !v.ok) : [];
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Atlas health') + '</h3>' + (HL.err ? '<p class="as-err">' + C.esc(HL.err) + '</p>' : '') +
      '<div class="sm13-card"><h4>' + T(C, 'Self-test') + '</h4>' + (!st ? '<p class="as-none">' + T(C, 'No self-test result yet. It runs every day at about 1:45 PM Cairo and after each update.') + '</p>' :
        '<p class="' + (bad.length ? 'sm13-bad' : 'sm13-ok') + '"><b>' + T(C, bad.length ? 'Failed' : 'Passed') + '</b> ' + C.esc(when(C, st.at)) + ' · <span translate="no">' + C.esc(st.version || '') + '</span>' + (st.trigger === 'morning' ? ' · ' + T(C, 'daily run') : ' · ' + T(C, 'after an update')) + '</p>' +
        (bad.length ? '<ul>' + bad.map(([n, v]) => '<li><b translate="no">' + C.esc(n) + '</b>' + (v.note ? ': ' + C.esc(v.note) : '') + '</li>').join('') + '</ul>' : '')) + '</div>' +
      '<div class="sm13-card"><h4>' + T(C, 'Keys and connections') + '</h4><table class="sm13-tbl"><tbody>' + (k.keys || []).map(x => '<tr><td>' + T(C, x.name) + '</td><td class="' + (x.set ? 'sm13-ok' : '') + '">' + T(C, x.set ? 'Set' : 'Not set') + '</td><td><small>' + T(C, x.note) + '</small></td></tr>').join('') +
        '<tr><td>' + T(C, 'Google') + '</td><td class="' + (k.google && k.google.connected ? 'sm13-ok' : '') + '">' + T(C, k.google && k.google.connected ? 'Connected' : k.google && k.google.ready ? 'Not connected' : 'Not set up') + '</td><td><small>' + C.esc((k.google && k.google.email) || '') + '</small></td></tr>' +
        '<tr><td>' + T(C, 'Telegram') + '</td><td class="' + (k.telegram && k.telegram.linked ? 'sm13-ok' : '') + '">' + T(C, k.telegram && k.telegram.linked ? 'Linked' : 'Not linked') + '</td><td></td></tr></tbody></table></div>' +
      '<div class="sm13-card"><h4>' + T(C, 'Brains and services, last 7 days') + '</h4>' + (!(k.services || []).length ? '<p class="as-none">' + T(C, 'No use recorded yet.') + '</p>' : '<table class="sm13-tbl"><thead><tr><th>' + T(C, 'Service') + '</th><th>' + T(C, 'Answers') + '</th><th>' + T(C, 'Errors') + '</th><th>' + T(C, 'State') + '</th></tr></thead><tbody>' +
        k.services.map(x => '<tr><td translate="no">' + C.esc(x.name) + '</td><td>' + x.calls + '</td><td>' + x.errors + (x.rate ? ' (' + x.rate + '%)' : '') + '</td><td class="' + (/failing|no answers/.test(x.state) ? 'sm13-bad' : '') + '">' + T(C, x.state) + '</td></tr>').join('') + '</tbody></table>') + '</div>' +
      '<div class="sm13-card"><h4>' + T(C, 'What runs out when') + '</h4>' + (!(k.expiries || []).length ? '<p class="as-none">' + T(C, 'Nothing with a known end date.') + '</p>' : '<ul>' + k.expiries.map(x => '<li><b>' + T(C, x.what) + '</b>: ' + C.esc(x.when) + '. ' + T(C, x.note) + '</li>').join('') + '</ul>') + '</div>' +
      '<div class="sm13-card"><h4>' + T(C, 'What Atlas may do') + (p.read_only ? ' · ' + T(C, 'Read only is on') : '') + '</h4><ul>' + (p.acts || []).map(x => '<li><b>' + T(C, x.what) + '</b>: ' + T(C, x.how) + '</li>').join('') + '</ul>' +
        '<p><b>' + T(C, 'Never') + ':</b> ' + (p.never || []).map(x => T(C, x)).join('; ') + '.</p>' +
        '<details><summary>' + T(C, 'Every tool') + ' (' + (p.tools || []).length + ')</summary><table class="sm13-tbl"><tbody>' + (p.tools || []).map(x => '<tr><td translate="no">' + C.esc(x.name) + '</td><td>' + T(C, x.can) + '</td><td>' + T(C, x.on ? 'On' : 'Off') + '</td><td><small>' + C.esc(x.what) + '</small></td></tr>').join('') + '</tbody></table></details></div>' +
      '<div class="sm13-row"><button type="button" class="as-btn" data-sm13="hlrefresh">' + T(C, 'Refresh') + '</button></div></section>';
  }
  X.addView('x-health', { title:'Atlas health', draw:drawHealth });

  // ---------------------------------------------------------------- clear old chats (207)
  const OC = { days:60, list:null, pick:new Set(), err:'', done:'' };
  async function loadOld(C){
    const cut = new Date(Date.now() - OC.days * 864e5).toISOString();
    const r = await C.safe(C.db().from('assistant_chats').select('id,title,updated_at').eq('pinned', false).lt('updated_at', cut).order('updated_at').limit(300));
    OC.list = r && !r.error ? r.data || [] : []; if (r && r.error) OC.err = C.tr('Couldn’t read your chats.');
    OC.pick = new Set(); if (C.S.view === 'x-oldchats') drawOld(C.panel, C);
  }
  function drawOld(panel, C){
    if (OC.list == null) { panel.innerHTML = '<p class="as-none">' + T(C, 'Loading…') + '</p>'; loadOld(C); return; }
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Clear old chats') + '</h3><p class="am-hint">' + T(C, 'Chats not touched for a while (pinned chats stay). Tick the ones to delete; nothing goes until you press Delete. Deleted chats can’t be brought back.') + '</p>' +
      (OC.err ? '<p class="as-err">' + C.esc(OC.err) + '</p>' : '') + (OC.done ? '<p class="as-ok">' + C.esc(OC.done) + '</p>' : '') +
      '<div class="sm13-row"><label>' + T(C, 'Older than') + ' <select data-sm13days>' + [30, 60, 90, 180, 365].map(d => '<option value="' + d + '"' + (d === OC.days ? ' selected' : '') + '>' + d + ' ' + T(C, 'days') + '</option>').join('') + '</select></label>' +
      (OC.list.length ? '<button type="button" class="as-link" data-sm13="ocall">' + T(C, OC.pick.size === OC.list.length ? 'Untick all' : 'Tick all') + '</button><button type="button" class="as-btn" data-sm13="ocdel"' + (OC.pick.size ? '' : ' disabled') + '>' + T(C, 'Delete chosen') + ' (' + OC.pick.size + ')</button>' : '') + '</div>' +
      (!OC.list.length ? '<p class="as-none">' + T(C, 'No chats that old.') + '</p>' : '<ul class="sm13-cl">' + OC.list.map(c => '<li><label><input type="checkbox" data-sm13oc="' + C.esc(c.id) + '"' + (OC.pick.has(c.id) ? ' checked' : '') + '><span dir="auto">' + C.esc(c.title || C.tr('Chat')) + ' <small>(' + C.esc(String(c.updated_at).slice(0, 10)) + ')</small></span></label></li>').join('') + '</ul>') + '</section>';
  }
  X.addView('x-oldchats', { title:'Clear old chats', draw:drawOld });

  // ---------------------------------------------------------------- memory export and import
  const MI = { items:null, err:'', done:'', busy:false };
  async function memRows(C){ const r = await C.safe(C.db().from('assistant_memories').select('id,text,kind,source,created_at').eq('status', 'saved').order('created_at').limit(2000)); if (r && r.error) throw new Error(C.tr('Couldn’t read your memory.')); return (r && r.data) || []; }
  function parseImport(raw){
    const s = String(raw || '').trim(); if (!s) return [];
    try { const j = JSON.parse(s); const arr = Array.isArray(j) ? j : Array.isArray(j.memories) ? j.memories : []; return arr.map(x => typeof x === 'string' ? { text:x, kind:'fact' } : { text:String(x.text || ''), kind:['rule', 'fact', 'preference', 'person', 'goal'].includes(x.kind) ? x.kind : 'fact' }).filter(x => x.text.trim().length > 2); } catch (_) {}
    return s.split('\n').map(l => l.replace(/^[-*•\d.)\s]+/, '').trim()).filter(l => l.length > 2).map(text => ({ text, kind:'fact' }));
  }
  function drawMem(panel, C){
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Memory export and import') + '</h3>' + (MI.err ? '<p class="as-err">' + C.esc(MI.err) + '</p>' : '') + (MI.done ? '<p class="as-ok">' + C.esc(MI.done) + '</p>' : '') +
      '<div class="sm13-card"><h4>' + T(C, 'Export') + '</h4><p class="am-hint">' + T(C, 'Everything Atlas remembers about you, as a file you keep.') + '</p><div class="sm13-row"><button type="button" class="as-btn" data-sm13="mexj">' + T(C, 'Download as JSON') + '</button><button type="button" class="as-link" data-sm13="mext">' + T(C, 'Download as text') + '</button></div></div>' +
      '<div class="sm13-card"><h4>' + T(C, 'Import') + '</h4><p class="am-hint">' + T(C, 'Paste an Atlas memory export, or one memory per line. You see the list first and save only the ones you tick. Passwords and card numbers are never saved.') + '</p>' +
      '<div class="sm13-row"><textarea data-sm13mi placeholder="' + T(C, 'One memory per line, or a JSON export') + '"></textarea></div><div class="sm13-row"><input type="file" accept=".json,.txt" data-sm13mf><button type="button" class="as-link" data-sm13="mprev">' + T(C, 'Show the list') + '</button></div>' +
      (MI.items ? (!MI.items.length ? '<p class="as-none">' + T(C, 'Nothing new to import.') + '</p>' : '<ul class="sm13-cl">' + MI.items.map((x, k) => '<li><label><input type="checkbox" data-sm13mk="' + k + '"' + (x.on ? ' checked' : '') + '><span dir="auto"><small>' + T(C, x.kind) + ':</small> ' + C.esc(x.text) + '</span></label></li>').join('') + '</ul><div class="sm13-row"><button type="button" class="as-btn" data-sm13="msave"' + (MI.busy ? ' disabled' : '') + '>' + T(C, MI.busy ? 'Saving…' : 'Save the ticked ones') + '</button></div>') : '') + '</div></section>';
  }
  X.addView('x-memio', { title:'Memory export and import', draw:drawMem });

  // ---------------------------------------------------------------- export all Atlas data (206)
  const TABLES = ['assistant_settings', 'assistant_chats', 'assistant_messages', 'assistant_memories', 'assistant_intents', 'assistant_folders', 'assistant_skills', 'assistant_agents', 'assistant_agent_reports', 'assistant_lessons', 'assistant_drafts', 'assistant_feedback', 'assistant_actions', 'assistant_activity', 'assistant_knowledge_sources', 'assistant_evals', 'assistant_reminders'];
  const DX = { busy:false, note:'', err:'' };
  async function exportAll(C){
    DX.busy = true; DX.err = ''; DX.note = C.tr('Reading your data…'); drawData(C.panel, C);
    const out = { exported_at:new Date().toISOString(), note:'Atlas data export. Keys and passwords are never included.', tables:{} }, skipped = [];
    for (const t of TABLES) {
      const rows = [];
      for (let from = 0; from < 20000; from += 1000) {
        const r = await C.safe(C.db().from(t).select('*').range(from, from + 999));
        if (!r || r.error) { if (!rows.length) skipped.push(t); break; }
        rows.push(...(r.data || []).map(x => { const y = Object.assign({}, x); delete y.embedding; return y; }));
        if ((r.data || []).length < 1000) break;
      }
      if (rows.length || !skipped.includes(t)) out.tables[t] = rows;
      DX.note = C.tr('Read') + ' ' + t.replace('assistant_', '') + ' (' + rows.length + ')'; if (C.S.view === 'x-data') drawData(C.panel, C);
    }
    const n = Object.values(out.tables).reduce((s, l) => s + l.length, 0);
    download('atlas-data-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(out, null, 1));
    DX.busy = false; DX.note = C.tr('Downloaded') + ' ' + n.toLocaleString() + ' ' + C.tr('rows from') + ' ' + Object.keys(out.tables).length + ' ' + C.tr('tables.') + (skipped.length ? ' ' + C.tr('Not readable from the page:') + ' ' + skipped.join(', ') : '');
    if (C.S.view === 'x-data') drawData(C.panel, C);
  }
  function drawData(panel, C){
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Export all my Atlas data') + '</h3><p class="am-hint">' + T(C, 'One file with your chats, messages, memory, settings, skills, agents, drafts, feedback, actions and activity. Keys, passwords and sign in details are never included. It stays on this device.') + '</p>' +
      (DX.err ? '<p class="as-err">' + C.esc(DX.err) + '</p>' : '') + (DX.note ? '<p>' + C.esc(DX.note) + '</p>' : '') +
      '<div class="sm13-row"><button type="button" class="as-btn" data-sm13="dx"' + (DX.busy ? ' disabled' : '') + '>' + T(C, DX.busy ? 'Exporting…' : 'Download everything') + '</button></div></section>';
  }
  X.addView('x-data', { title:'Export all my Atlas data', draw:drawData });

  // ---------------------------------------------------------------- PIN lock (200)
  const LKEY = 'sm13-pin', SKEY = 'sm13-unlocked';
  const pinGet = () => { try { return JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (_) { return null; } };
  const pinSet = v => { try { if (v) localStorage.setItem(LKEY, JSON.stringify(v)); else localStorage.removeItem(LKEY); } catch (_) {} };
  async function sha(s){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  let tries = 0, waitUntil = 0, lastAct = Date.now();
  function lockNow(C){
    const pin = pinGet(); if (!pin || !C || !C.el || C.el.querySelector('.sm13-lock')) return;
    const host = C.el.querySelector('.as-stage') || C.el; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const d = document.createElement('div'); d.className = 'sm13-lock'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<form><h3>' + T(C, 'Atlas is locked') + '</h3><label>' + T(C, 'Enter your PIN') + '<input type="password" inputmode="numeric" autocomplete="off" maxlength="8"></label><button type="submit" class="as-btn">' + T(C, 'Unlock') + '</button><p class="as-err" hidden></p></form>';
    host.appendChild(d);
    const inp = d.querySelector('input'), err = d.querySelector('.as-err'); setTimeout(() => inp.focus(), 50);
    d.querySelector('form').addEventListener('submit', async ev => {
      ev.preventDefault();
      if (Date.now() < waitUntil) { err.hidden = false; err.textContent = C.tr('Too many tries. Wait a moment.'); return; }
      if ((await sha(pin.salt + inp.value)) === pin.hash) { tries = 0; d.remove(); lastAct = Date.now(); try { sessionStorage.setItem(SKEY, String(Date.now())); } catch (_) {} return; }
      tries++; if (tries >= 5) { waitUntil = Date.now() + 30000; tries = 0; }
      err.hidden = false; err.textContent = C.tr('That PIN isn’t right.'); inp.value = ''; inp.focus();
    });
  }
  setInterval(() => { const C = X.ctx && X.ctx(), pin = pinGet(); if (!C || !pin || !pin.mins) return; if (Date.now() - lastAct > pin.mins * 60000) lockNow(C); }, 30000);
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); try { if (!document.querySelector('.sm13-lock')) sessionStorage.setItem(SKEY, String(Date.now())); } catch (_) {} }, true));
  const PN = { err:'', done:'' };
  function drawPin(panel, C){
    const pin = pinGet();
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'PIN lock') + '</h3><p class="am-hint">' + T(C, 'A PIN that covers Atlas on this device when you open it and after you leave it idle. It keeps a quick look over your shoulder out; your sign in still protects your data.') + '</p>' +
      (PN.err ? '<p class="as-err">' + C.esc(PN.err) + '</p>' : '') + (PN.done ? '<p class="as-ok">' + C.esc(PN.done) + '</p>' : '') +
      (pin ? '<p>' + T(C, 'PIN lock is on.') + ' ' + (pin.mins ? T(C, 'Locks after') + ' ' + pin.mins + ' ' + T(C, 'minutes idle.') : T(C, 'Locks only when you open Atlas.')) + '</p><div class="sm13-row"><button type="button" class="as-btn" data-sm13="pinlock">' + T(C, 'Lock now') + '</button></div>' +
        '<div class="sm13-row"><input type="password" inputmode="numeric" maxlength="8" data-sm13p0 placeholder="' + T(C, 'Current PIN') + '"><button type="button" class="as-link" data-sm13="pinoff">' + T(C, 'Remove the PIN') + '</button></div>' :
        '<div class="sm13-row"><input type="password" inputmode="numeric" maxlength="8" data-sm13p1 placeholder="' + T(C, 'New PIN (4 to 8 digits)') + '"><input type="password" inputmode="numeric" maxlength="8" data-sm13p2 placeholder="' + T(C, 'Same PIN again') + '"></div>' +
        '<div class="sm13-row"><label>' + T(C, 'Lock after') + ' <select data-sm13pm><option value="5">5</option><option value="15" selected>15</option><option value="30">30</option><option value="60">60</option><option value="0">' + T(C, 'only when opened') + '</option></select> ' + T(C, 'minutes idle') + '</label></div>' +
        '<div class="sm13-row"><button type="button" class="as-btn" data-sm13="pinon">' + T(C, 'Turn on the PIN lock') + '</button></div>') + '</section>';
  }
  X.addView('x-pin', { title:'PIN lock', draw:drawPin });

  // ---------------------------------------------------------------- comfort settings: 194 big text, high contrast, 195 keyboard only
  function drawComfort(panel, C){
    const p = prefs(), row = (k, lab, hint) => '<div class="sm13-row"><label><input type="checkbox" data-sm13pref="' + k + '"' + (p[k] ? ' checked' : '') + '> <b>' + T(C, lab) + '</b></label> <small>' + T(C, hint) + '</small></div>';
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Comfort settings') + '</h3>' + row('big', 'Big text', 'Larger answers and buttons for late nights.') + row('hc', 'High contrast', 'Black and white with yellow, works with any look.') +
      row('kbd', 'Keyboard only', 'Strong focus rings and keys to move between answers.') +
      '<div class="sm13-card"><h4>' + T(C, 'Keys') + '</h4><ul><li><b>Ctrl K</b>: ' + T(C, 'commands') + '</li><li><b>?</b>: ' + T(C, 'all keys') + '</li><li><b>Alt J / Alt K</b>: ' + T(C, 'next or previous answer') + '</li><li><b>Alt I</b>: ' + T(C, 'the question box') + '</li><li><b>Alt F</b>: ' + T(C, 'star the answer in focus') + '</li>' +
      '<li><b>Tab</b>: ' + T(C, 'the buttons under an answer') + '</li><li><b>Alt N</b>, <b>Alt M</b>, <b>Alt T</b>, <b>Alt H</b>: ' + T(C, 'new chat, mic, timeline, helpers') + '</li></ul></div></section>';
  }
  X.addView('x-comfort', { title:'Comfort settings', draw:drawComfort });
  document.addEventListener('keydown', e => {
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    const C = X.ctx && X.ctx(); if (!C || !C.el || !document.body.contains(C.el)) return;
    const all = [...C.msgsEl.querySelectorAll('.as-m.as-ai')]; if (!['KeyJ', 'KeyK', 'KeyI', 'KeyF'].includes(e.code)) return;
    e.preventDefault(); markFocusable(C);
    const cur = all.indexOf(document.activeElement && document.activeElement.closest('.as-m.as-ai'));
    if (e.code === 'KeyI') { if (C.ask) C.ask.focus(); return; }
    if (e.code === 'KeyF') { const el = all[cur]; const b = el && el.querySelector('[data-sm13=star]'); if (b) b.click(); return; }
    const next = e.code === 'KeyJ' ? (cur < 0 ? all.length - 1 : Math.min(all.length - 1, cur + 1)) : (cur < 0 ? all.length - 1 : Math.max(0, cur - 1));
    if (all[next]) { all[next].focus(); all[next].scrollIntoView({ block:'nearest' }); }
  });

  // ---------------------------------------------------------------- export this chat as PDF (198)
  function exportPdf(C){
    const msgs = (C.S.msgs || []).filter(m => (m.role === 'user' || m.role === 'assistant') && m.content);
    if (!msgs.length) { if (C.toast) C.toast(C.tr('This chat is empty.')); return; }
    const title = (C.q('#asTitle') && C.q('#asTitle').textContent) || 'Atlas chat';
    const body = msgs.map(m => '<div class="m ' + (m.role === 'user' ? 'u' : 'a') + '"><div class="who">' + (m.role === 'user' ? C.esc(C.tr('You')) : 'Atlas') + (m.at ? ' · ' + C.esc(when(C, m.at)) : '') + '</div><div class="b" dir="auto">' + (m.role === 'user' ? C.esc(m.content).replace(/\n/g, '<br>') : C.md(m.content)) + '</div></div>').join('');
    const w = window.open('', '_blank'); if (!w) { if (C.toast) C.toast(C.tr('Allow pop ups for this site to save the PDF.')); return; }
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + C.esc(title) + '</title><style>body{font:14px/1.55 Inter,system-ui,sans-serif;color:#111;max-width:760px;margin:24px auto;padding:0 16px}h1{font-size:20px}.m{margin:0 0 14px;padding:10px 12px;border-radius:10px;break-inside:avoid}.u{background:#eef3ff}.a{border:1px solid #ddd}.who{font-size:11px;color:#666;margin-bottom:4px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:3px 6px}pre{white-space:pre-wrap;background:#f5f5f5;padding:8px;border-radius:6px}a{color:#1a56db}@page{margin:16mm}</style></head><body><h1>' + C.esc(title) + '</h1><p style="color:#666;font-size:12px">' + C.esc(C.tr('Atlas chat')) + ' · ' + C.esc(new Date().toLocaleDateString()) + '</p>' + body + '<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>');
    w.document.close();
  }

  // ---------------------------------------------------------------- the one thing today (home card)
  const ONE = { d:undefined, busy:false };
  X.addHome({ id:'one13', order:2, html:C => {
    if (ONE.d === undefined && !ONE.busy) { ONE.busy = true; call(C, '/one-thing').then(j => { ONE.d = j.one || null; }).catch(() => { ONE.d = null; }).finally(() => { ONE.busy = false; const h = C.el && C.el.querySelector('[data-axhome="one13"]'); if (h) h.outerHTML = oneCard(C); }); }
    return oneCard(C);
  }, click:C => { C.setView('talk'); if (ONE.d && ONE.d.task && C.ask) { C.ask.value = C.tr('Help me get this done now:') + ' ' + ONE.d.task; C.ask.focus(); if (C.grow) C.grow(); } } });
  function oneCard(C){
    const d = ONE.d;
    return '<button type="button" class="ax-hc" data-axhome="one13"><span class="ax-hh">' + T(C, 'One thing today') + '</span><span class="ax-hb" dir="auto">' + (d && d.task ? C.esc(d.task) + (d.why ? ' · ' + C.esc(d.why) : '') : C.esc(C.tr(ONE.busy ? 'Picking the one task that matters most…' : 'Nothing picked yet. Atlas picks it before your shift.'))) + '</span></button>';
  }

  // ---------------------------------------------------------------- clicks and inputs
  function redraw(C){ if (C.redrawKeep) C.redrawKeep(); else if (C.drawMsgs) C.drawMsgs(); setTimeout(() => applyPrefs(C), 0); }
  document.addEventListener('click', async e => {
    const C = X.ctx && X.ctx(); if (!C) return;
    const ask = e.target.closest('[data-sm13ask]');
    if (ask) { const q = ask.dataset.sm13ask; if (C.S.busy) return; C.setView('talk'); C.go(q); return; }
    const b = e.target.closest('[data-sm13]'); if (!b) return;
    const k = b.dataset.sm13, key = b.dataset.key;
    if (k === 'why' || k === 'cl' || k === 'ch') {
      const set = OPEN[k]; if (set.has(key)) set.delete(key); else { set.add(key); if (k === 'cl' && !CL.has(key)) { const f = msgByKey(C, key); if (f) CL.set(key, { items:checklistItems(f.m.content), done:new Set() }); } }
      redraw(C); return;
    }
    if (k === 'clcopy') { const c = CL.get(key); if (c) { try { await navigator.clipboard.writeText(c.items.map((t, n) => '- [' + (c.done.has(n) ? 'x' : ' ') + '] ' + t).join('\n')); b.textContent = C.tr('Copied'); } catch (_) {} } return; }
    if (k === 'star') {
      const f = msgByKey(C, key); if (!f) return;
      if (!favIds) await loadFavs(C);
      const on = favIds.has(key);
      try {
        await call(C, '/favorites', 'POST', on ? { remove:key } : { id:key, chat_id:C.S.chatId || undefined, q:prevQ(C, f.i).slice(0, 200), text:f.m.content });
        if (on) favIds.delete(key); else favIds.add(key); FV.list = null;
        if (C.toast) C.toast(C.tr(on ? 'Star removed' : 'Saved to your favorite answers'));
      } catch (er) { if (C.toast) C.toast(er.message); }
      redraw(C); return;
    }
    if (k === 'cmp') { if (CMP.includes(key)) CMP = CMP.filter(x => x !== key); else CMP = [...CMP, key].slice(-2); redraw(C); cmpBar(C); return; }
    if (k === 'cmpclear') { CMP = []; cmpBar(C); redraw(C); return; }
    if (k === 'cmpgo') {
      const [a, z] = CMP.map(x => msgByKey(C, x)).filter(Boolean); if (!a || !z) { CMP = []; cmpBar(C); return; }
      CMP = []; cmpBar(C); C.setView('talk');
      C.go('compare answers:\nANSWER A (to "' + prevQ(C, a.i).slice(0, 120) + '"):\n' + a.m.content.slice(0, 5000) + '\n\nANSWER B (to "' + prevQ(C, z.i).slice(0, 120) + '"):\n' + z.m.content.slice(0, 5000));
      return;
    }
    if (k === 'favcopy') { const x = (FV.list || []).find(v => v.id === b.dataset.id); if (x) { try { await navigator.clipboard.writeText(x.text); b.textContent = C.tr('Copied'); } catch (_) {} } return; }
    if (k === 'favdel') { try { await call(C, '/favorites', 'POST', { remove:b.dataset.id }); FV.list = (FV.list || []).filter(v => v.id !== b.dataset.id); if (favIds) favIds.delete(b.dataset.id); } catch (er) { FV.err = er.message; } drawFavs(C.panel, C); return; }
    if (k === 'hlrefresh') { HL.k = null; HL.p = null; HL.err = ''; drawHealth(C.panel, C); return; }
    if (k === 'ocall') { if (OC.pick.size === OC.list.length) OC.pick = new Set(); else OC.pick = new Set(OC.list.map(c => c.id)); drawOld(C.panel, C); return; }
    if (k === 'ocdel') {
      const ids = [...OC.pick]; if (!ids.length) return;
      let n = 0; for (let s = 0; s < ids.length; s += 50) { const r = await C.safe(C.db().from('assistant_chats').delete().in('id', ids.slice(s, s + 50))); if (r && !r.error) n += ids.slice(s, s + 50).length; else OC.err = C.tr('Some chats couldn’t be deleted.'); }
      OC.done = n + ' ' + C.tr('chats deleted.'); OC.list = null; if (C.reloadChats) C.reloadChats(); drawOld(C.panel, C); return;
    }
    if (k === 'mexj' || k === 'mext') {
      try { const rows = await memRows(C); if (k === 'mexj') download('atlas-memory-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ exported_at:new Date().toISOString(), memories:rows.map(r => ({ text:r.text, kind:r.kind, source:r.source, created_at:r.created_at })) }, null, 1)); else download('atlas-memory-' + new Date().toISOString().slice(0, 10) + '.txt', rows.map(r => '- [' + r.kind + '] ' + r.text).join('\n'), 'text/plain'); MI.done = rows.length + ' ' + C.tr('memories downloaded.'); MI.err = ''; }
      catch (er) { MI.err = er.message; } drawMem(C.panel, C); return;
    }
    if (k === 'mprev') {
      const raw = (C.panel.querySelector('[data-sm13mi]') || {}).value || '';
      try { const have = new Set((await memRows(C)).map(r => r.text.trim().toLowerCase())); MI.items = parseImport(raw).filter(x => !have.has(x.text.trim().toLowerCase()) && !/\b(password|passcode|pin|cvv|card number)\b|\b\d{13,19}\b/i.test(x.text)).slice(0, 200).map(x => ({ ...x, text:x.text.slice(0, 600), on:true })); MI.err = ''; }
      catch (er) { MI.err = er.message; } drawMem(C.panel, C); return;
    }
    if (k === 'msave') {
      const pick = (MI.items || []).filter(x => x.on); if (!pick.length) return;
      MI.busy = true; drawMem(C.panel, C); let n = 0;
      for (const x of pick) { try { await C.api('/memory', { text:x.text, kind:x.kind === 'rule' ? 'rule' : 'fact', source:'import' }); n++; } catch (er) { MI.err = er.message; break; } }
      MI.busy = false; MI.done = n + ' ' + C.tr('memories saved.'); MI.items = null; drawMem(C.panel, C); return;
    }
    if (k === 'dx') { exportAll(C).catch(er => { DX.busy = false; DX.err = er.message; drawData(C.panel, C); }); return; }
    if (k === 'pinon') {
      const a = (C.panel.querySelector('[data-sm13p1]') || {}).value || '', z = (C.panel.querySelector('[data-sm13p2]') || {}).value || '', mins = +((C.panel.querySelector('[data-sm13pm]') || {}).value || 15);
      if (!/^\d{4,8}$/.test(a)) { PN.err = C.tr('Use 4 to 8 digits.'); PN.done = ''; drawPin(C.panel, C); return; }
      if (a !== z) { PN.err = C.tr('The two PINs are not the same.'); PN.done = ''; drawPin(C.panel, C); return; }
      const salt = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
      pinSet({ salt, hash:await sha(salt + a), mins }); PN.err = ''; PN.done = C.tr('PIN lock is on.'); try { sessionStorage.setItem(SKEY, String(Date.now())); } catch (_) {} drawPin(C.panel, C); return;
    }
    if (k === 'pinoff') {
      const pin = pinGet(), v = (C.panel.querySelector('[data-sm13p0]') || {}).value || '';
      if (pin && (await sha(pin.salt + v)) === pin.hash) { pinSet(null); PN.err = ''; PN.done = C.tr('PIN lock is off.'); } else { PN.err = C.tr('That PIN isn’t right.'); PN.done = ''; }
      drawPin(C.panel, C); return;
    }
    if (k === 'pinlock') { lockNow(C); return; }
    if (k === 'xpdf') { const m = C.q('#asXMenu'); if (m) m.hidden = true; exportPdf(C); return; }
  });
  document.addEventListener('change', async e => {
    const C = X.ctx && X.ctx(); if (!C) return;
    const t = e.target;
    if (t.matches('[data-sm13cl]')) { const c = CL.get(t.dataset.sm13cl); if (c) { const n = +t.dataset.k; if (t.checked) c.done.add(n); else c.done.delete(n); const sp = t.parentNode.querySelector('span'); if (sp) sp.classList.toggle('sm13-done', t.checked); } return; }
    if (t.matches('[data-sm13col]')) { CH.set(t.dataset.sm13col, +t.value); redraw(C); return; }
    if (t.matches('[data-sm13days]')) { OC.days = +t.value; OC.list = null; drawOld(C.panel, C); return; }
    if (t.matches('[data-sm13oc]')) { if (t.checked) OC.pick.add(t.dataset.sm13oc); else OC.pick.delete(t.dataset.sm13oc); drawOld(C.panel, C); return; }
    if (t.matches('[data-sm13mk]')) { const x = (MI.items || [])[+t.dataset.sm13mk]; if (x) x.on = t.checked; return; }
    if (t.matches('[data-sm13mf]') && t.files && t.files[0]) { const txt = await t.files[0].text().catch(() => ''); const ta = C.panel.querySelector('[data-sm13mi]'); if (ta) ta.value = txt.slice(0, 200000); return; }
    if (t.matches('[data-sm13pref]')) { const p = prefs(); p[t.dataset.sm13pref] = t.checked; setPrefs(p); applyPrefs(C); return; }
  });
  document.addEventListener('input', e => {
    const C = X.ctx && X.ctx(); if (!C) return;
    if (e.target.matches('[data-sm13favq]')) { FV.q = e.target.value; const pos = e.target.selectionStart; drawFavs(C.panel, C); const i = C.panel.querySelector('[data-sm13favq]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (_) {} } }
  });

  // ---------------------------------------------------------------- start: comfort settings, the PIN lock, the PDF button, favorites
  X.hook('init', C => {
    applyPrefs(C);
    loadFavs(C).then(() => redraw(C)).catch(() => {});
    const pin = pinGet(); let fresh = false;
    try { const u = +sessionStorage.getItem(SKEY) || 0; fresh = pin && pin.mins && Date.now() - u < pin.mins * 60000; } catch (_) {}
    if (pin && !fresh) setTimeout(() => lockNow(C), 0);
    const menu = C.q('#asXMenu'); if (menu && !menu.querySelector('[data-sm13=xpdf]')) { const b = document.createElement('button'); b.type = 'button'; b.dataset.sm13 = 'xpdf'; b.textContent = C.tr('PDF'); menu.appendChild(b); }
  });
  X.hook('done', (ans, err, C) => { setTimeout(() => { if (prefs().kbd) markFocusable(C); }, 0); });

  // ---------------------------------------------------------------- Ctrl K commands
  const go = (v, reset) => () => { const C = X.ctx(); if (!C) return; if (reset) reset(); C.setView(v); };
  X.addCommand({ lab:'Atlas health: keys, self-test, brains and permissions', group:'Go', run:go('x-health', () => { HL.k = null; HL.p = null; HL.err = ''; }) });
  X.addCommand({ lab:'Favorite answers', group:'Go', run:go('x-favs', () => { FV.list = null; FV.err = ''; }) });
  X.addCommand({ lab:'Clear old chats', group:'Go', run:go('x-oldchats', () => { OC.list = null; OC.err = ''; OC.done = ''; }) });
  X.addCommand({ lab:'Memory export and import', group:'Go', run:go('x-memio', () => { MI.err = ''; MI.done = ''; }) });
  X.addCommand({ lab:'Export all my Atlas data', group:'Do', run:go('x-data', () => { DX.note = ''; DX.err = ''; }) });
  X.addCommand({ lab:'PIN lock', group:'Settings', run:go('x-pin', () => { PN.err = ''; PN.done = ''; }) });
  X.addCommand({ lab:'Comfort settings: big text, high contrast, keyboard only', group:'Settings', run:go('x-comfort') });
  ['big', 'hc', 'kbd'].forEach(k => X.addCommand({ lab:{ big:'Big text', hc:'High contrast', kbd:'Keyboard only mode' }[k] + ': on or off', group:'Settings', run:() => { const C = X.ctx(); const p = prefs(); p[k] = !p[k]; setPrefs(p); applyPrefs(C); if (C && C.toast) C.toast(C.tr(p[k] ? 'On' : 'Off')); } }));
  X.addCommand({ lab:'Export this chat as PDF', group:'Do', run:() => { const C = X.ctx(); if (C) exportPdf(C); } });
  X.addCommand({ lab:'Lock Atlas now (PIN)', group:'Do', run:() => { const C = X.ctx(); if (!C) return; if (pinGet()) lockNow(C); else C.setView('x-pin'); } });
  const putAsk = text => { const C = X.ctx && X.ctx(); if (!C) return; C.setView('talk'); setTimeout(() => { const t = C.ask; if (!t) return; t.value = text; t.focus(); if (C.grow) C.grow(); }, 0); };
  [['Debate both sides', 'debate: '], ['Explain at three levels', 'levels: '], ['Pros and cons table', 'pros and cons: '], ['Table from my notes', 'table: '], ['Chart my numbers', 'chart: '],
   ['TikTok script', 'tiktok script: '], ['Captions in English and Arabic', 'captions both: '], ['YouTube description', 'youtube description: '], ['Hashtags', 'hashtags: '], ['Trip planner in EGP', 'trip plan: '],
   ['Offer coach before a call', 'offer coach: '], ['County research pack', 'county pack: '], ['Simpler lesson for a stuck student', 'simpler lesson: '], ['Decision journal entry', 'decision journal: '],
   ['Monthly letter', 'monthly letter: this month'], ['Year in review', 'year in review: this year'], ['Explain this error', 'explain this error: '], ['Photo or notes to tasks', 'photo to tasks: ']]
    .forEach(([lab, text]) => X.addCommand({ lab, group:'Do', run:() => putAsk(text) }));
})();
