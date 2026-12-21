// Atlas smartness, round 5, page side (Dec 20 2026, from "Atlas idea bank, part 2").
// Memory timeline with each memory's type, part of life and importance, and Remove (253, 254, 263, 278); knowledge health
// with old sources and the gaps list (311, 329, 327); the deadline radar for the next 7 days and the someday list (384, 406);
// brains status (428); what Atlas stores and where (623); a short line under answers that a round 5 check touched
// (212, 245, 343, 485, 491); and Ctrl K commands for the round 5 thinking modes (633, 539, 540, 646, 512, 228).
// Loaded after assistant-smart4.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Memory timeline':'خط زمني للذاكرة', 'Remove':'احذف', 'Removed':'تم الحذف', 'importance':'الأهمية', 'Knowledge health':'صحة المعرفة', 'Older than 6 months':'أقدم من 6 أشهر',
      'Questions to fill':'أسئلة تحتاج إجابة', 'Ask Atlas':'اسأل أطلس', 'Deadline radar':'رادار المواعيد', 'Next 7 days':'الأيام السبعة القادمة', 'Late':'متأخر', 'Your calendar':'تقويمك',
      'Someday list':'قائمة يوما ما', 'Brains status':'حالة العقول', 'Units left today':'الوحدات المتبقية اليوم', 'What Atlas stores':'ما يحفظه أطلس', 'Join into one':'ادمجهما في واحدة',
      'Added a part the first answer missed':'أضاف جزءا فاته الرد الأول', 'Kept the same core answer as on':'حافظ على نفس الإجابة كما في', 'Counted by code':'تم الحساب بالكود', 'Nothing here.':'لا شيء هنا.',
      'rule':'قاعدة', 'preference':'تفضيل', 'person':'شخص', 'project':'مشروع', 'fact':'معلومة', 'deals':'صفقات', 'courses':'كورسات', 'work':'عمل', 'personal':'شخصي', 'general':'عام',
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
  const day = iso => { if (!iso) return ''; const d = new Date(String(iso).length === 10 ? iso + 'T12:00:00Z' : iso); return isNaN(d) ? String(iso).slice(0, 10) : d.toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric' }); };
  const css = document.createElement('style');
  css.textContent = '.sm5-chip{display:inline-block;font-size:.7rem;padding:.05rem .45rem;border-radius:999px;border:1px solid currentColor;opacity:.7;margin-inline-end:.25rem}' +
    '.sm5-late{color:var(--danger,#c0392b);font-weight:600}.sm5-line{font-size:.76rem;opacity:.7;margin:.3rem 0 0}.sm5-tbl{width:100%;border-collapse:collapse;font-size:.84rem}' +
    '.sm5-tbl td,.sm5-tbl th{padding:.3rem .4rem;border-bottom:1px solid rgba(127,127,127,.25);text-align:start}.sm5-score{font-variant-numeric:tabular-nums;opacity:.7;font-size:.76rem}';
  document.head.appendChild(css);
  const pane = (C, view, fn) => { if (C.S.view === view) fn(C.panel, C); };
  const loadInto = (st, C, path, view, fn) => { call(C, path).then(d => { st.data = d; st.err = ''; }).catch(e => { st.err = e.message; st.data = st.data || {}; }).finally(() => pane(C, view, fn)); };

  // ---------------------------------------------------------------- a line under answers a round 5 check touched
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r5) { ans.smart = ans.smart || {}; ans.smart.r5 = j.r5; return true; }
    return onEvent0(j, ans, setState);
  };
  X.hook('msg', m => {
    if (!m || m.role !== 'assistant' || m.live || !m.smart || !m.smart.r5) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const r = m.smart.r5, b = [];
    if (r.self) b.push(C.tr('Added a part the first answer missed'));
    if (r.prior) b.push(C.tr('Kept the same core answer as on') + ' ' + day(r.prior));
    if (r.measured) b.push(C.tr('Counted by code'));
    return b.length ? '<p class="sm5-line">' + C.esc(b.join(' · ')) + '</p>' : '';
  });

  // ---------------------------------------------------------------- 253 + 254 + 263 + 278 memory timeline
  const MT = { data:null, err:'', gone:{} };
  function drawTimeline(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!MT.data && !MT.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadInto(MT, C, '/memory-timeline', 'x-memtime', drawTimeline); return; }
    const d = MT.data || {}, types = d.types || {};
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Memory timeline') + ' <span>' + (d.total || 0) + '</span></h3>' +
      '<p class="am-hint">' + T('What Atlas learned about you, day by day. Each memory shows its type, the part of your life it belongs to and how important Atlas thinks it is. Memories from another part of your life stay out of an answer.') + '</p>' +
      '<p>' + Object.keys(types).map(k => '<span class="sm5-chip">' + T(k) + ' ' + types[k] + '</span>').join('') + '</p>' + (MT.err ? '<p class="as-err">' + E(MT.err) + '</p>' : '') + '</section>' +
      ((d.days || []).length ? d.days.map(g => '<section class="as-grp"><h3>' + E(day(g.day)) + '</h3><ul class="am-steps">' + g.items.map(x => '<li>' +
        '<span class="sm5-chip">' + T(x.type) + '</span><span class="sm5-chip">' + T(x.scope) + '</span>' + E(x.text) + ' <span class="sm5-score">' + T('importance') + ' ' + x.score + '</span> ' +
        (MT.gone[x.id] ? '<b>' + T('Removed') + '</b>' : '<button type="button" class="as-pill" data-sm5="mdel" data-id="' + E(x.id) + '">' + T('Remove') + '</button>') + '</li>').join('') + '</ul></section>').join('')
        : '<section class="as-grp"><p class="am-hint">' + T('Nothing here.') + '</p></section>');
  }

  // ---------------------------------------------------------------- 311 + 329 + 327 knowledge health and gaps
  const KH = { data:null, err:'' };
  function drawHealth(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!KH.data && !KH.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadInto(KH, C, '/knowledge-health', 'x-knowhealth', drawHealth); return; }
    const d = KH.data || {};
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Knowledge health') + '</h3>' + (KH.err ? '<p class="as-err">' + E(KH.err) + '</p>' : '') +
      '<table class="sm5-tbl"><tr><th>' + T('Group') + '</th><th>' + T('Sources') + '</th><th>' + T('Newest') + '</th><th>' + T('Older than 6 months') + '</th></tr>' +
      (d.groups || []).map(g => '<tr><td>' + T(g.group) + '</td><td>' + g.sources + '</td><td>' + E(day(g.newest)) + '</td><td>' + (g.stale || '') + '</td></tr>').join('') + '</table></section>' +
      '<section class="as-grp"><h3>' + T('Older than 6 months') + ' <span>' + (d.staleCount || 0) + '</span></h3><p class="am-hint">' + T('Facts like prices, laws and rates change. Refresh the ones you still use by saving the page again in Knowledge.') + '</p>' +
      ((d.stale || []).length ? '<ul class="am-steps">' + d.stale.map(x => '<li>' + E(x.title) + ' <span class="am-hint">(' + E(day(x.at)) + ')</span>' + (x.url ? ' <span class="am-hint" translate="no">' + E(String(x.url).replace(/^https?:\/\//, '').slice(0, 60)) + '</span>' : '') + '</li>').join('') + '</ul>' : '<p class="am-hint">' + T('Nothing here.') + '</p>') + '</section>' +
      '<section class="as-grp"><h3>' + T('Questions to fill') + ' <span>' + (d.gaps || []).length + '</span></h3><p class="am-hint">' + T('Questions Atlas was not sure about or got a thumbs down on. Teach Atlas the answer, or ask again.') + '</p>' +
      ((d.gaps || []).length ? '<ul class="am-steps">' + d.gaps.map(x => '<li>' + E(x.q) + ' <span class="am-hint">(' + E(C.tr(x.why)) + ', ' + E(day(x.at)) + ')</span> <button type="button" class="as-pill" data-sm5="askq" data-q="' + E(x.q) + '">' + T('Ask Atlas') + '</button></li>').join('') + '</ul>' : '<p class="am-hint">' + T('Nothing here.') + '</p>') + '</section>';
  }

  // ---------------------------------------------------------------- 384 + 406 deadline radar and the someday list
  const RD = { data:null, err:'' };
  const KINDS = { Task:'#tasks', Invoice:'#invoices', Callback:'#callbacks', Reminder:'#assistant', Client:'#clients', Job:'#jobhunt', Money:'#overview' };
  function drawRadar(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!RD.data && !RD.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadInto(RD, C, '/radar', 'x-radar', drawRadar); return; }
    const d = RD.data || {}, by = new Map();
    for (const x of d.items || []) { const k = x.late ? 'late' : x.when; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    const link = x => { const h = x.link || KINDS[x.kind] || '#'; return /^#[a-z0-9/_-]*$/i.test(h) ? '/app/' + h : '/app/'; };
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Deadline radar') + ' <span>' + (d.items || []).length + '</span></h3><p class="am-hint">' + T('Everything due in the next 7 days from your portal and your Google Calendar.') + (d.late ? ' <span class="sm5-late">' + d.late + ' ' + T('Late') + '</span>' : '') + '</p>' + (RD.err ? '<p class="as-err">' + E(RD.err) + '</p>' : '') + '</section>' +
      ([...by].map(([k, list]) => '<section class="as-grp"><h3' + (k === 'late' ? ' class="sm5-late"' : '') + '>' + (k === 'late' ? T('Late') : E(day(k))) + '</h3><ul class="am-steps">' +
        list.map(x => '<li><span class="sm5-chip">' + T(x.kind) + '</span><a href="' + E(link(x)) + '">' + E(x.what) + '</a>' + (x.late ? ' <span class="am-hint">(' + E(day(x.when)) + ')</span>' : '') + '</li>').join('') + '</ul></section>').join('') ||
        '<section class="as-grp"><p class="am-hint">' + T('Nothing here.') + '</p></section>') +
      (d.calendar ? '<section class="as-grp"><h3>' + T('Your calendar') + '</h3><p style="white-space:pre-line">' + E(d.calendar) + '</p></section>' : '') +
      '<section class="as-grp"><h3>' + T('Someday list') + ' <span>' + (d.someday || []).length + '</span></h3><p class="am-hint">' + T('Tell Atlas "someday: …" to add one. Your monthly review brings the list back.') + '</p>' +
      ((d.someday || []).length ? '<ul class="am-steps">' + d.someday.map(x => '<li>' + E(x.text) + ' <span class="am-hint">(' + E(day(x.at)) + ')</span></li>').join('') + '</ul>' : '') + '</section>' +
      // round 6 (idea 407): the bucket list
      '<section class="as-grp"><h3>' + T('Bucket list') + ' <span>' + (d.bucket || []).length + '</span></h3><p class="am-hint">' + T('Tell Atlas "bucket list: …" to add one.') + '</p>' +
      ((d.bucket || []).length ? '<ul class="am-steps">' + d.bucket.map(x => '<li>' + E(x.text) + ' <span class="am-hint">(' + E(day(x.at)) + ')</span></li>').join('') + '</ul>' : '') + '</section>';
  }

  // ---------------------------------------------------------------- 428 brains status
  const BS = { data:null, err:'' };
  function drawBrains(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!BS.data && !BS.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; loadInto(BS, C, '/brains', 'x-brains', drawBrains); return; }
    const d = BS.data || {}, u = d.units || {};
    panel.innerHTML = '<section class="as-grp"><h3>' + T('Brains status') + '</h3>' + (BS.err ? '<p class="as-err">' + E(BS.err) + '</p>' : '') +
      '<p>' + T('Units left today') + ': <b>' + (u.left != null ? u.left.toLocaleString() : '?') + '</b> / ' + (u.limit || 10000).toLocaleString() + '</p>' +
      '<table class="sm5-tbl"><tr><th>' + T('Brain') + '</th><th>' + T('State') + '</th><th>' + T('Calls today') + '</th><th>' + T('Errors') + '</th></tr>' +
      (d.brains || []).map(b => '<tr><td>' + E(b.name) + '</td><td>' + T(b.state) + (b.resting && b.resting.length ? '<br><span class="am-hint" translate="no">' + E(b.resting.map(r => r.model).join(', ')) + '</span>' : '') + '</td><td>' + b.calls + '</td><td>' + b.errors + '</td></tr>').join('') + '</table>' +
      (d.openrouter ? '<p>' + T('Free OpenRouter models') + ': <b>' + d.openrouter.n + '</b> <span class="am-hint">(' + E(day(d.openrouter.at)) + ')</span>' + (d.openrouter.gone && d.openrouter.gone.length ? '<br><span class="am-hint">' + T('No longer free') + ': <span translate="no">' + E(d.openrouter.gone.slice(0, 6).join(', ')) + '</span></span>' : '') + '</p>' : '') +
      '<p class="am-hint">' + T('A brain that hits its free daily limit rests for 3 hours, and Atlas moves to the next one by itself.') + '</p></section>';
  }

  // ---------------------------------------------------------------- 623 what Atlas stores
  const STORE = [
    ['Chats and messages', 'Your Atlas database (Supabase)', 'Until you delete the chat'],
    ['Memories, rules and people cards', 'Your Atlas database', 'Until you remove them (Memory, Memory timeline, Forget)'],
    ['Knowledge (your notes, courses, saved pages, chat summaries)', 'Your Atlas database', 'Until you remove the source'],
    ['Thumbs, reasons and test questions', 'Your Atlas database', 'Until you delete them'],
    ['Activity log (what Atlas read and did)', 'Your Atlas database', 'Kept as a record'],
    ['Files you upload', 'Atlas private files (Cloudflare)', 'Until you delete the file'],
    ['Small settings and day markers (corrections, your words, alerts)', 'Your Atlas database', 'Day markers are cleared after 3 days'],
    ['Nightly backups', 'Your Google Drive (newest 30), or Atlas files (newest 14) when Drive is full', 'Older ones are removed'],
    ['Gmail, Calendar and Drive', 'Read only, when you ask; nothing is copied unless you save it', 'Not stored'],
    ['Telegram', 'Messages go to your linked chat only', 'Kept by Telegram'],
  ];
  function drawStore(panel, C){
    const T = s => C.esc(C.tr(s));
    panel.innerHTML = '<section class="as-grp"><h3>' + T('What Atlas stores') + '</h3><p class="am-hint">' + T('Passwords, card numbers and ID numbers never go into memory.') + '</p>' +
      '<table class="sm5-tbl"><tr><th>' + T('What') + '</th><th>' + T('Where') + '</th><th>' + T('How long') + '</th></tr>' + STORE.map(r => '<tr><td>' + T(r[0]) + '</td><td>' + T(r[1]) + '</td><td>' + T(r[2]) + '</td></tr>').join('') + '</table></section>';
  }

  // ---------------------------------------------------------------- clicks
  function putAsk(C, text){
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-sm5]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const a = b.dataset.sm5;
    if (a === 'mdel') {
      b.disabled = true;
      try { await call(C, '/forget', { kind:'memory', id:b.dataset.id }); MT.gone[b.dataset.id] = true; } catch (er) { MT.err = er.message; }
      drawTimeline(C.panel, C);
    } else if (a === 'askq') putAsk(C, b.dataset.q || '');
  });

  const fresh = (st, view) => () => { const C = X.ctx(); if (C) { st.data = null; st.err = ''; C.setView(view); } };
  X.addView('x-memtime', { title:'Memory timeline', draw:drawTimeline });
  X.addView('x-knowhealth', { title:'Knowledge health', draw:drawHealth });
  X.addView('x-radar', { title:'Deadline radar', draw:drawRadar });
  X.addView('x-brains', { title:'Brains status', draw:drawBrains });
  X.addView('x-store', { title:'What Atlas stores', draw:drawStore });
  X.addCommand({ lab:'Memory timeline: what Atlas learned by day', group:'Go', run:() => { MT.gone = {}; fresh(MT, 'x-memtime')(); } });
  X.addCommand({ lab:'Knowledge health: old sources and gaps', group:'Go', run:fresh(KH, 'x-knowhealth') });
  X.addCommand({ lab:'Deadline radar: due in the next 7 days', group:'Go', run:fresh(RD, 'x-radar') });
  X.addCommand({ lab:'Brains status: which brains are ready', group:'Go', run:fresh(BS, 'x-brains') });
  X.addCommand({ lab:'What Atlas stores and for how long', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-store'); } });
  [['Repurpose a lesson', 'repurpose'], ['LinkedIn outreach', 'linkedin outreach'], ['Client research card', 'client card'], ['SOP writer', 'sop'], ['Video script with length', 'video script'], ['Explain with an analogy', 'analogy']]
    .forEach(([lab, word]) => X.addCommand({ lab:'Thinking mode: ' + lab, group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = word + ': ' + t.value.replace(/^[a-z0-9 ]{2,24}:\s*/i, ''); t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0); } }));
  X.addCommand({ lab:'Add to my someday list', group:'Do', run:() => { const C = X.ctx(); if (C) putAsk(C, 'someday: '); } });
})();
