// Lane learn: #moddraft (Amr). Turns an outline into an Atlas request that carries the course rules, then checks the draft
// Atlas gives back against those rules. Nothing is saved to a course: the draft goes in through the course builder.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty, f, opt, table, tr, page, plural, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const S = { course:'', outline:'', draft:'' };
  const RULES = [
    'Teach each lesson in full, in plain words, and explain every new term the first time it appears.',
    'Give each lesson its goal, a real example, one interactive part (flip cards, steps, a scenario or a drill) and 3 quiz questions with answers.',
    'Use "Lesson:" at the start of every lesson heading.',
    'Keep sentences under 35 words. Do not use long dashes.',
    'Do not invent people, results, numbers, laws or quotes. Mark anything you are unsure about with CHECK.'
  ];
  function courses(){
    const lt = (window.LT1 && window.LT1.COURSES) || {};
    const list = Object.keys(lt).map(id => lt[id].short || lt[id].name || id);
    (window.EXTRA_COURSES || []).forEach(c => list.push(c.short || c.title));
    return [...new Set(['Acquisitions'].concat(list).filter(Boolean))];
  }
  async function style(){
    const t = PX.T();
    const r = await safe(t.db.from('learn_notes').select('data').eq('user_id', t.user && t.user.id).eq('course', 'tools').eq('tool', 'cl_style').maybeSingle());
    return (r.data && r.data.data && r.data.data.v) || {};
  }
  const banned = st => String(st.banned || '').split('\n').map(s => s.trim()).filter(Boolean);
  function prompt(course, outline, st){
    const extra = [];
    if (st.body) extra.push('My style guide:\n' + String(st.body).slice(0, 4000));
    if (banned(st).length) extra.push('Never use these words or phrases: ' + banned(st).join(', '));
    return 'full module: a module for my ' + course + ' course.\n\nOutline:\n' + outline.trim() + '\n\nRules:\n- ' + RULES.join('\n- ') +
      (extra.length ? '\n\n' + extra.join('\n\n') : '');
  }
  // what a draft gets wrong, one row per lesson: [lesson, problem]
  function check(text, st){
    const parts = String(text || '').split(/^(?=[#*\s]*Lesson\b[^\n]{0,8}?[:.\d])/im).filter(p => /^[#*\s]*Lesson\b/i.test(p));
    const out = [], words = s => (s.match(/[A-Za-z\u0600-\u06ff][A-Za-z\u0600-\u06ff’'-]*/g) || []).length;
    const list = parts.length ? parts : [String(text || '')];
    list.forEach(p => {
      const name = parts.length ? p.split('\n')[0].replace(/[#*]/g, '').trim().slice(0, 90) : 'Whole draft';
      if (!/\bgoal\b/i.test(p)) out.push([name, 'No goal']);
      if (!/\bexample\b/i.test(p)) out.push([name, 'No example']);
      if (!/flip card|steps?\b|scenario|drill/i.test(p)) out.push([name, 'No interactive part']);
      const qs = (p.match(/\?\s*(\*\*)?\s*$/gm) || []).length;
      if (qs < 3 || !/\banswer/i.test(p)) out.push([name, 'Needs 3 quiz questions with answers']);
      const long = p.split(/\n|(?<=[.!?])\s+/).filter(s => words(s) > 35).length;
      if (long) out.push([name, 'Sentences over 35 words: ' + long]);
      if (p.includes('\u2014')) out.push([name, 'Has a long dash']);
      const hit = banned(st).filter(b => p.toLowerCase().includes(b.toLowerCase()));
      if (hit.length) out.push([name, 'Banned by your style guide: ' + hit.join(', ')]);
      const n = (p.match(/\bCHECK\b/g) || []).length;
      if (n) out.push([name, 'Marked to check: ' + n]);
    });
    return { lessons:parts.length, rows:out };
  }
  window.LaneLearn1 = { check, prompt };

  V.moddraft = { title:'Module first draft', sec:'owner', async open(el, ok){
    const body = page(el, 'Learning', 'Module first draft', 'Write an outline, let Atlas draft the module, then check the draft against your course rules.');
    if (!isOwner()) { body.innerHTML = card('Module first draft', '', empty('This page is Amr’s.')); return; }
    const st = await style(); if (ok && !ok()) return;
    const list = courses(); if (!list.includes(S.course)) S.course = list[0];
    body.innerHTML = card('1. Outline', '', '<form class="px-form" data-make>' +
        f('Course', '<select name="course">' + list.map(c => opt(c, c, c === S.course)).join('') + '</select>') +
        f('Outline (module title, then one lesson a line)', '<textarea name="outline" rows="8" maxlength="6000" dir="auto" required>' + esc(S.outline) + '</textarea>', 'px-wide') +
        '<div class="px-tools"><button class="p-btn" type="submit">Put the request in Atlas</button><a class="p-btn is-ghost" href="#courselab">Style guide</a></div><p role="status" data-msg></p></form>' +
        '<p class="p-hint">Atlas opens with the request typed in, with your style guide. You press send. Copy its answer back here.</p>') +
      card('2. Check the draft', '', '<form class="px-form" data-check>' +
        f('The draft', '<textarea name="draft" rows="10" maxlength="80000" dir="auto" required>' + esc(S.draft) + '</textarea>', 'px-wide') +
        '<div class="px-tools"><button class="p-btn" type="submit">Check it</button><a class="p-btn is-ghost" href="#builder">Open the course builder</a></div></form><div data-out></div>' +
        '<p class="p-hint">This looks for the parts and the wording. It cannot tell if a fact is true, so read the whole draft before you use it.</p>');
    body.querySelector('[data-make]').addEventListener('submit', e => {
      e.preventDefault(); const fm = e.target;
      S.course = fm.elements.course.value; S.outline = fm.elements.outline.value;
      if (!S.outline.trim()) { fm.querySelector('[data-msg]').textContent = 'Write the outline first.'; return; }
      try { sessionStorage.setItem('atlas-ask', prompt(S.course, S.outline, st)); } catch (_) { fm.querySelector('[data-msg]').textContent = 'This browser blocked the handover to Atlas.'; return; }
      location.hash = '#assistant';
      window.dispatchEvent(new Event('atlas-ask'));
    });
    body.querySelector('[data-check]').addEventListener('submit', e => {
      e.preventDefault(); S.draft = e.target.elements.draft.value;
      const r = check(S.draft, st);
      body.querySelector('[data-out]').innerHTML = '<p>' + esc(r.lessons ? plural(r.lessons, 'lesson') + ' found' : 'No heading starts with "Lesson", so the draft was checked as one piece.') + '</p>' +
        (r.rows.length ? '<div style="overflow-wrap:anywhere">' + table(['Lesson', 'Problem'], r.rows.map(x => tr(x.map(y => esc(y))))) + '</div>' : '<p>' + pill('No problems found', 'ok') + '</p>');
    });
  } };
})();
