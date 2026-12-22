// Atlas, checklist round 4, page side (Dec 22 2026, the last open Atlas items, built with free workarounds).
// Under answers: "Open in Gmail" for anything that reads like an email (Gmail opens with it filled in; you press Send there)
// and "Save as Google Doc" (a Doc in your Drive's "Atlas documents" folder).
// Views from Ctrl K: Study blocks (hour blocks before your shift that miss your calendar, plus any event you type, added to
// your calendar with one tap through a calendar file) and Deal map (your open deals by state on a US map, with counties).
// Ctrl K also gets starters for prayer reminders and family reminders. Loaded after assistant-smart15.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  const T = (C, s) => C.esc(C.tr(s));
  async function call(C, path, method, body){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, { method:method || 'GET', headers:Object.assign({ Authorization:'Bearer ' + tk }, body ? { 'Content-Type':'application/json' } : {}), body:body ? JSON.stringify(body) : undefined }); } catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || (j.error ? C.tr(String(j.error)) : C.tr('That didn’t work. Try again in a minute.')));
    return j;
  }
  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Open in Gmail':'افتح في جيميل', 'Save as Google Doc':'احفظ كمستند جوجل', 'Study blocks':'أوقات المذاكرة', 'Add to calendar':'أضف للتقويم', 'Add all':'أضف الكل', 'Deal map':'خريطة الصفقات', 'New event':'حدث جديد' }, L.AR));
  })();

  // ---------------------------------------------------------------- under answers
  const EMAILISH = /^\s*(subject\s*:|hi\b|hello\b|dear\b|hey\b)/im;
  function emailParts(text){
    let t = String(text || '').replace(/\r/g, '').trim();
    t = t.replace(/^```[a-z]*\n?|```$/g, '');
    const sm = /^\s*\**subject\**\s*:\s*(.+)$/im.exec(t), su = sm ? sm[1].replace(/\*+/g, '').trim() : '';
    if (sm) t = t.replace(sm[0], '').trim();
    t = t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '');
    return { su, body:t };
  }
  const gmailUrl = p => 'https://mail.google.com/mail/?view=cm&fs=1' + (p.su ? '&su=' + encodeURIComponent(p.su) : '') + '&body=' + encodeURIComponent(p.body.slice(0, 6000));
  const DOC = new Map();   // message index -> { busy, link, err }
  X.hook('msg', (m, i) => {
    if (!m || m.role !== 'assistant' || m.live || !m.content) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const mail = EMAILISH.test(m.content) && m.content.length < 6000, d = DOC.get(i) || {};
    if (!mail && m.content.length < 200) return '';
    return '<div class="sm13-acts">' + (mail ? '<a class="sm13-b" target="_blank" rel="noopener" href="' + C.esc(gmailUrl(emailParts(m.content))) + '">' + T(C, 'Open in Gmail') + '</a>' : '') +
      (m.content.length >= 200 ? (d.link ? '<a class="sm13-b is-on" target="_blank" rel="noopener" href="' + C.esc(d.link) + '">' + T(C, 'Open the Google Doc') + '</a>' : '<button type="button" class="sm13-b" data-sm16="gdoc" data-i="' + i + '"' + (d.busy ? ' disabled' : '') + '>' + T(C, d.busy ? 'Saving…' : 'Save as Google Doc') + '</button>') : '') +
      (d.err ? ' <small class="as-err">' + C.esc(d.err) + '</small>' : '') + '</div>';
  });

  // ---------------------------------------------------------------- calendar files
  const pad = n => String(n).padStart(2, '0');
  const icsDate = d => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z';
  const icsText = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
  function icsFile(evs){
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Atlas//EN', 'CALSCALE:GREGORIAN'];
    for (const e of evs) L.push('BEGIN:VEVENT', 'UID:atlas-' + icsDate(new Date(e.start)) + '-' + Math.random().toString(36).slice(2, 8) + '@amrabdelgawad.site', 'DTSTAMP:' + icsDate(new Date()), 'DTSTART:' + icsDate(new Date(e.start)), 'DTEND:' + icsDate(new Date(e.end)), 'SUMMARY:' + icsText(e.title), ...(e.note ? ['DESCRIPTION:' + icsText(e.note)] : []), 'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(e.title), 'END:VALARM', 'END:VEVENT');
    L.push('END:VCALENDAR'); return L.join('\r\n');
  }
  function download(name, text){
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:'text/calendar' })); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  // ---------------------------------------------------------------- study blocks and new events
  const SB = { d:null, err:'', loading:false, topic:'' };
  function drawStudy(panel, C){
    if (!SB.d && !SB.loading) { SB.loading = true; call(C, '/study-blocks').then(j => { SB.d = j; }).catch(e => { SB.err = e.message; SB.d = { slots:[] }; }).finally(() => { SB.loading = false; if (C.S.view === 'x-study') drawStudy(C.panel, C); }); }
    const d = SB.d || { slots:[] };
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Study blocks') + '</h3><p class="as-none">' + T(C, d.calendar ? 'One hour before your shift each day, moved around anything on your Google Calendar.' : 'One hour before your shift each day. Connect Google in Atlas to move them around your meetings.') + ' ' + T(C, 'Tap Add to calendar: your phone or computer asks your calendar app to save it.') + '</p>' +
      (SB.err ? '<p class="as-err">' + C.esc(SB.err) + '</p>' : '') +
      '<label class="sm13-card" style="display:block">' + T(C, 'What to study (optional)') + ' <input id="sm16Topic" class="as-in" value="' + C.esc(SB.topic) + '" placeholder="' + T(C, 'e.g. HTS Module 2') + '"></label>' +
      (!SB.d ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' : '<ul class="sm13-card" style="list-style:none;padding:.4rem .6rem">' + d.slots.map((s, k) => '<li style="margin:.3rem 0">' + C.esc(s.label) + ' <button type="button" class="sm13-b" data-sm16="slot" data-k="' + k + '">' + T(C, 'Add to calendar') + '</button></li>').join('') + '</ul>' +
        (d.slots.length > 1 ? '<button type="button" class="as-btn" data-sm16="slots">' + T(C, 'Add all') + '</button>' : '')) +
      '<div class="sm13-card"><h4>' + T(C, 'New event') + '</h4><input id="sm16Title" class="as-in" placeholder="' + T(C, 'Title') + '"> <input id="sm16Day" class="as-in" type="date"> <input id="sm16Time" class="as-in" type="time" value="15:00"> <input id="sm16Len" class="as-in" type="number" min="5" max="600" value="60" style="width:5rem"> ' + T(C, 'minutes') +
        ' <button type="button" class="as-btn" data-sm16="event">' + T(C, 'Add to calendar') + '</button><p class="as-none">' + T(C, 'The time is your phone’s or computer’s own time.') + '</p></div></section>';
  }
  X.addView('x-study', { title:'Study blocks', draw:drawStudy });

  // ---------------------------------------------------------------- deal map by state
  const GRID = { AK:[0, 0], ME:[0, 11], VT:[1, 10], NH:[1, 11], WA:[2, 1], ID:[2, 2], MT:[2, 3], ND:[2, 4], MN:[2, 5], IL:[2, 6], WI:[2, 7], MI:[2, 8], NY:[2, 9], RI:[2, 10], MA:[2, 11],
    OR:[3, 1], NV:[3, 2], WY:[3, 3], SD:[3, 4], IA:[3, 5], IN:[3, 6], OH:[3, 7], PA:[3, 8], NJ:[3, 9], CT:[3, 10], CA:[4, 1], UT:[4, 2], CO:[4, 3], NE:[4, 4], MO:[4, 5], KY:[4, 6], WV:[4, 7], VA:[4, 8], MD:[4, 9], DE:[4, 10],
    AZ:[5, 2], NM:[5, 3], KS:[5, 4], AR:[5, 5], TN:[5, 6], NC:[5, 7], SC:[5, 8], DC:[5, 9], OK:[6, 4], LA:[6, 5], MS:[6, 6], AL:[6, 7], GA:[6, 8], HI:[7, 0], TX:[7, 4], FL:[7, 9] };
  const NAMES = { alabama:'AL', alaska:'AK', arizona:'AZ', arkansas:'AR', california:'CA', colorado:'CO', connecticut:'CT', delaware:'DE', florida:'FL', georgia:'GA', hawaii:'HI', idaho:'ID', illinois:'IL', indiana:'IN', iowa:'IA', kansas:'KS', kentucky:'KY', louisiana:'LA', maine:'ME', maryland:'MD', massachusetts:'MA', michigan:'MI', minnesota:'MN', mississippi:'MS', missouri:'MO', montana:'MT', nebraska:'NE', nevada:'NV', 'new hampshire':'NH', 'new jersey':'NJ', 'new mexico':'NM', 'new york':'NY', 'north carolina':'NC', 'north dakota':'ND', ohio:'OH', oklahoma:'OK', oregon:'OR', pennsylvania:'PA', 'rhode island':'RI', 'south carolina':'SC', 'south dakota':'SD', tennessee:'TN', texas:'TX', utah:'UT', vermont:'VT', virginia:'VA', washington:'WA', 'west virginia':'WV', wisconsin:'WI', wyoming:'WY', 'district of columbia':'DC' };
  const code = s => { const v = String(s || '').trim(); if (/^[A-Za-z]{2}$/.test(v)) return v.toUpperCase(); return NAMES[v.toLowerCase()] || ''; };
  const open = d => !d.closed_on && !d.result && !/closed|dead|lost|sold|won|archiv/i.test(d.stage || '');
  const DM = { rows:null, err:'', all:false };
  function drawMap(panel, C){
    if (!DM.rows && !DM.loading) { DM.loading = true; Promise.resolve(C.safe(C.db().from('deals').select('state,county,stage,closed_on,result').limit(2000))).then(r => { if (r.error) throw new Error(C.tr('Your deals could not be read just now.')); DM.rows = r.data || []; }).catch(e => { DM.err = e.message; DM.rows = []; }).finally(() => { DM.loading = false; if (C.S.view === 'x-dealmap') drawMap(C.panel, C); }); }
    const rows = (DM.rows || []).filter(d => DM.all || open(d)), by = {};
    for (const d of rows) { const s = code(d.state); if (!s) continue; (by[s] = by[s] || { n:0, c:{} }).n++; if (d.county) by[s].c[d.county] = (by[s].c[d.county] || 0) + 1; }
    const max = Math.max(1, ...Object.values(by).map(x => x.n)), W = 44, Hh = 40;
    const cells = Object.entries(GRID).map(([s, [r, c]]) => { const v = by[s], o = v ? 0.25 + 0.75 * v.n / max : 0; return '<g><rect x="' + c * W + '" y="' + r * Hh + '" width="' + (W - 3) + '" height="' + (Hh - 3) + '" rx="5" fill="' + (v ? 'rgba(37,99,235,' + o.toFixed(2) + ')' : 'color-mix(in srgb,currentColor 8%,transparent)') + '"><title>' + s + (v ? ': ' + v.n : '') + '</title></rect><text x="' + (c * W + (W - 3) / 2) + '" y="' + (r * Hh + 17) + '" text-anchor="middle" font-size="11" fill="currentColor">' + s + '</text>' + (v ? '<text x="' + (c * W + (W - 3) / 2) + '" y="' + (r * Hh + 31) + '" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">' + v.n + '</text>' : '') + '</g>'; }).join('');
    const list = Object.entries(by).sort((a, b) => b[1].n - a[1].n);
    panel.innerHTML = '<section class="as-grp"><h3>' + T(C, 'Deal map') + '</h3><p class="as-none">' + T(C, DM.all ? 'All your deals by state.' : 'Your open deals by state.') + ' <button type="button" class="sm13-b" data-sm16="mapall">' + T(C, DM.all ? 'Open only' : 'Show all') + '</button></p>' +
      (DM.err ? '<p class="as-err">' + C.esc(DM.err) + '</p>' : '') + (DM.rows === null ? '<p class="as-none">' + T(C, 'Loading…') + '</p>' :
      '<svg viewBox="0 0 ' + (12 * W) + ' ' + (8 * Hh) + '" style="width:100%;max-width:560px" role="img" aria-label="' + T(C, 'Deal map') + '">' + cells + '</svg>' +
      (list.length ? '<ul class="sm13-card">' + list.map(([s, v]) => '<li><b>' + s + '</b> ' + v.n + ': ' + Object.entries(v.c).sort((a, b) => b[1] - a[1]).map(([c, n]) => C.esc(c) + (n > 1 ? ' ×' + n : '')).join(', ') + '</li>').join('') + '</ul>' : '<p class="as-none">' + T(C, 'No deals with a state yet.') + '</p>')) + '</section>';
  }
  X.addView('x-dealmap', { title:'Deal map', draw:drawMap });

  // ---------------------------------------------------------------- clicks
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm16]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    const k = b.dataset.sm16;
    if (k === 'gdoc') {
      const i = +b.dataset.i, m = C.S.msgs[i]; if (!m) return;
      const prev = C.S.msgs[i - 1], title = ((prev && prev.role === 'user' ? String(prev.content || '') : '') || 'Atlas answer').replace(/\s+/g, ' ').slice(0, 80);
      DOC.set(i, { busy:true }); if (C.redrawKeep) C.redrawKeep(); else C.drawMsgs();
      call(C, '/to-gdoc', 'POST', { title, text:m.content }).then(j => DOC.set(i, { link:j.link })).catch(er => DOC.set(i, { err:er.message })).finally(() => { if (C.redrawKeep) C.redrawKeep(); else C.drawMsgs(); });
      return;
    }
    if (k === 'slot' || k === 'slots') {
      SB.topic = (document.getElementById('sm16Topic') || {}).value || '';
      const slots = (SB.d && SB.d.slots) || [], pick = k === 'slot' ? [slots[+b.dataset.k]].filter(Boolean) : slots;
      if (pick.length) download('study-blocks.ics', icsFile(pick.map(s => ({ start:s.start, end:s.end, title:'Study' + (SB.topic ? ': ' + SB.topic : ''), note:C.tr('Planned with Atlas') }))));
      return;
    }
    if (k === 'event') {
      const v = id => (document.getElementById(id) || {}).value || '';
      const title = v('sm16Title').trim(), day = v('sm16Day'), time = v('sm16Time') || '15:00', len = Math.max(5, Math.min(600, +v('sm16Len') || 60));
      if (!title || !day) { SB.err = C.tr('Add a title and a date.'); drawStudy(C.panel, C); return; }
      const start = new Date(day + 'T' + time); if (isNaN(start)) return;
      download('event.ics', icsFile([{ start:start.toISOString(), end:new Date(start.getTime() + len * 60e3).toISOString(), title }]));
      return;
    }
    if (k === 'mapall') { DM.all = !DM.all; drawMap(C.panel, C); }
  });

  // ---------------------------------------------------------------- Ctrl K
  const go = (v, before) => () => { const C = X.ctx(); if (!C) return; if (before) before(); C.setView(v); };
  X.addCommand({ lab:'Study blocks and new events for your calendar', group:'Go', run:go('x-study', () => { SB.d = null; SB.err = ''; }) });
  X.addCommand({ lab:'Deal map: open deals by state', group:'Go', run:go('x-dealmap', () => { DM.rows = null; DM.err = ''; }) });
  for (const [lab, pre] of [['Turn prayer reminders on', 'prayer reminders on'], ['Turn prayer reminders off', 'prayer reminders off'], ['Add a family reminder', 'family: '], ['List my family reminders', 'family list']])
    X.addCommand({ lab, group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); if (C.ask) { C.ask.value = pre; C.ask.focus(); if (C.grow) C.grow(); } } });
  window.AtlasSmart16 = { emailParts, gmailUrl, icsFile, code };
})();
