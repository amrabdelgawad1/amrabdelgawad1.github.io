// Lane 7 batch 16. Database: l7b16 migration. Needs extras-core.js, course-list.js, lt1-tools.js and l8b3-study.js first.
//   #rpsituations  (Amr) practice sellers by state and situation, saved switched off until he reads them
//   #scoresuggest  (Amr) paste a call transcript and get suggested marks from the free AI share; nothing is saved
//   #listening     teaching clips that pause at a question (questions written by Amr)
//   #stories       short branching role plays with points (Amr writes them; off until he switches one on)
//   #finalexam     a timed exam drawn from a course's module questions, for courses Amr switches on
//   #coursesurvey  a learner's course survey and optional testimonial; nothing is published from here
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
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const secs = t => { const m = String(t || '').trim().match(/^(?:(\d{1,3}):)?(\d{1,4})$/); return m ? (+m[1] || 0) * 60 + +m[2] : NaN; };
  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const courses = () => {
    const lt = Object.values((window.LT1 && window.LT1.COURSES) || {}).filter(c => c.player && c.key !== 'psy').map(c => [c.key, c.short]);
    return lt.concat((window.EXTRA_COURSES || []).filter(c => !lt.some(b => b[0] === c.key)).map(c => [c.key, c.short || c.title]));
  };
  const cname = key => (courses().find(c => c[0] === key) || [key, key])[1];
  const wrap = body => { body.classList.add('l7m'); return body; };
  const ownerOnly = (body, name) => { if (isOwner()) return false; body.innerHTML = card(name, '', empty('This page is Amr’s.')); return true; };

  // ---------- practice sellers by state and situation ----------
  const SITUATIONS = {
    probate:{ name:'Probate', seller:'Renee, who is settling her late mother’s house.', know:'The house is in probate and has been empty for months.', goal:'A time to walk the house, and who else must sign.',
      hidden:'Your mother died eight months ago and you are the executor. Your brother wants to keep the house and you do not. The roof leaks and you pay the utilities from your own pocket. You live two hours away. Talking about your mother upsets you, and you close up if the caller rushes to price.' },
    landlord:{ name:'Tired landlord', seller:'Victor, who owns one rental house.', know:'He answered a letter about buying rentals.', goal:'His price range and a follow up date.',
      hidden:'Your tenant is three months behind and damaged the kitchen. You are tired of repairs and late night calls. You still owe on the mortgage. You would sell with the tenant in place if the number covers the loan. You do not want to evict anyone yourself.' },
    behind:{ name:'Behind on payments', seller:'Tasha, a homeowner who is behind on the mortgage.', know:'A public notice shows the loan is in default.', goal:'She agrees to a call where she shares the payoff letter.',
      hidden:'You are four payments behind after losing overtime. You are embarrassed and have ignored the bank’s letters. You want to stay in the school district and fear you will get nothing. Several investors have called and you trust none of them.' },
    divorce:{ name:'Divorce', seller:'Chris, who co-owns a house with a former partner.', know:'The house was listed once and did not sell.', goal:'Both owners on the next call.',
      hidden:'The divorce is not final and your former partner must agree to any sale. You want it done in two months. The listing failed because of the old furnace. You avoid speaking to your former partner and prefer someone else explains the offer.' },
    violations:{ name:'Code violations', seller:'Mr. Alvarez, who owns a vacant house with a city notice on it.', know:'The city has posted violations on the property.', goal:'A walkthrough with a date and time.',
      hidden:'The city fines you every month and you cannot afford the repairs. Squatters got in once. You think the house is worth what the neighbour’s renovated one sold for, and you need to be shown the difference gently.' },
    inherited:{ name:'Inherited land', seller:'Paula, who inherited a few acres she has never visited.', know:'Taxes on the lot are unpaid.', goal:'She sends the parcel number and agrees to a call with numbers.',
      hidden:'You owe two years of taxes and do not know where the corners are. A cousin once said it is worth a lot. You do not know if it has road access. You would sell quickly if closing costs are not yours.' },
  };
  const STATES = ['Ohio', 'Michigan', 'Texas', 'Florida', 'Georgia', 'North Carolina', 'Arizona', 'Tennessee', 'Indiana', 'Missouri', 'Alabama', 'Pennsylvania'];
  const situationTitle = x => Object.values(SITUATIONS).some(s => x.title.indexOf(s.name + ' in ') === 0);
  V.rpsituations = { title:'Sellers by state', sec:'owner', async open(el, ok){
    const body = wrap(page(el, 'Practice', 'Sellers by state', 'A practice seller for a state and a situation. Saved switched off until you read it.'));
    if (ownerOnly(body, 'Sellers by state')) return;
    async function draw(){
      const r = await safe(db().from('roleplay_scenarios').select('*').order('created_at'));
      if (ok && !ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const all = r.data || [], list = all.filter(situationTitle);
      body.innerHTML = card('Make one', '', '<form class="px-form" data-add>' + f('Situation', sel('sit', Object.entries(SITUATIONS).map(([k, s]) => [k, s.name]), 'probate')) + f('State', sel('state', STATES.map(s => [s, s]), 'Ohio')) +
          f('Level', sel('level', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], 'medium')) + '<button class="p-btn" type="submit">Make it</button></form>') +
        card('By state and situation', esc(plural(list.length, 'scenario')), list.length ? list.map(x => '<div class="l7m-item"><b dir="auto">' + esc(x.title) + '</b> ' + pill(x.active ? 'On' : 'Off', x.active ? 'ok' : 'plain') +
          '<details><summary>Read it</summary>' + [['Who they are', x.seller], ['What the caller knows', x.know], ['A good call ends with', x.goal], ['Hidden from the caller', x.hidden]].map(([h, v]) => '<p><b>' + h + ':</b> <span dir="auto">' + esc(v || '') + '</span></p>').join('') + '</details>' +
          '<div>' + btn(x.active ? 'Switch off' : 'Switch on', 'data-on="' + x.id + '" data-to="' + (x.active ? '' : '1') + '"', x.active) + '</div></div>').join('') : empty('None yet.')) + status;
      body.querySelector('[data-add]').onsubmit = async e => {
        e.preventDefault(); const v = e.target.elements, s = SITUATIONS[v.sit.value], state = v.state.value, title = s.name + ' in ' + state;
        if (all.some(y => y.title === title)) return say(body, 'That one already exists.');
        const w = await safe(db().from('roleplay_scenarios').insert({ title, kind:v.sit.value === 'inherited' ? 'land' : 'house', level:v.level.value, seller:s.seller, know:s.know + ' It is in ' + state + '.', goal:s.goal, hidden:s.hidden + ' The property is in ' + state + '.', active:false }));
        if (w.error) oops(body, w); else draw();
      };
      body.onclick = async e => { const b = e.target.closest('[data-on]'); if (!b) return; const w = await safe(db().from('roleplay_scenarios').update({ active:!!b.dataset.to }).eq('id', b.dataset.on)); if (w.error) oops(body, w); else draw(); };
    }
    await draw();
  } };

  // ---------- suggested marks from a transcript ----------
  const API = 'https://amr-roleplay.amrabdelgawad423.workers.dev';
  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  // "Rep: hello" / "Seller: who is this" lines; a line with no label continues the one before it
  function readCall(text){
    const out = [];
    String(text || '').split('\n').forEach(line => {
      const t = line.trim(); if (!t) return;
      const m = t.match(/^(rep|me|caller|agent|seller|owner|lead)\s*:\s*(.*)$/i);
      if (m) out.push({ r:/^(rep|me|caller|agent)$/i.test(m[1]) ? 'rep' : 'seller', t:m[2] });
      else if (out.length) out[out.length - 1].t += ' ' + t;
    });
    return out.filter(x => x.t);
  }
  V.scoresuggest = { title:'Suggested marks', sec:'owner', async open(el){
    const body = wrap(page(el, 'Practice', 'Suggested marks', 'A first opinion on a call before you score it yourself.'));
    if (ownerOnly(body, 'Suggested marks')) return;
    body.innerHTML = card('Paste the transcript', '', '<form data-go>' + f('One line a turn, starting with Rep: or Seller:', '<textarea name="t" rows="12" maxlength="14000" required></textarea>', 'px-wide') +
      '<p class="p-hint">The text goes to the free AI on your Cloudflare account and uses part of today’s practice share. Nothing is saved. Take out names and phone numbers first.</p><button class="p-btn" type="submit">Suggest marks</button></form>') + '<div data-out></div>' + status;
    const form = body.querySelector('[data-go]');
    form.onsubmit = async e => {
      e.preventDefault();
      const lines = readCall(form.elements.t.value);
      if (lines.filter(x => x.r === 'rep').length < 4) return say(body, 'Add at least four lines that start with Rep:.');
      const b = form.querySelector('button'); b.disabled = true; say(body, 'Scoring…');
      let j = null;
      try {
        const s = await db().auth.getSession(), tk = s && s.data && s.data.session && s.data.session.access_token;
        const r = await fetch(API + '/suggest', { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + tk }, body:JSON.stringify({ transcript:lines }) });
        j = await r.json().catch(() => null);
        if (!r.ok) j = { error:(j && (j.message || j.error)) || '' };
      } catch (_) { j = null; }
      b.disabled = false;
      if (!j || j.error) return say(body, (j && j.error) || 'Couldn’t reach the practice service. Try again.');
      say(body, '');
      const n = j.notes || {};
      body.querySelector('[data-out]').innerHTML = card('Suggested: ' + (+j.total || 0) + ' of 50', 'a suggestion, not a score', (n.summary ? '<p dir="auto">' + esc(n.summary) + '</p>' : '') +
        PARTS.map((p, i) => '<div class="l7m-item"><b>' + esc(p) + ' ' + esc((+j.marks[i] || 0) + '/5') + '</b><p dir="auto">' + esc((n.parts || [])[i] || '') + '</p></div>').join('') + '<p><a href="#scoring">Score it yourself on Call scoring</a></p>');
    };
  } };

  // ---------- listening drills: a clip stops at each question ----------
  V.listening = { title:'Listening drills', sec:'scoring', async open(el, ok){
    const body = wrap(page(el, 'Learning', 'Listening drills', 'Hear a moment from a real call. It stops and asks you a question.'));
    let cur = '';
    async function draw(){
      const [c, k, q] = await Promise.all([safe(db().rpc('library_calls')), safe(db().from('l7_call_clips').select('*').order('created_at')), safe(db().from('l7_clip_questions').select('*').order('at_s'))]);
      if (ok && !ok()) return;
      if (c.error || k.error || q.error) { body.innerHTML = failed(c.error || k.error || q.error); return; }
      const calls = c.data || [], clips = (k.data || []).filter(x => calls.some(y => y.upload_id === x.upload_id)), qs = q.data || [];
      const list = isOwner() ? clips : clips.filter(x => qs.some(y => +y.clip_id === +x.id));
      if (!list.length) { body.innerHTML = card('Listening drills', '', empty(isOwner() ? 'Make a teaching clip first, then add questions to it here.' : 'No listening drills yet.')); return; }
      const clip = list.find(x => String(x.id) === cur) || list[0]; cur = String(clip.id);
      const stops = qs.filter(x => +x.clip_id === +clip.id);
      body.innerHTML = '<div class="px-form">' + f('Clip', sel('clip', list.map(x => [x.id, x.title]), cur), 'px-wide') + '</div>' +
        card(clip.title, esc(plural(stops.length, 'question')), (clip.note ? '<p dir="auto">' + esc(clip.note) + '</p>' : '') + '<audio controls preload="none" data-audio hidden></audio><p>' + btn('Start', 'data-play') + '</p><div data-q></div>') +
        (isOwner() ? card('Questions for this clip', 'only you see this', stops.map(x => '<div class="l7m-item"><b dir="auto">' + esc(mmss(x.at_s) + ' · ' + x.question) + '</b><p dir="auto">' + esc(x.answer) + '</p>' + btn('Remove', 'data-drop="' + x.id + '"', true) + '</div>').join('') +
          '<form class="px-form" data-add>' + f('Stop at (minutes:seconds in the call)', '<input name="at" placeholder="' + mmss(clip.from_s + 10) + '" required>') + f('Question', '<input name="q" maxlength="300" required>', 'px-wide') + f('Model answer', '<input name="a" maxlength="600" required>', 'px-wide') + '<button class="p-btn" type="submit">Add the question</button></form>') : '') + status;
      body.querySelector('[data-clip]').onchange = e => { cur = e.target.value; draw(); };
      body.querySelector('[data-play]').onclick = async () => {
        const a = body.querySelector('[data-audio]'), box = body.querySelector('[data-q]');
        const url = await PX.signed(db(), calls.find(y => y.upload_id === clip.upload_id).path); if (!url) return say(body, 'Couldn’t open the recording.');
        let next = 0, asking = false; box.innerHTML = ''; a.hidden = false;
        a.ontimeupdate = () => {
          const s = stops[next];
          if (s && a.currentTime >= s.at_s && !asking) {
            asking = true; a.pause(); next++;
            box.innerHTML = '<p class="l7m-note" dir="auto"><b>' + esc(s.question) + '</b></p><p>' + esc('Say your answer out loud, then compare.') + '</p>' + btn('Show the model answer', 'data-show');
            box.querySelector('[data-show]').onclick = () => { box.innerHTML = '<p class="l7m-note" dir="auto"><b>' + esc(s.question) + '</b><br>' + esc(s.answer) + '</p>' + btn('Keep listening', 'data-on'); box.querySelector('[data-on]').onclick = () => { asking = false; box.innerHTML = ''; a.play().catch(() => {}); }; };
          } else if (a.currentTime >= clip.to_s && !asking) { a.pause(); a.ontimeupdate = null; box.innerHTML = '<p>' + esc('End of the clip.') + '</p>'; }
        };
        a.onplay = () => { if (asking) a.pause(); };
        a.onloadedmetadata = () => { a.currentTime = clip.from_s; a.play().catch(() => {}); };
        a.src = url; a.load();
      };
      const form = body.querySelector('[data-add]');
      if (form) {
        form.onsubmit = async e => {
          e.preventDefault(); const v = e.target.elements, at = secs(v.at.value);
          if (!(at > clip.from_s && at <= clip.to_s)) return say(body, 'The stop must be inside the clip.');
          const w = await safe(db().from('l7_clip_questions').insert({ clip_id:clip.id, at_s:at, question:v.q.value.trim(), answer:v.a.value.trim() }));
          if (w.error) oops(body, w); else draw();
        };
        body.onclick = async e => { const b = e.target.closest('[data-drop]'); if (!b) return; const w = await safe(db().from('l7_clip_questions').delete().eq('id', +b.dataset.drop)); if (w.error) oops(body, w); else draw(); };
      }
    }
    await draw();
  } };

  // ---------- branching stories ----------
  // "== name" starts a scene; "* choice -> name (+2)" is a choice. A scene with no choices is an ending.
  function parseStory(src){
    const nodes = {}; let cur = null, first = null, bad = '';
    String(src || '').split('\n').forEach(line => {
      const t = line.trim(); if (!t) return;
      let m;
      if ((m = t.match(/^==\s*([\w-]+)$/))) { cur = nodes[m[1]] = { text:'', choices:[] }; first = first || m[1]; }
      else if (!cur) bad = bad || t;
      else if ((m = t.match(/^\*\s*(.+?)\s*->\s*([\w-]+)(?:\s*\(\+?(\d+)\))?$/))) cur.choices.push({ t:m[1], to:m[2], p:+m[3] || 0 });
      else if (t[0] === '*') bad = bad || t;
      else cur.text += (cur.text ? ' ' : '') + t;
    });
    Object.values(nodes).forEach(n => n.choices.forEach(c => { if (!nodes[c.to]) bad = bad || c.to; }));
    return { nodes, first, bad };
  }
  V.stories = { title:'Branching stories', sec:'hub', async open(el, ok){
    const body = wrap(page(el, 'Learning', 'Branching stories', 'Choose what to say and see where the call goes.'));
    let playing = null, at = '', points = 0, edit = 0;
    async function draw(){
      const [s, r] = await Promise.all([safe(db().from('l7_stories').select('*').order('id')), safe(db().from('l7_story_runs').select('story_id,score').eq('user_id', uid()))]);
      if (ok && !ok()) return;
      if (s.error || r.error) { body.innerHTML = failed(s.error || r.error); return; }
      const all = s.data || [], best = id => Math.max(-1, ...(r.data || []).filter(x => +x.story_id === +id).map(x => x.score));
      const list = all.filter(x => x.active || isOwner()), x = playing && all.find(y => +y.id === playing);
      if (x) {
        const st = parseStory(x.body), n = st.nodes[at];
        body.innerHTML = card(x.title, esc(plural(points, 'point')), n ? '<p class="l7m-scene" dir="auto">' + esc(n.text) + '</p>' + (n.choices.length ? n.choices.map((c, i) => '<p><button type="button" class="p-btn is-ghost l7m-choice" data-pick="' + i + '" dir="auto">' + esc(c.t) + '</button></p>').join('') : '<p><b>The end.</b></p>' + btn('Play again', 'data-again')) : empty('This story has a broken link.')) + '<p>' + btn('Back to the list', 'data-back', true) + '</p>' + status;
      } else {
        const ed = edit ? all.find(y => +y.id === edit) : null;
        body.innerHTML = card('Stories', esc(plural(list.length, 'story', 'stories')), list.length ? list.map(y => '<div class="l7m-item"><b dir="auto">' + esc(y.title) + '</b> ' + (isOwner() ? pill(y.active ? 'On' : 'Off', y.active ? 'ok' : 'plain') : '') + (y.course ? ' ' + pill(cname(y.course), 'plain') : '') +
            (best(y.id) >= 0 ? '<small>' + esc('Your best: ' + best(y.id)) + '</small>' : '') + '<div>' + btn('Play', 'data-start="' + y.id + '"') + (isOwner() ? ' ' + btn('Edit', 'data-edit="' + y.id + '"', true) + ' ' + btn(y.active ? 'Switch off' : 'Switch on', 'data-on="' + y.id + '" data-to="' + (y.active ? '' : '1') + '"', true) : '') + '</div></div>').join('') : empty('No stories yet.')) +
          (isOwner() ? card(ed ? 'Edit the story' : 'Write a story', 'only you see this', '<form data-save>' + f('Title', '<input name="title" maxlength="120" value="' + esc(ed ? ed.title : '') + '" required>', 'px-wide') + f('Course (optional)', sel('course', [['', 'None']].concat(courses()), ed ? ed.course || '' : '')) +
            f('Scenes', '<textarea name="body" rows="12" maxlength="8000" dir="auto" required>' + esc(ed ? ed.body : '') + '</textarea>', 'px-wide') +
            '<p class="p-hint">' + esc('Start a scene with == and a name. Under it write what happens, then choices like: * I understand -> next (+2). A scene with no choices ends the story.') + '</p><button class="p-btn" type="submit">Save</button></form>') : '') + status;
        const form = body.querySelector('[data-save]');
        if (form) form.onsubmit = async e => {
          e.preventDefault(); const v = e.target.elements, p = parseStory(v.body.value);
          if (!p.first || p.bad) return say(body, 'Check this part of the story: ' + (p.bad || '=='));
          const row = { title:v.title.value.trim(), course:v.course.value || null, body:v.body.value };
          const w = await safe(edit ? db().from('l7_stories').update(row).eq('id', edit) : db().from('l7_stories').insert(Object.assign({ active:false }, row)));
          if (w.error) return oops(body, w); edit = 0; draw();
        };
      }
      body.onclick = async e => {
        const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
        if (b.dataset.start) { playing = +b.dataset.start; at = parseStory(all.find(y => +y.id === playing).body).first; points = 0; }
        else if (b.hasAttribute('data-again')) { at = parseStory(x.body).first; points = 0; }
        else if (b.hasAttribute('data-back')) playing = null;
        else if (b.dataset.edit) edit = +b.dataset.edit;
        else if (b.dataset.on) { const w = await safe(db().from('l7_stories').update({ active:!!b.dataset.to }).eq('id', +b.dataset.on)); if (w.error) return oops(body, w); }
        else if (b.dataset.pick) {
          const st = parseStory(x.body), c = st.nodes[at].choices[+b.dataset.pick]; points += c.p; at = c.to;
          if (st.nodes[at] && !st.nodes[at].choices.length) await safe(db().from('l7_story_runs').insert({ story_id:x.id, score:points }));
        } else return;
        draw();
      };
    }
    await draw();
  } };

  // ---------- final exam ----------
  let tick = null;
  V.finalexam = { title:'Final exam', sec:'hub', async open(el, ok){
    const body = wrap(page(el, 'Learning', 'Final exam', 'A timed exam with questions from every module of a course.'));
    clearInterval(tick);
    let course = '';
    async function draw(done){
      const [x, t] = await Promise.all([safe(db().from('l7_exams').select('*')), safe(db().from('l7_exam_tries').select('*').eq('user_id', uid()).order('created_at', { ascending:false }).limit(20))]);
      if (ok && !ok()) return;
      if (x.error || t.error) { body.innerHTML = failed(x.error || t.error); return; }
      const can = await Promise.all((x.data || []).map(e => isOwner() ? true : safe(db().rpc('learn_can_open', { p_course:e.course })).then(r => r.data === true)));
      const list = (x.data || []).filter((_, i) => can[i]), ex = list.find(e => e.course === course) || list[0];
      course = ex ? ex.course : '';
      const today = (t.data || []).some(y => y.course === course && new Date(y.created_at).toDateString() === new Date().toDateString());
      body.innerHTML = (done ? '<p role="status">' + esc(done) + '</p>' : '') + (ex ? '<div class="px-form">' + f('Course', sel('course', list.map(e => [e.course, cname(e.course)]), course)) + '</div>' +
          card(cname(course), esc(ex.questions + ' questions · ' + ex.minutes + ' minutes · ' + ex.pass + '% to pass'), today && !isOwner() ? empty('One try a day. Come back tomorrow.') : '<p>' + esc('The clock starts when you press Start and sends your answers when it runs out.') + '</p>' + btn('Start the exam', 'data-start')) : card('Final exam', '', empty('No course of yours has a final exam yet.'))) +
        card('My tries', '', (t.data || []).length ? table(['Date', 'Course', 'Score'], t.data.map(y => tr([esc(fmtDay(y.created_at)), esc(cname(y.course)), esc(y.score + '%') + ' ' + pill(y.passed ? 'Passed' : 'Not passed', y.passed ? 'ok' : 'no')]))) : empty('None yet.')) +
        (isOwner() ? card('Which courses have an exam', 'only you see this', '<form class="px-form" data-rule>' + f('Course', sel('c', courses(), courses()[0] && courses()[0][0])) + f('Questions', '<input name="q" type="number" min="5" max="100" value="30">') + f('Minutes', '<input name="m" type="number" min="5" max="180" value="30">') + f('Pass mark (%)', '<input name="p" type="number" min="50" max="100" value="85">') + '<button class="p-btn" type="submit">Turn on</button></form>' +
          (x.data || []).map(e => '<div class="p-row"><span>' + esc(cname(e.course)) + '</span>' + btn('Turn off', 'data-off="' + esc(e.course) + '"', true) + '</div>').join('') + '<p class="p-hint">' + esc('Answers are checked on the learner’s device, like the module quizzes. No certificate is issued from this exam.') + '</p>') : '') + status;
      const pick = body.querySelector('[data-course]'); if (pick) pick.onchange = e => { course = e.target.value; draw(); };
      const rule = body.querySelector('[data-rule]');
      if (rule) rule.onsubmit = async e => { e.preventDefault(); const v = e.target.elements; const w = await safe(db().from('l7_exams').upsert({ course:v.c.value, questions:+v.q.value, minutes:+v.m.value, pass:+v.p.value }, { onConflict:'course' })); if (w.error) oops(body, w); else draw(); };
      body.onclick = async e => {
        const off = e.target.closest('[data-off]');
        if (off) { const w = await safe(db().from('l7_exams').delete().eq('course', off.dataset.off)); return w.error ? oops(body, w) : draw(); }
        if (e.target.closest('[data-start]')) run(ex);
      };
    }
    async function run(ex){
      const C = window.L8K ? await window.L8K.content(ex.course).catch(() => null) : null;
      const mods = C && C.modules && !Array.isArray(C.modules) ? window.L8K.modules(C) : [];
      const qs = shuffle(mods.flatMap(m => (m.quiz || []).filter(q => q.o && q.c && q.c.length))).slice(0, ex.questions);
      if (!qs.length) return say(body, 'This course’s questions could not be read. Try again.');
      body.innerHTML = card(cname(ex.course), '<span data-clock></span>', '<form data-test>' + qs.map((q, i) => '<fieldset class="l7m-q"><legend dir="auto">' + esc((i + 1) + '. ' + q.q) + '</legend>' + q.o.map((o, k) => '<label><input type="' + (q.c.length > 1 ? 'checkbox' : 'radio') + '" name="q' + i + '" value="' + k + '"><span dir="auto">' + esc(o) + '</span></label>').join('') + '</fieldset>').join('') + '<button class="p-btn" type="submit">Send my answers</button></form>') + status;
      const form = body.querySelector('[data-test]'), end = Date.now() + ex.minutes * 60000;
      let sent = false;
      const send = async () => {
        if (sent) return; sent = true; clearInterval(tick);
        const right = qs.filter((q, i) => { const got = [...form.querySelectorAll('[name="q' + i + '"]:checked')].map(n => +n.value); return got.length === q.c.length && got.every(v => q.c.includes(v)); }).length;
        const score = Math.round(100 * right / qs.length), passed = score >= ex.pass;
        const w = await safe(db().from('l7_exam_tries').insert({ course:ex.course, score, passed }));
        if (w.error) { sent = false; return oops(body, w); }
        draw(score + '%. ' + (passed ? 'Passed.' : 'Not passed.'));
      };
      form.onsubmit = e => { e.preventDefault(); send(); };
      const clock = () => {
        if (!form.isConnected) return clearInterval(tick);
        const left = Math.max(0, Math.round((end - Date.now()) / 1000)), c = body.querySelector('[data-clock]'); if (c) c.textContent = mmss(left);
        if (!left) send();
      };
      clearInterval(tick); tick = setInterval(clock, 1000); clock();
    }
    await draw();
  } };

  // ---------- course survey and testimonial ----------
  V.coursesurvey = { title:'Course survey', sec:'hub', async open(el, ok){
    const body = wrap(page(el, 'Learning', 'Course survey', 'Finished a course? Say what helped and what to fix.'));
    async function draw(done){
      const [p, s] = await Promise.all([safe(db().from('learn_progress').select('course').eq('user_id', uid())), safe(db().from('l7_course_surveys').select('*').order('created_at', { ascending:false }))]);
      if (ok && !ok()) return;
      if (p.error || s.error) { body.innerHTML = failed(p.error || s.error); return; }
      const keys = [...new Set((p.data || []).map(x => String(x.course).replace(/\d+$/, '')))].filter(k => courses().some(c => c[0] === k));
      const rows = s.data || [];
      body.innerHTML = (done ? '<p role="status">' + esc(done) + '</p>' : '') + card('Your answers', '', keys.length ? '<form class="px-form" data-send>' + f('Course', sel('course', keys.map(k => [k, cname(k)]), keys[0])) + f('Rating', sel('rating', [5, 4, 3, 2, 1].map(n => [n, n + ' of 5']), 5)) +
          f('What should be better? (optional)', '<textarea name="better" rows="3" maxlength="1000" dir="auto"></textarea>', 'px-wide') + f('A few words others could read about the course (optional)', '<textarea name="quote" rows="3" maxlength="600" dir="auto"></textarea>', 'px-wide') +
          '<label class="l7m-check"><input type="checkbox" name="may"> <span>Amr may show these words with my first name</span></label><button class="p-btn" type="submit">Send</button></form><p class="p-hint">Sending again for the same course replaces your earlier answers. Nothing is published by itself.</p>' : empty('Open a course first.')) +
        (isOwner() ? card('What learners said', esc(plural(rows.length, 'answer')), rows.length ? rows.map(x => '<div class="l7m-item"><b>' + esc((x.name || 'A learner') + ' · ' + cname(x.course) + ' · ' + x.rating + ' of 5') + '</b>' + (x.better ? '<p dir="auto">' + esc('To fix: ' + x.better) + '</p>' : '') + (x.quote ? '<p dir="auto">' + esc(x.quote) + '</p>' + pill(x.may_publish ? 'May be shown' : 'Private', x.may_publish ? 'ok' : 'plain') : '') + '</div>').join('') : empty('None yet.')) : '') + status;
      const form = body.querySelector('[data-send]');
      if (form) form.onsubmit = async e => {
        e.preventDefault(); const v = e.target.elements;
        const w = await safe(db().from('l7_course_surveys').upsert({ user_id:uid(), course:v.course.value, name:String((T().me || {}).name || '').split(' ')[0].slice(0, 40), rating:+v.rating.value, better:v.better.value.trim(), quote:v.quote.value.trim(), may_publish:v.may.checked }, { onConflict:'user_id,course' }));
        if (w.error) oops(body, w); else draw('Thank you. Your answers were sent.');
      };
    }
    await draw();
  } };
})();
