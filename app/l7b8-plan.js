// Lane 7 batch 8, Amr only:
//   #outline   a board for planning a course: drag lessons and modules, start from a template, copy it out with headings
//              for the course builder's "import from a doc". Nothing here changes a live course.
//   #musiclib  the background music you may use, with where each track came from and its license.
// Both are saved in Amr's own notes (learn_notes, course "tools", tools "cl_outline" and "cl_music").
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, table, tr, page, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  async function read(tool){
    const r = await safe(db().from('learn_notes').select('data').eq('user_id', uid()).eq('course', 'tools').eq('tool', tool).maybeSingle());
    if (r.error) throw r.error;
    const v = r.data && r.data.data && r.data.data.v;
    return Array.isArray(v) ? v : [];
  }
  const write = (tool, v) => safe(db().from('learn_notes').upsert({ user_id:uid(), course:'tools', tool, data:{ v, at:Date.now() }, updated_at:new Date().toISOString() }));
  const btn = (label, attrs, aria) => '<button type="button" class="p-btn is-ghost" ' + attrs + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + esc(label) + '</button>';

  // ---------- course outline ----------
  const TEMPLATES = {
    team:['Team course, 5 modules', [['Start here', ['What this job is', 'What good looks like', 'Your first day']], ['The basics', ['Words to know', 'The tools', 'The rules']], ['Doing the work', ['Step by step', 'A worked example', 'Practice']],
      ['Hard moments', ['What goes wrong', 'What to say', 'When to ask for help']], ['Check and certify', ['Review', 'Final quiz', 'Practice call']]]],
    full:['Full course, 10 modules', [['Start here', ['Who this is for', 'What you will be able to do', 'How to study']], ['Foundations', ['The big picture', 'Words to know', 'The rules']], ['Your tools', ['What to set up', 'Daily routine']],
      ['Finding the work', ['Where it comes from', 'Choosing well']], ['First contact', ['Opening', 'Questions to ask']], ['The core skill', ['Step by step', 'A worked example', 'Practice']], ['Objections and problems', ['What you will hear', 'What to say']],
      ['Closing the loop', ['Follow up', 'Handoff']], ['Your numbers', ['What to track', 'Getting better']], ['Certification', ['Review', 'Final exam', 'Practice call']]]],
    empty:['Empty outline', [['Module 1', ['Lesson 1']]]]
  };
  const make = key => ({ name:TEMPLATES[key][0], mods:TEMPLATES[key][1].map(([t, l]) => ({ t, l:l.slice() })) });
  const text = d => '# ' + d.name + '\n\n' + d.mods.map(m => '## ' + m.t + '\n\n' + m.l.map(x => '### ' + x + '\n').join('\n')).join('\n');
  const move = (arr, from, to) => { if (to < 0 || to >= arr.length) return false; arr.splice(to, 0, arr.splice(from, 1)[0]); return true; };
  let cur = 0;

  V.outline = { title:'Course outline', sec:'owner', async open(el, ok){
    const body = page(el, 'Learning', 'Course outline', 'Plan a course before you write it. Drag lessons between modules, then copy the outline into the course builder. No course changes from here.');
    body.innerHTML = '<p class="p-loading">Loading…</p>';
    let docs;
    try { docs = await read('cl_outline'); } catch(e) { body.innerHTML = failed(e); return; }
    if (ok && !ok()) return;
    let timer = 0, drag = null;
    const keep = () => { clearTimeout(timer); timer = setTimeout(async () => { const w = await write('cl_outline', docs), m = body.querySelector('[data-msg]'); if (m) m.textContent = w.error ? errText(w, 'Couldn’t save. Try again.') : 'Saved.'; }, 500); };
    function draw(){
      cur = Math.min(Math.max(0, cur), Math.max(0, docs.length - 1));
      const d = docs[cur];
      body.innerHTML = '<div class="px-form">' + (docs.length ? f('Outline', '<select data-doc>' + docs.map((x, i) => opt(i, x.name, i === cur)).join('') + '</select>') : '') +
        f('Start a new one', '<select data-new><option value="">Choose a template</option>' + Object.keys(TEMPLATES).map(k => opt(k, TEMPLATES[k][0])).join('') + '</select>') + '</div>' +
        (!d ? card('', '', empty('No outlines yet. Choose a template to start.')) :
          '<label class="sc-f">Course name<input data-name maxlength="80" value="' + esc(d.name) + '" dir="auto"></label><div class="l7-board">' + d.mods.map((m, i) =>
            '<section class="p-card l7-col" data-col="' + i + '"><div class="l7-colhead" draggable="true" data-dragmod="' + i + '"><span aria-hidden="true">⠿</span><input data-mod="' + i + '" maxlength="80" aria-label="Module name" value="' + esc(m.t) + '" dir="auto"></div>' +
            '<ol>' + m.l.map((x, j) => '<li draggable="true" data-les="' + i + ':' + j + '"><span aria-hidden="true">⠿</span><input data-lesname="' + i + ':' + j + '" maxlength="120" aria-label="Lesson name" value="' + esc(x) + '" dir="auto">' +
              btn('↑', 'data-up="' + i + ':' + j + '"', 'Move up') + btn('↓', 'data-down="' + i + ':' + j + '"', 'Move down') + '<select data-to="' + i + ':' + j + '" aria-label="Move to module">' + d.mods.map((n, k) => opt(k, String(k + 1), k === i)).join('') + '</select>' + btn('×', 'data-cut="' + i + ':' + j + '"', 'Remove') + '</li>').join('') + '</ol>' +
            '<div class="px-tools">' + btn('Add a lesson', 'data-addles="' + i + '"') + btn('Module up', 'data-modup="' + i + '"') + btn('Module down', 'data-moddown="' + i + '"') + btn('Remove module', 'data-cutmod="' + i + '"') + '</div></section>').join('') + '</div>' +
          '<div class="px-tools">' + btn('Add a module', 'data-addmod') + btn('Copy with headings', 'data-copy') + btn('Download', 'data-file') + btn('Delete this outline', 'data-drop') + '<a class="p-btn is-ghost" href="#builder">Open the course builder</a></div><p role="status" data-msg></p>');
    }
    const at = s => s.split(':').map(Number);
    body.onchange = e => {
      const t = e.target, d = docs[cur];
      if (t.matches('[data-doc]')) { cur = +t.value; return draw(); }
      if (t.matches('[data-new]')) { if (!TEMPLATES[t.value]) return; if (docs.length >= 20) { t.value = ''; return; } docs.push(make(t.value)); cur = docs.length - 1; }
      else if (t.matches('[data-name]')) d.name = t.value.trim() || d.name;
      else if (t.matches('[data-mod]')) d.mods[+t.dataset.mod].t = t.value.trim() || d.mods[+t.dataset.mod].t;
      else if (t.dataset.lesname) { const [i, j] = at(t.dataset.lesname); d.mods[i].l[j] = t.value.trim() || d.mods[i].l[j]; return keep(); }
      else if (t.dataset.to) { const [i, j] = at(t.dataset.to); d.mods[+t.value].l.push(d.mods[i].l.splice(j, 1)[0]); }
      else return;
      draw(); keep();
    };
    body.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = docs[cur], x = b.dataset;
      if (b.matches('[data-copy]')) { const m = body.querySelector('[data-msg]'); try { await navigator.clipboard.writeText(text(d)); m.textContent = 'Copied.'; } catch(er) { m.textContent = 'Couldn’t copy it.'; } return; }
      if (b.matches('[data-file]')) {
        const a = document.createElement('a'), href = URL.createObjectURL(new Blob([text(d)], { type:'text/markdown' }));
        a.href = href; a.download = 'course-outline.md'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 4000); return;
      }
      if (b.matches('[data-drop]')) { if (!x.sure) { x.sure = '1'; b.textContent = 'Tap again to delete'; return; } docs.splice(cur, 1); }
      else if (b.matches('[data-addmod]')) d.mods.push({ t:'Module ' + (d.mods.length + 1), l:['Lesson 1'] });
      else if (x.addles != null) d.mods[+x.addles].l.push('New lesson');
      else if (x.up || x.down) { const [i, j] = at(x.up || x.down); if (!move(d.mods[i].l, j, j + (x.up ? -1 : 1))) return; }
      else if (x.cut) { const [i, j] = at(x.cut); d.mods[i].l.splice(j, 1); }
      else if (x.modup != null || x.moddown != null) { const i = +(x.modup != null ? x.modup : x.moddown); if (!move(d.mods, i, i + (x.modup != null ? -1 : 1))) return; }
      else if (x.cutmod != null) { if (d.mods[+x.cutmod].l.length && !x.sure) { x.sure = '1'; b.textContent = 'Tap again to delete'; return; } d.mods.splice(+x.cutmod, 1); }
      else return;
      draw(); keep();
    };
    // drag and drop with a mouse; on a phone the arrows and the module number do the same
    body.ondragstart = e => {
      const les = e.target.closest && e.target.closest('[data-les]'), mod = e.target.closest && e.target.closest('[data-dragmod]');
      drag = les ? { les:at(les.dataset.les) } : mod ? { mod:+mod.dataset.dragmod } : null;
      if (drag && e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'x'); }
    };
    body.ondragover = e => { if (drag && e.target.closest('[data-col]')) e.preventDefault(); };
    body.ondrop = e => {
      const col = e.target.closest('[data-col]'); if (!drag || !col) return;
      e.preventDefault();
      const d = docs[cur], to = +col.dataset.col, over = e.target.closest('[data-les]');
      if (drag.les) {
        const [i, j] = drag.les, item = d.mods[i].l.splice(j, 1)[0];
        d.mods[to].l.splice(over ? at(over.dataset.les)[1] : d.mods[to].l.length, 0, item);
      } else move(d.mods, drag.mod, to);
      drag = null; draw(); keep();
    };
    draw();
  } };

  // ---------- music library ----------
  V.musiclib = { title:'Music library', sec:'owner', async open(el, ok){
    const body = page(el, 'Media', 'Music library', 'The background music you may use on videos, with where each track came from and what its license allows.');
    body.innerHTML = '<p class="p-loading">Loading…</p>';
    let list;
    try { list = await read('cl_music'); } catch(e) { body.innerHTML = failed(e); return; }
    if (ok && !ok()) return;
    const draw = () => {
      body.innerHTML = card('Add a track', '', '<form class="px-form">' + f('Track name', '<input name="name" maxlength="120" required dir="auto">') + f('Where you got it (link)', '<input name="link" type="url" maxlength="300" placeholder="https://">') +
          f('License', '<input name="license" maxlength="120" required placeholder="e.g. CC BY 4.0, or bought for commercial use">') + f('Can it go on videos you sell?', '<select name="sell"><option value="">Not checked</option><option value="yes">Yes</option><option value="no">No</option></select>') +
          f('Credit line to show (optional)', '<input name="credit" maxlength="300" dir="auto">', 'px-wide') + f('Proof you keep (receipt or file name)', '<input name="proof" maxlength="200" dir="auto">', 'px-wide') + '<button class="p-btn" type="submit">Add</button><p role="status" data-msg></p></form>') +
        card('Tracks', esc(String(list.length)), list.length ? table(['Track', 'License', 'For selling', 'Credit and proof', ''], list.map((x, i) => {
          const u = /^https:\/\//i.test(x.link || '') ? x.link : '';
          return tr([(u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener" dir="auto">' + esc(x.name) + '</a>' : '<span dir="auto">' + esc(x.name) + '</span>'), '<span dir="auto">' + esc(x.license) + '</span>',
            x.sell === 'yes' ? pill('Yes', 'ok') : x.sell === 'no' ? pill('No', 'no') : pill('Not checked', 'plain'), '<span dir="auto">' + esc([x.credit, x.proof].filter(Boolean).join(' · ') || '–') + '</span>', btn('Remove', 'data-cut="' + i + '"')]);
        })) : empty('No tracks yet.'));
    };
    const save = async next => {
      const w = await write('cl_music', next);
      if (w.error) { const m = body.querySelector('[data-msg]'); if (m) m.textContent = errText(w, 'Couldn’t save. Try again.'); return; }
      list = next; draw();
    };
    body.onsubmit = e => {
      e.preventDefault();
      const el2 = e.target.elements, x = {};
      ['name', 'link', 'license', 'sell', 'credit', 'proof'].forEach(k => { x[k] = el2[k].value.trim(); });
      if (x.name && x.license) save(list.concat(x));
    };
    body.onclick = e => {
      const b = e.target.closest('[data-cut]'); if (!b) return;
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; }
      save(list.filter((_, i) => i !== +b.dataset.cut));
    };
    draw();
  } };
})();
