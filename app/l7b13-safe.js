// Lane 7 batch 13: Course safety tools (#coursesafe/<tab>, Amr) and Module certificates (#modulecerts).
//   replace  find text across a course, see every match, then write the changes into builder drafts
//   backup   download a whole course as one file; bring changed modules back as drafts
//   dates    the day a module opens (for everyone, or for one cohort)
// Nothing here changes a live course: replace and restore only write drafts, and Amr publishes in the Course builder,
// which keeps the old version. Needs extras-core.js, r30-builder.js (window.CourseBuilder) and course-list.js.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, plural, card, empty, failed, pill, f, opt, table, tr, page, errText, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const COURSES = [['acq', 'Acquisitions'], ['mkt', 'Marketing'], ['psy', 'Psychology']];
  const S = { course:'mkt', find:'', to:'', exact:false, cohort:'', dcourse:'cold' };
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const sel = (name, pairs, cur) => '<select name="' + name + '" data-' + name + '>' + pairs.map(([v, l]) => opt(v, l, v === cur)).join('') + '</select>';
  const status = '<p role="status" data-msg></p>';
  const say = (body, t) => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = t; };

  // ---------- module player courses (Cold Calling and the rest): one content.json each, with no builder of their own ----------
  const playerList = () => {
    const lt = (window.LT1 && window.LT1.COURSES) || {};
    const base = Object.keys(lt).filter(id => lt[id].player && id !== 'psy' && id !== 'mkt').map(id => [id, lt[id].short]);
    return base.concat((window.EXTRA_COURSES || []).filter(c => c.key !== 'mkt' && !base.some(b => b[0] === c.key)).map(c => [c.key, c.short || c.title]));
  };
  const isPlayer = course => !COURSES.some(c => c[0] === course);
  const partsOf = w => ({ en:w.data.modules, ar:(w.data.ar || {}).modules || {} });

  // ---------- reading the course the way the builder does ----------
  async function load(course){
    const B = window.CourseBuilder;
    if (!B || !B.live) throw new Error('The course builder is not loaded on this page.');
    const player = isPlayer(course), file = player ? await B.api.readFile(course, true) : null;
    const [mods, dr] = await Promise.all([player ? Object.keys(file.data.modules).map(id => ({ id, title:file.data.modules[id].t || id })) : B.modules(course), safe(db().from('course_builder_drafts').select('module_id,content,base_at').eq('course', course))]);
    if (dr.error) throw dr.error;
    const drafts = {}; (dr.data || []).forEach(d => drafts[d.module_id] = d);
    const out = [];
    if (player) { const p = partsOf(file); return mods.map(m => ({ id:m.id, title:m.title, live:{ en:p.en[m.id], ar:p.ar[m.id] || null }, at:file.at, draft:drafts[m.id] || null })); }
    for (const m of mods) { const l = await B.live(course, m.id); out.push({ id:m.id, title:m.title, live:l.w, at:l.at, draft:drafts[m.id] || null }); }
    return out;
  }
  const writeDraft = (course, id, content, baseAt, isNew) => {
    const row = { course, module_id:id, content, base_at:baseAt, updated_at:new Date().toISOString() };
    // a draft that did not exist when we read is only inserted, so one made meanwhile in the builder is never replaced
    return safe(isNew ? db().from('course_builder_drafts').insert(row) : db().from('course_builder_drafts').update(row).eq('course', course).eq('module_id', id));
  };

  // ---------- find and replace: text only, never ids, file paths, addresses or HTML tags ----------
  const KEEP = /^(id|type|part|after|src|path|url|href|file|poster|video|image|img|audio|key|kind|lang|checked|look|thumb|after_id|item_id)$/i;
  const SKIP = /(<[^>]*>|\]\([^)]*\)|https?:\/\/[^\s<)"']+|&[a-z#0-9]+;)/i;
  function sweep(value, find, to, exact, hit, path){
    if (typeof value === 'string') {
      const re = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), exact ? 'g' : 'gi');
      return value.split(SKIP).map((part, i) => i % 2 ? part : part.replace(re, (m, at) => { hit({ path, before:part.slice(Math.max(0, at - 40), at), found:m, after:part.slice(at + m.length, at + m.length + 40) }); return to; })).join('');
    }
    if (Array.isArray(value)) return value.map((v, i) => sweep(v, find, to, exact, hit, path.concat(i + 1)));
    if (value && typeof value === 'object') {
      const o = {};
      Object.keys(value).forEach(k => o[k] = KEEP.test(k) || k.charAt(0) === '_' ? value[k] : sweep(value[k], find, to, exact, hit, path.concat(k)));
      return o;
    }
    return value;
  }
  const clean = w => { const c = Object.assign({}, w || {}); Object.keys(c).filter(k => k.charAt(0) === '_').forEach(k => delete c[k]); return c; };
  function download(name, data){
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type:'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // every module as it is live, plus any drafts, as one file
  const snapshot = (course, mods) => ({ kind:'course-backup', course, at:new Date().toISOString(), modules:Object.fromEntries(mods.map(m => [m.id, m.live])), drafts:Object.fromEntries(mods.filter(m => m.draft).map(m => [m.id, m.draft.content])) });
  const fileName = course => 'course-' + course + '-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json';
  const courseField = all => f('Course', sel('course', all ? COURSES.concat(playerList()) : COURSES, S.course));
  // Publishing a restored draft of a player course. The live file is downloaded to this device first.
  async function publishPlayer(course){
    const B = window.CourseBuilder, mods = await load(course), todo = mods.filter(m => m.draft);
    const gone = await safe(db().from('course_builder_drafts').select('module_id,content').eq('course', course));
    if (gone.error) throw gone.error;
    const rows = (gone.data || []).filter(d => d.content && d.content.en && Array.isArray(d.content.en.parts));
    if (!rows.length) return 0;
    download(fileName(course), snapshot(course, mods));
    const file = await B.api.readFile(course, true), data = JSON.parse(JSON.stringify(file.data));
    rows.forEach(d => { data.modules[d.module_id] = d.content.en; if (d.content.ar) { data.ar = data.ar || { modules:{} }; data.ar.modules[d.module_id] = d.content.ar; } });
    await B.api.writeFile(course, data);
    for (const d of rows) { const x = await safe(db().from('course_builder_drafts').delete().eq('course', course).eq('module_id', d.module_id)); if (x.error) throw x.error; }
    return rows.length || todo.length;
  }
  const PAGES = {};

  PAGES.replace = async (body, ok) => {
    body.innerHTML = '<form class="px-form" data-find>' + courseField() + f('Find', '<input name="find" maxlength="120" required dir="auto" value="' + esc(S.find) + '">') + f('Replace with', '<input name="to" maxlength="200" dir="auto" value="' + esc(S.to) + '">') +
      f('Match capital letters', '<input type="checkbox" name="exact"' + (S.exact ? ' checked' : '') + '>') + '<button class="p-btn" type="submit">Preview</button></form><div data-out></div>' + status;
    let found = null;
    const out = body.querySelector('[data-out]');
    body.oninput = () => { found = null; out.innerHTML = ''; };   // a changed box needs a new preview
    body.onsubmit = async e => {
      e.preventDefault();
      const el = e.target.elements;
      Object.assign(S, { course:el.course.value, find:el.find.value, to:el.to.value, exact:el.exact.checked });
      if (S.find.trim().length < 2) return say(body, 'Type at least 2 characters to find.');
      say(body, 'Reading the course…');
      const q = { course:S.course, find:S.find, to:S.to, exact:S.exact };
      let mods;
      try { mods = await load(q.course); } catch (err) { return say(body, err.message || 'Couldn’t read the course.'); }
      if (!ok()) return;
      const rows = [], changed = [];
      mods.forEach(m => {
        const hits = [], next = sweep(m.draft ? m.draft.content : m.live, q.find, q.to, q.exact, h => hits.push(h), []);
        if (!hits.length) return;
        changed.push({ m, next });
        hits.forEach(h => rows.push(tr([esc(m.title) + (m.draft ? ' ' + pill('Draft', 'plain') : ''), '<small>' + esc(h.path.join(' › ')) + '</small>', '<span dir="auto">' + esc(h.before) + '<del>' + esc(h.found) + '</del> <ins>' + esc(q.to) + '</ins>' + esc(h.after) + '</span>'])));
      });
      found = { q, mods, changed };
      say(body, '');
      out.innerHTML = card('Matches', esc(rows.length + ' in ' + plural(changed.length, 'module')), rows.length ? table(['Module', 'Where', 'Change'], rows.slice(0, 300)) + (rows.length > 300 ? '<p class="p-hint">The first 300 are shown. All of them are changed.</p>' : '') +
        btn('Back up, then write these into drafts', 'data-apply') : empty('Nothing found.'));
    };
    body.onclick = async e => {
      const b = e.target.closest('[data-apply]'); if (!b || !found) return;
      const { q, mods, changed } = found; found = null; b.disabled = true;
      download(fileName(q.course), snapshot(q.course, mods));
      let done = 0;
      for (const c of changed) {
        const w = await writeDraft(q.course, c.m.id, c.next, c.m.draft ? c.m.draft.base_at : c.m.at, !c.m.draft);
        if (w.error) return say(body, errText(w, 'Couldn’t save. Try again.') + ' (' + done + ' / ' + changed.length + ')');
        done++;
      }
      out.innerHTML = card('Drafts written', esc(plural(done, 'module')), '<p>Nothing is live yet. Open each module in the Course builder, check it and publish.</p><p><a href="#builder/' + esc(q.course) + '">Open the Course builder</a></p>');
    };
  };

  PAGES.backup = async (body, ok) => {
    if (!COURSES.some(c => c[0] === S.course) && !playerList().some(c => c[0] === S.course)) S.course = 'mkt';
    body.innerHTML = '<div class="px-form">' + courseField(true) + '</div>' +
      card('Back up', '', '<p>One file with every module as it is live now, and your drafts. Keep it in your Google Drive.</p>' + btn('Download backup', 'data-backup')) +
      card('Restore', '', '<p>Pick a backup file. Modules that differ from the live course become drafts in the Course builder; nothing goes live until you publish. A module that already has a draft is left alone.</p>' +
        f('Backup file', '<input type="file" accept="application/json,.json" data-file>') + '<div data-out></div>') + '<div data-wait></div>' + status;
    let plan = null;
    // player courses have no builder page, so their restored drafts are published from here
    async function waiting(){
      const box = body.querySelector('[data-wait]'), course = S.course; box.innerHTML = '';
      if (!isPlayer(course)) return;
      const r = await safe(db().from('course_builder_drafts').select('module_id').eq('course', course));
      if (course !== S.course || r.error || !(r.data || []).length) return;
      box.innerHTML = card('Restored drafts waiting', esc(plural(r.data.length, 'module')), '<p>' + esc('Modules: ' + r.data.map(x => x.module_id).join(', ') + '. Learners still see the current version.') + '</p>' + btn('Publish these drafts', 'data-pub') + ' ' + btn('Discard the drafts', 'data-discard', true));
    }
    waiting();
    body.onchange = async e => {
      if (e.target.matches('[data-course]')) { S.course = e.target.value; plan = null; body.querySelector('[data-out]').innerHTML = ''; body.querySelector('[data-file]').value = ''; waiting(); return; }
      if (!e.target.matches('[data-file]') || !e.target.files[0]) return;
      plan = null;
      const out = body.querySelector('[data-out]'); out.innerHTML = '';
      let file;
      try { file = JSON.parse(await e.target.files[0].text()); } catch (_) { return say(body, 'That file could not be read.'); }
      if (!file || file.kind !== 'course-backup' || file.course !== S.course || !file.modules || typeof file.modules !== 'object') return say(body, 'That is not a backup of this course.');
      say(body, 'Reading the course…');
      let mods;
      try { mods = await load(S.course); } catch (err) { return say(body, err.message || 'Couldn’t read the course.'); }
      if (!ok()) return;
      const list = Object.entries(file.modules).filter(([id, w]) => /^[a-z0-9-]{1,20}$/i.test(id) && w && typeof w === 'object').map(([id, w]) => {
        const m = mods.find(x => x.id === id);
        return { id, w, m, state:!m ? 'gone' : m.draft ? 'draft' : JSON.stringify(clean(m.live)) === JSON.stringify(clean(w)) ? 'same' : 'differs' };
      });
      plan = { course:S.course, todo:list.filter(x => x.state === 'differs' || x.state === 'gone') };
      say(body, '');
      out.innerHTML = '<p>' + esc('Backup of ' + fmtDay(file.at)) + '</p>' + table(['Module', 'Compared with live'], list.map(x => tr([esc(x.id), { same:pill('Same', 'ok'), differs:pill('Differs', 'no'), draft:pill('Has a draft, left alone', 'plain'), gone:pill('Not in the course now', 'no') }[x.state]]))) +
        (plan.todo.length ? btn('Write these into drafts', 'data-restore') : empty('Nothing to restore.'));
    };
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.matches('[data-backup]')) {
        b.disabled = true; say(body, 'Reading the course…');
        try { const mods = await load(S.course); download(fileName(S.course), snapshot(S.course, mods)); say(body, 'Downloaded.'); }
        catch (err) { say(body, err.message || 'Couldn’t read the course.'); }
        b.disabled = false;
      } else if (b.matches('[data-pub]') || b.matches('[data-discard]')) {
        const pub = b.matches('[data-pub]');
        if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = pub ? 'Press again to publish' : 'Press again to discard'; return; }
        b.disabled = true; say(body, 'Working…');
        try {
          if (pub) { const n = await publishPlayer(S.course); say(body, plural(n, 'module') + ' published. The old version was downloaded to this device.'); }
          else { const x = await safe(db().from('course_builder_drafts').delete().eq('course', S.course)); if (x.error) throw x.error; say(body, 'Drafts discarded.'); }
        } catch (err) { say(body, err.message || 'Couldn’t save. Try again.'); }
        waiting();
      } else if (b.matches('[data-restore]') && plan) {
        const p = plan; plan = null; b.disabled = true;
        let done = 0;
        for (const x of p.todo) {
          const w = await writeDraft(p.course, x.id, x.w, x.m ? x.m.at : null, true);
          if (w.error) return say(body, errText(w, 'Couldn’t save. Try again.'));
          done++;
        }
        body.querySelector('[data-out]').innerHTML = isPlayer(p.course) ? '<p>' + esc(plural(done, 'draft') + ' written. Nothing is live until you publish below.') + '</p>' : '<p>' + esc(plural(done, 'draft') + ' written. Check and publish them in the Course builder.') + '</p><p><a href="#builder/' + esc(p.course) + '">Open the Course builder</a></p>';
        waiting();
      }
    };
  };

  PAGES.dates = async (body, ok) => {
    const courses = (window.EXTRA_COURSES || []).map(c => [c.key, c.short || c.title]);
    ['cold', 'lead', 'own', 'dsp', 'mkt'].reverse().forEach(k => { if (!courses.some(c => c[0] === k)) courses.unshift([k, ((window.L8K && window.L8K.NAMES) || {})[k] || k]); });
    const [r, co] = await Promise.all([safe(db().from('l7_module_dates').select('*').order('course').order('opens_on').limit(500)), safe(db().from('learn_cohorts').select('id,name').order('name'))]);
    if (!ok()) return;
    if (r.error || co.error) { body.innerHTML = failed(r.error || co.error); return; }
    const cohorts = co.data || [], cname = id => (courses.find(c => c[0] === id) || [id, id])[1], who = id => id ? (cohorts.find(c => c.id === id) || {}).name || 'Cohort' : 'Everyone';
    body.innerHTML = card('Set an opening day', 'until that day learners see the module as locked', '<form class="px-form" data-add>' + f('Course', sel('dcourse', courses, S.dcourse)) + f('Module number', '<input name="num" type="number" min="1" max="999" required>') +
        f('For', sel('cohort', [['', 'Everyone']].concat(cohorts.map(c => [c.id, c.name])), S.cohort)) + f('Opens on', '<input name="day" type="date" required>') + '<button class="p-btn" type="submit">Save</button></form>') +
      card('Opening days', esc(plural((r.data || []).length, 'date')), (r.data || []).length ? table(['Course', 'Module', 'For', 'Opens on', ''], r.data.map(x => tr([esc(cname(x.course)), esc(+x.module_id.slice(1)), esc(who(x.cohort_id)), esc(fmtDay(x.opens_on + 'T12:00:00Z')), btn('Remove', 'data-drop="' + x.id + '"', true)]))) : empty('No dates. Every module opens as usual.')) +
      '<p class="p-hint">Works in the module players (not Acquisitions, Psychology or High-Ticket). The quiz of the module before must still be passed.</p>' + status;
    body.onsubmit = async e => {
      e.preventDefault();
      const el = e.target.elements;
      S.dcourse = el.dcourse.value; S.cohort = el.cohort.value;
      const id = 'm' + String(+el.num.value).padStart(2, '0'), old = (r.data || []).find(x => x.course === S.dcourse && x.module_id === id && (x.cohort_id || '') === S.cohort);
      const w = await safe(old ? db().from('l7_module_dates').update({ opens_on:el.day.value }).eq('id', old.id) : db().from('l7_module_dates').insert({ course:S.dcourse, module_id:id, cohort_id:S.cohort || null, opens_on:el.day.value }));
      if (w.error) say(body, errText(w, 'Couldn’t save. Try again.')); else PAGES.dates(body, ok);
    };
    body.onclick = async e => {
      const b = e.target.closest('[data-drop]'); if (!b) return;
      const w = await safe(db().from('l7_module_dates').delete().eq('id', b.dataset.drop));
      if (w.error) say(body, errText(w, 'Couldn’t save. Try again.')); else PAGES.dates(body, ok);
    };
  };

  V.coursesafe = { title:'Course safety tools', sec:'owner', async open(el, ok){
    const tabs = [['replace', 'Find and replace'], ['backup', 'Backup and restore'], ['dates', 'Opening days']];
    const want = location.hash.split('/')[1], cur = tabs.some(t => t[0] === want) ? want : 'replace';
    const root = page(el, 'Learning', 'Course safety tools', 'Change words across a course, keep a copy, and set when modules open. Courses change only when you publish.');
    if (!isOwner()) { root.innerHTML = card('Course safety tools', '', empty('This page is Amr’s.')); return; }
    root.innerHTML = '<nav class="l7-tabs">' + tabs.map(t => '<a href="#coursesafe/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l7s"></div>';
    const body = root.querySelector('.l7s'), here = () => body.isConnected && (!ok || ok());
    try { await PAGES[cur](body, here); }
    catch (e) { console.warn('coursesafe', e); if (here()) body.innerHTML = failed(e); }
  } };

  // ---------- module certificates (learners) ----------
  V.modulecerts = { title:'Module certificates', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Module certificates', 'A certificate for each module whose quiz you passed.');
    async function draw(){
      const [p, c] = await Promise.all([safe(db().from('learn_progress').select('course,data').eq('user_id', uid())), safe(db().from('l7_module_certs').select('*').eq('user_id', uid()).order('issued_on'))]);
      if (ok && !ok()) return;
      if (p.error || c.error) { body.innerHTML = failed(p.error || c.error); return; }
      const have = c.data || [], ready = [], names = {};
      (window.EXTRA_COURSES || []).forEach(x => names[x.key] = x.short || x.title);
      Object.assign(names, (window.L8K && window.L8K.NAMES) || {});
      (p.data || []).forEach(row => {
        const key = String(row.course).replace(/\d+$/, ''), mods = (row.data && row.data.m) || {};
        if (key === 'acq' || key === 'psy') return;
        Object.entries(mods).forEach(([id, m]) => { const best = m && m.quiz && m.quiz.best; if (/^m\d+$/.test(id) && best >= (key === 'mkt' ? 80 : 85) && !have.some(h => h.course === key && h.module_id === id) && !ready.some(x => x.key === key && x.id === id)) ready.push({ key, id, best }); });
      });
      body.innerHTML = card('Ready to claim', esc(plural(ready.length, 'module')), ready.length ? '<div class="px-form">' + f('Name on the certificate', '<input data-name maxlength="80" value="' + esc((T().me || {}).name || '') + '">', 'px-wide') + '</div>' +
          table(['Course', 'Module', 'Best score', ''], ready.map(x => tr([esc(names[x.key] || x.key), esc(+x.id.slice(1)), esc(x.best + '%'), btn('Get certificate', 'data-claim="' + x.key + '|' + x.id + '"')]))) : empty('Pass a module quiz to claim its certificate.')) +
        card('My module certificates', esc(plural(have.length, 'certificate')), have.length ? table(['Certificate', 'Date', ''], have.map(x => tr([esc(x.title), esc(fmtDay(x.issued_on + 'T12:00:00Z')), x.revoked_at ? pill('Revoked', 'no') : '<a href="/cert/?c=' + esc(x.code) + '" target="_blank" rel="noopener">Open</a>']))) : empty('None yet.')) + status;
    }
    body.onclick = async e => {
      const b = e.target.closest('[data-claim]'); if (!b) return;
      const [course, module] = b.dataset.claim.split('|'), name = body.querySelector('[data-name]').value.trim();
      if (name.length < 2) return say(body, 'Type the name as it should appear.');
      b.disabled = true;
      const w = await safe(db().rpc('l7_module_cert_claim', { p_course:course, p_module:module, p_name:name }));
      if (w.error) { b.disabled = false; say(body, errText(w, 'Couldn’t save. Try again.')); } else draw();
    };
    await draw();
  } };
})();
