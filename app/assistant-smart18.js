// Atlas 6.3, page side (Dec 22 2026, checklist 182 and 183), shown once Google is connected again with the new permissions.
// Under email-like answers: "Save to Gmail drafts" opens a small box (To, Subject) and saves the draft in Gmail's Drafts
// folder. Atlas never sends; you open the draft in Gmail and press Send yourself.
// Google Sheets view (Ctrl K): paste a sheet link, read a tab, and add a row after you press Add rows.
// Loaded after assistant-smart17.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));
  async function call(C, path, body){
    const tk = await C.token();
    const r = await fetch(C.API + path, { method:body ? 'POST' : 'GET', headers:Object.assign({ Authorization:'Bearer ' + tk }, body ? { 'Content-Type':'application/json' } : {}), body:body ? JSON.stringify(body) : undefined }).catch(() => null);
    if (!r) throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.'));
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(C.tr(String(j.message || j.error || 'That didn’t work. Try again in a minute.')));
    return j;
  }
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Save to Gmail drafts':'احفظ في مسودات جيميل', 'Save draft':'احفظ المسودة', 'Saved in Gmail drafts':'تم الحفظ في مسودات جيميل',
      'Open Gmail drafts':'افتح مسودات جيميل', 'To (optional)':'إلى (اختياري)', 'Subject':'الموضوع', 'Saving…':'جارٍ الحفظ…', 'Cancel':'إلغاء',
      'Google Sheets':'جداول جوجل', 'Sheet link':'رابط الجدول', 'Read':'اقرأ', 'Add rows':'أضف صفوفًا', 'New row, one value per box':'صف جديد، قيمة في كل خانة',
      'Atlas only saves a draft. You send it yourself from Gmail.':'أطلس يحفظ مسودة فقط، وأنت ترسلها بنفسك من جيميل.',
      'Connect Google again in Tools to turn on drafts and Sheets.':'اربط جوجل مرة أخرى من الأدوات لتشغيل المسودات والجداول.',
      'Added to the sheet.':'تمت الإضافة إلى الجدول.', 'Nothing to add.':'لا يوجد ما يُضاف.', 'Google Sheets: read a tab and add a row':'جداول جوجل: اقرأ ورقة وأضف صفًا', 'Loading…':'جارٍ التحميل…', 'Tab':'الورقة', 'Rows':'الصفوف', 'Connected: reads, plus Gmail drafts and Sheets':'متصل: قراءة، مع مسودات جيميل والجداول' }, L.AR));
  })();

  // Google status, read once: the buttons show only when the new permissions were granted
  const G = { d:null, busy:false };
  function status(C){
    if (G.d || G.busy) return G.d;
    G.busy = true;
    call(C, '/google/status').then(j => { G.d = j; if (j && j.drafts && C.redrawKeep) C.redrawKeep(); }).catch(() => { G.d = { connected:false }; }).finally(() => { G.busy = false; });
    return null;
  }

  // ---------------------------------------------------------------- under answers: save to Gmail drafts
  const EMAILISH = /^\s*(subject\s*:|hi\b|hello\b|dear\b|hey\b)/im;
  function parts(text){
    let t = String(text || '').replace(/\r/g, '').trim().replace(/^```[a-z]*\n?|```$/g, '');
    const sm = /^\s*\**subject\**\s*:\s*(.+)$/im.exec(t), su = sm ? sm[1].replace(/\*+/g, '').trim() : '';
    if (sm) t = t.replace(sm[0], '').trim();
    return { su, body:t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '') };
  }
  const DR = new Map();   // message index -> { open, busy, done, err }
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant' || m.live || !m.content || !EMAILISH.test(m.content) || m.content.length > 6000) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const g = status(C); if (!g || !g.drafts) return '';
    const d = DR.get(i) || {};
    if (d.done) return '<div class="sm13-acts"><a class="sm13-b is-on" target="_blank" rel="noopener" href="https://mail.google.com/mail/u/0/#drafts">' + T(C, 'Open Gmail drafts') + '</a> <small>' + T(C, 'Saved in Gmail drafts') + '</small></div>';
    if (!d.open) return '<div class="sm13-acts"><button type="button" class="sm13-b" data-sm18="open" data-i="' + i + '">' + T(C, 'Save to Gmail drafts') + '</button></div>';
    const p = parts(m.content);
    return '<div class="sm13-card"><label>' + T(C, 'To (optional)') + ' <input class="as-in" id="sm18To' + i + '" type="email" placeholder="name@example.com"></label> ' +
      '<label>' + T(C, 'Subject') + ' <input class="as-in" id="sm18Su' + i + '" value="' + C.esc(p.su) + '"></label>' +
      '<p class="as-none">' + T(C, 'Atlas only saves a draft. You send it yourself from Gmail.') + '</p>' +
      '<button type="button" class="as-btn" data-sm18="save" data-i="' + i + '"' + (d.busy ? ' disabled' : '') + '>' + T(C, d.busy ? 'Saving…' : 'Save draft') + '</button> ' +
      '<button type="button" class="as-btn" data-sm18="cancel" data-i="' + i + '">' + T(C, 'Cancel') + '</button>' + (d.err ? ' <small class="as-err">' + C.esc(d.err) + '</small>' : '') + '</div>';
  });

  // ---------------------------------------------------------------- Google Sheets view
  const SH = { link:'', range:'', d:null, err:'', note:'', busy:false };
  function drawSheets(panel, C){
    const g = status(C);
    const d = SH.d;
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Google Sheets') + '</h3>' +
      (g && !g.sheets ? '<p class="as-none">' + T(C, 'Connect Google again in Tools to turn on drafts and Sheets.') + '</p>' : '') +
      '<div class="sm13-card"><label>' + T(C, 'Sheet link') + ' <input id="sm18Link" class="as-in" style="width:100%" value="' + C.esc(SH.link) + '" placeholder="https://docs.google.com/spreadsheets/d/…"></label> ' +
      '<button type="button" class="as-btn" data-sm18="read"' + (SH.busy ? ' disabled' : '') + '>' + T(C, SH.busy ? 'Loading…' : 'Read') + '</button></div>' +
      (SH.err ? '<p class="as-err">' + C.esc(SH.err) + '</p>' : '') + (SH.note ? '<p class="as-none">' + C.esc(SH.note) + '</p>' : '') +
      (d ? '<div class="sm13-card"><h4>' + C.esc(d.title || '') + '</h4>' +
        (d.tabs && d.tabs.length > 1 ? '<label>' + T(C, 'Tab') + ' <select id="sm18Tab" class="as-in">' + d.tabs.map(t => '<option' + ((d.range || '').indexOf(t) >= 0 ? ' selected' : '') + '>' + C.esc(t) + '</option>').join('') + '</select></label>' : '') +
        '<div style="overflow:auto;max-height:50vh"><table class="as-table"><tbody>' + (d.rows || []).slice(0, 60).map((r, k) => '<tr>' + r.map(c => (k ? '<td>' : '<th>') + C.esc(c) + (k ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</tbody></table></div>' +
        '<p class="as-none">' + T(C, 'Rows') + ': ' + (d.rows || []).length + '</p>' +
        '<h4>' + T(C, 'New row, one value per box') + '</h4><div id="sm18Row">' + Array.from({ length:Math.min(12, Math.max(2, ((d.rows || [])[0] || []).length)) }, (_, k) => '<input class="as-in sm18-c" style="width:9rem" placeholder="' + C.esc(((d.rows || [])[0] || [])[k] || '') + '">').join(' ') + '</div>' +
        '<button type="button" class="as-btn" data-sm18="append">' + T(C, 'Add rows') + '</button></div>' : '') + '</section>';
  }
  X.addView('x-sheets', { title:'Google Sheets', draw:drawSheets });
  X.addCommand({ lab:'Google Sheets: read a tab and add a row', group:'Go', run:() => { const C = X.ctx(); if (C) C.setView('x-sheets'); } });

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-sm18]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const act = b.dataset.sm18, i = +b.dataset.i;
    if (act === 'open' || act === 'cancel') { DR.set(i, { open:act === 'open' }); C.redrawKeep ? C.redrawKeep() : C.drawMsgs(); return; }
    if (act === 'save') {
      const m = C.S.msgs[i]; if (!m) return;
      const p = parts(m.content), to = (document.getElementById('sm18To' + i) || {}).value || '', su = (document.getElementById('sm18Su' + i) || {}).value || p.su;
      DR.set(i, { open:true, busy:true }); C.redrawKeep ? C.redrawKeep() : C.drawMsgs();
      try { await call(C, '/gmail-draft', { to:to.trim(), subject:su.trim(), body:p.body, confirmed:true }); DR.set(i, { done:true }); }
      catch (err) { DR.set(i, { open:true, err:err.message }); }
      C.redrawKeep ? C.redrawKeep() : C.drawMsgs();
      return;
    }
    const panel = C.panel;
    const redraw = () => { if (C.S.view === 'x-sheets' && panel) drawSheets(panel, C); };
    if (act === 'read') {
      SH.link = (document.getElementById('sm18Link') || {}).value || ''; const tab = document.getElementById('sm18Tab');
      SH.range = tab && SH.d ? "'" + tab.value.replace(/'/g, '') + "'!A1:Z200" : '';
      SH.busy = true; SH.err = ''; SH.note = ''; redraw();
      try { SH.d = await call(C, '/sheets/read', { link:SH.link, range:SH.range }); } catch (err) { SH.err = err.message; }
      SH.busy = false; redraw(); return;
    }
    if (act === 'append' && SH.d) {
      const vals = [...document.querySelectorAll('#sm18Row .sm18-c')].map(x => x.value);
      if (!vals.some(v => v.trim())) { SH.err = C.tr('Nothing to add.'); redraw(); return; }
      const tab = document.getElementById('sm18Tab'), name = tab ? tab.value : (SH.d.range || '').split('!')[0].replace(/'/g, '');
      if (typeof window.ask === 'function' && !(await window.ask({ title:C.tr('Add rows'), msg:name + ': ' + vals.join(' | '), ok:C.tr('Add rows') }))) return;
      SH.err = ''; SH.note = '';
      try { await call(C, '/sheets/append', { link:SH.link, range:"'" + name.replace(/'/g, '') + "'", rows:[vals], confirmed:true }); SH.note = C.tr('Added to the sheet.'); SH.d = await call(C, '/sheets/read', { link:SH.link, range:"'" + name.replace(/'/g, '') + "'!A1:Z200" }); }
      catch (err) { SH.err = err.message; }
      redraw();
    }
  });
})();
