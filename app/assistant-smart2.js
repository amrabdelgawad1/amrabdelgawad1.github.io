// Atlas smartness, round 2, page side (Dec 20 2026, from "Atlas idea bank, part 2").
// Shows what the Worker now does on an answer: a private plan (209, 216), a brief of a long chat (412), notes for the dates he
// named (257, 262), his own words (274), a correction noted (287), short answers on a tired day (272), a second look from the
// Deep brain (224), a lesson saved (294), and totals and quotes checked (313, 299). Adds the reason chips under a thumbs down
// with an instant redo (281, 282), the Think harder switch beside Send (240), and the Memory check view in Ctrl K (244, 256).
// Loaded after assistant-smart.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Think harder':'فكّر أعمق', 'The strongest free brains, a plan and two answers for the next question':'أقوى العقول المجانية وخطة وإجابتان للسؤال التالي',
      'Planned the answer first':'خطط للإجابة أولا', 'Brief of earlier messages':'ملخص الرسائل السابقة', 'Read your notes for':'قرأ ملاحظاتك عن',
      'Your words':'كلماتك', 'Correction noted':'تم حفظ التصحيح', 'Kept short, you said you are tired':'إجابة قصيرة لأنك قلت إنك متعب',
      'A second look from the Deep brain':'نظرة ثانية من العقل العميق', 'Lesson saved':'تم حفظ الدرس', 'with a test question':'مع سؤال اختبار',
      'Redone':'أعيدت', 'Thought harder':'فكّر أعمق', 'total fixed':'مجموع تم تصحيحه', 'quote to check':'اقتباس يحتاج مراجعة',
      'What was wrong?':'ما المشكلة؟', 'Wrong':'خطأ', 'Too long':'طويلة جدا', 'Too short':'قصيرة جدا', 'Not my voice':'ليس أسلوبي', 'No source':'بدون مصدر', 'Missed the point':'لم تفهم السؤال',
      'Thanks. Atlas will learn from that.':'شكرا. سيتعلم أطلس من هذا.', 'Asking again with that fixed…':'أسأل من جديد مع إصلاح ذلك…',
      'Asking the Deep brain for a second look…':'أسأل العقل العميق لنظرة ثانية…', 'Planning the answer…':'أخطط للإجابة…',
      'Memory check':'مراجعة الذاكرة', 'Says the same thing twice':'تقول الشيء نفسه مرتين', 'These clash':'متعارضتان', 'Keep this one':'احتفظ بهذه', 'Both are right':'الاثنتان صحيحتان',
      'Check now':'افحص الآن', 'Checked':'آخر فحص', 'Nothing to check. Your memories look consistent.':'لا شيء للمراجعة. ذاكرتك متسقة.', 'suggested':'مقترح',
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
  function toast(text){
    let el = document.getElementById('sm2Toast');
    if (!el) { el = document.createElement('div'); el.id = 'sm2Toast'; el.className = 'sm2-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = text; el.classList.add('is-on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('is-on'), 3200);
  }

  const css = document.createElement('style');
  css.textContent = '.sm2-why{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.4rem 0 0;font-size:.8rem}.sm2-why span{opacity:.8;margin-inline-end:.2rem}' +
    '.sm2-why button{font-size:.78rem;padding:.25rem .6rem;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;opacity:.8}.sm2-why button:hover,.sm2-why button:focus-visible{opacity:1}' +
    '.sm2-hd.is-on{opacity:1;outline:2px solid currentColor;outline-offset:1px}' +
    '.sm2-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);background:var(--p-card,#222);color:inherit;border:1px solid var(--p-line,rgba(127,127,127,.4));border-radius:10px;padding:.55rem .9rem;font-size:.85rem;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:9999}' +
    '.sm2-toast.is-on{opacity:1;transform:translateX(-50%) translateY(0)}.sm2-pair{display:grid;gap:.4rem;margin:.4rem 0}.sm2-pair blockquote{margin:0;padding:.4rem .6rem;border-inline-start:3px solid var(--p-line,rgba(127,127,127,.4));font-size:.88rem}' +
    '.sm2-pair blockquote.is-pick{border-inline-start-color:currentColor}';
  document.head.appendChild(css);

  // ---------------------------------------------------------------- 240 Think harder switch beside Send
  const H = { on:false };
  function drawHarder(C){
    const send = C.q('#asSend'); if (!send || C.q('.sm2-hd')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sm-rs sm2-hd'; b.textContent = C.tr('Think harder'); b.title = C.tr('The strongest free brains, a plan and two answers for the next question');
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { H.on = !H.on; b.classList.toggle('is-on', H.on); b.setAttribute('aria-pressed', String(H.on)); if (C.ask) C.ask.focus(); });
    send.parentNode.insertBefore(b, send);
  }
  function resetHarder(){ H.on = false; const C = X.ctx && X.ctx(); const b = C && C.q('.sm2-hd'); if (b) { b.classList.remove('is-on'); b.setAttribute('aria-pressed', 'false'); } }

  // ---------------------------------------------------------------- wrap the round 1 hooks: mode, redo and the new events
  const S1 = window.AtlasSmart;
  if (!S1) return;
  let pendingRedo = null;
  const mode0 = S1.mode, onEvent0 = S1.onEvent;
  S1.mode = text => {
    const r = mode0(text);
    if (r) { if (H.on) setTimeout(resetHarder, 0); return r; }
    if (H.on || (pendingRedo && pendingRedo.reason === 'harder')) { setTimeout(resetHarder, 0); return 'harder'; }
    return undefined;
  };
  S1.redo = () => { const r = pendingRedo; pendingRedo = null; return r || undefined; };
  S1.onEvent = (j, ans, setState) => {
    const sm = () => (ans.smart = ans.smart || {});
    if (j.r2) {
      const r = j.r2;
      sm().r2 = { plan:!!r.plan, brief:+r.brief || 0, dates:String(r.dates || ''), terms:(r.terms || []).slice(0, 4).map(String), fixed:String(r.fixed || '').slice(0, 200),
        tired:!!r.tired, escalated:!!r.escalated, taught:String(r.taught || '').slice(0, 120), redo:String(r.redo || ''), harder:!!r.harder };
      return true;
    }
    if (j.escalate) { setState('thinking', 'Asking the Deep brain for a second look…'); return true; }
    if (j.taught) { sm().taughtTest = !!j.taught.test; return true; }
    return onEvent0(j, ans, setState);
  };

  // ---------------------------------------------------------------- what shows under an answer
  const REASONS = [['wrong', 'Wrong'], ['long', 'Too long'], ['short', 'Too short'], ['voice', 'Not my voice'], ['source', 'No source'], ['missed', 'Missed the point'], ['harder', 'Think harder']];
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant') return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const T = x => C.esc(C.tr(x)), E = C.esc, bits = [];
    const s = m.smart || {}, r = s.r2, f = s.facts;
    if (r) {
      if (r.harder) bits.push('<span><b>' + T('Thought harder') + '</b></span>');
      if (r.redo) bits.push('<span><b>' + T('Redone') + '</b>: ' + T((REASONS.find(x => x[0] === r.redo) || [0, r.redo])[1]) + '</span>');
      if (r.plan) bits.push('<span>' + T('Planned the answer first') + '</span>');
      if (r.brief) bits.push('<span>' + T('Brief of earlier messages') + ': ' + r.brief + '</span>');
      if (r.dates) bits.push('<span>' + T('Read your notes for') + ' ' + E(r.dates) + '</span>');
      if (r.terms.length) bits.push('<span>' + T('Your words') + ': <span translate="no">' + E(r.terms.join(', ')) + '</span></span>');
      if (r.fixed) bits.push('<span title="' + E(r.fixed) + '"><b>' + T('Correction noted') + '</b>: ' + E(r.fixed.length > 70 ? r.fixed.slice(0, 67) + '...' : r.fixed) + '</span>');
      if (r.tired) bits.push('<span>' + T('Kept short, you said you are tired') + '</span>');
      if (r.escalated) bits.push('<span><b>' + T('A second look from the Deep brain') + '</b></span>');
      if (r.taught) bits.push('<span><b>' + T('Lesson saved') + '</b>: ' + E(r.taught.replace(/^Taught:\s*/, '')) + (s.taughtTest ? ' (' + T('with a test question') + ')' : '') + '</span>');
    }
    if (f) { if (f.totals) bits.push('<span>' + f.totals + ' ' + T('total fixed') + '</span>'); if (f.quotes) bits.push('<span>' + f.quotes + ' ' + T('quote to check') + '</span>'); }
    let h = bits.length ? '<p class="sm-line">' + bits.join('') + '</p>' : '';
    // 281: reason chips right after a thumbs down
    if (m.vote === -1 && !m.why && !m.live) {
      h += '<div class="sm2-why" role="group" aria-label="' + T('What was wrong?') + '"><span>' + T('What was wrong?') + '</span>' +
        REASONS.map(([k, l]) => '<button type="button" data-sm2="why" data-r="' + k + '" data-i="' + i + '">' + T(l) + '</button>').join('') + '</div>';
    }
    return h;
  });

  const snap = m => ({ content:m.content, model:m.model, ms:m.ms, first:m.first, sources:m.sources, id:m.id, brain:m.brain || m.pick });
  const waitVote = async m => { for (let k = 0; k < 20 && !m.voteId && m.vote === -1; k++) await new Promise(r => setTimeout(r, 200)); return m.voteId; };
  async function why(C, i, reason){
    const S = C.S, m = S.msgs[i]; if (!m || m.role !== 'assistant') return;
    const label = (REASONS.find(x => x[0] === reason) || [0, reason])[1];
    m.why = reason; C.drawMsgs();
    // 281: the reason is kept on the thumbs down, so the nightly lessons and tests use it
    waitVote(m).then(id => { if (id) C.safe(C.db().from('assistant_feedback').update({ note:'Reason: ' + label }).eq('id', id)); });
    // 282: the last answer is asked again at once, with the reason fixed
    const last = i === S.msgs.length - 1;
    const prev = S.msgs.slice(0, i).reverse().find(x => x.role === 'user');
    if (!last || S.busy || !prev) { toast(C.tr('Thanks. Atlas will learn from that.')); return; }
    toast(C.tr('Asking again with that fixed…'));
    pendingRedo = { reason, answer:String(m.content || '').slice(0, 3000) };
    const old = S.msgs.pop();
    C.go(prev.content, { again:{ vers:old.vers ? old.vers.slice() : [snap(old)] } });
  }

  // ---------------------------------------------------------------- 244 + 256 Memory check
  const M = { data:null, err:'', busy:false };
  async function loadCheck(C){ M.err = ''; try { M.data = await call(C, '/memory-check'); } catch (e) { M.err = e.message; M.data = { items:[] }; } if (C.S.view === 'x-memcheck') drawCheck(C.panel, C); }
  function drawCheck(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (M.data == null) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadCheck(C); return; }
    const items = M.data.items || [];
    const one = (key, x, side, pick) => '<blockquote class="' + (pick ? 'is-pick' : '') + '">' + E(x.text) + ' <span class="am-hint">(' + E(day(x.at)) + (pick ? ', ' + T('suggested') : '') + ')</span><br>' +
      '<button type="button" class="as-pill" data-sm2="keep" data-k="' + E(key) + '" data-side="' + side + '">' + T('Keep this one') + '</button></blockquote>';
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Memory check') + ' <span>' + items.length + '</span></h3>' +
      '<p class="am-hint">' + T('Each night Atlas looks for saved memories that say the same thing twice or clash, and lists them here. Keeping one removes the other. Nothing changes until you pick.') + '</p>' +
      '<div class="sm-row"><button type="button" class="as-pill" data-sm2="run"' + (M.busy ? ' disabled' : '') + '>' + T('Check now') + '</button>' + (M.data.at ? '<span class="am-hint">' + T('Checked') + ' ' + E(day(M.data.at)) + '</span>' : '') + '</div>' +
      (M.err ? '<p class="as-err">' + E(M.err) + '</p>' : '') + '</section>' +
      '<section class="as-grp">' + (items.length ? items.map(it => { return '<div class="sm-card"><h4>' + T(it.type === 'clash' ? 'These clash' : 'Says the same thing twice') + '</h4>' +
        (it.why ? '<p class="am-hint">' + E(it.why) + '</p>' : '') + '<div class="sm2-pair">' + one(it.key, it.a, 'a', it.keep === 'A') + one(it.key, it.b, 'b', it.keep === 'B') + '</div>' +
        '<button type="button" class="as-pill" data-sm2="both" data-k="' + E(it.key) + '">' + T('Both are right') + '</button></div>'; }).join('')
        : '<p class="am-hint">' + T('Nothing to check. Your memories look consistent.') + '</p>') + '</section>';
  }
  async function resolve(C, key, action){
    M.err = '';
    try { await call(C, '/memory-check/resolve', { key, action }); M.data.items = (M.data.items || []).filter(x => x.key !== key); }
    catch (e) { M.err = e.message; }
    drawCheck(C.panel, C);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm2]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const a = b.dataset.sm2;
    if (a === 'why') why(C, +b.dataset.i, b.dataset.r);
    else if (a === 'keep') resolve(C, b.dataset.k, b.dataset.side === 'a' ? 'remove_b' : 'remove_a');
    else if (a === 'both') resolve(C, b.dataset.k, 'keep_both');
    else if (a === 'run') {
      M.busy = true; drawCheck(C.panel, C);
      call(C, '/memory-check/run', {}).then(() => loadCheck(C)).catch(er => { M.err = er.message; }).finally(() => { M.busy = false; if (C.S.view === 'x-memcheck') drawCheck(C.panel, C); });
    }
  });

  X.addView('x-memcheck', { title:'Memory check', draw:drawCheck });
  X.addCommand({ lab:'Memory check: repeats and clashes', group:'Go', run:() => { const C = X.ctx(); if (C) { M.data = null; C.setView('x-memcheck'); } } });
  X.addCommand({ lab:'Think harder for the next question', group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); setTimeout(() => { drawHarder(C); const b = C.q('.sm2-hd'); if (b && !H.on) b.click(); }, 0); } });
  X.hook('init', C => { drawHarder(C); });
})();
