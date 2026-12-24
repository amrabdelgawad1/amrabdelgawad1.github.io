// Lane 7 batch 17. Database: l7b17 migration (and l7_can_hear from l7b15). Needs extras-core.js, course-list.js and lt1-tools.js first.
//   #publishcal   (Amr) every scheduled module publish and module opening day, in date order
//   #txnotes      a transcript of yours: mark who is speaking, see likely action items, keep highlights
//   #callfind     call library search by objection and outcome, and the highlights Amr shared with the team
//   #realobjections (Amr) a practice seller that raises the objections heard most on real calls, saved switched off
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, f, opt, table, tr, page, errText, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const sel = (name, pairs, cur) => '<select name="' + name + '" data-' + name + '>' + pairs.map(([v, l]) => opt(v, l, String(v) === String(cur))).join('') + '</select>';
  const status = '<p role="status" data-msg></p>';
  const say = (body, t) => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = t; };
  const oops = (body, r) => say(body, errText(r, 'Couldn’t save. Try again.'));
  const mmss = s => Math.floor((+s || 0) / 60) + ':' + String(Math.floor((+s || 0) % 60)).padStart(2, '0');
  const wrap = body => { body.classList.add('l7f'); return body; };
  const ownerOnly = (body, name) => { if (isOwner()) return false; body.innerHTML = card(name, '', empty('This page is Amr’s.')); return true; };
  const at12 = t => new Date(t).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const courseName = key => { const all = Object.values((window.LT1 && window.LT1.COURSES) || {}).concat(window.EXTRA_COURSES || []); const c = all.find(x => x.key === key); return key === 'acq' ? 'The Acquisitions Playbook' : (c && (c.short || c.title || c.name)) || key; };

  // ---------- publishing calendar ----------
  V.publishcal = { title:'Publishing calendar', sec:'owner', async open(el, ok){
    const body = wrap(page(el, 'Learning', 'Publishing calendar', 'What goes live or opens, and when, for every course.'));
    if (ownerOnly(body, 'Publishing calendar')) return;
    const [s, d] = await Promise.all([safe(db().from('course_schedule').select('id,course,module_id,run_at,status,error,done_at').order('run_at', { ascending:false }).limit(300)), safe(db().from('l7_module_dates').select('course,module_id,opens_on,cohort_id').limit(500))]);
    if (ok && !ok()) return;
    if (s.error || d.error) { body.innerHTML = failed(s.error || d.error); return; }
    const today = new Date().toLocaleDateString('en-CA');
    const items = (s.data || []).map(x => ({ t:Date.parse(x.run_at), when:at12(x.run_at), course:x.course, mod:x.module_id, what:'Publishes', state:x.status, ahead:x.status === 'waiting' || x.status === 'running' }))
      .concat((d.data || []).map(x => ({ t:Date.parse(x.opens_on + 'T00:00:00'), when:fmtDay(x.opens_on + 'T12:00:00Z'), course:x.course, mod:x.module_id, what:x.cohort_id ? 'Opens for one group' : 'Opens', state:'', ahead:x.opens_on >= today })));
    const rows = list => table(['When', 'Course', 'Module', 'What'], list.map(x => tr([esc(x.when), esc(courseName(x.course)), esc(x.mod), esc(x.what) + (x.state ? ' ' + pill(x.state, x.state === 'failed' ? 'no' : x.state === 'done' ? 'ok' : 'plain') : '')])));
    const ahead = items.filter(x => x.ahead).sort((a, b) => a.t - b.t), past = items.filter(x => !x.ahead).sort((a, b) => b.t - a.t).slice(0, 40);
    body.innerHTML = card('Coming up', esc(plural(ahead.length, 'date')), ahead.length ? rows(ahead) : empty('Nothing is scheduled.')) + card('Already passed', '', past.length ? rows(past) : empty('Nothing yet.')) +
      '<p class="p-hint"><a href="#builder">Schedule a module in the Course builder</a></p>';
  } };

  // ---------- transcript notes ----------
  const ACTION = /\b(i(?:'|’)?ll|i will|we(?:'|’)?ll|we will|let me|send (?:you|me|over)|call (?:you|me) back|follow up|email (?:you|me)|text (?:you|me)|tomorrow|next week|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b|هبعت|هكلمك|سأرسل|سأتصل/i;
  const R = { id:'' };
  V.txnotes = { title:'Transcript notes', sec:'voice', async open(el, ok){
    const body = wrap(page(el, 'Voice', 'Transcript notes', 'Mark who is speaking, find the promises made, and keep the lines worth hearing again.'));
    async function draw(){
      const l = await safe(db().from('transcripts').select('id,title,owner,created_at').eq('status', 'done').order('created_at', { ascending:false }).limit(100));
      if (ok && !ok()) return;
      if (l.error) { body.innerHTML = failed(l.error); return; }
      const list = l.data || [];
      if (!list.length) { body.innerHTML = card('Transcript notes', '', empty('No finished transcripts yet.') + '<p><a href="#transcripts">Open Transcripts</a></p>'); return; }
      if (!list.some(x => x.id === R.id)) R.id = list[0].id;
      const [t, lab, hi] = await Promise.all([safe(db().from('transcripts').select('id,segments,text,summary,title').eq('id', R.id).maybeSingle()),
        safe(db().from('l7_tx_labels').select('labels').eq('transcript_id', R.id).eq('author', uid()).maybeSingle()),
        safe(db().from('l7_tx_highlights').select('*').eq('transcript_id', R.id).order('start_s'))]);
      if (ok && !ok()) return;
      if (t.error || !t.data || lab.error || hi.error) { body.innerHTML = failed(t.error || lab.error || hi.error); return; }
      const x = t.data, segs = (Array.isArray(x.segments) && x.segments.length ? x.segments : String(x.text || '').split(/(?<=[.?!؟])\s+/).map(s => ({ start:0, text:s }))).filter(s => String(s.text || '').trim()).slice(0, 600);
      const labels = Object.assign({}, (lab.data || {}).labels), marks = hi.data || [];
      const who = i => labels[i] === 'rep' ? 'Rep' : labels[i] === 'other' ? 'Other side' : '';
      const acts = segs.map((s, i) => ({ s, i })).filter(a => ACTION.test(a.s.text));
      const words = r => segs.reduce((n, s, i) => n + (labels[i] === r ? String(s.text).trim().split(/\s+/).length : 0), 0);
      const rep = words('rep'), other = words('other');
      body.innerHTML = '<div class="px-form">' + f('Transcript', sel('tx', list.map(y => [y.id, y.title + ' · ' + fmtDay(y.created_at)]), R.id), 'px-wide') + '</div>' +
        (x.summary ? card('Summary', '', '<p dir="auto">' + esc(x.summary) + '</p>') : '') +
        card('Likely action items', esc(plural(acts.length, 'line')), (acts.length ? '<ul>' + acts.map(a => '<li dir="auto">' + esc(mmss(a.s.start) + (who(a.i) ? ' · ' : '')) + (who(a.i) ? '<span>' + esc(who(a.i)) + '</span>' : '') + ' ' + esc(a.s.text) + '</li>').join('') + '</ul>' + btn('Copy the action items', 'data-copy', true) : empty('No line sounded like a promise or a next step.')) +
          '<p class="p-hint">These are found by matching phrases, so check them against the call.</p>') +
        card('Who is speaking', rep + other ? esc('Rep talked ' + Math.round(100 * rep / (rep + other)) + '% of marked words') : '', '<p class="p-hint">Tap a button on a line to mark the speaker. Keep saves a line as a highlight.</p>' +
          segs.map((s, i) => '<div class="l7f-line"><small>' + esc(mmss(s.start)) + '</small><span dir="auto">' + esc(s.text) + '</span><span class="l7f-acts">' +
            ['rep', 'other'].map(r => '<button type="button" class="p-btn' + (labels[i] === r ? '' : ' is-ghost') + '" data-who="' + r + '" data-i="' + i + '" aria-pressed="' + (labels[i] === r) + '">' + (r === 'rep' ? 'Rep' : 'Other side') + '</button>').join('') +
            btn('Keep', 'data-keep="' + i + '"', true) + '</span></div>').join('')) +
        card('Highlights', esc(plural(marks.length, 'line')), marks.length ? marks.map(m => '<div class="l7f-item"><p dir="auto">' + esc(mmss(m.start_s) + ' · ' + m.body) + '</p>' + (m.shared ? pill('Shared with the team', 'ok') : '') + '<div>' +
          (isOwner() ? btn(m.shared ? 'Stop sharing' : 'Share with the team', 'data-share="' + m.id + '" data-to="' + (m.shared ? '' : '1') + '"', true) + ' ' : '') + btn('Remove', 'data-drop="' + m.id + '"', true) + '</div></div>').join('') +
          (isOwner() ? '<p class="p-hint">Sharing shows that line to everyone who can use the call library. Take out names and addresses first.</p>' : '') : empty('None yet.')) + status;
      body.querySelector('[data-tx]').onchange = e => { R.id = e.target.value; draw(); };
      body.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return;
        let w = null;
        if (b.dataset.who) {
          if (labels[b.dataset.i] === b.dataset.who) delete labels[b.dataset.i]; else labels[b.dataset.i] = b.dataset.who;
          w = await safe(db().from('l7_tx_labels').upsert({ transcript_id:R.id, author:uid(), labels }, { onConflict:'transcript_id,author' }));
        } else if (b.hasAttribute('data-copy')) {
          try { await navigator.clipboard.writeText(acts.map(a => '- ' + a.s.text.trim()).join('\n')); say(body, 'Copied.'); } catch (_) { say(body, 'Couldn’t copy. Select the lines instead.'); }
          return;
        } else if (b.dataset.keep) {
          const s = segs[+b.dataset.keep];
          w = await safe(db().from('l7_tx_highlights').insert({ transcript_id:R.id, start_s:Math.round(+s.start || 0), body:String(s.text).trim().slice(0, 600) }));
        } else if (b.dataset.share !== undefined) w = await safe(db().from('l7_tx_highlights').update({ shared:!!b.dataset.to }).eq('id', +b.dataset.share));
        else if (b.dataset.drop) w = await safe(db().from('l7_tx_highlights').delete().eq('id', +b.dataset.drop));
        else return;
        if (w.error) oops(body, w); else { const y = window.scrollY; await draw(); window.scrollTo(0, y); }
      };
    }
    await draw();
  } };

  // ---------- call library search ----------
  const OUTCOMES = ['Appointment set', 'Offer made', 'Follow up', 'Not interested', 'Not a fit'];
  V.callfind = { title:'Find a call', sec:'scoring', async open(el, ok){
    const body = wrap(page(el, 'Learning', 'Find a call', 'Search the call library by objection and by how the call ended.'));
    const S = { obj:'', out:'' };
    const [c, o, k, h] = await Promise.all([safe(db().rpc('library_calls')), safe(db().from('library_entries').select('id,title').eq('kind', 'objection').eq('active', true).order('sort')),
      safe(db().from('l7_call_outcomes').select('*')), safe(db().from('l7_tx_highlights').select('*').eq('shared', true).order('created_at', { ascending:false }).limit(50))]);
    if (ok && !ok()) return;
    if (c.error || k.error) { body.innerHTML = failed(c.error || k.error); return; }
    const calls = c.data || [], objs = o.data || [], outs = new Map((k.data || []).map(x => [x.upload_id, x.outcome]));
    const objName = id => (objs.find(y => y.id === id) || {}).title || 'Objection';
    function draw(){
      const list = calls.filter(x => (!S.obj || (x.objections || []).includes(+S.obj)) && (!S.out || outs.get(x.upload_id) === S.out));
      body.innerHTML = '<div class="px-form">' + f('Objection', sel('obj', [['', 'Any objection']].concat(objs.map(y => [y.id, y.title])), S.obj)) + f('Outcome', sel('out', [['', 'Any outcome']].concat(OUTCOMES.map(y => [y, y])), S.out)) + '</div>' +
        card(plural(list.length, 'call'), '', (list.length ? list.slice(0, 60).map(x => '<div class="l7f-item"><b dir="auto">' + esc((x.rep ? x.rep + ' · ' : '') + x.title) + '</b><small>' + esc([fmtDay(x.created_at), x.total != null ? x.total + ' of 50' : ''].filter(Boolean).join(' · ')) + '</small>' +
          '<p>' + (outs.get(x.upload_id) ? pill(outs.get(x.upload_id), 'ok') + ' ' : '') + (x.objections || []).map(i => pill(objName(i), 'plain')).join(' ') + '</p><div>' + btn('Play', 'data-play="' + x.upload_id + '"') + '</div>' +
          (isOwner() ? '<label class="l7f-out"><span>Outcome</span>' + sel('set', [['', 'Not set']].concat(OUTCOMES.map(y => [y, y])), outs.get(x.upload_id) || '').replace('data-set', 'data-set="' + x.upload_id + '"') + '</label>' : '') + '</div>').join('') : empty('No calls match.')) +
          '<audio controls preload="none" data-audio hidden></audio><p class="p-hint"><a href="#calllib">Tag objections in the call library</a></p>') +
        card('Highlights from transcripts', '', (h.data || []).length ? h.data.map(x => '<p class="l7f-item" dir="auto">' + esc(x.body) + '</p>').join('') : empty('Nothing shared yet.')) + status;
      body.querySelector('[data-obj]').onchange = e => { S.obj = e.target.value; draw(); };
      body.querySelector('[data-out]').onchange = e => { S.out = e.target.value; draw(); };
    }
    body.onchange = async e => {
      const t = e.target.closest('select[data-set]'); if (!t) return;
      const id = t.dataset.set;
      const w = await safe(t.value ? db().from('l7_call_outcomes').upsert({ upload_id:id, outcome:t.value }, { onConflict:'upload_id' }) : db().from('l7_call_outcomes').delete().eq('upload_id', id));
      if (w.error) return oops(body, w);
      if (t.value) outs.set(id, t.value); else outs.delete(id); draw();
    };
    body.onclick = async e => {
      const b = e.target.closest('[data-play]'); if (!b) return;
      const x = calls.find(y => y.upload_id === b.dataset.play), a = body.querySelector('[data-audio]'), url = x && await PX.signed(db(), x.path);
      if (!url) return say(body, 'Couldn’t open the recording.');
      a.src = url; a.hidden = false; a.play().catch(() => {});
    };
    draw();
  } };

  // ---------- practice the objections heard on real calls ----------
  V.realobjections = { title:'Real call objections', sec:'owner', async open(el, ok){
    const body = wrap(page(el, 'Practice', 'Real call objections', 'Make a practice seller that raises what real sellers raised most. It uses your objection names only, never words from a call.'));
    if (ownerOnly(body, 'Real call objections')) return;
    async function draw(done){
      const [c, o, s] = await Promise.all([safe(db().rpc('library_calls')), safe(db().from('library_entries').select('id,title').eq('kind', 'objection')), safe(db().from('roleplay_scenarios').select('*').order('created_at'))]);
      if (ok && !ok()) return;
      if (c.error || o.error || s.error) { body.innerHTML = failed(c.error || o.error || s.error); return; }
      const count = new Map(); (c.data || []).forEach(x => (x.objections || []).forEach(i => count.set(i, (count.get(i) || 0) + 1)));
      const top = [...count].map(([i, n]) => ({ title:((o.data || []).find(y => y.id === i) || {}).title, n })).filter(x => x.title).sort((a, b) => b.n - a.n).slice(0, 4);
      const all = s.data || [], base = all.filter(x => !/ \((?:real objections|hard mode)\)$/.test(x.title)), made = all.filter(x => / \(real objections\)$/.test(x.title));
      body.innerHTML = (done ? '<p role="status">' + esc(done) + '</p>' : '') +
        card('Heard most on tagged calls', '', top.length ? table(['Objection', 'Calls'], top.map(x => tr([esc(x.title), esc(x.n)]))) : empty('Tag objections on some calls in the call library first.')) +
        (top.length && base.length ? card('Make the seller', 'saved switched off', '<form class="px-form" data-add>' + f('Start from', sel('base', base.map(x => [x.id, x.title]), ''), 'px-wide') + '<button class="p-btn" type="submit">Make it</button></form>') : '') +
        card('Made so far', esc(plural(made.length, 'scenario')), made.length ? made.map(x => '<div class="l7f-item"><b dir="auto">' + esc(x.title) + '</b> ' + pill(x.active ? 'On' : 'Off', x.active ? 'ok' : 'plain') +
          '<details><summary>Read it</summary><p dir="auto">' + esc(x.hidden || '') + '</p></details><div>' + btn(x.active ? 'Switch off' : 'Switch on', 'data-on="' + x.id + '" data-to="' + (x.active ? '' : '1') + '"', x.active) + '</div></div>').join('') : empty('None yet.')) + status;
      const form = body.querySelector('[data-add]');
      if (form) form.onsubmit = async e => {
        e.preventDefault(); const x = base.find(y => String(y.id) === form.elements.base.value); if (!x) return;
        const title = x.title.slice(0, 80) + ' (real objections)', hidden = ((x.hidden || '') + ' During the call, raise these objections in your own words, one at a time: ' + top.map(y => y.title).join('; ') + '.').trim();
        if (all.some(y => y.title === title)) return say(body, 'That copy already exists.');
        if (hidden.length > 1500) return say(body, 'This seller’s hidden notes are too long to add more. Pick another one.');
        const row = { title, kind:x.kind, level:x.level, seller:x.seller, know:x.know, goal:x.goal, hidden, active:false };
        if (x.track) row.track = x.track;
        const w = await safe(db().from('roleplay_scenarios').insert(row));
        if (w.error) oops(body, w); else draw('Saved switched off. Read it, then switch it on.');
      };
      body.onclick = async e => { const b = e.target.closest('[data-on]'); if (!b) return; const w = await safe(db().from('roleplay_scenarios').update({ active:!!b.dataset.to }).eq('id', b.dataset.on)); if (w.error) oops(body, w); else draw(); };
    }
    await draw();
  } };
})();
