// Lane 3 batch 6: hiring tools.
//   #hiretools (Amr)       one applicant at a time (source, weighted scorecard, voice check, background notes, reviewers,
//                          references, offer signature), sources report, tests, interview questions, group interviews, setup.
//   #interviewnotes (rep)  the applicants Amr asked this person to help interview: questions, their notes and the others'.
// Nothing here messages an applicant; links are copied for Amr to send.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, table, errText, isoDay, zonedToUtc } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const CAIRO = 'Africa/Cairo';
  const stamp = at => new Intl.DateTimeFormat('en-US', { timeZone:CAIRO, weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }).format(new Date(at));
  const joinLink = () => 'https://amrabdelgawad.site/join/';

  const input = (name, type, v, extra) => '<input type="' + type + '" name="' + name + '" value="' + esc(v == null ? '' : v) + '" ' + (extra || '') + '>';
  const area = (name, v, rows, max) => '<textarea name="' + name + '" rows="' + rows + '" maxlength="' + max + '" dir="auto">' + esc(v || '') + '</textarea>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  const submit = t => '<button class="p-btn" type="submit">' + esc(t) + '</button>';
  const msg = '<p class="p-empty px-wide" data-msg role="status"></p>';
  const form = (name, inner, id) => '<form class="px-form" data-form="' + name + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + ' novalidate>' + inner + msg + '</form>';
  const val = (fm, n) => String((fm.elements[n] || {}).value || '').trim();
  const say = (at, t) => { const m = at && at.querySelector('[data-msg]'); if (m) m.textContent = t; };
  async function run(at, work, done){
    say(at, 'Saving…');
    const r = await safe(work);
    if (r.error) { say(at, errText(r, 'Couldn’t save. Try again.')); return false; }
    if (done) done(r); else say(at, 'Saved.');
    return true;
  }
  const onForm = (host, name, fn) => host.querySelectorAll('form[data-form="' + name + '"]').forEach(fm => fm.addEventListener('submit', async e => {
    e.preventDefault(); const b = fm.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; await fn(fm, fm.dataset.id); b.disabled = false; }));
  const onClick = (host, name, fn) => host.querySelectorAll('[data-' + name + ']').forEach(b => b.addEventListener('click', () => fn(b.getAttribute('data-' + name), b)));
  const onSure = (host, name, fn) => onClick(host, name, (id, b) => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; } b.disabled = true; fn(id, b); });
  const item = html => '<div class="l3h-item">' + html + '</div>';
  async function get(c, wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    if (!c.ok()) return null;
    const bad = res.find(r => r.error);
    if (bad) { c.host.innerHTML = failed(bad.error); return null; }
    return res.map(r => r.data || []);
  }
  const copy = (host) => onClick(host, 'copy', async (v, b) => { try { await navigator.clipboard.writeText(v); b.textContent = 'Copied'; } catch (e) { window.prompt('Link', v); } });
  const qApps = () => db().from('job_applications').select('id,name,stage,post_id,source,created_at,referred_by,voice_path,voice_seconds,offer_at,status_token,country,english,experience,hired_user,stage_at').order('created_at', { ascending:false }).limit(1000);
  const qPosts = () => db().from('job_posts').select('id,title,slug,open,openings,voice_script').order('sort').order('id');
  const postSelect = (posts, v, any) => '<select name="post">' + opt('', any) + posts.map(p => opt(p.id, p.title, p.id === v)).join('') + '</select>';

  // ---------- voice check ----------
  // Simple measures from the recording. It listens for level, silence and clipping, not for words, so Amr reviews it.
  async function analyse(blob, words, seconds){
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    let buf; try { buf = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { ctx.close(); }
    const d = buf.getChannelData(0), win = Math.max(1, Math.floor(buf.sampleRate * 0.05)), rms = [];
    let clipped = 0;
    for (let i = 0; i < d.length; i += win) { let s = 0; const end = Math.min(d.length, i + win); for (let j = i; j < end; j++) { s += d[j] * d[j]; if (Math.abs(d[j]) > 0.985) clipped++; } rms.push(Math.sqrt(s / (end - i))); }
    const sorted = rms.slice().sort((a, b) => a - b), loud = sorted[Math.floor(sorted.length * 0.9)] || 0, floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
    const speech = rms.filter(x => x > Math.max(floor * 2, loud * 0.15)).length / (rms.length || 1);
    let pauses = 0, q = 0; rms.forEach(x => { if (x <= Math.max(floor * 2, loud * 0.15)) { q++; if (q === 14) pauses++; } else q = 0; });
    const dur = buf.duration || seconds || 1, wpm = words ? Math.round(words / (dur / 60)) : null;
    const notes = [];
    let clarity = 5;
    if (loud < 0.05) { clarity -= 2; notes.push('Very quiet'); } else if (loud < 0.1) { clarity -= 1; notes.push('Quiet'); }
    if (floor > loud * 0.2) { clarity -= 1; notes.push('Background noise'); }
    if (clipped / (d.length || 1) > 0.002) { clarity -= 1; notes.push('Distorted at loud points'); }
    if (speech < 0.5) { clarity -= 1; notes.push('Long silences'); }
    let pace = null;
    if (wpm != null) { pace = wpm >= 120 && wpm <= 170 ? 5 : wpm >= 105 && wpm <= 190 ? 4 : wpm >= 90 && wpm <= 210 ? 3 : 2; if (wpm < 120) notes.push('Slow'); if (wpm > 170) notes.push('Fast'); }
    return { clarity:Math.max(1, clarity), pace, wpm, seconds:Math.round(dur), pauses, notes };
  }

  // ---------- one applicant ----------
  let pick = null;
  async function applicantTab(c){
    const d = await get(c, [qApps(), qPosts(), db().from('members').select('user_id,name,active').eq('active', true).order('name'), db().from('hire_weights').select('*').order('id')]); if (!d) return;
    const [apps, posts, ppl, weights] = d;
    if (!apps.length) { c.host.innerHTML = empty('No applications yet.'); return; }
    const a = apps.find(x => x.id === pick) || apps[0]; pick = a.id;
    const e = await get(c, [db().from('hire_extra').select('*').eq('app_id', a.id), db().from('hire_reviewers').select('*').eq('app_id', a.id),
      db().from('hire_refs').select('*').eq('app_id', a.id).order('created_at'), db().from('hire_accepts').select('*').eq('app_id', a.id),
      db().from('hire_test_results').select('*').eq('app_id', a.id), db().from('hire_tests').select('id,title')]); if (!e) return;
    const x = e[0][0] || {}, revs = e[1], refs = e[2], acc = e[3][0], res = e[4], tests = e[5];
    const scores = x.scores || {}, post = posts.find(p => p.id === a.post_id), vc = x.voice_check;
    const total = () => { let got = 0, of = 0; weights.forEach(w => { const v = +scores[w.part]; if (v) { got += v / 5 * w.weight; of += w.weight; } }); return of ? Math.round(got / of * 100) : null; };
    const t = total();
    c.host.innerHTML = card('Applicant', '', f('Pick one', '<select id="l3hPick">' + apps.map(p => opt(p.id, p.name + ' · ' + p.stage, p.id === a.id)).join('') + '</select>') +
        '<p class="p-hint">' + esc(post ? post.title : 'No job picked') + ' · <span>Applied</span> ' + esc(stamp(a.created_at)) + '</p>' + btn('Copy their status link', 'data-copy="' + esc(joinLink() + '#s=' + a.status_token) + '"', true) +
        form('src', f('Where they heard about us', '<input type="text" name="source" maxlength="40" list="l3hSrc" value="' + esc(a.source || '') + '">') + '<datalist id="l3hSrc"><option value="Facebook group"><option value="LinkedIn"><option value="Referral"><option value="Website"></datalist>' + submit('Save'))) +
      card('Scorecard', t == null ? '' : t + ' / 100', form('score', weights.map(w => f(w.part + ' (' + w.weight + ')', '<select name="p' + w.id + '">' + opt('', '–') + [1, 2, 3, 4, 5].map(n => opt(n, n, +scores[w.part] === n)).join('') + '</select>')).join('') + submit('Save scores'))) +
      card('Voice check', '', a.voice_path ? (vc ? '<p><span>Clarity</span> <b>' + esc(vc.clarity) + ' / 5</b> · <span>Pace</span> <b>' + esc(vc.pace == null ? '–' : vc.pace + ' / 5') + '</b>' + (vc.wpm ? ' · ' + vc.wpm + ' <span>words a minute</span>' : '') + '</p>' + ((vc.notes || []).length ? '<p>' + vc.notes.map(n => '<span>' + esc(n) + '</span>').join(' · ') + '</p>' : '') : '') +
          btn(vc ? 'Check again' : 'Check the recording', 'data-voice') + ' ' + btn('Play it', 'data-play', true) + '<div data-player></div><p data-msg role="status"></p>' +
          (vc ? form('voice', f('Your clarity score', '<select name="clarity">' + [1, 2, 3, 4, 5].map(n => opt(n, n, vc.clarity === n)).join('') + '</select>') + f('Your pace score', '<select name="pace">' + opt('', '–') + [1, 2, 3, 4, 5].map(n => opt(n, n, vc.pace === n)).join('') + '</select>') + submit('Save my review') + (vc.reviewed ? pill('Reviewed', 'ok') : pill('Not reviewed yet', 'plain'))) : '') +
          '<p class="p-hint">An automatic estimate from loudness, silence, distortion and length. Pace assumes they read the whole job text. Listen before you decide.</p>' : empty('No voice recording.')) +
      card('Tests', '', res.length ? res.map(r => item('<b>' + esc((tests.find(y => y.id === r.test_id) || {}).title || '') + '</b> · ' + (r.done_at ? r.score + '%' + (r.wpm != null ? ' · ' + r.wpm + ' <span>words a minute</span>' : '') : '<span>Started, not sent</span>'))).join('') : empty('No tests taken.')) +
      card('Background check notes', '', form('bg', f('Only you see this', area('background', x.background, 3, 2000), 'px-wide') + submit('Save notes'))) +
      card('Interview reviewers', String(revs.length), revs.map(r => item('<div class="l3h-row"><b>' + esc((ppl.find(p => p.user_id === r.user_id) || {}).name || (r.user_id === me() ? 'You' : 'Former teammate')) + (r.rating ? ' · ' + r.rating + ' / 5' : '') + '</b>' + btn('Remove', 'data-unrev="' + r.user_id + '"', true) + '</div>' + (r.notes ? '<p class="px-pre" dir="auto">' + esc(r.notes) + '</p>' : ''))).join('') +
        form('rev', f('Ask someone to help interview', '<select name="who">' + ppl.map(p => opt(p.user_id, p.name)).join('') + '</select>') + submit('Add them')) +
        form('mine', f('Your notes', area('notes', (revs.find(r => r.user_id === me()) || {}).notes, 3, 3000), 'px-wide') + f('Your rating', '<select name="rating">' + opt('', '–') + [1, 2, 3, 4, 5].map(n => opt(n, n, (revs.find(r => r.user_id === me()) || {}).rating === n)).join('') + '</select>') + submit('Save my notes'))) +
      card('References', String(refs.length), refs.map(r => item('<div class="l3h-row"><b>' + esc(r.referee) + (r.company ? ' · ' + esc(r.company) : '') + '</b><span>' + (r.answered_at ? pill('Answered', 'ok') : btn('Copy their link', 'data-copy="' + esc(joinLink() + '#r=' + r.token) + '"', true)) + ' ' + btn('Delete', 'data-unref="' + r.id + '"', true) + '</span></div>' +
          (r.answers ? Object.entries({ role:'Job and length', strengths:'Did well', improve:'To work on', again:'Hire again' }).filter(([k]) => r.answers[k]).map(([k, l]) => '<p class="px-pre" dir="auto"><b>' + l + '</b> ' + esc(r.answers[k]) + '</p>').join('') : ''))).join('') +
        form('ref', f('Past employer’s name', input('referee', 'text', '', 'maxlength="120"')) + f('Company', input('company', 'text', '', 'maxlength="120"')) + submit('Make a link')) + '<p class="p-hint">Send the link yourself. It works for 60 days.</p>') +
      card('Offer signature', '', acc ? '<p><span>Accepted by</span> <b>' + esc(acc.signed_name) + '</b> · ' + esc(stamp(acc.signed_at)) + '</p>' + btn('Clear the signature', 'data-unsign', true) : a.offer_at ? empty('Not signed yet. They sign on their status link while the stage is Offer.') : empty('No offer yet. Make the offer letter on the Applicant board.'));
    c.host.querySelector('#l3hPick').addEventListener('change', ev => { pick = +ev.target.value; c.reload(); });
    copy(c.host);
    const upsert = patch => db().from('hire_extra').upsert(Object.assign({ app_id:a.id, updated_at:new Date().toISOString() }, patch), { onConflict:'app_id' });
    onForm(c.host, 'src', fm => run(fm, db().from('job_applications').update({ source:val(fm, 'source') || null }).eq('id', a.id)));
    onForm(c.host, 'score', fm => { const s = {}; weights.forEach(w => { const v = +val(fm, 'p' + w.id); if (v) s[w.part] = v; }); return run(fm, upsert({ scores:s }), c.reload); });
    onForm(c.host, 'bg', fm => run(fm, upsert({ background:val(fm, 'background') || null })));
    onForm(c.host, 'voice', fm => run(fm, upsert({ voice_check:Object.assign({}, vc, { clarity:+val(fm, 'clarity'), pace:val(fm, 'pace') ? +val(fm, 'pace') : null, reviewed:true }) }), c.reload));
    const signed = async () => (await safe(db().storage.from('voice-tests').createSignedUrl(a.voice_path, 600))).data;
    onClick(c.host, 'play', async (_, b) => { const s = await signed(); if (s) b.parentNode.querySelector('[data-player]').innerHTML = '<audio controls preload="metadata" src="' + esc(s.signedUrl) + '"></audio>'; });
    onClick(c.host, 'voice', async (_, b) => {
      const at = b.parentNode; b.disabled = true; say(at, 'Listening to the file…');
      try {
        const s = await signed(); const res2 = await fetch(s.signedUrl); if (!res2.ok) throw new Error('load');
        const words = post && post.voice_script ? post.voice_script.trim().split(/\s+/).length : 0;
        const out = await analyse(await res2.blob(), words, a.voice_seconds);
        await run(at, upsert({ voice_check:out }), c.reload);
      } catch (err) { say(at, 'Couldn’t read this recording here. Play it and score it yourself.'); }
      b.disabled = false;
    });
    onForm(c.host, 'rev', fm => val(fm, 'who') ? run(fm, db().from('hire_reviewers').upsert({ app_id:a.id, user_id:val(fm, 'who') }, { onConflict:'app_id,user_id', ignoreDuplicates:true }), () => { safe(db().rpc('notify', { p_user:val(fm, 'who'), p_kind:'interview', p_title:'You are helping with an interview', p_body:null, p_link:'/app/#interviewnotes' })); c.reload(); }) : null);
    onForm(c.host, 'mine', fm => run(fm, db().from('hire_reviewers').upsert({ app_id:a.id, user_id:me(), notes:val(fm, 'notes') || null, rating:+val(fm, 'rating') || null, updated_at:new Date().toISOString() }, { onConflict:'app_id,user_id' }), c.reload));
    onSure(c.host, 'unrev', uid => run(c.host, db().from('hire_reviewers').delete().eq('app_id', a.id).eq('user_id', uid), c.reload));
    onForm(c.host, 'ref', fm => val(fm, 'referee').length < 2 ? say(fm, 'Add their name.') : run(fm, db().from('hire_refs').insert({ app_id:a.id, referee:val(fm, 'referee'), company:val(fm, 'company') || null }), c.reload));
    onSure(c.host, 'unref', id => run(c.host, db().from('hire_refs').delete().eq('id', +id), c.reload));
    onSure(c.host, 'unsign', () => run(c.host, db().from('hire_accepts').delete().eq('app_id', a.id), c.reload));
  }

  // ---------- sources ----------
  const srcOf = a => String(a.source || (a.referred_by ? 'Referral' : 'Not known')).trim();
  async function sourcesTab(c){
    const d = await get(c, [qApps()]); if (!d) return;
    const by = {};
    d[0].forEach(a => { const k = srcOf(a), r = by[k] || (by[k] = { n:0, adv:0, hired:0 }); r.n++; if (['roleplay', 'offer', 'hired'].includes(a.stage)) r.adv++; if (a.stage === 'hired') r.hired++; });
    const rows = Object.keys(by).sort((x, y) => by[y].n - by[x].n);
    c.host.innerHTML = card('Where applicants come from', String(d[0].length), rows.length ? table(['Source', 'Applied', 'Got far', 'Hired'], rows.map(k => '<tr><td>' + esc(k) + '</td><td>' + by[k].n + '</td><td>' + by[k].adv + '</td><td>' + by[k].hired + '</td></tr>')) : empty('No applications yet.')) +
      card('Links that record the source', '', ['facebook', 'linkedin', 'referral'].map(s => item('<div class="l3h-row"><code dir="ltr">' + esc(joinLink() + '?src=' + s) + '</code>' + btn('Copy', 'data-copy="' + esc(joinLink() + '?src=' + s) + '"', true) + '</div>')).join(''));
    copy(c.host);
  }

  // ---------- tests ----------
  // "Question | right answer | wrong | wrong", one per line
  const parseQ = text => text.split('\n').map(l => l.split('|').map(s => s.trim()).filter(Boolean)).filter(p => p.length >= 3).map(p => {
    const opts = p.slice(1, 6), a = Math.floor(Math.random() * opts.length); const right = opts.shift(); opts.splice(a, 0, right); return { q:p[0], opts, a }; });
  async function testsTab(c){
    const d = await get(c, [db().from('hire_tests').select('*').order('id'), qPosts()]); if (!d) return;
    const [tests, posts] = d, name = id => id ? (posts.find(p => p.id === id) || {}).title || '' : 'Every role';
    c.host.innerHTML = card('Tests', String(tests.length), tests.length ? tests.map(t => item('<div class="l3h-row"><span><b>' + esc(t.title) + '</b><br><small><span>' + (t.kind === 'typing' ? 'Typing' : 'Skill') + '</span> · <span>' + esc(name(t.post_id)) + '</span>' + (t.kind === 'skill' ? ' · <span>Questions:</span> ' + t.questions.length : '') + '</small></span><span>' + btn(t.active ? 'Switch off' : 'Switch on', 'data-flip="' + t.id + '"', true) + ' ' + btn('Delete', 'data-del="' + t.id + '"', true) + '</span></div>')).join('') : empty('No tests yet.')) +
      card('New typing test', 'For chat and VA roles', form('typing', f('Name', input('title', 'text', 'Typing test', 'maxlength="120"')) + f('Role', postSelect(posts, null, 'Every role')) + f('Text to type', area('passage', 'Thank you for reaching out about your property. I can look at it this week and share an honest number with you. There is no cost and no pressure. What is the best day and time to call you, and is anyone else on the title with you?', 4, 2000), 'px-wide') + submit('Add typing test'))) +
      card('New skill test', '', form('skill', f('Name', input('title', 'text', '', 'maxlength="120"')) + f('Role', postSelect(posts, null, 'Every role')) + f('One question per line: Question | right answer | wrong | wrong', area('lines', '', 6, 6000), 'px-wide') + submit('Add skill test'))) +
      '<p class="p-hint">Applicants take each test once, on their status link. The server keeps the time.</p>';
    onForm(c.host, 'typing', fm => val(fm, 'passage').length < 40 || val(fm, 'title').length < 2 ? say(fm, 'Add a name and at least a few sentences.') : run(fm, db().from('hire_tests').insert({ kind:'typing', title:val(fm, 'title'), post_id:+val(fm, 'post') || null, passage:val(fm, 'passage') }), c.reload));
    onForm(c.host, 'skill', fm => { const q = parseQ(val(fm, 'lines')); if (val(fm, 'title').length < 2 || !q.length) return say(fm, 'Add a name and at least one question with two answers.');
      return run(fm, db().from('hire_tests').insert({ kind:'skill', title:val(fm, 'title'), post_id:+val(fm, 'post') || null, questions:q }), c.reload); });
    onClick(c.host, 'flip', id => run(c.host, db().from('hire_tests').update({ active:!tests.find(t => t.id === +id).active }).eq('id', +id), c.reload));
    onSure(c.host, 'del', id => run(c.host, db().from('hire_tests').delete().eq('id', +id), c.reload));
  }

  // ---------- interview questions ----------
  async function questionsTab(c){
    const d = await get(c, [db().from('hire_questions').select('*').order('id'), qPosts()]); if (!d) return;
    const [qs, posts] = d, groups = [{ id:null, title:'Every role' }].concat(posts).map(p => ({ p, list:qs.filter(q => (q.post_id || null) === p.id) })).filter(g => g.list.length);
    c.host.innerHTML = card('New question', '', form('q', f('Role', postSelect(posts, null, 'Every role')) + f('Question', input('question', 'text', '', 'maxlength="500"'), 'px-wide') + f('What a good answer sounds like (optional)', area('good', '', 2, 1000), 'px-wide') + submit('Add question'))) +
      (groups.length ? groups.map(g => card(g.p.title, String(g.list.length), g.list.map(q => item('<div class="l3h-row"><b dir="auto">' + esc(q.question) + '</b>' + btn('Delete', 'data-del="' + q.id + '"', true) + '</div>' + (q.good_answer ? '<small dir="auto">' + esc(q.good_answer) + '</small>' : ''))).join(''))).join('') : empty('No questions yet.'));
    onForm(c.host, 'q', fm => val(fm, 'question').length < 3 ? say(fm, 'Write the question.') : run(fm, db().from('hire_questions').insert({ post_id:+val(fm, 'post') || null, question:val(fm, 'question'), good_answer:val(fm, 'good') || null }), c.reload));
    onSure(c.host, 'del', id => run(c.host, db().from('hire_questions').delete().eq('id', +id), c.reload));
  }

  // ---------- group interviews ----------
  async function groupsTab(c){
    const d = await get(c, [db().from('hire_groups').select('*').order('starts_at', { ascending:false }).limit(30), db().from('hire_group_members').select('*'), qApps()]); if (!d) return;
    const [groups, mem, apps] = d, open = apps.filter(a => !['hired', 'rejected'].includes(a.stage));
    c.host.innerHTML = card('New group interview', 'Cairo time', form('group', f('Name', input('title', 'text', 'Group interview', 'maxlength="120"')) + f('Date', input('d', 'date', '')) + f('Start', input('t', 'time', '18:00')) + f('Minutes', input('m', 'number', 45, 'min="10" max="240"')) + f('Call link (https)', input('link', 'url', '', 'maxlength="300" dir="ltr"'), 'px-wide') +
        '<div class="px-wide">' + (open.length ? open.map(a => '<label class="px-check"><input type="checkbox" name="who" value="' + a.id + '"> <span>' + esc(a.name) + '</span></label>').join('') : empty('No open applicants.')) + '</div>' + submit('Schedule'))) +
      card('Group interviews', String(groups.length), groups.length ? groups.map(g => item('<div class="l3h-row"><span><b>' + esc(g.title) + '</b><br><small>' + esc(stamp(g.starts_at)) + ' · ' + g.minutes + ' min</small></span>' + btn('Delete', 'data-del="' + g.id + '"', true) + '</div><p>' + mem.filter(m => m.group_id === g.id).map(m => { const a = apps.find(x => x.id === m.app_id); return a ? '<span>' + esc(a.name) + ' </span>' + btn('Copy link', 'data-copy="' + esc(joinLink() + '#s=' + a.status_token) + '"', true) + ' ' : ''; }).join('') + '</p>')).join('') : empty('None yet.')) +
      '<p class="p-hint">Invited applicants see the time and call link on their status page. Send them their link yourself.</p>';
    copy(c.host);
    onForm(c.host, 'group', async fm => {
      const who = [...fm.querySelectorAll('[name=who]:checked')].map(x => +x.value), link = val(fm, 'link');
      if (!val(fm, 'title') || !val(fm, 'd') || !val(fm, 't') || who.length < 2) return say(fm, 'Give a name, a date, a time and at least two applicants.');
      if (link && !/^https:\/\//.test(link)) return say(fm, 'A link starts with https://');
      const g = await safe(db().from('hire_groups').insert({ title:val(fm, 'title'), starts_at:zonedToUtc(val(fm, 'd'), val(fm, 't'), CAIRO).toISOString(), minutes:+val(fm, 'm') || 45, link:link || null }).select('id').single());
      if (g.error) return say(fm, errText(g, 'Couldn’t save. Try again.'));
      return run(fm, db().from('hire_group_members').insert(who.map(id => ({ group_id:g.data.id, app_id:id }))), c.reload);
    });
    onSure(c.host, 'del', id => run(c.host, db().from('hire_groups').delete().eq('id', +id), c.reload));
  }

  // ---------- setup: openings and scorecard parts ----------
  async function setupTab(c){
    const d = await get(c, [qPosts(), db().from('hire_weights').select('*').order('id')]); if (!d) return;
    const [posts, weights] = d;
    c.host.innerHTML = card('Openings per role', '', posts.length ? posts.map(p => item(form('open', '<b class="px-wide">' + esc(p.title) + (p.open ? '' : ' (closed)') + '</b>' + f('Openings', input('n', 'number', p.openings, 'min="0" max="99"')) + submit('Save') + btn('Copy this role’s page', 'data-copy="' + esc(joinLink() + '?role=' + p.slug) + '"', true), p.id))).join('') : empty('Add a job post first.')) +
      card('Scorecard parts and weights', '', weights.map(w => item('<div class="l3h-row"><span><b>' + esc(w.part) + '</b> · ' + w.weight + '</span>' + btn('Delete', 'data-del="' + w.id + '"', true) + '</div>')).join('') + form('part', f('Part', input('part', 'text', '', 'maxlength="60"')) + f('Weight (1 to 100)', input('weight', 'number', 10, 'min="1" max="100"')) + submit('Save part')));
    copy(c.host);
    onForm(c.host, 'open', (fm, id) => run(fm, db().from('job_posts').update({ openings:Math.min(99, Math.max(0, Math.floor(+val(fm, 'n') || 0))) }).eq('id', +id)));
    onForm(c.host, 'part', fm => { const w = Math.floor(+val(fm, 'weight')); if (!val(fm, 'part') || !(w >= 1 && w <= 100)) return say(fm, 'Add a part and a weight.');
      return run(fm, db().from('hire_weights').upsert({ part:val(fm, 'part'), weight:w }, { onConflict:'part' }), c.reload); });
    onSure(c.host, 'del', id => run(c.host, db().from('hire_weights').delete().eq('id', +id), c.reload));
  }

  const TABS = [['applicant', 'Applicant', applicantTab], ['sources', 'Sources', sourcesTab], ['tests', 'Tests', testsTab], ['questions', 'Questions', questionsTab], ['groups', 'Group interviews', groupsTab], ['setup', 'Setup', setupTab]];
  V.hiretools = { title:'Hiring tools', sec:'owner', async open(el, ok){
    const cur = location.hash.split('/')[1], tab = TABS.find(t => t[0] === cur) || TABS[0];
    const box = PX.page(el, 'People', 'Hiring tools', 'Score, test and check applicants. Nothing here messages them.');
    const body = document.createElement('div');
    body.innerHTML = '<nav class="l3h-tabs">' + TABS.map(t => '<a href="#hiretools/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
    box.replaceChildren(body);
    await tab[2]({ host:body.lastChild, ok, reload:() => V.hiretools.open(el, ok) });
  }};

  V.interviewnotes = { title:'Interview notes', sec:'member', async open(el, ok){
    const body = PX.page(el, 'People', 'Interview notes', 'The applicants Amr asked you to help interview.');
    const r = await safe(db().rpc('hire_review_list'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const list = Array.isArray(r.data) ? r.data : [];
    body.innerHTML = list.length ? list.map(a => card(a.name, a.job || '', (a.interview_at ? '<p>' + esc(stamp(a.interview_at)) + '</p>' : '') +
      (a.questions.length ? '<details><summary>Questions to ask</summary>' + a.questions.map(q => item('<b dir="auto">' + esc(q.q) + '</b>' + (q.good ? '<br><small dir="auto">' + esc(q.good) + '</small>' : ''))).join('') + '</details>' : '') +
      a.others.map(o => item('<b>' + esc(o.name) + (o.rating ? ' · ' + o.rating + ' / 5' : '') + '</b><p class="px-pre" dir="auto">' + esc(o.notes || '') + '</p>')).join('') +
      form('mine', f('Your notes', area('notes', a.notes, 4, 3000), 'px-wide') + f('Your rating', '<select name="rating">' + opt('', '–') + [1, 2, 3, 4, 5].map(n => opt(n, n, a.rating === n)).join('') + '</select>') + submit('Save my notes'), a.app_id))).join('') : empty('Nothing to interview right now.');
    onForm(body, 'mine', (fm, id) => run(fm, db().rpc('hire_review_save', { p_app:+id, p_notes:val(fm, 'notes'), p_rating:+val(fm, 'rating') || null })));
  }};
})();
