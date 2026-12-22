// Lane 7 batch 4: Course lab (#courselab/<tab>), Amr only. Read-only checks on course content.
// Nothing here changes a course. Style guide, question tags and review status are Amr's own notes (learn_notes).
// Needs l8b3-study.js (window.L8K, the course reader) and lt1-tools.js loaded first.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { T, esc, safe, num, card, empty, failed, pill, f, opt, table, tr, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;

  const COURSES = () => (window.LT1 && window.LT1.COURSES) || {};
  const ids = () => Object.keys(COURSES());
  const cname = id => (COURSES()[id] || {}).short || id;
  const TABS = [['score', 'Scores'], ['lint', 'Lesson linter'], ['terms', 'Term order'], ['answers', 'Answer spread'], ['dupes', 'Duplicates'], ['map', 'Lesson map'],
    ['questions', 'Question stats'], ['media', 'Media use'], ['export', 'Export PDF'], ['style', 'Style guide'], ['review', 'Review status']];
  const S = { course:'', find:'', skill:'', level:'' };
  const AR = /[\u0600-\u06FF]/;

  // ---------- reading the courses into one shape ----------
  const mem = {};
  async function load(id){
    if (mem[id]) return mem[id];
    const out = { id, lessons:[], quiz:[], mods:[] };
    const text = html => K.blocks(html);
    if (id === 'acq') {
      const m = await safe(db().rpc('portal_builder_modules'));
      if (m.error) return null;
      const all = await Promise.all((m.data || []).map(x => safe(db().rpc('portal_builder_module', { p_id:x.id }))));
      if (all.some(x => x.error)) return null;
      (m.data || []).forEach((x, n) => {
        out.mods.push({ mid:x.id, n:x.number, t:x.title || x.id });
        const walk = items => (items || []).forEach(it => {
          if (it.type === 'group') return walk(it.items);
          if (it.type !== 'lesson') return;
          const src = String(it.bodyMarkdown || '');
          const media = (src.match(/!\[[^\]]*\]\(([^)\s]+)/g) || []).map(s => s.replace(/^.*\(/, ''));
          const blocks = src.split('\n').map(line => line.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^\s*(#{1,6}|[-+]|\d+\.)\s+/, '').replace(/[*_`|>]/g, ' ').replace(/\s+/g, ' ').trim()).filter(s => s && !/^[-: ]+$/.test(s)).map(s => ['p', s]);
          out.lessons.push({ label:'M' + x.number, mid:x.id, title:it.title || it.id, blocks, terms:[], media });
        });
        walk(((all[n] || {}).data || {}).items);
      });
    } else {
      const C = await K.content(id);
      if (!C || !C.modules) return null;
      const mediaOf = html => [...K.parse(html).querySelectorAll('img[src],video[src],source[src],audio[src],iframe[src],[data-src]')].map(n => n.getAttribute('src') || n.getAttribute('data-src'));
      if (Array.isArray(C.modules)) C.modules.forEach(m => {
        out.mods.push({ mid:m.id, n:m.num || '', t:(m.title && (m.title.en || m.title)) || m.id });
        (m.items || []).forEach(it => {
          const h = it.html && (it.html.en || it.html); if (typeof h !== 'string') return;
          out.lessons.push({ label:'M' + (m.num || ''), mid:m.id, title:(it.title && (it.title.en || it.title)) || it.id, blocks:text(h), terms:[], media:mediaOf(h) });
        });
      });
      else {
        K.modules(C).forEach(m => {
          out.mods.push({ mid:m.id, n:m.n, t:m.t });
          (m.quiz || []).forEach((q, i) => { if (q && q.q && Array.isArray(q.o) && Array.isArray(q.c)) out.quiz.push({ mid:m.id, mn:m.n, i, q:String(q.q), o:q.o.map(String), c:q.c }); });
        });
        K.lessons(C).forEach(l => {
          const html = K.partHtml(l.part);
          out.lessons.push({ label:l.label, mid:l.mid, title:l.title, blocks:text(html), terms:(l.part.terms || []).filter(t => t && t[0]).map(t => [String(t[0]), String(t[1] || '')]), media:mediaOf(html) });
        });
      }
    }
    out.lessons.forEach(l => { l.text = l.blocks.map(b => b[1]).filter(s => !AR.test(s)).join('\n'); });
    return (mem[id] = out);
  }
  async function loadAll(pane, list){
    const out = []; let n = 0;
    for (const id of list) {
      if (!pane.isConnected) return null;
      pane.innerHTML = '<p class="p-loading">Reading courses… ' + (++n) + ' / ' + list.length + '</p>';
      const c = await load(id).catch(() => null);
      if (c && (c.lessons.length || c.quiz.length)) out.push(c);
    }
    return pane.isConnected ? out : null;
  }

  // ---------- notes (style guide, tags, review) ----------
  async function note(tool){
    const r = await safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', tool).maybeSingle());
    if (r.error) throw r.error;
    return (r.data && r.data.data && r.data.data.v) || {};
  }
  const keep = (tool, v) => safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool, data:{ v, at:Date.now() }, updated_at:new Date().toISOString() }));

  // ---------- checks ----------
  const wordList = s => s.match(/[A-Za-z][A-Za-z’'-]*/g) || [];
  const sentences = s => s.split(/\n|(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
  const syllables = w => Math.max(1, (w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g) || []).length);
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const has = (text, term) => new RegExp('(^|[^A-Za-z0-9])' + escRe(term) + '(s|es)?($|[^A-Za-z0-9])', term === term.toUpperCase() ? '' : 'i').test(text);
  const PLAIN = new Set(['OK', 'US', 'USA', 'UK', 'AM', 'PM', 'TV', 'ID', 'AI', 'PDF', 'FAQ', 'NOT', 'NO', 'YES', 'AND', 'OR', 'THE', 'ALL', 'ONE', 'NEW']);

  function lint(c, style){
    const banned = String(style.banned || '').split('\n').map(s => s.trim()).filter(Boolean);
    const known = new Set(), rows = [];
    c.lessons.forEach(l => {
      l.terms.forEach(([t, d]) => (t + ' ' + d).split(/[^A-Za-z0-9]+/).forEach(w => known.add(w.toUpperCase())));
      const s = sentences(l.text), w = wordList(l.text), notes = [];
      const grade = s.length && w.length ? Math.max(0, Math.round(0.39 * w.length / s.length + 11.8 * w.reduce((a, x) => a + syllables(x), 0) / w.length - 15.59)) : 0;
      const mins = Math.max(1, Math.round(w.length / 200)), long = s.filter(x => wordList(x).length > 35).length;
      if (mins > 8) notes.push('Over 8 minutes: split it');
      if (grade > 10) notes.push('Hard to read: grade ' + grade);
      if (long) notes.push('Sentences over 35 words: ' + long);
      // short words in capitals that were never spelled out up to this lesson
      const jargon = [...new Set((l.text.match(/\b[A-Z]{2,6}\b/g) || []))].filter(a => {
        if (PLAIN.has(a) || known.has(a)) return false;
        if (new RegExp('\\(' + a + '\\)|\\b' + a + ' \\(|\\b' + a + ',? (means|stands for)').test(l.text)) { known.add(a); return false; }
        return true;
      });
      // only report each one the first time it appears
      jargon.forEach(a => known.add(a));
      if (jargon.length) notes.push('Not spelled out: ' + jargon.slice(0, 6).join(', '));
      const hit = banned.filter(b => has(l.text, b));
      if (hit.length) notes.push('Banned by your style guide: ' + hit.join(', '));
      if (l.blocks.some(b => b[1].includes('\u2014'))) notes.push('Has a long dash');
      rows.push({ l, words:w.length, mins, grade, notes });
    });
    return rows;
  }
  // terms in the order they are taught, and where each is first used
  function termUse(c){
    const issues = [], deps = c.lessons.map(() => new Set()), seen = new Set();
    c.lessons.forEach((l, i) => l.terms.forEach(([t]) => {
      const key = t.toLowerCase(); if (seen.has(key) || t.length < 2) return; seen.add(key);
      const first = c.lessons.findIndex(x => has(x.text, t));
      if (first > -1 && first < i) issues.push({ term:t, used:c.lessons[first], taught:l });
      c.lessons.forEach((x, j) => { if (j > i && has(x.text, t)) deps[j].add(i); });
    }));
    return { issues, deps };
  }
  function spread(c){
    const one = c.quiz.filter(q => q.c.length === 1 && q.o.length > 1), pos = [0, 0, 0, 0, 0, 0];
    let longest = 0;
    one.forEach(q => { const k = q.c[0]; if (k < 6) pos[k]++; const len = q.o.map(o => o.length); if (len[k] === Math.max(...len) && len.filter(x => x === len[k]).length === 1) longest++; });
    const n = one.length, pct = x => n ? Math.round(x / n * 100) : 0, flags = [];
    if (n >= 10) {
      pos.forEach((x, k) => { if (pct(x) > 40) flags.push('ABCDEF'[k] + ' is right too often'); });
      if (pct(longest) > 50) flags.push('The longest answer is usually right');
    }
    return { n, pos:pos.slice(0, 4).map(pct), longest:pct(longest), flags };
  }
  function duplicates(list){
    const map = new Map(), add = (key, text, where, course) => { const x = map.get(key) || { text, where:new Set(), courses:new Set() }; x.where.add(where); x.courses.add(course); map.set(key, x); };
    list.forEach(c => {
      c.lessons.forEach(l => sentences(l.text).forEach(s => { if (s.length >= 80) add(s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), s, cname(c.id) + ' ' + l.label + ' ' + l.title, c.id); }));
      c.quiz.forEach(q => add('q:' + q.q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), 'Quiz: ' + q.q, cname(c.id) + ' Module ' + q.mn + ' quiz ' + (q.i + 1), c.id));
    });
    return [...map.values()].filter(x => x.where.size > 1).sort((a, b) => b.courses.size - a.courses.size || b.where.size - a.where.size);
  }
  function score(c, style){
    const L = lint(c, style), t = termUse(c), s = spread(c), d = duplicates([c]);
    const flagged = L.filter(r => r.notes.length).length;
    const parts = [
      ['Lessons', L.length ? Math.round(flagged / L.length * 40) : 0],
      ['Term order', Math.min(20, t.issues.length * 2)],
      ['Quiz answers', Math.min(20, s.flags.length * 10)],
      ['Repeats', Math.min(20, d.length)]
    ];
    return { id:c.id, score:Math.max(0, 100 - parts.reduce((a, p) => a + p[1], 0)), parts, lessons:L.length, flagged, terms:t.issues.length, quiz:s.flags.length, dupes:d.length };
  }

  // ---------- pages ----------
  const where = l => esc(l.label + ' ' + l.title);
  const pick = list => f('Course', '<select data-lcourse>' + list.map(id => opt(id, (COURSES()[id] || {}).name || id, id === S.course)).join('') + '</select>');
  async function one(pane){
    if (!ids().includes(S.course)) S.course = ids()[0];
    pane.innerHTML = pick(ids()) + '<p class="p-loading">Loading…</p>';
    const want = S.course, c = await load(want).catch(() => null);
    if (!pane.isConnected || want !== S.course) return null;
    if (!c) pane.innerHTML = pick(ids()) + card('', '', empty('This course could not be loaded. Try again in a moment.'));
    return c;
  }
  const PAGES = {};
  PAGES.score = async pane => {
    const style = await note('cl_style'), list = await loadAll(pane, ids()); if (!list) return;
    const rows = list.map(c => score(c, style)).sort((a, b) => a.score - b.score);
    pane.innerHTML = card('Content quality score', esc(rows.length + ' courses'), table(['Course', 'Score', 'Lessons to fix', 'Term order', 'Quiz answers', 'Repeats'],
      rows.map(r => tr([esc(cname(r.id)), pill(String(r.score), r.score >= 85 ? 'ok' : r.score >= 65 ? 'plain' : 'no'), esc(r.flagged + ' of ' + r.lessons), num(r.terms), num(r.quiz), num(r.dupes)]))) +
      '<p class="p-hint">Starts at 100. Up to 40 points off for lessons the linter flags, and up to 20 each for terms used too early, quiz answer patterns and repeated text. It measures tidiness, not how good the teaching is.</p>');
  };
  PAGES.lint = async pane => {
    const style = await note('cl_style'), c = await one(pane); if (!c) return;
    const rows = lint(c, style).filter(r => r.notes.length);
    pane.innerHTML = pick(ids()) + card('Lesson linter', esc(rows.length + ' of ' + c.lessons.length + ' lessons to look at'), rows.length ? table(['Lesson', 'Words', 'Minutes', 'Reading grade', 'To fix'], rows.map(r => tr([where(r.l), num(r.words), num(r.mins), num(r.grade), r.notes.map(n => '<div>' + esc(n) + '</div>').join('')]))) : empty('No problems found by these checks.'));
  };
  PAGES.terms = async pane => {
    const c = await one(pane); if (!c) return;
    const { issues } = termUse(c), any = c.lessons.some(l => l.terms.length);
    pane.innerHTML = pick(ids()) + card('Terms used before they are taught', esc(String(issues.length)), !any ? empty('This course has no term lists to check.') : issues.length ? table(['Term', 'First used in', 'Taught in'], issues.map(x => tr([esc(x.term), where(x.used), where(x.taught)]))) : empty('Every term is taught before it is used.'));
  };
  PAGES.map = async pane => {
    const c = await one(pane); if (!c) return;
    const { deps } = termUse(c), used = c.lessons.map(() => 0);
    deps.forEach(d => d.forEach(i => used[i]++));
    pane.innerHTML = pick(ids()) + card('Which lessons build on which', 'from the terms', c.lessons.some(l => l.terms.length) ? table(['Lesson', 'Builds on', 'Used later by'], c.lessons.map((l, i) => tr([where(l), deps[i].size ? [...deps[i]].sort((a, b) => a - b).map(j => '<span class="l7-dep">' + esc(c.lessons[j].label) + '</span>').join(' ') : '–', num(used[i])]))) : empty('This course has no term lists to check.'));
  };
  PAGES.answers = async pane => {
    const list = await loadAll(pane, ids()); if (!list) return;
    const rows = list.map(c => Object.assign({ id:c.id }, spread(c))).filter(r => r.n);
    pane.innerHTML = card('Where the right answer sits', 'single answer questions', rows.length ? table(['Course', 'Questions', 'A', 'B', 'C', 'D', 'Longest is right', 'To fix'], rows.map(r => tr([esc(cname(r.id)), num(r.n)].concat(r.pos.map(x => x + '%'), [r.longest + '%', r.flags.length ? r.flags.map(x => '<div>' + esc(x) + '</div>').join('') : pill('Fine', 'ok')])))) : empty('No quiz questions found.'));
  };
  PAGES.dupes = async pane => {
    const list = await loadAll(pane, ids()); if (!list) return;
    const rows = duplicates(list);
    pane.innerHTML = card('Repeated text and questions', esc(rows.length + ' repeats'), rows.length ? table(['Text', 'Found in'], rows.slice(0, 150).map(x => tr([esc(x.text), [...x.where].slice(0, 8).map(w => '<div>' + esc(w) + '</div>').join('')]))) + (rows.length > 150 ? '<p class="p-hint">Showing the first 150.</p>' : '') : empty('Nothing is repeated.'));
  };
  PAGES.media = async pane => {
    const list = await loadAll(pane, ids()); if (!list) return;
    const map = new Map();
    list.forEach(c => c.lessons.forEach(l => (l.media || []).forEach(u => {
      if (!u || /^data:/.test(u)) return;
      if (!map.has(u)) map.set(u, new Set());
      map.get(u).add(cname(c.id) + ' ' + l.label + ' ' + l.title);
    })));
    const all = [...map].sort((a, b) => b[1].size - a[1].size);
    const draw = () => {
      const q = S.find.toLowerCase(), rows = all.filter(([u, w]) => !q || u.toLowerCase().includes(q) || [...w].join(' ').toLowerCase().includes(q));
      pane.querySelector('[data-mediaout]').innerHTML = rows.length ? table(['File', 'Used in'], rows.slice(0, 200).map(([u, w]) => tr([esc(u), [...w].map(x => '<div>' + esc(x) + '</div>').join('')]))) : empty('No pictures or videos found.');
    };
    pane.innerHTML = card('Where each picture and video is used', esc(all.length + ' files'), f('Search', '<input type="search" data-mfind value="' + esc(S.find) + '">') + '<div data-mediaout></div><p class="p-hint">Drawings that are built into the lesson text itself have no file name, so they are not listed.</p>');
    pane.oninput = e => { if (e.target.matches('[data-mfind]')) { S.find = e.target.value; draw(); } };
    draw();
  };
  PAGES.questions = async pane => {
    const c = await one(pane); if (!c) return;
    const [r, tags] = await Promise.all([safe(db().rpc('l7_question_stats')), note('cl_tags')]); if (!pane.isConnected) return;
    if (r.error) { pane.innerHTML = pick(ids()) + failed(r.error); return; }
    const stat = {}; (r.data || []).forEach(x => { if (x.course === c.id) stat[x.module + '|' + x.i] = x; });
    const rows = c.quiz.map(q => {
      const key = c.id + '|' + q.mid + '|' + q.i, s = stat[q.mid + '|' + q.i], t = tags[key] || {}, pct = s && s.n ? Math.round(s.right / s.n * 100) : null;
      return { key, q, t, n:s ? s.n : 0, pct, word:!s || s.n < 5 ? 'Not enough answers' : pct >= 95 ? 'Too easy' : pct <= 50 ? 'Too hard' : pct <= 65 ? 'Worth rewording' : 'Fine' };
    }).filter(x => (!S.skill || (x.t.s || '').toLowerCase().includes(S.skill.toLowerCase())) && (!S.level || x.t.d === S.level));
    pane.innerHTML = pick(ids()) + '<div class="px-form">' + f('Skill', '<input data-lskill maxlength="40" value="' + esc(S.skill) + '">') + f('Difficulty', '<select data-llevel>' + [['', 'Any'], ['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']].map(([v, l]) => opt(v, l, S.level === v)).join('') + '</select>') + '</div>' +
      card('Question stats and tags', esc(rows.length + ' questions'), rows.length ? table(['Question', 'Answers', 'Right', 'Verdict', 'Skill', 'Difficulty'], rows.map(x => tr([esc('M' + x.q.mn + ' · ' + x.q.q), num(x.n), x.pct == null ? '–' : x.pct + '%', pill(x.word, x.word === 'Fine' ? 'ok' : x.word === 'Not enough answers' ? 'plain' : 'no'),
        '<input class="l7-tag" data-tag="' + esc(x.key) + '" data-k="s" maxlength="40" aria-label="Skill" value="' + esc(x.t.s || '') + '">',
        '<select class="l7-tag" data-tag="' + esc(x.key) + '" data-k="d" aria-label="Difficulty">' + [['', 'Not set'], ['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']].map(([v, l]) => opt(v, l, (x.t.d || '') === v)).join('') + '</select>']))) + '<p role="status" data-msg></p>' : empty('No quiz questions match.')) +
      '<p class="p-hint">Right is the share of learners who got it right on their latest try. Your own tries are not counted.</p>';
    pane.onchange = async e => {
      if (e.target.matches('[data-lskill]')) { S.skill = e.target.value.trim(); return PAGES.questions(pane); }
      if (e.target.matches('[data-llevel]')) { S.level = e.target.value; return PAGES.questions(pane); }
      const t = e.target.closest('[data-tag]'); if (!t) return course(pane, e, 'questions');
      const x = tags[t.dataset.tag] = tags[t.dataset.tag] || {};
      x[t.dataset.k] = t.value.trim();
      if (!x.s && !x.d) delete tags[t.dataset.tag];
      const w = await keep('cl_tags', tags), msg = pane.querySelector('[data-msg]');
      if (msg) msg.textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.';
    };
  };
  PAGES.export = async pane => {
    const c = await one(pane); if (!c) return;
    pane.innerHTML = pick(ids()) + card('Course as a PDF', esc(c.lessons.length + ' lessons'), '<p>Makes one document with every lesson, ready to print or save as PDF for a client.</p><label class="l7-check"><input type="checkbox" data-withq> <span>Add the quiz questions, without the answers</span></label><div class="px-tools"><button type="button" class="p-btn" data-print>Print or save as PDF</button></div>');
    pane.onclick = e => {
      if (!e.target.closest('[data-print]')) return;
      const q = pane.querySelector('[data-withq]').checked, sheet = document.createElement('div');
      sheet.id = 'l7Export';
      sheet.innerHTML = '<h1>' + esc((COURSES()[c.id] || {}).name || c.id) + '</h1>' + c.mods.map(m => '<section><h2>' + esc('Module ' + m.n + ': ' + m.t) + '</h2>' +
        c.lessons.filter(l => l.mid === m.mid).map(l => '<h3 dir="auto">' + esc(l.title) + '</h3>' + l.blocks.map(b => b[0] === 'h' ? '<h4 dir="auto">' + esc(b[1]) + '</h4>' : '<p dir="auto">' + (b[0] === 'li' ? '• ' : '') + esc(b[1]) + '</p>').join('')).join('') +
        (q && c.quiz.some(x => x.mid === m.mid) ? '<h3>Quiz</h3><ol>' + c.quiz.filter(x => x.mid === m.mid).map(x => '<li dir="auto">' + esc(x.q) + '<ul>' + x.o.map(o => '<li>' + esc(o) + '</li>').join('') + '</ul></li>').join('') + '</ol>' : '') + '</section>').join('');
      document.body.appendChild(sheet); document.body.classList.add('l7-exporting');
      const done = () => { sheet.remove(); document.body.classList.remove('l7-exporting'); removeEventListener('afterprint', done); };
      addEventListener('afterprint', done); window.print();
    };
  };
  PAGES.style = async pane => {
    const v = await note('cl_style'); if (!pane.isConnected) return;
    pane.innerHTML = card('Course style guide', '', '<form class="px-form">' + f('How lessons should read', '<textarea name="body" rows="12" maxlength="20000" dir="auto">' + esc(v.body || '') + '</textarea>', 'px-wide') +
      f('Words and phrases never to use (one a line)', '<textarea name="banned" rows="6" maxlength="4000" dir="auto">' + esc(v.banned || '') + '</textarea>', 'px-wide') +
      '<div class="px-tools"><button class="p-btn" type="submit">Save</button><a class="p-btn is-ghost" href="#builder">Open the course builder</a></div><p role="status" data-msg></p></form><p class="p-hint">The lesson linter flags any lesson that uses a word from your list.</p>');
    pane.onsubmit = async e => {
      e.preventDefault();
      const w = await keep('cl_style', { body:e.target.elements.body.value, banned:e.target.elements.banned.value });
      pane.querySelector('[data-msg]').textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.';
    };
  };
  const STATES = [['', 'Not set'], ['draft', 'Draft'], ['review', 'In review'], ['approved', 'Approved'], ['live', 'Live']];
  PAGES.review = async pane => {
    const v = await note('cl_review'), c = await one(pane); if (!c) return;
    const count = STATES.slice(1).map(([k, l]) => l + ': ' + c.mods.filter(m => (v[c.id + '|' + m.mid] || {}).s === k).length).join(' · ');
    pane.innerHTML = pick(ids()) + card('Draft, review, approved, live', esc(c.mods.length + ' modules'), '<p data-count>' + esc(count) + '</p>' + table(['Module', 'Status', 'Note'], c.mods.map(m => { const x = v[c.id + '|' + m.mid] || {}, key = esc(c.id + '|' + m.mid); return tr([esc(m.n + '. ' + m.t),
      '<select class="l7-tag" data-rev="' + key + '" data-k="s" aria-label="Status">' + STATES.map(([k, l]) => opt(k, l, (x.s || '') === k)).join('') + '</select>',
      '<input class="l7-tag" data-rev="' + key + '" data-k="n" maxlength="200" aria-label="Note" value="' + esc(x.n || '') + '">']); })) + '<p role="status" data-msg></p><p class="p-hint">This is your own checklist. It does not publish or hide anything.</p>');
    pane.onchange = async e => {
      const t = e.target.closest('[data-rev]'); if (!t) return course(pane, e, 'review');
      const x = v[t.dataset.rev] = v[t.dataset.rev] || {};
      x[t.dataset.k] = t.value.trim();
      const w = await keep('cl_review', v), msg = pane.querySelector('[data-msg]');
      msg.textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.';
    };
  };
  function course(pane, e, tab){
    if (e.target.matches('[data-lcourse]')) { S.course = e.target.value; PAGES[tab](pane).catch(x => { pane.innerHTML = failed(x); }); }
  }

  V.courselab = { title:'Course lab', sec:'owner', async open(el){
    const want = location.hash.split('/')[1], cur = TABS.some(t => t[0] === want) ? want : 'score';
    const body = page(el, 'Learning', 'Course lab', 'Checks on your course content before learners see a problem. Nothing here changes a course.');
    body.innerHTML = '<nav class="l7-tabs" aria-label="Course lab">' + TABS.map(t => '<a href="#courselab/' + t[0] + '" class="wk-seg' + (t[0] === cur ? ' on' : '') + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div class="l7-lab"></div>';
    const pane = body.querySelector('.l7-lab');
    pane.onchange = e => course(pane, e, cur);
    try { await PAGES[cur](pane); }
    catch(e) { console.warn('courselab', e); if (pane.isConnected) pane.innerHTML = failed(e); }
  } };
})();
