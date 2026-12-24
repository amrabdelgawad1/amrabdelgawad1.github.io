// Batch 2: re-engagement email that names the learner's next unfinished lesson and its first line. Owner only.
// A card on #learnstats, off by default, with a preview that sends nothing. The email is sent by
// private.learn_reengage_emails() (daily cron). The server cannot read the course files, so this card copies each
// lesson's title and first line into learn_lesson_hooks ("Update lesson first lines", also done when turned on).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, plural, card, failed, pill, f, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const base = V.learnstats; if (!base) return;
  const open0 = base.open, W = {};
  const PSY_HREF = '/app/psychology/#/';

  const short = s => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 180 ? s.slice(0, 177).replace(/\s+\S*$/, '') + '...' : s; };
  function firstLine(html){
    const d = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const p = Array.from(d.querySelectorAll('p,li')).map(e => e.textContent.trim()).find(t => t.length > 20);
    return short(p || '');
  }
  const mdFirst = md => short(String(md || '').split(/\n\s*\n/).map(b => b.trim()).find(b => b.length > 20 && !/^(#|\||!|>|```)/.test(b) && !/^\*\*[^*]+\*\*$/.test(b) && !/[؀-ۿ]/.test(b)) || '').replace(/[*_`]|\[|\]\([^)]*\)/g, '');

  // one row per lesson: { course, progress, seq, module_id, item_id, title, line, href }
  async function collect(){
    const rows = [], skipped = [];
    const acq = await safe(db().from('course_modules').select('id,number,content').order('number'));
    if (acq.error) skipped.push('Acquisitions'); else {
      let n = 0;
      (acq.data || []).forEach(m => ((m.content || {}).items || []).forEach(it => { if (it.type === 'lesson') rows.push({ course:'acq', progress:'acq', seq:++n, module_id:m.id, item_id:String(it.id), title:short(it.title), line:mdFirst(it.bodyMarkdown), href:'/course/#/m/' + m.id + '/l/' + it.id }); }));
    }
    const lt = (window.LT1 && window.LT1.COURSES) || {}, K = window.L8K;
    const players = Object.keys(lt).filter(id => lt[id].player && id !== 'psy').map(id => ({ id, href:lt[id].href }));
    (window.EXTRA_COURSES || []).forEach(c => { if (!players.some(p => p.id === c.key)) players.push({ id:c.key, href:c.path }); });
    for (const p of players) {
      const C = K && await K.content(p.id).catch(() => null);
      if (!C || !C.modules || Array.isArray(C.modules)) { skipped.push(p.id); continue; }
      K.lessons(C).forEach((l, n) => rows.push({ course:p.id, progress:p.id === 'mkt' ? 'mkt2' : p.id + '1', seq:n + 1, module_id:l.mid, item_id:String(l.i), title:short(l.label + ' ' + l.title),
        line:firstLine(K.partHtml(l.part)), href:p.href + '#/' + l.mid + '/' + (l.i + 1) }));
    }
    const P = K && await K.content('psy').catch(() => null);
    if (P && Array.isArray(P.modules)) {
      let n = 0;
      P.modules.forEach(m => (m.items || []).forEach(it => {
        if (it.type !== 'section') return;
        const t = it.title && typeof it.title === 'object' ? it.title.en : it.title;
        rows.push({ course:'psy', progress:'psy', seq:++n, module_id:m.id, item_id:String(it.id), title:short(t), line:firstLine(it.html && it.html.en), href:PSY_HREF + m.id + '/' + it.id });
      }));
    } else skipped.push('Psychology');
    return { rows, skipped };
  }
  async function refresh(){
    const { rows, skipped } = await collect();
    if (!rows.length) throw new Error('No lessons could be read.');
    for (let i = 0; i < rows.length; i += 200) {
      const r = await safe(db().from('learn_lesson_hooks').upsert(rows.slice(i, i + 200), { onConflict:'course,module_id,item_id' }));
      if (r.error) throw r.error;
    }
    return { n:rows.length, skipped };
  }

  base.open = async function(el, ok){
    await open0.call(this, el, ok);
    if (!ok()) return;
    const body = el.querySelector('.p-card') ? el.querySelector('.p-card').parentElement : el;
    W.ok = ok;
    await load(); if (!ok()) return;
    const box = document.createElement('div'); box.className = 'b2re-box';
    const hint = body.querySelector(':scope > .p-hint');
    hint ? body.insertBefore(box, hint) : body.appendChild(box);
    W.box = box; draw();
    box.addEventListener('click', onClick);
  };
  async function load(){
    const [s, n, m, sent] = await Promise.all([safe(db().from('learn_reengage_settings').select('enabled,idle_days,max_sends').eq('id', 1).maybeSingle()),
      safe(db().from('learn_lesson_hooks').select('course', { count:'exact', head:true })),
      safe(db().from('members').select('user_id,name').eq('active', true).order('name')),
      safe(db().from('learn_reengage_sent').select('sent_at').order('sent_at', { ascending:false }).limit(500))]);
    W.err = s.error || null; W.s = s.data || { enabled:false, idle_days:10, max_sends:2 }; W.count = n.count || 0;
    W.people = (m.data || []).filter(p => p.user_id && p.user_id !== (T().user || {}).id); W.sent = sent.data || [];
  }
  function draw(){
    const s = W.s, on = !!s.enabled;
    W.box.innerHTML = card('Next lesson email', on ? 'on' : 'off', W.err ? failed(W.err) :
      '<div class="cb-row">' + (on ? pill('On', 'ok') + '<span>Checked once a day in the morning.</span>' : pill('Off', 'plain') + '<span>No next lesson emails go to learners.</span>') + '</div>' +
      '<div class="cb-row">' + f('Days without study', '<input type="number" min="7" max="60" data-b2days value="' + (+s.idle_days || 10) + '">') +
        f('Most emails per learner in 90 days', '<input type="number" min="1" max="5" data-b2max value="' + (+s.max_sends || 2) + '">') +
        '<button type="button" class="p-btn is-ghost" data-b2save="1">Save limits</button>' +
        '<button type="button" class="p-btn' + (on ? ' is-ghost' : '') + '" data-b2on="' + (on ? '0' : '1') + '">' + (on ? 'Turn off the next lesson email' : 'Turn on the next lesson email') + '</button></div>' +
      '<p class="p-hint">The email names the next unfinished lesson and shows its first line. Never more than once in 7 days, never within 3 days of another learning email, and not to learners who turned Learning emails off.</p>' +
      '<div class="cb-row"><button type="button" class="p-btn is-ghost" data-b2refresh="1">Update lesson first lines</button><span data-b2n></span></div>' +
      (W.sent[0] ? '<p class="p-hint">' + esc('Emails sent so far: ' + W.sent.length + '.') + '</p>' : '') +
      '<h3 class="cb-h3">Preview one learner’s email</h3><div class="cb-row">' + f('Learner', '<select data-b2who>' + W.people.map(p => opt(p.user_id, p.name || 'A learner')).join('') + '</select>') +
      '<button type="button" class="p-btn is-ghost" data-b2prev="1"' + (W.people.length ? '' : ' disabled') + '>Show preview</button></div>' +
      '<p class="p-hint">The preview only shows on this screen. Nothing is sent.</p><div data-b2out aria-live="polite"></div>');
    const n = W.box.querySelector('[data-b2n]'); if (n) n.textContent = 'Lessons stored: ' + W.count;
  }
  async function onClick(e){
    const t = e.target.closest('[data-b2save],[data-b2on],[data-b2prev],[data-b2refresh]'); if (!t) return;
    const out = W.box.querySelector('[data-b2out]');
    t.disabled = true;
    try {
      if (t.dataset.b2prev) {
        out.innerHTML = PX.loading;
        const r = await safe(db().rpc('learn_reengage_preview', { p_user:W.box.querySelector('[data-b2who]').value }));
        t.disabled = false;
        if (r.error) { out.innerHTML = failed(r.error); return; }
        const d = r.data || {};
        if (!d.send) { out.innerHTML = '<p class="p-empty">' + esc(d.reason || 'Nothing to send') + '</p>'; return; }
        out.innerHTML = '<p><b></b></p><iframe class="lw-frame" title="Email preview" sandbox="" referrerpolicy="no-referrer"></iframe>';
        out.querySelector('b').textContent = d.subject;
        out.querySelector('iframe').srcdoc = '<!doctype html><meta charset="utf-8"><body style="font:15px/1.55 system-ui,sans-serif;color:#1f2937;margin:16px">' + String(d.html || '') + '</body>';
        return;
      }
      const turnOn = t.dataset.b2on === '1';
      if (t.dataset.b2refresh || turnOn) {
        toast('Reading the lessons…');
        const x = await refresh(); W.count = x.n;
        if (x.skipped.length) toast('Some courses could not be read: ' + x.skipped.join(', '));
        if (t.dataset.b2refresh) { draw(); toast('Lesson first lines updated.'); return; }
      }
      const clamp = (sel, lo, hi, d) => Math.min(hi, Math.max(lo, Math.round(+W.box.querySelector(sel).value) || d));
      const patch = { idle_days:clamp('[data-b2days]', 7, 60, 10), max_sends:clamp('[data-b2max]', 1, 5, 2), updated_at:new Date().toISOString() };
      if (t.dataset.b2on) patch.enabled = turnOn;
      const r = await safe(db().from('learn_reengage_settings').update(patch).eq('id', 1).select('enabled,idle_days,max_sends'));
      if (r.error || !(r.data || []).length) throw r.error || new Error('Only the owner can change this.');
      W.s = r.data[0]; draw(); toast('Saved.');
    } catch (err) { t.disabled = false; toast((err && err.message) || 'Couldn’t save. Try again.'); }
  }
})();
