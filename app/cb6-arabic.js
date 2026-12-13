// Plan CB6 (Dec 12 2026): Arabic queue, Amr only. Every Help article (title, summary, body) and every Acquisitions lesson
// (title and each paragraph) waits here for a Modern Standard Arabic version that Amr approves line by line.
//   #arabicq  Reviews and scoring › Arabic queue.
//     Draft     "Draft in this browser" uses Chrome's built-in translator (Translator API). It runs on this computer:
//               the text isn't sent anywhere and nothing is paid for. Other browsers: type the Arabic yourself.
//     Approve   saves the line as approved. An approved Help line is written into that article's Arabic straight away
//               (help_articles.title_ar / summary_ar / body_ar), so Help shows it in Arabic. Approved lesson lines are kept
//               for narration (V2) and a later Arabic lesson view; lessons themselves still show in English.
//     Changed   when the English of an approved or drafted line changes, the line comes back as Changed.
//     Export    approved lines of one module as a CSV file, for the narration script.
//     Nightly   (Round AU3) every night at 4 AM Cairo, portal-backups' arabic-auto.yml translates lines that still need
//               Arabic with Workers AI and approves them on its own (Amr asked for no review). Those lines show "AI translated".
// Database (migration cb6_arabic_queue): ar_queue (owner only), ar_queue_sync(), ar_queue_save(), ar_queue_auto_save().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const PER = 25;
  const STATUS = { todo:['To do', 'plain'], draft:['Draft', ''], changed:['English changed', 'no'], approved:['Approved', 'ok'] };
  const COLS = 'id,src,ref,field,label,sort,en,ar,status,drafted,gone,updated_at,approved_at';
  let st = { src:'help', mod:'1', status:'open', page:0 }, rows = [], total = 0, counts = {}, tr = null;

  // ---------- Chrome's on-device translator ----------
  const hasTr = () => 'Translator' in self;
  async function trState(){
    if (!hasTr()) return 'none';
    try { return await self.Translator.availability({ sourceLanguage:'en', targetLanguage:'ar' }); } catch (e) { return 'none'; }
  }
  async function translator(note){
    if (tr) return tr;
    tr = await self.Translator.create({ sourceLanguage:'en', targetLanguage:'ar', monitor(m){
      m.addEventListener('downloadprogress', e => note && note('Getting the Arabic language pack: ' + Math.round((e.loaded || 0) * 100) + '%'));
    }});
    return tr;
  }
  // Markdown marks and links stay as they are; only the words go through the translator
  async function draftOf(en, note){
    const t = await translator(note);
    const lines = String(en).split('\n'), out = [];
    for (const line of lines) {
      const m = line.match(/^(\s*(?:[#>]+|[-*+]|\d+[.)]|:::\w*)?\s*)(.*)$/);
      out.push(m && m[2].trim() ? m[1] + await t.translate(m[2]) : line);
    }
    return out.join('\n');
  }

  // ---------- data ----------
  function base(q){
    q = q.eq('gone', false).eq('src', st.src);
    if (st.src === 'lesson') q = q.like('ref', 'm' + st.mod + '/%');
    return q;
  }
  async function load(){
    let q = base(db().from('ar_queue').select(COLS, { count:'exact' }));
    if (st.status === 'open') q = q.in('status', ['todo', 'draft', 'changed']);
    else if (st.status !== 'all') q = q.eq('status', st.status);
    const r = await safe(q.order('sort').order('id').range(st.page * PER, st.page * PER + PER - 1));
    if (r.error) throw r.error;
    rows = r.data || []; total = r.count || 0;
    const c = await Promise.all(['todo', 'draft', 'changed', 'approved'].map(s => safe(base(db().from('ar_queue').select('id', { count:'exact', head:true })).eq('status', s))));
    counts = { todo:c[0].count || 0, draft:c[1].count || 0, changed:c[2].count || 0, approved:c[3].count || 0 };
    counts.open = counts.todo + counts.draft + counts.changed;
    counts.all = counts.open + counts.approved;
  }

  // ---------- drawing ----------
  const seg = (name, list, cur, n) => '<div class="p-seg r35-seg" role="group" aria-label="' + esc(name) + '">' + list.map(([k, l]) =>
    '<button type="button" class="p-seg-b" data-' + name + '="' + k + '" aria-pressed="' + (cur === k) + '">' + esc(l) + (n ? ' <b>' + (n[k] || 0) + '</b>' : '') + '</button>').join('') + '</div>';
  const tile = (v, k, s) => '<div class="p-tile"><b>' + esc(v) + '</b><span>' + esc(k) + '</span>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</div>';
  function draw(body, trs){
    const pages = Math.max(1, Math.ceil(total / PER));
    const mods = Array.from({ length:20 }, (_, i) => '<option value="' + (i + 1) + '"' + (st.mod === String(i + 1) ? ' selected' : '') + '>Module ' + (i + 1) + '</option>').join('');
    body.innerHTML =
      '<div class="p-tiles r20-tiles">' +
        tile(String(counts.approved), 'approved', counts.all ? Math.round(counts.approved * 100 / counts.all) + '% of ' + plural(counts.all, 'line') : '') +
        tile(String(counts.draft), 'drafts to check', '') +
        tile(String(counts.todo), 'not started', '') +
        tile(String(counts.changed), 'English changed', counts.changed ? 'check these again' : '') +
      '</div>' +
      '<div class="cb6-bar">' + seg('src', [['help', 'Help articles'], ['lesson', 'Acquisitions lessons']], st.src) +
        (st.src === 'lesson' ? '<label class="cb6-mod">Module <select data-mod>' + mods + '</select></label>' : '') + '</div>' +
      seg('status', [['open', 'Still to do'], ['draft', 'Drafts'], ['changed', 'English changed'], ['approved', 'Approved'], ['all', 'All']], st.status, counts) +
      '<p class="p-hint cb6-tr">' + esc(trNote(trs)) + '</p>' +
      (rows.length ? '<div class="r35-list">' + rows.map(item).join('') + '</div>'
        : card('Nothing here', '', empty(st.status === 'open' ? 'Every line in this list has approved Arabic.' : 'No lines in this list.'))) +
      (pages > 1 ? '<div class="cb6-pager"><button type="button" class="p-btn is-ghost" data-pg="-1"' + (st.page ? '' : ' disabled') + '>Previous</button><span>Page ' + (st.page + 1) + ' of ' + pages + '</span><button type="button" class="p-btn is-ghost" data-pg="1"' + (st.page + 1 < pages ? '' : ' disabled') + '>Next</button></div>' : '') +
      '<div class="cb6-foot"><button type="button" class="p-btn is-ghost" data-sync>Check for new or changed lines</button>' +
        (st.src === 'lesson' ? '<button type="button" class="p-btn is-ghost" data-export>Download approved lines of Module ' + esc(st.mod) + '</button>' : '') + '</div>' +
      '<p class="p-hint">Approving a Help line shows it in Help straight away for anyone using Arabic. Approved lesson lines are saved for narration and a later Arabic lesson view; lessons still show in English for now.</p>';
  }
  function trNote(s){
    if (s === 'available') return 'Drafts come from Chrome’s built-in translator on this computer. The text isn’t sent anywhere. Check every draft before approving.';
    if (s === 'downloadable' || s === 'downloading') return 'Chrome can draft these on this computer after a one-time Arabic language pack download (starts on your first Draft press). The text isn’t sent anywhere.';
    return 'This browser has no built-in translator, so type the Arabic yourself. Desktop Chrome can make drafts on this computer.';
  }
  function item(r){
    const s = STATUS[r.status] || [r.status, 'plain'];
    const big = r.field === 'body' || r.en.length > 160;
    return '<section class="p-card r35-item cb6-item" data-q="' + r.id + '">' +
      '<div class="r35-top"><b>' + esc(r.label || r.ref) + '</b>' + PX.pill(s[0], s[1]) + (r.drafted === 'chrome' && r.status !== 'approved' ? PX.pill('Machine draft', 'plain') : '') + (r.drafted === 'ai' ? PX.pill('AI translated', 'plain') : '') + '</div>' +
      '<div class="cb6-pair"><div class="cb6-en" dir="ltr">' + esc(r.en).replace(/\n/g, '<br>') + '</div>' +
      '<textarea class="cb6-ar" dir="rtl" lang="ar" rows="' + (big ? 6 : 2) + '" aria-label="Arabic">' + esc(r.ar || '') + '</textarea></div>' +
      '<div class="r35-acts">' + (hasTr() ? '<button type="button" class="p-btn is-ghost" data-draft="' + r.id + '">Draft in this browser</button>' : '') +
        '<button type="button" class="p-btn is-ghost" data-save="' + r.id + '">Save draft</button>' +
        '<button type="button" class="p-btn" data-approve="' + r.id + '">Approve</button></div></section>';
  }

  // ---------- actions ----------
  async function save(id, ar, approve, drafted){
    const r = await safe(db().rpc('ar_queue_save', { p_id:id, p_ar:ar, p_approve:approve, p_drafted:drafted || 'typed' }));
    if (r.error) { toast(/before approving/i.test(r.error.message || '') ? 'Write the Arabic before approving.' : 'Couldn’t save that. Try again.'); return null; }
    return r.data;
  }
  function csv(list){
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return '﻿' + [['line', 'where', 'English', 'Arabic'].map(q).join(',')].concat(list.map(r => [r.ref + ' ' + r.field, r.label, r.en, r.ar].map(q).join(','))).join('\r\n');
  }
  async function exportMod(){
    const all = []; let from = 0;
    for (;;) {
      const r = await safe(db().from('ar_queue').select('ref,field,label,en,ar,sort').eq('gone', false).eq('src', 'lesson').eq('status', 'approved').like('ref', 'm' + st.mod + '/%').order('sort').range(from, from + 999));
      if (r.error) { toast('Couldn’t get the lines. Try again.'); return; }
      all.push(...(r.data || [])); if (!r.data || r.data.length < 1000) break; from += 1000;
    }
    if (!all.length) { toast('No approved lines in Module ' + st.mod + ' yet.'); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv(all)], { type:'text/csv;charset=utf-8' }));
    a.download = 'arabic-module-' + st.mod + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function click(e, body, again){
    const b = e.target.closest('[data-src],[data-status],[data-pg],[data-draft],[data-save],[data-approve],[data-sync],[data-export]'); if (!b) return;
    if (b.dataset.src) { st.src = b.dataset.src; st.page = 0; return again(); }
    if (b.dataset.status) { st.status = b.dataset.status; st.page = 0; return again(); }
    if (b.dataset.pg) { st.page = Math.max(0, st.page + +b.dataset.pg); return again(); }
    if (b.hasAttribute('data-export')) { b.disabled = true; await exportMod(); b.disabled = false; return; }
    if (b.hasAttribute('data-sync')) {
      b.disabled = true;
      const r = await safe(db().rpc('ar_queue_sync'));
      if (r.error) { toast('Couldn’t check the lines. Try again.'); b.disabled = false; return; }
      const d = r.data || {};
      toast((d.new || d.changed || d.gone) ? plural(d.new || 0, 'new line') + ', ' + plural(d.changed || 0, 'changed line') + ', ' + plural(d.gone || 0, 'removed line') + '.' : 'Everything is up to date.');
      return again();
    }
    const id = +(b.dataset.draft || b.dataset.save || b.dataset.approve), sec = body.querySelector('[data-q="' + id + '"]'), r = rows.find(x => x.id === id);
    if (!sec || !r) return;
    const box = sec.querySelector('.cb6-ar');
    if (b.dataset.draft) {
      b.disabled = true; b.textContent = 'Drafting…';
      try {
        const ar = await draftOf(r.en, t => { b.textContent = t; });
        box.value = ar; box.dataset.drafted = 'chrome';
        const saved = await save(id, ar, false, 'chrome');
        if (saved) { Object.assign(r, saved); toast('Draft saved. Check it, then approve.'); }
      } catch (err) { toast('Chrome couldn’t draft this one. Type it yourself.'); }
      b.disabled = false; b.textContent = 'Draft in this browser';
      return;
    }
    const approve = !!b.dataset.approve;
    b.disabled = true;
    const saved = await save(id, box.value, approve, box.dataset.drafted || r.drafted || 'typed');
    b.disabled = false;
    if (!saved) return;
    toast(approve ? (r.src === 'help' ? 'Approved. Help shows it in Arabic now.' : 'Approved.') : 'Draft saved.');
    if (approve && st.status !== 'all' && st.status !== 'approved') again(); else Object.assign(r, saved);
  }

  V.arabicq = { title:'Arabic queue', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Reviews', 'Arabic queue', 'Help articles and Acquisitions lessons, line by line. Every night, lines that still need Arabic are translated with AI and approved on their own. You can still edit and approve any line here.');
    const again = async () => {
      try { await load(); } catch (e) { if (ok()) body.innerHTML = failed(e); return; }
      if (!ok()) return;
      draw(body, await trState());
    };
    await again();
    body.onclick = e => click(e, body, again);
    body.onchange = e => { if (e.target.matches('[data-mod]')) { st.mod = e.target.value; st.page = 0; again(); } };
  }};
})();
