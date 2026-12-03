// Admin only: "Narrate in my voice" on a lesson, "Narrate the whole module" on a module page.
// Sends the lesson's full text, turned into a speakable script, to Voice Studio (voice_jobs). The worker on
// Amr's PC narrates it and saves content/<module>/narration/<lesson>.mp3 / .wav / .json (captions and chapters)
// in the course bucket, ready for the new longer videos. Nothing a learner sees changes.
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const end = s => /[.!?:…]["'”’)]?$/.test(s) ? s : s + '.';

  // Lesson Markdown -> narration script. "# " paragraphs are headings (spoken, and chapters in the video).
  // Tables are read row by row; images and bare links are left out; lists become sentences; formatting marks are dropped.
  function script(md){
    // Interactive blocks (/course-ix.js) are read as plain sentences: a flip card's front then its back, each dotted
    // point's explanation, each scenario choice with why, the dialogue line by line. Purely visual parts (bars, spark lines) are skipped.
    if (window.CourseIX) md = window.CourseIX.speak(md);
    const clean = t => t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/https?:\/\/\S+|www\.\S+/g, '').replace(/\\([\\`*_{}[\]()#+\-.!|])/g, '$1').replace(/[*_`]+/g, '')
      .replace(/[⁦-⁩]/g, '').replace(/\s*(?:→|->)\s*/g, ', then ')
      .replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').replace(/\b(and|or|see)\s*\.$/i, '').trim();
    const out = []; let para = [], head = null;
    const flush = () => { if (para.length) { out.push(para.join(' ')); para = []; } };
    const cells = l => l.replace(/^\||\|$/g, '').split('|').map(c => clean(c));
    String(md || '').split(/\r?\n/).forEach(raw => {
      const l = raw.trim();
      if (!l) { head = null; return flush(); }
      // tables are read row by row: "What they feel: ... What helps: ..."
      if (/^\|/.test(l)) {
        if (/^\|?\s*:?-{2,}/.test(l)) return;
        const c = cells(l);
        if (!head) { flush(); head = c; return; }
        const row = c.map((v, k) => v ? (head[k] ? head[k] + ': ' : '') + end(v) : '').filter(Boolean).join(' ');
        if (row) out.push(row);
        return;
      }
      head = null;
      if (/^#{1,6} /.test(l)) { flush(); const h = clean(l.replace(/^#+ /, '')); if (h) out.push('# ' + h); return; }
      if (/^\*\*[^*]+\*\*$/.test(l)) { flush(); const h = clean(l); if (h) out.push('# ' + h.replace(/[.:]$/, '')); return; }
      const item = l.match(/^(?:[-*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/);
      const t = clean(item ? item[1] : l.replace(/^>\s?/, ''));
      if (t) para.push(item ? end(t) : t);
    });
    flush();
    // English narration: Arabic sections are left out (they get their own narration later, in فصحى)
    const arabic = t => { const L = t.replace(/[^\p{L}]/gu, ''); return L && (L.match(/[؀-ۿ]/g) || []).length / L.length > 0.3; };
    return out.filter(p => !arabic(p)).join('\n\n');
  }

  // ---------- Round 70: lesson video scripts (course_video_scripts) ----------
  // A script is plain narration with cue marks for the video: [show diagram 1] [card X] [flip X] [point K] [new word T] [call].
  // Cues are never spoken. parseScript() returns the spoken text and where each cue sits in it (character offset),
  // the same rules as r70lib.parse() on the PC side.
  const CUE = /\[(show diagram \d+|card [^\]]+|flip [^\]]+|point [^\]]+|new word [^\]]+|call)\]/g;
  function parseScript(src){
    // offsets count characters (code points), the same as Python; a cue's column is measured on the cleaned line
    const len = t => [...t].length, squash = t => t.replace(/\s{2,}/g, ' ');
    const lines = String(src || '').replace(/﻿/g, '').replace(/\r\n/g, '\n').split('\n'), out = [], cues = [];
    lines.forEach(line => {
      let last = 0, parts = []; CUE.lastIndex = 0; let m;
      while ((m = CUE.exec(line))) { parts.push(line.slice(last, m.index)); cues.push({ cue:m[1], _l:out.length, _c:len(squash(parts.join('')).replace(/^\s+/, '')) }); last = m.index + m[0].length; }
      parts.push(line.slice(last));
      out.push(squash(parts.join('')).trim());
    });
    const keep = [], map = {};
    out.forEach((l, i) => { if (l || (keep.length && keep[keep.length - 1] !== '')) { map[i] = keep.length; keep.push(l); } else map[i] = keep.length; });
    while (keep.length && keep[keep.length - 1] === '') keep.pop();
    const starts = []; let n = 0; keep.forEach(l => { starts.push(n); n += len(l) + 1; });
    cues.forEach(c => { const li = map[c._l], col = c._c; c.at = (li < starts.length ? starts[li] : n) + (col ? Math.min(col, li < keep.length ? len(keep[li]) : 0) : 0); delete c._l; delete c._c; });
    return { text:keep.join('\n').replace(/\n{3,}/g, '\n\n').trim(), cues };
  }
  // problems a script has before it can be approved
  function scriptProblems(src, md, nDiagrams){
    const p = [], { text, cues } = parseScript(src);
    const stray = text.match(/\[[^\]]*\]/g); if (stray) p.push('Not a cue the video knows: ' + [...new Set(stray)].slice(0, 4).join(', '));
    if (/[–—]/.test(src)) p.push('Has a dash (— or –). Use a comma or a full stop.');
    const fronts = new Set(); (String(md || '').match(/:::flip[^\n]*\n([\s\S]*?)\n:::/g) || []).forEach(b => b.split('\n').slice(1, -1).forEach(l => { const f = l.split('|')[0].trim(); if (f) fronts.add(f); }));
    cues.forEach(c => {
      const f = c.cue.match(/^(card|flip) (.+)$/); if (f && !fronts.has(f[2].trim())) p.push('No flip card called "' + f[2] + '" in this lesson.');
      const d = c.cue.match(/^show diagram (\d+)$/); if (d && !(+d[1] >= 1 && +d[1] <= nDiagrams)) p.push('This lesson has no diagram ' + d[1] + '.');
    });
    if (!text) p.push('The script is empty.');
    return [...new Set(p)];
  }
  async function hashOf(md){
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(md || ''));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
  }
  async function scripts(db, modId, itemId){
    const r = await db.from('course_video_scripts').select('module_id,item_id,version,script,status,source_hash,updated_at').eq('module_id', modId).eq('item_id', itemId).order('version', { ascending:false }).limit(20);
    return r.error ? { rows:[], error:r.error } : { rows:r.data || [] };
  }
  // The narration job: the newest approved script when there is one (cues stripped, cue offsets passed on for the
  // video maker), otherwise today's script(bodyMarkdown).
  async function job(db, mod, it){
    const base = { title:'Lesson ' + it.id + ' ' + (it.shortTitle || it.title || ''), language:'en', mood:'teaching', target:{ mode:'lesson', course:'re', module:mod.id, lesson:it.id } };
    let ok = null; try { ok = ((await scripts(db, mod.id, it.id)).rows || []).find(r => r.status === 'approved'); } catch(e){}
    if (ok) { const p = parseScript(ok.script); base.text = p.text; base.target.script = { version:ok.version, hash:ok.source_hash, cues:p.cues }; base.title += ' · script v' + ok.version;
      try { if (ok.source_hash && ok.source_hash !== await hashOf(it.bodyMarkdown)) base.title += ' (lesson changed since)'; } catch(e){} }
    else base.text = script(it.bodyMarkdown);
    return base;
  }

  async function latest(db, mod, ids){
    const r = await db.from('voice_jobs').select('id,status,progress,message,created_at,target').eq('target->>module', mod.id)
      .in('target->>lesson', ids).order('created_at', { ascending:false }).limit(200);
    const by = {}; (r.data || []).forEach(j => { const k = j.target.lesson; if (!by[k]) by[k] = j; });
    return { by, error:r.error };
  }
  const words = { queued:'waiting for your PC', running:'being narrated', done:'narrated', failed:'failed', cancelled:'cancelled' };
  const notAllowed = e => /row-level|permission|policy|JWT|42501/i.test((e && e.message) || '');

  // Copies narration/<lesson>.mp3/.json to narration/_versions/<lesson>/<time>.* (the same as Voice Studio does)
  // Narration lives in Cloudflare R2 since Nov 25, 2026 (/media.js)
  async function keep(db, m, l){
    const M = window.AmrMedia(db), dir = 'course/content/' + m + '/narration/', ver = dir + '_versions/' + l + '/';
    const cur = await M.list(dir);
    const mp3 = cur.find(o => o.name === l + '.mp3'); if (!mp3) return true;
    const tag = new Date(mp3.uploaded || Date.now()).toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const have = await M.list(ver);
    if (have.some(o => o.name === tag + '.mp3')) return true;
    const c = await M.copy(dir + l + '.mp3', ver + tag + '.mp3');
    if (c && c.error) return false;
    await M.copy(dir + l + '.json', ver + tag + '.json');
    return true;
  }

  async function lesson(db, mod, it, box){
    if (!box || !it.bodyMarkdown) return;
    // Round 70: the video script panel sits under the narration buttons
    let sbox = box.nextElementSibling; if (!sbox || !sbox.classList.contains('r70-host')) { sbox = document.createElement('div'); sbox.className = 'r70-host'; box.after(sbox); }
    scriptPanel(db, mod, it, sbox);
    const draw = async () => {
      const { by } = await latest(db, mod, [it.id]); const j = by[it.id];
      if (!document.contains(box)) return;
      let play = '';
      if (j && j.status === 'done') {
        const u = await window.AmrMedia(db).url('course/content/' + mod.id + '/narration/' + it.id + '.mp3');
        if (u) play = '<audio controls preload="none" src="' + esc(u) + '"></audio>';
      }
      box.innerHTML = '<div class="vbox narr"><button type="button" class="link-btn" id="narrGo">' + (j ? 'Narrate again in my voice' : 'Narrate in my voice') + '</button>' +
        '<span class="note" id="narrState" role="status">' + (j ? 'Voice Studio: ' + esc(words[j.status] || j.status) + (j.status === 'running' ? ' (' + Math.round((j.progress || 0) * 100) + '%)' : '') + (j.status === 'failed' && j.message ? ' · ' + esc(j.message) : '') : 'Admin only. Uses your cloned voice on your PC, no credits.') +
        ' · <a href="/app/#voice">Open Voice Studio</a></span>' + play + '</div>';
      box.querySelector('#narrGo').addEventListener('click', async ev => {
        ev.target.disabled = true;
        // keep the narration learners hear now, so it can be put back from Voice Studio (Projects, Versions)
        if (j && j.status === 'done' && !(await keep(db, mod.id, it.id))) { box.querySelector('#narrState').textContent = 'Couldn’t keep a copy of the current narration, so nothing was sent. Try again.'; ev.target.disabled = false; return; }
        const r = await db.from('voice_jobs').insert(await job(db, mod, it));
        if (r.error) { box.querySelector('#narrState').textContent = notAllowed(r.error) ? 'Not allowed here. Sign in to the portal with your authenticator code, then try again.' : 'Couldn’t send it. Try again.'; ev.target.disabled = false; return; }
        draw();
      });
      if (j && (j.status === 'queued' || j.status === 'running')) setTimeout(() => { if (document.contains(box)) draw(); }, 8000);
    };
    draw();
  }


  // ---------- Round 70: Video script panel (admin, on the lesson page) ----------
  // Read, edit and approve a lesson's video script, then "Narrate with this script". A script whose lesson text changed
  // after it was saved is marked out of date (source_hash). Every save is a new version; nothing is overwritten.
  async function scriptPanel(db, mod, it, box){
    const draw = async (open, msg) => {
      const [{ rows, error }, h, dg] = await Promise.all([scripts(db, mod.id, it.id), hashOf(it.bodyMarkdown),
        db.from('course_diagrams').select('position', { count:'exact', head:true }).eq('module_id', mod.id).eq('item_id', it.id)]);
      if (!document.contains(box)) return;
      if (error) { box.innerHTML = /course_video_scripts|relation/.test(error.message || '') ? '' : '<div class="vbox narr"><span class="note">Video script: couldn’t load. ' + esc(error.message || '') + '</span></div>'; return; }
      const nD = dg.count || 0, top = rows[0], ok = rows.find(r => r.status === 'approved');
      const old = r => r && r.source_hash && r.source_hash !== h;
      const state = !top ? 'No video script yet. Narration reads the lesson text.'
        : 'Video script v' + top.version + ' · ' + (top.status === 'approved' ? 'approved' : 'draft') + (old(top) ? ' · the lesson changed since, check it' : '') +
          (ok && ok !== top ? ' · narration uses approved v' + ok.version : '') + (!ok ? ' · narration still reads the lesson text until one is approved' : '');
      let html = '<div class="vbox narr r70"><button type="button" class="link-btn" data-r70="toggle">' + (open ? 'Close the video script' : (top ? 'Open the video script' : 'Write a video script')) + '</button>' +
        '<span class="note" role="status">' + esc(msg || state) + '</span>';
      if (open) {
        const cur = top ? top.script : '';
        html += '<p class="note">Write it the way you’d teach one person. Cue marks tell the video what to show and are never read aloud: ' +
          '<code>[show diagram 1]</code> (this lesson has ' + nD + '), <code>[card Name]</code>, <code>[flip Name]</code>, <code>[point 2]</code>, <code>[new word ARV]</code>, <code>[call]</code>. Lines starting with # are chapters.</p>' +
          '<textarea class="r70-ta" rows="18" spellcheck="true" aria-label="Video script">' + esc(cur) + '</textarea>' +
          '<div class="r70-row"><button type="button" class="link-btn" data-r70="save">Save as a draft</button> ' +
          '<button type="button" class="link-btn" data-r70="approve">Approve</button> ' +
          (ok ? '<button type="button" class="link-btn" data-r70="voice">Narrate with approved v' + ok.version + '</button> ' : '') +
          '<span class="note r70-chk" role="status"></span></div>';
      }
      html += '</div>';
      box.innerHTML = html;
      const $ = q => box.querySelector(q), ta = $('.r70-ta');
      $('[data-r70="toggle"]').onclick = () => draw(!open);
      if (!open) return;
      const check = () => { const p = scriptProblems(ta.value, it.bodyMarkdown, nD), t = parseScript(ta.value);
        $('.r70-chk').textContent = p.length ? p.join(' ') : 'Looks fine: ' + t.cues.length + ' cue marks, about ' + Math.max(1, Math.round(t.text.length / 15 / 60)) + ' min spoken.'; return p; };
      ta.addEventListener('input', check); check();
      const put = async status => {
        const p = check(); if (status === 'approved' && p.length) return;
        const same = top && top.script === ta.value;
        const btns = box.querySelectorAll('button'); btns.forEach(b => b.disabled = true);
        let r;
        if (same && (top.status === status || status === 'draft')) { btns.forEach(b => b.disabled = false); $('.r70-chk').textContent = 'Nothing changed.'; return; }
        if (same) r = await db.from('course_video_scripts').update({ status, source_hash:h, updated_at:new Date().toISOString() }).eq('module_id', mod.id).eq('item_id', it.id).eq('version', top.version);
        else r = await db.from('course_video_scripts').insert({ module_id:mod.id, item_id:it.id, version:(top ? top.version : 0) + 1, script:ta.value, status, source_hash:h });
        if (r.error && r.error.code === '23505') { draw(true, 'Someone saved a newer version a moment ago. Here it is; make your change again.'); return; }
        if (r.error) { btns.forEach(b => b.disabled = false); $('.r70-chk').textContent = notAllowed(r.error) ? 'Not allowed here. Sign in with your authenticator code, then try again.' : 'Couldn’t save. ' + (r.error.message || ''); return; }
        draw(true, status === 'approved' ? 'Approved. Narration uses this script from now on.' : 'Saved as a draft.');
      };
      $('[data-r70="save"]').onclick = () => put('draft');
      $('[data-r70="approve"]').onclick = () => put('approved');
      const v = $('[data-r70="voice"]');
      if (v) v.onclick = async () => {
        v.disabled = true;
        const nb = box.previousElementSibling, go = nb && nb.querySelector('#narrGo');
        if (go && !go.disabled) { go.click(); $('.r70-chk').textContent = 'Sending approved v' + ok.version + ', see the status above.'; }
        else { v.disabled = false; $('.r70-chk').textContent = 'Use "Narrate again in my voice" above.'; }
      };
    };
    draw(false);
  }

  async function module(db, mod, lessons, box){
    if (!box) return;
    const list = lessons.filter(it => it.bodyMarkdown);
    if (!list.length) return;
    const { by } = await latest(db, mod, list.map(it => it.id));
    if (!document.contains(box)) return;
    const done = list.filter(it => by[it.id] && by[it.id].status === 'done').length, waiting = list.filter(it => by[it.id] && /queued|running/.test(by[it.id].status)).length;
    const chars = list.reduce((n, it) => n + script(it.bodyMarkdown).length, 0);
    box.innerHTML = '<div class="vbox narr"><button type="button" class="link-btn" id="narrMod">Narrate the lessons not done yet</button>' +
      '<span class="note" id="narrModState" role="status">Voice Studio: ' + done + ' of ' + list.length + ' lessons narrated' + (waiting ? ', ' + waiting + ' in the queue' : '') +
      ' · whole module about ' + Math.round(chars / 15 / 60) + ' min of audio, about ' + Math.round(chars / 15 * 3 / 3600 * 10) / 10 + ' h on your PC · <a href="/app/#voice">Open Voice Studio</a></span></div>';
    box.querySelector('#narrMod').addEventListener('click', async ev => {
      const todo = list.filter(it => !by[it.id] || /failed|cancelled/.test(by[it.id].status));
      const st = box.querySelector('#narrModState');
      if (!todo.length) { st.textContent = 'Every lesson here is already narrated or in the queue.'; return; }
      ev.target.disabled = true;
      const r = await db.from('voice_jobs').insert(await Promise.all(todo.map(it => job(db, mod, it))));
      if (r.error) { st.textContent = notAllowed(r.error) ? 'Not allowed here. Sign in to the portal with your authenticator code, then try again.' : 'Couldn’t send them. Try again.'; ev.target.disabled = false; return; }
      st.textContent = todo.length + ' lessons sent to Voice Studio. Your PC works through them in order.';
    });
  }

  window.CourseNarrate = { script, lesson, module, job, parseScript, scriptProblems, hashOf, scripts, scriptPanel };
})();
