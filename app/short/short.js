// Short courses (/app/short/). Lessons live in public.short_courses (row rules: Amr sees all, learners with
// the Learning Hub see published ones). Progress is kept on this device. Amr also gets upload and hide.
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {}, main = document.getElementById('main');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  let db, owner = false, list = [];
  const store = { get(k){ try { return JSON.parse(localStorage.getItem('short:' + k)) || {}; } catch(e){ return {}; } },
    set(k, v){ try { localStorage.setItem('short:' + k, JSON.stringify(v)); } catch(e){} } };
  const inline = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  function md(text){
    let out = '', ul = '';
    const close = () => { if (ul) { out += '</' + ul + '>'; ul = ''; } };
    for (const raw of String(text || '').split('\n')) {
      const l = raw.trim(); let m;
      if (!l) { close(); continue; }
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { close(); out += '<h3>' + inline(m[2]) + '</h3>'; }
      else if ((m = l.match(/^(?:([-*])|\d+[.)])\s+(.*)/))) { const t = m[1] ? 'ul' : 'ol'; if (ul !== t) { close(); ul = t; out += '<' + t + '>'; } out += '<li>' + inline(m[2]) + '</li>'; }
      else { close(); out += '<p>' + inline(l) + '</p>'; }
    }
    close(); return out;
  }
  const msg = t => { main.innerHTML = '<p class="note">' + esc(t) + '</p>'; };

  async function loadList(){
    const r = await db.from('short_courses').select('slug,title,category,summary,published').order('category').order('title');
    if (r.error) throw r.error; list = r.data || [];
  }
  function home(){
    document.title = 'Short courses';
    main.innerHTML = '<h1>Short courses</h1><p class="note">' + list.length + ' courses. Four lessons each, with cards, a quiz and one drill. Your progress saves on this device.</p>'
      + '<input type="search" id="q" placeholder="Search courses" aria-label="Search courses"><div id="items"></div>'
      + (owner ? '<h2>Add courses (only you see this)</h2><input type="file" id="up" accept=".json,application/json" aria-label="Course bundle"><p class="note" id="upMsg" role="status"></p>' : '');
    const draw = () => {
      const q = document.getElementById('q').value.trim().toLowerCase();
      let cat = '', html = '';
      for (const c of list) {
        if (q && !(c.title + ' ' + c.summary + ' ' + c.category).toLowerCase().includes(q)) continue;
        if (c.category !== cat) { cat = c.category; html += '<h2>' + esc(cat) + '</h2>'; }
        const done = Object.keys(store.get(c.slug).passed || {}).length;
        html += '<a class="card" href="#/' + esc(c.slug) + '"><b>' + esc(c.title) + '</b><small>' + esc(c.summary) + (done ? ' · ' + done + ' of 4 lessons passed' : '') + '</small>'
          + (c.published ? '' : ' <span class="tag">Hidden from learners</span>') + '</a>';
      }
      document.getElementById('items').innerHTML = html || '<p class="note">No course matches.</p>';
    };
    document.getElementById('q').addEventListener('input', draw); draw();
    const up = document.getElementById('up');
    if (up) up.addEventListener('change', async () => {
      const out = document.getElementById('upMsg');
      try {
        const all = [].concat(JSON.parse(await up.files[0].text()));
        const rows = all.map(c => ({ published:c.published !== false, slug:c.slug, line:c.line, title:c.title, category:c.category, summary:c.summary, content:{ lessons:c.lessons, drill:c.drill }, updated_at:new Date().toISOString() }));
        for (let i = 0; i < rows.length; i += 10) {
          out.textContent = 'Saving ' + (i + 1) + ' of ' + rows.length + '…';
          const r = await db.from('short_courses').upsert(rows.slice(i, i + 10)); if (r.error) throw r.error;
        }
        await loadList(); home(); document.getElementById('upMsg').textContent = 'Saved ' + rows.length + ' courses.';
      } catch (e) { out.textContent = 'Couldn’t save: ' + (e.message || 'check the file'); }
    });
  }

  async function course(slug, n){
    const meta = list.find(c => c.slug === slug); if (!meta) return home();
    msg('Loading…');
    const r = await db.from('short_courses').select('content').eq('slug', slug).maybeSingle();
    if (r.error || !r.data) return msg('This course didn’t load. Reload the page to try again.');
    const { lessons, drill } = r.data.content, p = store.get(slug); p.passed = p.passed || {};
    document.title = meta.title + ' | Short courses';
    if (n === 'drill') {
      main.innerHTML = '<p><a href="#/' + esc(slug) + '">Back to ' + esc(meta.title) + '</a></p><h1>Drill</h1>' + md(drill.task)
        + '<textarea id="ans" rows="10" style="width:100%;font:inherit" aria-label="Your answer">' + esc(p.drill || '') + '</textarea><h2>Check your answer has</h2>'
        + drill.checklist.map(x => '<label class="opt"><input type="checkbox"><span>' + inline(x) + '</span></label>').join('');
      document.getElementById('ans').addEventListener('input', e => { p.drill = e.target.value; store.set(slug, p); });
      return window.scrollTo(0, 0);
    }
    const i = Number(n) - 1, l = lessons[i];
    if (!l) {
      main.innerHTML = '<h1>' + esc(meta.title) + '</h1><p>' + esc(meta.summary) + '</p>'
        + lessons.map((x, k) => '<a class="card" href="#/' + esc(slug) + '/' + (k + 1) + '"><b>' + (k + 1) + '. ' + esc(x.title) + '</b><small>' + (p.passed[k] ? 'Passed' : 'Not passed yet') + '</small></a>').join('')
        + '<a class="card" href="#/' + esc(slug) + '/drill"><b>Drill</b><small>One practical task</small></a>'
        + (owner ? '<div class="row"><button type="button" class="ghost" id="vis">' + (meta.published ? 'Hide from learners' : 'Show to learners') + '</button></div>' : '');
      const v = document.getElementById('vis');
      if (v) v.addEventListener('click', async () => {
        v.disabled = true;
        const x = await db.from('short_courses').update({ published:!meta.published }).eq('slug', slug);
        if (!x.error) meta.published = !meta.published;
        course(slug);
      });
      return window.scrollTo(0, 0);
    }
    main.innerHTML = '<p><a href="#/' + esc(slug) + '">Back to ' + esc(meta.title) + '</a></p><h1>' + (i + 1) + '. ' + esc(l.title) + '</h1>' + md(l.body)
      + '<h2>Cards</h2>' + l.cards.map(c => '<button type="button" class="flip" data-a="' + esc(c[0]) + '" data-b="' + esc(c[1]) + '" aria-live="polite">' + esc(c[0]) + '</button>').join('')
      + '<h2>Quiz</h2><form id="quiz">' + l.quiz.map((q, k) => '<fieldset><legend>' + esc(q.q) + '</legend>' + q.options.map((o, j) => '<label class="opt"><input type="radio" name="q' + k + '" value="' + j + '"><span>' + esc(o) + '</span></label>').join('') + '<p class="why" role="status"></p></fieldset>').join('')
      + '<button type="submit">Check answers</button> <span id="score" role="status"></span></form>'
      + '<div class="row">' + (i ? '<a class="btn" href="#/' + esc(slug) + '/' + i + '">Previous</a>' : '') + '<a class="btn" href="#/' + esc(slug) + '/' + (i + 1 < lessons.length ? i + 2 : 'drill') + '">Next</a></div>';
    main.querySelectorAll('.flip').forEach(b => b.addEventListener('click', () => { const on = b.classList.toggle('on'); b.textContent = on ? b.dataset.b : b.dataset.a; }));
    document.getElementById('quiz').addEventListener('submit', e => {
      e.preventDefault();
      let right = 0;
      e.target.querySelectorAll('fieldset').forEach((f, k) => {
        const q = l.quiz[k], c = f.querySelector('input:checked'), ok = c && Number(c.value) === q.answer, w = f.querySelector('.why');
        if (ok) right++;
        w.className = 'why ' + (ok ? 'right' : 'wrong');
        w.textContent = ok ? 'Right. ' + q.why : 'Not this one. Look back at the lesson and try again.';
      });
      const pass = right === l.quiz.length;
      document.getElementById('score').textContent = right + ' of ' + l.quiz.length + (pass ? '. Lesson passed.' : '. All three are needed to pass.');
      if (pass) { p.passed[i] = 1; store.set(slug, p); }
    });
    window.scrollTo(0, 0);
  }

  const route = () => { const [slug, n] = location.hash.replace(/^#\/?/, '').split('/'); if (slug) course(slug, n); else home(); };
  (async () => {
    try {
      db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      const s = await db.auth.getSession();
      if (!s.data.session) { main.innerHTML = '<p class="note">Sign in first.</p><p><a class="btn" href="/app/">Open the portal</a></p>'; return; }
      const own = await db.rpc('is_tracker_admin');
      owner = own.data === true;
      await loadList(); window.addEventListener('hashchange', route); route();
    } catch (e) { msg('Couldn’t load. Check your connection and reload.'); }
  })();
})();
