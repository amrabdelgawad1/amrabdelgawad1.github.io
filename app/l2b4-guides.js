// Lane 2 batch 4, guides: page templates on #wiki, a short quiz under each guide, a screen or camera recorder that
// saves to How-to videos, and chapters and a transcript under each video.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, fmtDay, card, pill, f, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const toast = t => { if (T().toast) T().toast(t); };
  const oops = () => toast('Couldn’t save that. Try again.');
  const lead = () => isOwner() || ((T().me || {}).role === 'manager');
  const day = d => fmtDay(d, { month:'short', day:'numeric', year:'numeric' });

  // ---------- page templates ----------
  const BUILT = [
    ['SOP', '## Purpose\nWhat this job is for.\n\n## When to do it\n\n## Steps\n- First step\n- Second step\n\n## Done means\n[ ] Result checked\n\n## If something goes wrong'],
    ['Checklist', '## Before you start\n[ ] First item\n[ ] Second item\n\n## While working\n[ ] Third item\n\n## Before you finish\n[ ] Last item'],
    ['Meeting notes', '## Date and people\n\n## Agenda\n- First topic\n\n## Decisions\n\n## Action items\n[ ] Who does what, and by when']
  ];
  const BUILT_AR = [
    ['إجراء عمل', '## الغرض\nما فائدة هذه المهمة.\n\n## متى تُنفذ\n\n## الخطوات\n- الخطوة الأولى\n- الخطوة الثانية\n\n## تعني «تم»\n[ ] تم فحص النتيجة\n\n## إذا حدث خطأ'],
    ['قائمة تحقق', '## قبل أن تبدأ\n[ ] البند الأول\n[ ] البند الثاني\n\n## أثناء العمل\n[ ] البند الثالث\n\n## قبل أن تنتهي\n[ ] البند الأخير'],
    ['محضر اجتماع', '## التاريخ والحاضرون\n\n## جدول الأعمال\n- الموضوع الأول\n\n## القرارات\n\n## المهام\n[ ] من يفعل ماذا، ومتى']
  ];
  const wiki = V.wiki;
  if (wiki) V.wiki = Object.assign({}, wiki, { async open(el, ok){
    await wiki.open.call(this, el, ok);
    if (!ok() || !lead()) return;
    const r = await safe(db().from('portal_wiki_pages').select('title,body').order('title'));
    if (!ok() || r.error) return;
    const own = (r.data || []).filter(p => /^template:/i.test(p.title)).map(p => [p.title.replace(/^template:\s*/i, ''), p.body]);
    const list = (document.documentElement.dir === 'rtl' ? BUILT_AR : BUILT).concat(own), wrap = el.querySelector('.p-wrap'); if (!wrap) return;
    const box = document.createElement('div');
    box.innerHTML = card('New page from a template', '', '<div class="px-form">' + f('Template', '<select data-t>' + list.map((x, i) => '<option value="' + i + '">' + esc(x[0]) + '</option>').join('') + '</select>') +
      f('Title of the new page', '<input type="text" data-n maxlength="120">') + '<div class="px-tools px-wide"><button type="button" class="p-btn" data-go>Create page</button></div></div>' +
      '<p class="p-hint">To add your own template, save a wiki page whose title starts with “Template:”.</p>');
    wrap.appendChild(box);
    box.querySelector('[data-go]').onclick = async e => {
      const title = box.querySelector('[data-n]').value.trim();
      if (!title || /[\[\]]/.test(title)) return toast('Give the page a title without square brackets.');
      e.target.disabled = true;
      const x = await safe(db().from('portal_wiki_pages').insert({ title, body:list[+box.querySelector('[data-t]').value][1] }).select('*').single());
      e.target.disabled = false;
      if (x.error) return toast(/duplicate|unique/i.test(x.error.message || '') ? 'A page with that title exists.' : errText(x, 'Couldn’t save that. Try again.'));
      history.replaceState(null, '', '#wiki/' + x.data.id);
      V.wiki.open(el, ok);
    };
  } });

  // ---------- quiz under each guide ----------
  // Lines the lead writes: Question | right answer | wrong answer | wrong answer
  const parseQuiz = text => String(text).split('\n').map(l => l.split('|').map(s => s.trim()).filter(Boolean)).filter(p => p.length >= 3).slice(0, 10)
    .map(p => ({ q:p[0], options:p.slice(1, 6) }));
  const toText = qs => (qs || []).map(q => [q.q].concat(q.options).join(' | ')).join('\n');
  async function quiz(host, kind, id){
    const canEdit = lead();
    const [take, passes, raw] = await Promise.all([
      safe(db().rpc('l2_quiz_take', { p_kind:kind, p_ref:id })),
      safe(db().from('portal_sop_passes').select('*').eq('kind', kind).eq('ref_id', id)),
      canEdit ? safe(db().from('portal_sop_quizzes').select('questions').eq('kind', kind).eq('ref_id', id).maybeSingle()) : Promise.resolve({})]);
    if (!host.isConnected || take.error || passes.error) return;
    const qs = Array.isArray(take.data) ? take.data : [], mine = (passes.data || []).find(p => p.user_id === uid());
    let h = '';
    if (qs.length) h += '<details class="l2v-quiz"><summary>Quiz ' + (mine ? (mine.passed ? pill('Passed', 'ok') : pill('Not yet', 'no')) : '') + '</summary>' +
      (mine ? '<p class="p-hint">Last try ' + esc(day(mine.at)) + ': ' + mine.score + ' of ' + mine.total + ' right.</p>' : '') +
      '<form data-quiz>' + qs.map((q, i) => '<fieldset><legend dir="auto">' + esc(q.q) + '</legend>' + q.options.map(o => '<label class="px-check" dir="auto"><input type="radio" name="q' + i + '" value="' + o.n + '"> ' + esc(o.t) + '</label>').join('') + '</fieldset>').join('') +
      '<button type="submit" class="p-btn">Check my answers</button></form></details>';
    if (canEdit) {
      const all = passes.data || [];
      h += '<details class="l2v-set"><summary>' + (qs.length ? 'Edit the quiz' : 'Add a quiz') + '</summary>' + (qs.length ? '<p class="p-hint">' + all.filter(p => p.passed).length + ' of ' + all.length + ' who tried passed.</p>' : '') +
        f('One question per line: Question | right answer | wrong answer | wrong answer', '<textarea data-qtext rows="5" maxlength="4000">' + esc(toText((raw.data || {}).questions)) + '</textarea>') +
        '<button type="button" class="p-btn is-ghost" data-qsave>Save quiz</button></details>';
    }
    host.innerHTML = h;
    host.onsubmit = async e => {
      e.preventDefault();
      const picks = qs.map((q, i) => { const c = host.querySelector('input[name="q' + i + '"]:checked'); return c ? +c.value : null; });
      if (picks.includes(null)) return toast('Answer every question first.');
      const x = await safe(db().rpc('l2_quiz_submit', { p_kind:kind, p_ref:id, p_picks:picks }));
      if (x.error) return oops();
      if (x.data) toast(x.data.passed ? 'Passed' : 'Not yet');
      quiz(host, kind, id);
    };
    host.onclick = async e => {
      if (!e.target.closest('[data-qsave]')) return;
      const text = host.querySelector('[data-qtext]').value, questions = parseQuiz(text);
      if (text.trim() && !questions.length) return toast('Each line needs a question and at least two answers, split by |.');
      const x = questions.length ? await safe(db().from('portal_sop_quizzes').upsert({ kind, ref_id:id, questions, updated_at:new Date().toISOString() }, { onConflict:'kind,ref_id' }))
        : await safe(db().from('portal_sop_quizzes').delete().eq('kind', kind).eq('ref_id', id));
      if (x.error) return oops(); toast('Saved.'); quiz(host, kind, id);
    };
  }

  // ---------- chapters, transcript and own recordings on How-to videos ----------
  const secs = t => t.split(':').reduce((a, n) => a * 60 + +n, 0);
  const parseChapters = s => String(s || '').split('\n').map(l => l.trim().match(/^(\d{1,2}(?::\d{2}){1,2})\s+(.+)$/)).filter(Boolean).map(m => ({ at:secs(m[1]), time:m[1], name:m[2] }));
  function seek(article, at){
    const v = article.querySelector('video'); if (v) { v.currentTime = at; v.play().catch(() => {}); return; }
    const i = article.querySelector('iframe'); if (!i) return;
    const base = i.src.split('#')[0].split('?')[0];
    i.src = /vimeo/.test(base) ? base + '#t=' + at + 's' : /loom/.test(base) ? base + '?t=' + at : base + '?start=' + at + '&autoplay=1';
  }
  async function video(article, id, sop, notes){
    const url = (sop || {}).url || '';
    if (url.startsWith('file:') && !article.querySelector('.l2v-own')) {
      const box = document.createElement('div'); box.className = 'l2v-own'; article.querySelector('h3').after(box);
      const soon = [...article.querySelectorAll(':scope > p.p-hint')].find(p => /Video coming soon|الفيديو قريب/.test(p.textContent)); if (soon) soon.hidden = true;
      const u = await safe(db().storage.from('files').createSignedUrl(url.slice(5), 7200));
      box.innerHTML = u.data && u.data.signedUrl ? '<video controls playsinline preload="metadata" src="' + esc(u.data.signedUrl) + '"></video>' : '<p class="p-hint">Couldn’t load the video.</p>';
    }
    const host = document.createElement('div'); host.className = 'l2v-notes'; article.appendChild(host);
    const draw = n => {
      const ch = parseChapters(n.chapters);
      host.innerHTML = (ch.length ? '<div class="l2v-ch">' + ch.map(c => '<button type="button" class="p-btn is-ghost" data-at="' + c.at + '">' + esc(c.time) + ' ' + esc(c.name) + '</button>').join('') + '</div>' : '') +
        (n.transcript ? '<details><summary>Transcript</summary><p class="l2v-tx" dir="auto">' + esc(n.transcript) + '</p></details>' : '') +
        (lead() ? '<details><summary>Edit chapters and transcript</summary>' + f('Chapters, one per line, like 1:30 Opening the lead', '<textarea data-ch rows="4" maxlength="3000">' + esc(n.chapters || '') + '</textarea>') +
          f('Transcript (type it or paste the captions)', '<textarea data-tx rows="6" maxlength="30000">' + esc(n.transcript || '') + '</textarea>') + '<button type="button" class="p-btn is-ghost" data-nsave>Save</button></details>' : '');
    };
    draw(notes || {});
    host.onclick = async e => {
      const c = e.target.closest('[data-at]'); if (c) return seek(article, +c.dataset.at);
      if (!e.target.closest('[data-nsave]')) return;
      const row = { sop_id:id, chapters:host.querySelector('[data-ch]').value.trim() || null, transcript:host.querySelector('[data-tx]').value.trim() || null, updated_at:new Date().toISOString() };
      const x = await safe(db().from('portal_video_notes').upsert(row, { onConflict:'sop_id' }));
      if (x.error) return oops(); toast('Saved.'); draw(row);
    };
  }
  async function videos(list){
    const ids = list.map(x => x.id);
    const [s, n] = await Promise.all([safe(db().from('w1_sops').select('id,url').in('id', ids)), safe(db().from('portal_video_notes').select('*').in('sop_id', ids))]);
    if (n.error) return;
    list.forEach(x => { if (x.a.isConnected) video(x.a, x.id, (s.data || []).find(r => r.id === x.id), (n.data || []).find(r => r.sop_id === x.id)); });
  }

  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      if (!uid()) return;
      document.querySelectorAll('.l2g[data-ref]:not([data-quiz-on])').forEach(g => {
        g.setAttribute('data-quiz-on', '');
        const [kind, id] = g.dataset.ref.split(':'), host = document.createElement('div'); host.className = 'l2v'; g.after(host); quiz(host, kind, +id);
      });
      const fresh = [];
      document.querySelectorAll('article.w1-sop:not([data-video-on])').forEach(a => { const c = a.querySelector('[data-sop]'); if (c) { a.setAttribute('data-video-on', ''); fresh.push({ a, id:+c.dataset.sop }); } });
      if (fresh.length) videos(fresh);
    }, 200);
  }).observe(document.body, { childList:true, subtree:true });

  // ---------- record straight into How-to videos (owner: only he can add files) ----------
  const sops = V.sops;
  if (sops) V.sops = Object.assign({}, sops, { async open(el, ok){
    await sops.open.call(this, el, ok);
    const wrap = el.querySelector('.p-wrap'); if (!wrap || !isOwner()) return;
    const box = document.createElement('div'); box.className = 'l2v-rec';
    box.innerHTML = card('Record a how-to', '', '<div class="px-form">' + f('Title', '<input type="text" data-rt maxlength="120">') + f('Area', '<input type="text" data-ra maxlength="60">') +
      f('Steps, one per line', '<textarea data-rs rows="3" maxlength="3000"></textarea>', 'px-wide') + '</div><div data-screen></div>' +
      f('Or record with your camera, or pick a video file', '<input type="file" data-rf accept="video/*">') + '<p class="p-hint" data-rm role="status"></p>');
    wrap.appendChild(box);
    const q = s => box.querySelector(s);
    async function save(blob){
      const title = q('[data-rt]').value.trim();
      if (!title) return 'Give the video a title.';
      if (blob.size > 50 * 1048576) return 'This recording is over 50 MB.';
      const type = (blob.type || 'video/webm').split(';')[0], ext = /mp4/.test(type) ? '.mp4' : /quicktime/.test(type) ? '.mov' : '.webm';
      const path = 'shared/how-to/' + Date.now().toString(36) + ext;
      const up = await safe(db().storage.from('files').upload(path, blob, { contentType:type, upsert:false }));
      if (up.error) return errText(up, 'Couldn’t save the recording.');
      const x = await safe(db().from('w1_sops').insert({ title, area:q('[data-ra]').value.trim() || null, url:'file:' + path, steps:q('[data-rs]').value.trim() || null }));
      if (x.error) return errText(x, 'Couldn’t add it.');
      toast('Added to How-to videos.'); setTimeout(() => { if (ok()) V.sops.open(el, ok); }, 300); return '';
    }
    if (window.ScreenRec && window.ScreenRec.can()) window.ScreenRec.mount(q('[data-screen]'), blob => save(blob));
    q('[data-rf]').onchange = async e => { const file = e.target.files[0]; if (!file) return; q('[data-rm]').textContent = 'Saving…'; const err = await save(file); if (q('[data-rm]')) q('[data-rm]').textContent = err; e.target.value = ''; };
  } });
})();
