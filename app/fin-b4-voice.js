// Voice Studio add-ons: try one sentence, per-course narration presets, move a whole course to the front,
// and a whole-course audiobook download. voice-studio.js calls FinB4Voice.tts / .projects after it draws a screen.
(function(){
  'use strict';
  const NAMES = { re:'Acquisitions Playbook', cold:'Cold Calling Playbook', lead:'Lead Management Playbook', own:'Wholesaling Your Own Deals', psy:'Psychology and coaching', mkt:'Marketing', dsp:'Dispositions', hts:'High-Ticket Sales' };
  const courseOf = j => (j.target && j.target.course) || 're';
  const courseName = k => NAMES[k] || ((window.ALL_EXTRA_COURSES || []).find(c => c.key === k) || {}).title || k;
  const num = s => String(s || '').split(/\D+/).filter(Boolean).map(Number);
  const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  // Acquisitions lesson numbers (5.1) are the learner's order; its folder numbers aren't. Other courses: module, then part.
  const order = (a, b) => courseOf(a) === 're' ? cmp(num(a.target.lesson), num(b.target.lesson))
    : cmp(num(a.target.module), num(b.target.module)) || cmp(num(a.target.lesson), num(b.target.lesson));
  const PART = 250 * 1024 * 1024;   // a phone or laptop can hold one part of this size in memory

  // ───── One sentence before a full run ─────
  function firstSentence(box){
    let t = box.value.slice(box.selectionStart || 0, box.selectionEnd || 0).trim();
    if (!t) t = box.value.trim();
    const line = t.split('\n').map(l => l.trim()).find(l => l.replace(/^\[[a-z_]+\]\s*/i, '')) || '';
    const m = line.match(/^.*?[.!?؟](?=\s|$)/);
    return (m ? m[0] : line).slice(0, 300);
  }
  function tts(main, K){
    const form = main.querySelector('#vsForm'), go = form && form.querySelector('button.vs-go[type="submit"]');
    if (!go || form.querySelector('#fbTry')) return;
    go.insertAdjacentHTML('beforebegin', '<button type="button" class="vs-btn" id="fbTry">Try one sentence</button>');
    go.closest('.vs-bar').insertAdjacentHTML('afterend', '<div id="fbTryOut" role="status"></div>');
    const out = form.querySelector('#fbTryOut'), btn = form.querySelector('#fbTry');
    const note = t => { out.innerHTML = '<p class="vs-note">' + K.esc(t) + '</p>'; };
    btn.addEventListener('click', async () => {
      const box = main.querySelector('#vsText'), s = firstSentence(box);
      if (!s) return note('Type or paste a script first.');
      const pressed = main.querySelector('.vs-mood[aria-pressed="true"]'), tune = {};
      main.querySelectorAll('.vs-range').forEach(r => { tune[r.dataset.k] = +r.value; });
      const voice = main.querySelector('#vsVoice');
      if (!K.owner && !voice) return note('Add your voice in Voices first.');
      const row = { title:('Preview: ' + s).slice(0, 80), text:K.marksToSpeech(s), language:main.querySelector('#vsLang').value,
        mood:(pressed && pressed.dataset.mood) || 'teaching', settings:Object.values(tune).some(v => v !== 50) ? tune : null };
      if (!K.owner) row.voice_id = voice.value;
      btn.disabled = true; note('Adding it…');
      const r = await K.safe(K.db.from('voice_jobs').insert(row).select('id').single());
      if (r.error) { btn.disabled = false; return note(K.errText(r, 'Couldn’t add it. Try again.')); }
      note('Waiting for your computer. It goes before the course lessons.');
      const poll = async () => {
        if (!document.contains(out)) return;
        const q = await K.safe(K.db.from('voice_jobs').select('status,message,output_mp3,output_wav').eq('id', r.data.id).maybeSingle());
        const j = q.data;
        if (j && j.status === 'done') {
          const u = await K.signedUrl(j.output_mp3 || j.output_wav); btn.disabled = false;
          if (!u) return note('Made, but it couldn’t be loaded. Find it in History.');
          out.innerHTML = '<p class="vs-note">' + K.esc(s) + '</p><audio class="vs-player" controls preload="metadata"></audio>';
          out.querySelector('audio').src = u; return;
        }
        if (j && (j.status === 'failed' || j.status === 'cancelled')) { btn.disabled = false; return note(j.message || 'It didn’t work. Try again.'); }
        setTimeout(poll, 4000);
      };
      poll();
    });
  }

  // ───── Projects: the courses card ─────
  let chosen = 're';
  async function allJobs(K, cols, f){
    const out = [];
    for (let from = 0; ; from += 1000) {
      let q = K.db.from('voice_jobs').select(cols).eq('target->>mode', 'lesson');
      const r = await K.safe(f(q).order('created_at').order('id').range(from, from + 999));
      if (r.error) return { error:r.error, data:out };
      out.push(...(r.data || []));
      if ((r.data || []).length < 1000) return { data:out };
    }
  }
  // the video looks the PC knows (video/batch/video_prefs.py)
  const LOOKS = { studio:'Black and white', green:'Deep green', notebook:'Navy and amber', print:'Yellow print' };
  async function readPresets(K){
    const cols = 'course,mood,pace,feel,pause';
    const full = await K.safe(K.db.from('voice_course_presets').select(cols + ',music,look'));
    return full.error ? K.safe(K.db.from('voice_course_presets').select(cols)) : Object.assign(full, { video:true });
  }
  async function projects(main, K, reopen){
    const tools = main.querySelector('.vs-ops'); if (!tools || !K.owner) return;
    const [jobs, pre] = await Promise.all([allJobs(K, 'id,status,priority,language,target,parent_id', q => q.in('status', ['queued', 'running', 'done'])),
      readPresets(K)]);
    if (!document.contains(tools) || main.querySelector('#fbCourse') || jobs.error) return;
    const ready = !pre.error, video = !!pre.video, presets = {}; (pre.data || []).forEach(p => { presets[p.course] = p; });
    const keys = [...new Set(jobs.data.map(courseOf).concat(Object.keys(presets), ['re']))].sort((a, b) => courseName(a).localeCompare(courseName(b)));
    if (!keys.includes(chosen)) chosen = keys[0];
    const moods = ['teaching', 'warm', 'serious', 'energetic'];
    const range = (k, label) => '<label class="vs-slide" for="fbS_' + k + '"><span>' + label + '</span><span class="vs-val" id="fbV_' + k + '"></span></label><input type="range" class="fb-range" id="fbS_' + k + '" data-k="' + k + '" min="0" max="100" step="5">';
    tools.insertAdjacentHTML('afterend', '<section class="vs-card" id="fbCourseCard" aria-labelledby="fbH"><h2 class="vs-cap" id="fbH">By course</h2>' +
      '<label class="vs-sub" for="fbCourse">Course</label><div class="vs-btns"><select id="fbCourse" class="vs-input vs-narrow">' + keys.map(k => '<option value="' + K.esc(k) + '"' + (k === chosen ? ' selected' : '') + '>' + K.esc(courseName(k)) + '</option>').join('') + '</select>' +
      '<button type="button" class="vs-btn" id="fbFront">Move this course to the front</button></div>' +
      '<p class="vs-note" id="fbQueue" role="status"></p>' +
      '<div class="vs-sub">Whole course audiobook</div><div class="vs-btns"><select id="fbLang" class="vs-input vs-narrow" aria-label="Audiobook language"><option value="en">English</option><option value="ar">Arabic</option></select>' +
      '<button type="button" class="vs-btn" id="fbBook">Download whole course</button></div><p class="vs-note" id="fbBookMsg" role="status"></p>' +
      '<details><summary class="vs-sub">Narration preset for this course</summary>' + (ready ?
        '<label class="vs-sub" for="fbMood">Mood</label><select id="fbMood" class="vs-input vs-narrow">' + moods.map(m => '<option value="' + m + '">' + K.MOOD_NAMES[m] + '</option>').join('') + '</select>' +
        range('pace', 'Pace') + range('feel', 'Expressiveness') + range('pause', 'Pause between sentences') +
        (video ? '<label class="vs-slide" for="fbMusic"><span>Music level under the voice</span><span class="vs-val" id="fbV_music"></span></label><input type="range" id="fbMusic" min="0" max="60" step="5">' +
          '<label class="vs-sub" for="fbLook">Video look</label><select id="fbLook" class="vs-input vs-narrow">' + Object.keys(LOOKS).map(k => '<option value="' + k + '">' + LOOKS[k] + '</option>').join('') + '</select>' +
          '<p class="vs-note">Music level and look apply to videos your PC renders from now on. They need the updated PC app.</p>' : '') +
        '<div class="vs-btns"><button type="button" class="vs-go" id="fbSave">Save preset</button><button type="button" class="vs-btn" id="fbApply">Use it on waiting lessons</button></div>' +
        '<p class="vs-note">New lessons of this course get these settings when they are sent. The mood applies to English only. Pace, expressiveness and pause for lessons need the updated PC app.</p>'
        : '<p class="vs-note">Presets need the database update first.</p>') + '<p class="vs-note" id="fbMsg" role="status"></p></details></section>');
    const card = main.querySelector('#fbCourseCard'), $ = id => card.querySelector('#' + id);
    const say = (id, t) => { const e = $(id); if (e) e.textContent = t; };
    const mine = () => jobs.data.filter(j => courseOf(j) === chosen);
    const word = (k, v) => k === 'pause' ? Math.round(50 + v) + '%' : v < 35 ? (k === 'pace' ? 'Calmer' : 'Steady') : v > 65 ? (k === 'pace' ? 'Brisker' : 'Lively') : 'Natural';
    const values = () => { const o = { course:chosen, mood:$('fbMood').value }; card.querySelectorAll('.fb-range').forEach(r => { o[r.dataset.k] = +r.value; });
      if (video) { o.music = +$('fbMusic').value; o.look = $('fbLook').value; } return o; };
    const show = () => {
      const l = mine(), w = l.filter(j => j.status === 'queued').length, d = l.filter(j => j.status === 'done').length;
      say('fbQueue', w + ' waiting, ' + d + ' narrated'); say('fbMsg', ''); say('fbBookMsg', '');
      $('fbFront').disabled = !w; $('fbBook').disabled = !d;
      if (!ready) return;
      const p = presets[chosen] || { mood:'teaching', pace:50, feel:50, pause:50 };
      $('fbMood').value = p.mood; card.querySelectorAll('.fb-range').forEach(r => { r.value = p[r.dataset.k]; say('fbV_' + r.dataset.k, word(r.dataset.k, +r.value)); });
      $('fbApply').disabled = !presets[chosen] || !w;
      if (video) { $('fbMusic').value = p.music == null ? 25 : p.music; $('fbLook').value = p.look || 'studio'; say('fbV_music', $('fbMusic').value + '%'); }
    };
    card.querySelectorAll('.fb-range').forEach(r => r.addEventListener('input', () => say('fbV_' + r.dataset.k, word(r.dataset.k, +r.value))));
    if (video) $('fbMusic').addEventListener('input', ev => say('fbV_music', ev.target.value + '%'));
    $('fbCourse').addEventListener('change', ev => { chosen = ev.target.value; show(); });
    // queued rows of one course; Acquisitions jobs may carry course "re" or none at all
    const ofCourse = q => chosen === 're' ? q.or('target->>course.eq.re,target->>course.is.null') : q.eq('target->>course', chosen);
    $('fbFront').addEventListener('click', async ev => {
      const b = ev.currentTarget; b.disabled = true;
      const top = Math.max(0, ...jobs.data.filter(j => j.status === 'queued').map(j => j.priority || 0)) + 1;
      const r = await K.safe(ofCourse(K.db.from('voice_jobs').update({ priority:top }).eq('status', 'queued').eq('target->>mode', 'lesson')).select('id'));
      if (r.error || !(r.data || []).length) { b.disabled = false; return say('fbQueue', r.error ? K.errText(r, 'Couldn’t move it. Try again.') : 'Nothing was moved. Sign in again with your authenticator code.'); }
      reopen();
    });
    if (ready) {
      $('fbSave').addEventListener('click', async ev => {
        const b = ev.currentTarget; b.disabled = true;
        const row = values(), r = await K.safe(K.db.from('voice_course_presets').upsert(Object.assign({ updated_at:new Date().toISOString() }, row), { onConflict:'course' }));
        b.disabled = false;
        if (r.error) return say('fbMsg', K.errText(r, 'Couldn’t save it.'));
        presets[chosen] = row; show(); say('fbMsg', 'Saved.');
      });
      $('fbApply').addEventListener('click', async ev => {
        const b = ev.currentTarget, p = presets[chosen]; b.disabled = true;
        const settings = p.pace === 50 && p.feel === 50 && p.pause === 50 ? null : { pace:p.pace, feel:p.feel, pause:p.pause };
        const waiting = q => ofCourse(q.eq('status', 'queued').eq('target->>mode', 'lesson').is('parent_id', null));
        const a = await K.safe(waiting(K.db.from('voice_jobs').update({ settings })).select('id'));
        const m = a.error ? a : await K.safe(waiting(K.db.from('voice_jobs').update({ mood:p.mood })).neq('language', 'ar').select('id'));
        b.disabled = false;
        say('fbMsg', a.error || m.error ? K.errText(a.error ? a : m, 'Couldn’t apply it. Try again.') : (a.data || []).length + ' waiting lessons updated with the saved preset.');
      });
    }
    $('fbBook').addEventListener('click', ev => book(K, ev.currentTarget, chosen, $('fbLang').value, t => say('fbBookMsg', t)));
    show();
  }

  // ───── The whole course as MP3s in module order, in parts of about 250 MB ─────
  async function book(K, b, course, lang, say){
    b.disabled = true; say('Finding the narrations…');
    const r = await allJobs(K, 'id,language,target,output_mp3,finished_at', q => q.eq('status', 'done'));
    // the newest finished narration of each lesson in this language
    const latest = {};
    r.data.filter(j => j.output_mp3 && courseOf(j) === course && ((j.target.lang || (j.language === 'ar' ? 'ar' : 'en')) === lang))
      .forEach(j => { const k = j.target.module + '/' + j.target.lesson; if (!latest[k] || String(j.finished_at) > String(latest[k].finished_at)) latest[k] = j; });
    const list = Object.values(latest).sort(order);
    if (r.error || !list.length) { b.disabled = false; return say(r.error ? 'Couldn’t read the narrations. Try again.' : 'Nothing narrated in that language yet.'); }
    let files = [], size = 0, part = 1, got = 0, saved = 0;
    const base = K.fileName(courseName(course), lang).replace(/\.\w+$/, '') + '_' + lang;
    const flush = last => {
      if (!files.length) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(K.zip(files)); a.download = base + (last && part === 1 ? '' : '_part' + part) + '.zip';
      document.body.appendChild(a); a.click(); a.remove(); const u = a.href; setTimeout(() => URL.revokeObjectURL(u), 60000);
      files = []; size = 0; part++; saved++;
    };
    for (let i = 0; i < list.length; i++) {
      const j = list[i]; say('Getting ' + (i + 1) + ' of ' + list.length + '…');
      const u = await K.signedUrl(j.output_mp3), buf = u && await fetch(u).then(x => x.ok ? x.arrayBuffer() : null).catch(() => null);
      if (!buf) continue;
      if (size + buf.byteLength > PART) flush(false);
      // numbered so any player keeps the course order
      files.push({ name:String(i + 1).padStart(3, '0') + '_' + K.fileName(j.target.module + ' ' + j.target.lesson, 'mp3'), data:new Uint8Array(buf) });
      size += buf.byteLength; got++;
    }
    flush(true); b.disabled = false;
    say('Downloaded ' + got + ' of ' + list.length + ' lessons in ' + saved + ' zip file(s).' + (got < list.length ? ' Try again for the rest.' : ''));
  }

  window.FinB4Voice = { tts, projects };
})();
