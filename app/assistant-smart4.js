// Atlas smartness, round 4, page side (Dec 20 2026, from "Atlas idea bank, part 2").
// Facts worth keeping from a file and rules from a mentor's feedback, each with its own Save (265, 295); a "Why this answer"
// panel (270); copy an answer for Slack, WhatsApp or email (610); the About you page (279); the Atlas report with thumbs by
// week, trick question checks and the weekly numbers (305, 649, 654); and Ctrl K commands for the round 4 thinking modes.
// Loaded after assistant-smart2.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Worth keeping from your file':'يستحق الحفظ من ملفك', 'Rules from your mentor’s feedback':'قواعد من ملاحظات مرشدك', 'Save':'احفظ', 'Saved':'تم الحفظ', 'Skip':'تخطَّ',
      'Why this answer':'لماذا هذه الإجابة', 'Brain':'العقل', 'Memories used':'ذكريات مستخدمة', 'Tools used':'أدوات مستخدمة', 'Sources':'المصادر', 'Skill':'المهارة', 'Second brain check':'فحص العقل الثاني',
      'looked fine':'بدت سليمة', 'found something to fix':'وجد شيئا يحتاج إصلاح', 'Copy for':'انسخ لـ', 'Email':'بريد', 'Copied':'تم النسخ', 'About you':'عنك', 'Write it again':'اكتبها من جديد',
      'Atlas report':'تقرير أطلس', 'Thumbs by week':'التقييمات أسبوعيا', 'Trick question checks':'فحوص الأسئلة الخادعة', 'passed':'نجح', 'failed':'فشل', 'Nothing yet.':'لا شيء بعد.',
    }, L.AR));
  })();

  async function call(C, path, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, body ? { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify(body) } : { headers:{ Authorization:'Bearer ' + tk } }); }
    catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ? C.tr(String(j.error).replace(/^bad:\s*/, '')) : C.tr('That didn’t work. Try again in a minute.'));
    return j;
  }
  const day = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? String(iso).slice(0, 10) : d.toLocaleDateString(undefined, { month:'short', day:'numeric' }); };
  const css = document.createElement('style');
  css.textContent = '.sm4-row{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.35rem 0 0;font-size:.78rem}.sm4-row>span{opacity:.75}' +
    '.sm4-row button{font-size:.76rem;padding:.2rem .55rem;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;opacity:.75}.sm4-row button:hover,.sm4-row button:focus-visible{opacity:1}' +
    '.sm4-why{font-size:.84rem}.sm4-why dt{font-weight:600;margin-top:.35rem}.sm4-why dd{margin:0}.sm4-bar{display:flex;align-items:center;gap:.4rem;font-size:.82rem;margin:.15rem 0}' +
    '.sm4-bar i{display:inline-block;height:.6rem;border-radius:3px;background:currentColor;opacity:.6}.sm4-bar i.dn{opacity:.25}';
  document.head.appendChild(css);

  // ---------------------------------------------------------------- new events
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.keep) { ans.smart = ans.smart || {}; ans.smart.keep = { from:j.keep.from === 'mentor' ? 'mentor' : 'file', items:(j.keep.items || []).slice(0, 5).map(x => ({ text:String(x.text || '').slice(0, 300), kind:String(x.kind || 'fact'), state:'ask' })) }; return true; }
    return onEvent0(j, ans, setState);
  };

  // ---------------------------------------------------------------- 610 copy for Slack, WhatsApp or email
  // round 5 (idea 632): phone numbers in a copied answer show only their last 4 digits
  function maskPhones(t){
    return String(t || '').replace(/(^|[^\d/.-])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?(\d{4})(?![\d/-])/g, (m, pre, last) => pre + '(xxx) xxx-' + last)
      .replace(/(^|[^\d+])(?:\+?20)?(01[0125])\d{4}(\d{4})(?!\d)/g, (m, pre, p, last) => pre + p + 'xxxx' + last);
  }
  function asFormat(md, kind){
    let t = maskPhones(String(md || '').replace(/\r/g, ''));
    if (kind === 'email') return t.replace(/^#{1,6}\s*/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^\s*[-*]\s+/gm, '• ').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)').replace(/^_(.+)_$/gm, '$1').trim();
    t = t.replace(/^#{1,6}\s*(.+)$/gm, '*$1*').replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/^\s*[-*]\s+/gm, '• ');
    return (kind === 'slack' ? t.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<$2|$1>') : t.replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)')).trim();
  }
  async function copy(text){ try { await navigator.clipboard.writeText(text); return true; } catch (_) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok; } }

  // ---------------------------------------------------------------- what shows under an answer
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant' || m.live || !m.content) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const T = x => C.esc(C.tr(x)), E = C.esc;
    let h = '';
    const k = m.smart && m.smart.keep;
    if (k && k.items.length) {
      h += '<div class="sm-card"><h4>' + T(k.from === 'mentor' ? 'Rules from your mentor’s feedback' : 'Worth keeping from your file') + '</h4><ul class="am-steps">' + k.items.map((x, n) => '<li>' + E(x.text) + ' ' +
        (x.state === 'saved' ? '<b>' + T('Saved') + '</b>' : x.state === 'skipped' ? '' : '<button type="button" class="as-pill" data-sm4="keep" data-i="' + i + '" data-n="' + n + '"' + (x.state === 'saving' ? ' disabled' : '') + '>' + T('Save') + '</button> <button type="button" class="as-pill" data-sm4="skip" data-i="' + i + '" data-n="' + n + '">' + T('Skip') + '</button>') + '</li>').join('') + '</ul></div>';
    }
    h += '<div class="sm4-row"><button type="button" data-sm4="why" data-i="' + i + '" aria-expanded="' + (!!m.whyOpen) + '">' + T('Why this answer') + '</button><span>' + T('Copy for') + '</span>' +
      [['slack', 'Slack'], ['whatsapp', 'WhatsApp'], ['email', 'Email']].map(([f, l]) => '<button type="button" data-sm4="copy" data-f="' + f + '" data-i="' + i + '">' + T(l) + '</button>').join('') + '</div>';
    if (m.whyOpen) h += whyHtml(C, m);
    return h;
  });

  // ---------------------------------------------------------------- 270 why this answer
  function whyHtml(C, m){
    const T = x => C.esc(C.tr(x)), E = C.esc, s = m.smart || {}, rows = [];
    rows.push([T('Brain'), E([m.model, m.service].filter(Boolean).join(', ') || C.tr(m.pick || m.brain || 'auto')) + (m.ms ? ', ' + (Math.round(m.ms / 100) / 10) + ' s' : '')]);
    if (s.r3 && s.r3.mode) rows.push([T('Mode'), T(s.r3.mode)]);
    const how = [];
    if (s.r2) { if (s.r2.plan) how.push(C.tr('Planned the answer first')); if (s.r2.brief) how.push(C.tr('Brief of earlier messages') + ': ' + s.r2.brief); if (s.r2.dates) how.push(C.tr('Read your notes for') + ' ' + s.r2.dates); if (s.r2.terms && s.r2.terms.length) how.push(C.tr('Your words') + ': ' + s.r2.terms.join(', ')); if (s.r2.escalated) how.push(C.tr('A second look from the Deep brain')); }
    if (s.duel) how.push(C.tr('Two answers, kept the better one') + ': ' + s.duel.by);
    if (s.r3) { if (s.r3.want) how.push(C.tr(s.r3.want === 'code' ? 'Asked a free coding model' : 'Asked a free reasoning model')); if (s.r3.course) how.push(C.tr('Used your Playbook course')); }
    if (how.length) rows.push([T('How'), E(how.join(' · '))]);
    if (m.used && m.used.length) rows.push([T('Memories used'), '<ul class="am-steps">' + m.used.map(u => '<li>' + E(u.text || u) + '</li>').join('') + '</ul>']);
    if (m.tools && m.tools.length) rows.push([T('Tools used'), E(m.tools.map(t => t.name + (t.what ? ' (' + t.what + ')' : '')).join(', '))]);
    if (m.sources && m.sources.length) rows.push([T('Sources'), '<ul class="am-steps">' + m.sources.slice(0, 8).map(x => '<li>' + E(x.title || x.url || '') + (x.url ? ' <span class="am-hint" translate="no">' + E(String(x.url).replace(/^https?:\/\//, '').slice(0, 60)) + '</span>' : '') + '</li>').join('') + '</ul>']);
    if (m.skill && m.skill.name) rows.push([T('Skill'), E(m.skill.name)]);
    if (m.check && !m.check.none) rows.push([T('Second brain check'), T(m.check.ok ? 'looked fine' : 'found something to fix') + (m.check.by ? ' (' + E(m.check.by) + ')' : '')]);
    if (s.facts) { const f = s.facts, b = []; if (f.links) b.push(f.links + ' ' + C.tr('Links checked')); if (f.math) b.push(f.math + ' ' + C.tr('sum fixed by the calculator')); if (f.totals) b.push(f.totals + ' ' + C.tr('total fixed')); if (f.quotes) b.push(f.quotes + ' ' + C.tr('quote to check')); if (f.names) b.push(f.names + ' ' + C.tr('name or number to check')); if (b.length) rows.push([T('Checks'), E(b.join(' · '))]); }
    return '<dl class="sm-card sm4-why">' + rows.map(r => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('') + '</dl>';
  }

  // ---------------------------------------------------------------- 279 about you
  const A = { data:null, err:'', busy:false };
  function drawAbout(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!A.data && !A.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadAbout(C, false); return; }
    panel.innerHTML = '<section class="as-grp"><h3>' + T('About you') + (A.data && A.data.at ? ' <span>' + E(day(A.data.at)) + '</span>' : '') + '</h3>' +
      '<p class="am-hint">' + T('Atlas writes this page from what it remembers about you. If anything is wrong, tell Atlas in a chat or fix it in Memory.') + '</p>' +
      '<div class="sm-row"><button type="button" class="as-pill" data-sm4="about-new"' + (A.busy ? ' disabled' : '') + '>' + T('Write it again') + '</button></div>' + (A.err ? '<p class="as-err">' + E(A.err) + '</p>' : '') + '</section>' +
      '<section class="as-grp">' + (A.data && A.data.text ? (C.md ? C.md(A.data.text) : '<pre>' + E(A.data.text) + '</pre>') : '<p class="am-hint">' + T('Nothing yet.') + '</p>') + '</section>';
  }
  async function loadAbout(C, fresh){
    A.busy = true; A.err = '';
    try { A.data = await call(C, '/about' + (fresh ? '?fresh=1' : '')); } catch (e) { A.err = e.message; }
    A.busy = false; if (C.S.view === 'x-about') drawAbout(C.panel, C);
  }

  // ---------------------------------------------------------------- 305 + 649 + 654 Atlas report
  const R = { data:null, err:'' };
  function drawReport(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!R.data && !R.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; call(C, '/report').then(d => { R.data = d; }).catch(e => { R.err = e.message; }).finally(() => { if (C.S.view === 'x-report') drawReport(C.panel, C); }); return; }
    const d = R.data || {}, tr = d.trend || [], max = Math.max(1, ...tr.map(w => w.up + w.down));
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Atlas report') + '</h3>' + (R.err ? '<p class="as-err">' + E(R.err) + '</p>' : '') +
      '<p style="white-space:pre-line">' + E(d.body || '') + '</p>' + (d.extra ? '<p style="white-space:pre-line">' + E(String(d.extra).trim()) + '</p>' : '') + '</section>' +
      '<section class="as-grp"><h3>' + T('Thumbs by week') + '</h3>' + (tr.length ? tr.map(w => '<div class="sm4-bar"><span style="min-width:4.5rem">' + E(day(w.week)) + '</span><i style="width:' + Math.round(w.up / max * 140) + 'px" title="+' + w.up + '"></i><i class="dn" style="width:' + Math.round(w.down / max * 140) + 'px" title="-' + w.down + '"></i><span>+' + w.up + ' / −' + w.down + '</span></div>').join('') : '<p class="am-hint">' + T('Nothing yet.') + '</p>') + '</section>' +
      '<section class="as-grp"><h3>' + T('Trick question checks') + '</h3>' + ((d.redteam || []).length ? '<ul class="am-steps">' + d.redteam.map(x => '<li>' + E(day(x.day)) + ': ' + E(x.q) + ' <b>' + T(x.pass ? 'passed' : 'failed') + '</b></li>').join('') + '</ul>' : '<p class="am-hint">' + T('Nothing yet.') + '</p>') + '</section>';
  }

  // ---------------------------------------------------------------- clicks
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-sm4]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const a = b.dataset.sm4, m = b.dataset.i != null ? C.S.msgs[+b.dataset.i] : null;
    if (a === 'why' && m) { m.whyOpen = !m.whyOpen; C.drawMsgs(); }
    else if (a === 'copy' && m) { const ok = await copy(asFormat(m.content, b.dataset.f)); const old = b.textContent; b.textContent = C.tr(ok ? 'Copied' : 'That didn’t work. Try again in a minute.'); setTimeout(() => { b.textContent = old; }, 1600); }
    else if ((a === 'keep' || a === 'skip') && m && m.smart && m.smart.keep) {
      const it = m.smart.keep.items[+b.dataset.n]; if (!it || it.state === 'saved' || it.state === 'saving') return;
      if (a === 'skip') { it.state = 'skipped'; C.drawMsgs(); return; }
      it.state = 'saving'; C.drawMsgs();
      try { await call(C, '/memory', { text:it.text, kind:it.kind, source:'chat', chat_id:C.S.chatId || undefined }); it.state = 'saved'; }
      catch (er) { it.state = 'ask'; alertLine(C, er.message); }
      C.drawMsgs();
    }
    else if (a === 'about-new') { A.busy = true; drawAbout(C.panel, C); loadAbout(C, true); }
  });
  function alertLine(C, text){ const el = document.getElementById('sm2Toast'); if (el) { el.textContent = text; el.classList.add('is-on'); setTimeout(() => el.classList.remove('is-on'), 3200); } }

  X.addView('x-about', { title:'About you', draw:drawAbout });
  X.addView('x-report', { title:'Atlas report', draw:drawReport });
  X.addCommand({ lab:'About you: what Atlas remembers', group:'Go', run:() => { const C = X.ctx(); if (C) { A.data = null; A.err = ''; C.setView('x-about'); } } });
  X.addCommand({ lab:'Atlas report: score, thumbs and checks', group:'Go', run:() => { const C = X.ctx(); if (C) { R.data = null; R.err = ''; C.setView('x-report'); } } });
  [['Sources only', 'sources only'], ['Write my bio', 'profile bio'], ['Reading level', 'reading level'], ['Job post check', 'job check'], ['Interview prep', 'interview prep'], ['Follow up message', 'follow up'],
   ['Seller net sheet', 'net sheet'], ['Negotiation coach', 'negotiate'], ['Title issue explainer', 'title issue'], ['Holding cost', 'holding cost'], ['Deal stress test', 'stress test'], ['Script tester', 'test script'],
   ['Short clip ideas', 'clip ideas'], ['Mentor mode', 'mentor mode'], ['Sound American', 'sound american'], ['Call review', 'call review'], ['Mentor feedback into rules', 'mentor feedback']]
    .forEach(([lab, word]) => X.addCommand({ lab:'Thinking mode: ' + lab, group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = word + ': ' + t.value.replace(/^[a-z0-9 ]{2,24}:\s*/i, ''); t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0); } }));
  window.AtlasSmart4 = { asFormat, maskPhones };
})();
