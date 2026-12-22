// Lane 8, batch 3: Course care (#coursecare), Amr only. Idea bank 85, 92, 94, 97, 98, 99, 100.
//   length   how long each lesson is on a phone          access   accessibility problems in lesson pages
//   sheets   a printable worksheet from a lesson         sales    a sales page draft from a module list
//   mini     a free mini course as one file              cases    case studies from your own call notes
//   coach    coaching session notes
// Reads course content only. Nothing is published or sent: drafts are copied, printed or downloaded by you. Saved work is
// in kit_docs (owner only). Needs l8b3-study.js (window.L8K) loaded first.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { T, esc, safe, isOwner, num, fmtDay, card, empty, failed, pill, f, opt, table, tr } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const IDS = ['mkt', 'cold', 'lead', 'dsp', 'own', 'psy', 'acq'];
  const TABS = [['length', 'Phone length'], ['access', 'Accessibility'], ['sheets', 'Worksheets'], ['sales', 'Sales page'], ['mini', 'Mini course'], ['cases', 'Case studies'], ['coach', 'Coaching notes']];
  const S = { tab:'length', course:'mkt', lesson:'', picks:[], docs:[], edit:null };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Africa/Cairo' }).format(new Date());
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';

  // markdown to the little HTML the checks need (headings, pictures, links, tables, text)
  function md(src){
    return String(src || '').split('\n').map(line => {
      let s = line.replace(/</g, '&lt;').replace(/!\[([^\]]*)\]\(([^)]*)\)/g, (m, a, u) => '<img alt="' + a.replace(/"/g, '') + '" data-src="' + u.replace(/"/g, '') + '">').replace(/\[([^\]]+)\]\(([^)]*)\)/g, '<a href="#">$1</a>').replace(/[*_`]/g, '');
      const h = s.match(/^(#{1,6})\s+(.*)$/);
      if (h) return '<h' + h[1].length + '>' + h[2] + '</h' + h[1].length + '>';
      if (/^\s*([-+]|\d+\.)\s/.test(s)) return '<li>' + s.replace(/^\s*([-+]|\d+\.)\s+/, '') + '</li>';
      if (/^\s*\|/.test(s)) return /^[\s|:-]+$/.test(s) ? '' : '<p>' + s.replace(/\|/g, ' ') + '</p>';
      return s.trim() ? '<p>' + s + '</p>' : '';
    }).join('');
  }
  // one list shape for every course: { key, label, title, html, part }
  const mem = {};
  async function list(id){
    if (mem[id]) return mem[id];
    let out = [];
    if (id === 'acq') {
      const m = await safe(db().rpc('portal_builder_modules')); if (m.error) throw m.error;
      const all = await Promise.all((m.data || []).map(x => safe(db().rpc('portal_builder_module', { p_id:x.id }))));
      (m.data || []).forEach((x, n) => {
        const walk = items => (items || []).forEach(it => { if (it.type === 'group') return walk(it.items); if (it.type === 'lesson') out.push({ key:x.id + '.' + it.id, label:'M' + x.number, title:it.title || it.id, html:md(it.bodyMarkdown) }); });
        walk(((all[n] || {}).data || {}).items);
      });
    } else {
      const C = await K.content(id); if (!C) throw new Error('not loaded');
      if (Array.isArray(C.modules)) C.modules.forEach(m => (m.items || []).forEach(it => { const h = it.html && (it.html.en || it.html); if (typeof h === 'string') out.push({ key:m.id + '.' + it.id, label:'M' + (m.num || ''), title:(it.title && (it.title.en || it.title)) || it.id, html:h }); }));
      else out = K.lessons(C).map(l => ({ key:l.key, label:l.label, title:l.title, part:l.part, html:K.partHtml(l.part) + (l.part.terms || []).map(([a, b]) => '<p>' + esc(a + ': ' + b) + '</p>').join('') }));
    }
    return (mem[id] = out);
  }

  // ---------- 97
  function measure(l){
    const b = K.blocks(l.html), words = b.reduce((t, x) => t + K.words(x[1]), 0), longest = Math.max(0, ...b.filter(x => x[0] !== 'h').map(x => K.words(x[1])));
    const mins = Math.max(1, Math.round(words / 200)), screens = Math.max(1, Math.round(words / 110));
    const notes = [];
    if (mins > 8) notes.push('Over 8 minutes: split it');
    if (longest > 80) notes.push('A paragraph of ' + longest + ' words');
    if (screens > 6 && !b.some(x => x[0] === 'h')) notes.push('No headings to break it up');
    if ([...K.parse(l.html).querySelectorAll('tr')].some(r => r.children.length > 3)) notes.push('A wide table on a phone');
    return { words, mins, screens, notes };
  }
  // ---------- 98
  function a11y(html){
    const doc = K.parse(html), out = [], say = (t, n) => { if (n) out.push(t + ' (' + n + ')'); };
    const all = s => [...doc.querySelectorAll(s)];
    say('Picture with no description', all('img').filter(i => !i.hasAttribute('alt') || !i.getAttribute('alt').trim()).length);
    say('Drawing with no label', all('svg').filter(s => !s.getAttribute('aria-label') && !s.querySelector('title') && s.getAttribute('aria-hidden') !== 'true').length);
    say('Video or frame with no title', all('iframe,video').filter(n => !n.getAttribute('title') && !n.getAttribute('aria-label')).length);
    say('Link that does not say where it goes', all('a').filter(a => /^(here|click here|link|this|read more|more)?$/i.test(a.textContent.trim()) && !a.getAttribute('aria-label')).length);
    say('Empty heading', all('h1,h2,h3,h4,h5,h6').filter(h => !h.textContent.trim()).length);
    let last = 0, jumps = 0; all('h1,h2,h3,h4,h5,h6').forEach(h => { const n = +h.tagName[1]; if (last && n > last + 1) jumps++; last = n; });
    say('Heading level skipped', jumps);
    say('Table with no header row', all('table').filter(t => !t.querySelector('th')).length);
    say('Button or field with no name', all('button,input,select,textarea').filter(n => !n.textContent.trim() && !n.getAttribute('aria-label') && !n.getAttribute('title') && !n.closest('label') && !n.getAttribute('placeholder')).length);
    say('Very small text set by hand', all('[style]').filter(n => /font-size:\s*([0-9]|1[01])px/i.test(n.getAttribute('style'))).length);
    return out;
  }

  V.coursecare = { title:'Course care', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Learning', 'Course care', 'Check your lessons and draft what goes around them. Nothing here publishes or sends.');
    const r = await safe(db().from('kit_docs').select('*').order('created_at', { ascending:false }).limit(500)); if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    S.docs = r.data || []; S.edit = null; body.classList.add('l8k');
    wire(body); draw(body);
  }};
  const msg = (body, t) => { const m = body.querySelector('[data-cmsg]'); if (m) { m.textContent = t; if (t) m.scrollIntoView({ block:'nearest' }); } };
  function draw(body, note){
    body.innerHTML = '<div class="l8k-tabs" role="tablist">' + TABS.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (S.tab === k) + '" class="p-btn' + (S.tab === k ? '' : ' is-ghost') + '" data-ctab="' + k + '">' + esc(l) + '</button>').join('') + '</div><p class="p-hint" data-cmsg role="status">' + esc(note || '') + '</p><div data-cpane><p class="p-loading">Loading…</p></div>';
    const pane = body.querySelector('[data-cpane]');
    Promise.resolve(({ length, access, sheets, sales, mini, cases, coach })[S.tab](pane)).catch(() => { if (pane.isConnected) pane.innerHTML = coursePick() + card('', '', empty('This course could not be loaded. Try again in a moment.')); });
  }
  const coursePick = ids => '<div class="px-form">' + f('Course', '<select data-ccourse>' + (ids || IDS).map(id => opt(id, K.NAMES[id], id === S.course)).join('') + '</select>') + '</div>';

  async function length(pane){
    const L = await list(S.course); if (!pane.isConnected) return;
    const rows = L.map(l => Object.assign({ l }, measure(l))).sort((a, b) => b.words - a.words), bad = rows.filter(r => r.notes.length).length;
    pane.innerHTML = coursePick() + card('Lesson length on phones', 'Lessons to look at: ' + bad,
      rows.length ? table(['Lesson', 'Words', 'Minutes', 'Phone screens', 'To fix'], rows.map(r => tr([esc(r.l.label + ' ' + r.l.title), num(r.words), num(r.mins), num(r.screens), r.notes.length ? r.notes.map(n => pill(n, 'no')).join(' ') : pill('Fine', 'ok')]))) : empty('No lessons found.'));
  }
  async function access(pane){
    const L = await list(S.course); if (!pane.isConnected) return;
    const rows = L.map(l => ({ l, p:a11y(l.html) })).filter(r => r.p.length);
    pane.innerHTML = coursePick() + card('Accessibility of lesson pages', 'Lessons with problems: ' + rows.length + ' of ' + L.length,
      rows.length ? table(['Lesson', 'What to fix'], rows.map(r => tr([esc(r.l.label + ' ' + r.l.title), r.p.map(x => '<div>' + esc(x) + '</div>').join('')]))) : empty(L.length ? 'No problems found by these checks.' : 'No lessons found.'));
  }

  function lessonPick(L){
    if (!L.some(l => l.key === S.lesson)) S.lesson = L.length ? L[0].key : '';
    return f('Lesson', '<select data-clesson>' + L.map(l => opt(l.key, l.label + ' ' + l.title, l.key === S.lesson)).join('') + '</select>');
  }
  // ---------- 92
  async function sheets(pane){
    const L = await list(S.course); if (!pane.isConnected) return;
    const pick = lessonPick(L), l = L.find(x => x.key === S.lesson);
    let doc = empty('No lessons found.');
    if (l) {
      const p = l.part || {}, lines = n => '<div class="l8k-line"></div>'.repeat(n);
      const heads = K.blocks(l.html).filter(b => b[0] === 'h').map(b => b[1]).slice(0, 5);
      const qs = (p.q || []).map(q => q.q).filter(Boolean);
      doc = '<article class="p-card l8k-doc"><h2>' + esc(l.label + ' ' + l.title) + '</h2><p>Name: ____________ &nbsp; Date: ____________</p>' +
        ((p.terms || []).length ? '<h3>Words to explain in your own words</h3>' + p.terms.slice(0, 8).map(t => '<p><b>' + esc(t[0]) + '</b></p>' + lines(2)).join('') : '') +
        '<h3>Questions</h3>' + (qs.length ? qs.slice(0, 8) : (heads.length ? heads : [l.title]).map(h => 'What is the one thing you will use from "' + h + '"?')).map((q, i) => '<p>' + (i + 1) + '. ' + esc(q) + '</p>' + lines(3)).join('') +
        '<h3>Do it this week</h3><p>One action, and the day you will do it:</p>' + lines(3) + '</article>';
    }
    pane.innerHTML = coursePick() + '<div class="px-form">' + pick + '</div><div class="l8k-acts"><button type="button" class="p-btn" data-cprint' + (l ? '' : ' disabled') + '>Print or save as PDF</button></div>' + doc;
  }

  // ---------- 99
  const salesText = d => [d.title, d.promise, '', 'Who it is for', d.who, '', 'What you will be able to do', ...String(d.outcomes || '').split('\n').filter(Boolean).map(x => '- ' + x), '', 'What is inside', ...String(d.mods || '').split('\n').filter(Boolean).map((x, i) => (i + 1) + '. ' + x), '', 'Price', d.price || '[your price]', '', 'Questions people ask', 'How long do I have access? [answer]', 'Do I need experience? [answer]', 'What if it is not for me? [your refund rule]', '', d.cta || 'Join the course'].join('\n');
  function docList(kind, label){
    const mine = S.docs.filter(x => x.kind === kind);
    return mine.length ? card(label, num(mine.length), mine.map(x => '<div class="l8k-row"><div><b>' + esc(x.title) + '</b><small>' + esc(day(x.created_at)) + '</small></div><div class="l8k-acts"><button type="button" class="p-btn is-ghost" data-copen="' + x.id + '">Open</button><button type="button" class="p-btn is-danger" data-cdel="' + x.id + '">Remove</button></div></div>').join('')) : '';
  }
  const cur = kind => (S.edit && S.edit.kind === kind ? S.edit.data : {});
  const area = (name, v, rows, extra) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="8000" ' + (extra || '') + '>' + esc(v || '') + '</textarea>';
  const inp = (name, v, extra) => '<input name="' + name + '" ' + (extra || 'type="text" maxlength="200"') + ' value="' + esc(v || '') + '">';
  const saveRow = more => '<div class="l8k-acts px-wide"><button type="submit" class="p-btn">Save</button>' + (more || '') + '</div>';
  async function sales(pane){
    const d = cur('sales');
    pane.innerHTML = card('Sales page draft', 'From a module list',
      coursePick() + '<div class="l8k-acts"><button type="button" class="p-btn is-ghost" data-cfill>Fill from this course</button></div>' +
      '<form class="px-form" data-cform="sales">' + f('Course title', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + f('The promise, in one line', inp('promise', d.promise), 'px-wide') + f('Who it is for', area('who', d.who, 3), 'px-wide') +
      f('What they will be able to do (one a line)', area('outcomes', d.outcomes, 4), 'px-wide') + f('Modules (one a line)', area('mods', d.mods, 8, 'required'), 'px-wide') + f('Price', inp('price', d.price)) + f('Button text', inp('cta', d.cta)) +
      saveRow('<button type="button" class="p-btn is-ghost" data-ccopy="sales">Copy the draft</button>') + '</form><p class="p-hint">No claims about income or results are added for you. Check every line before it goes on a page.</p>') + docList('sales', 'Saved drafts');
  }

  // ---------- 100
  function miniHtml(d, picked){
    const e = esc, body = picked.map((l, i) => '<section><h2>Lesson ' + (i + 1) + ': ' + e(l.title) + '</h2>' + K.blocks(l.html).map(([t, x]) => t === 'h' ? '<h3>' + e(x) + '</h3>' : t === 'li' ? '<li>' + e(x) + '</li>' : '<p>' + e(x) + '</p>').join('').replace(/(<li>.*?<\/li>)+/g, m => '<ul>' + m + '</ul>') + '</section>').join('');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + e(d.title) + '</title><style>body{font:17px/1.6 system-ui,sans-serif;max-width:680px;margin:0 auto;padding:20px;color:#1d1d1f}h1{line-height:1.2}section{border-top:1px solid #ddd;margin-top:28px}.end{background:#f4f1ea;padding:16px;border-radius:10px;margin-top:28px}</style></head><body><h1>' + e(d.title) + '</h1><p>' + e(d.intro || '') + '</p>' + body + '<div class="end"><p>' + e(d.next || '') + '</p></div></body></html>';
  }
  async function mini(pane){
    const L = await list(S.course); if (!pane.isConnected) return;
    const d = cur('mini');
    pane.innerHTML = coursePick() + card('Free mini course', 'Up to 3 lessons as one file',
      '<form class="px-form" data-cform="mini">' + f('Title', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + f('Opening words', area('intro', d.intro, 3), 'px-wide') + f('What to do next (the invitation at the end)', area('next', d.next, 3), 'px-wide') +
      '<div class="px-wide l8k-picks">' + L.map(l => '<label class="l8k-check"><input type="checkbox" data-cpick="' + esc(l.key) + '"' + (S.picks.includes(l.key) ? ' checked' : '') + '> <span>' + esc(l.label + ' ' + l.title) + '</span></label>').join('') + '</div>' +
      saveRow('<button type="button" class="p-btn is-ghost" data-cmini>Download the file</button>') + '</form><p class="p-hint">The file holds the text of the lessons you pick, so anyone you give it to can read them. It goes nowhere until you share it.</p>') + docList('mini', 'Saved mini courses');
  }

  // ---------- 85: names of people, phones, emails and street addresses are taken out before a case is saved
  const scrub = s => String(s || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/(\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone]').replace(/\b\d{1,6}\s+(?:[NSEW]\.?\s+)?[A-Z][A-Za-z0-9.' ]{1,30}?\s(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Court|Ct|Boulevard|Blvd|Way|Circle|Cir|Place|Pl|Highway|Hwy|Trail|Terrace)\b\.?/g, '[address]');
  const caseText = d => ['Case study: ' + d.title, '', 'The situation', d.situation, '', 'What the seller said', d.said, '', 'What we did', d.did, '', 'What happened', d.result, '', 'The lesson', d.lesson, '', 'Questions for the learner', '1. What would you have asked first, and why?', '2. Which line from the seller showed their real reason?', '3. What would you do differently?'].join('\n');
  function cases(pane){
    const d = cur('case');
    pane.innerHTML = card('Case study from a real call', 'Phone numbers, emails and street addresses are removed when you save',
      '<form class="px-form" data-cform="case">' + f('Title', inp('title', d.title, 'type="text" required maxlength="160"'), 'px-wide') + f('Call notes or transcript (used to pick quotes, not saved)', area('raw', '', 5), 'px-wide') +
      '<div class="l8k-acts px-wide"><button type="button" class="p-btn is-ghost" data-cquotes>Pick the seller’s lines</button></div>' +
      f('The situation', area('situation', d.situation, 3, 'required'), 'px-wide') + f('What the seller said', area('said', d.said, 4), 'px-wide') + f('What you did', area('did', d.did, 3), 'px-wide') + f('What happened', area('result', d.result, 3), 'px-wide') + f('The lesson', area('lesson', d.lesson, 2, 'required'), 'px-wide') +
      saveRow('<button type="button" class="p-btn is-ghost" data-ccopy="case">Copy for the course builder</button>') + '</form><p class="p-hint">Read it once more for names before students see it.</p>') + docList('case', 'Saved case studies');
  }
  // ---------- 94
  const coachText = d => ['Coaching session: ' + d.title, 'Date: ' + day(d.on), '', 'Goal of the session', d.goal, '', 'What went well', d.good, '', 'To work on', d.work, '', 'Agreed actions', d.actions, '', d.next ? 'Next session: ' + day(d.next) : ''].join('\n');
  function coach(pane){
    const d = cur('coach');
    pane.innerHTML = card('Coaching session note', 'Private to you until you copy it',
      '<form class="px-form" data-cform="coach">' + f('Who', inp('title', d.title, 'type="text" required maxlength="120"')) + f('Date', inp('on', d.on || today(), 'type="date" required')) + f('Goal of the session', area('goal', d.goal, 2), 'px-wide') + f('What went well', area('good', d.good, 3), 'px-wide') + f('To work on', area('work', d.work, 3), 'px-wide') +
      f('Agreed actions (one a line)', area('actions', d.actions, 3), 'px-wide') + f('Next session', inp('next', d.next, 'type="date"')) + saveRow('<button type="button" class="p-btn is-ghost" data-ccopy="coach">Copy the note</button>') + '</form>') + docList('coach', 'Past sessions');
  }

  const values = form => { const d = {}; new FormData(form).forEach((v, k) => { d[k] = String(v).trim(); }); return d; };
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  function wire(body){
    body.addEventListener('submit', async ev => {
      const form = ev.target.closest('[data-cform]'); if (!form) return;
      ev.preventDefault();
      const kind = form.dataset.cform, d = values(form), btn = form.querySelector('[type="submit"]');
      delete d.raw;
      if (kind === 'case') Object.keys(d).forEach(k => d[k] = scrub(d[k]));
      if (kind === 'mini') d.picks = S.picks.slice(), d.course = S.course;
      const row = { kind, title:(d.title || 'Untitled').slice(0, 200), data:d };
      const id = S.edit && S.edit.kind === kind ? S.edit.id : null;
      btn.disabled = true;
      const r = await safe(id ? db().from('kit_docs').update(row).eq('id', id).select().single() : db().from('kit_docs').insert(row).select().single());
      if (r.error || !r.data) { btn.disabled = false; return msg(body, 'Could not save. Try again.'); }
      S.docs = [r.data].concat(S.docs.filter(x => x.id !== r.data.id)); S.edit = r.data; draw(body, 'Saved');
    });
    body.addEventListener('change', ev => {
      const t = ev.target, d = t.dataset;
      if (d.ccourse != null) { S.course = t.value; S.lesson = ''; S.picks = []; if (S.tab !== 'sales') draw(body); }
      else if (d.clesson != null) { S.lesson = t.value; draw(body); }
      else if (d.cpick != null) {
        if (!t.checked) S.picks = S.picks.filter(k => k !== d.cpick);
        else if (S.picks.length >= 3) { t.checked = false; msg(body, 'Pick up to 3 lessons'); }
        else S.picks.push(d.cpick);
      }
    });
    body.addEventListener('click', async ev => {
      const b = ev.target.closest('button'); if (!b || b.type === 'submit') return;
      const d = b.dataset;
      if (d.ctab) { S.tab = d.ctab; S.edit = null; return draw(body); }
      if (d.cprint != null) return K.printIt(body.querySelector('.l8k-doc'));
      if (d.copen) { S.edit = S.docs.find(x => String(x.id) === d.copen) || null; if (S.edit && S.edit.kind === 'mini') { S.course = S.edit.data.course || S.course; S.picks = (S.edit.data.picks || []).slice(); } return draw(body); }
      if (d.cdel) {
        if (!confirm('Remove this entry? This cannot be undone.')) return;
        const r = await safe(db().from('kit_docs').delete().eq('id', +d.cdel));
        if (r.error) return msg(body, 'Could not remove. Try again.');
        S.docs = S.docs.filter(x => String(x.id) !== d.cdel); S.edit = null; return draw(body, 'Removed');
      }
      if (d.cfill != null) {
        const form = body.querySelector('[data-cform="sales"]');
        const [c, L] = await Promise.all([safe(db().from('course_catalog').select('name,tagline,audience,outcomes').eq('key', S.course === 'acq' ? 'course' : S.course).maybeSingle()), list(S.course).catch(() => [])]);
        const x = c.data || {}, join = v => Array.isArray(v) ? v.join('\n') : v || '';
        const C = S.course === 'acq' ? await safe(db().rpc('portal_builder_modules')) : await K.content(S.course);
        const mods = S.course === 'acq' ? ((C.data || []).map(m => m.title || m.id)) : (Array.isArray((C || {}).modules) ? C.modules.map(m => (m.title && (m.title.en || m.title)) || m.id) : K.modules(C).map(m => m.t));
        form.elements.title.value = x.name || K.NAMES[S.course]; form.elements.promise.value = x.tagline || ''; form.elements.who.value = join(x.audience); form.elements.outcomes.value = join(x.outcomes); form.elements.mods.value = mods.join('\n');
        return msg(body, 'Filled in. Edit it, then copy or save.');
      }
      if (d.cquotes != null) {
        const form = body.querySelector('[data-cform="case"]'), raw = form.elements.raw.value;
        const lines = raw.split('\n').filter(s => /^\s*(seller|owner|them|prospect)\s*:/i.test(s)).map(s => s.replace(/^[^:]*:\s*/, '').trim());
        const pool = lines.length ? lines : raw.split(/(?<=[.!?])\s+/).filter(s => /\b(i|we|my|our)\b/i.test(s));
        const best = pool.filter(s => K.words(s) >= 5).sort((a, b) => K.words(b) - K.words(a)).slice(0, 4);
        if (!best.length) return msg(body, 'No seller lines found. Paste the notes first.');
        form.elements.said.value = best.map(s => '"' + scrub(s.trim()) + '"').join('\n'); return;
      }
      if (d.ccopy) {
        const x = values(body.querySelector('[data-cform="' + d.ccopy + '"]'));
        if (d.ccopy === 'case') Object.keys(x).forEach(k => x[k] = scrub(x[k]));
        const text = (d.ccopy === 'case' ? caseText : d.ccopy === 'sales' ? salesText : coachText)(x);
        try { await navigator.clipboard.writeText(text); msg(body, 'Copied'); } catch (_) { download(d.ccopy + '.txt', text, 'text/plain'); }
        return;
      }
      if (d.cmini != null) {
        const x = values(body.querySelector('[data-cform="mini"]'));
        if (!x.title || !S.picks.length) return msg(body, 'Add a title and pick at least one lesson');
        const L = await list(S.course);
        download('mini-course.html', miniHtml(x, S.picks.map(k => L.find(l => l.key === k)).filter(Boolean)), 'text/html');
      }
    });
  }
})();
