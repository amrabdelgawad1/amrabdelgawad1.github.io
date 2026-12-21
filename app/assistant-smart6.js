// Atlas smartness, round 6, page side (Dec 21 2026, from "Atlas idea bank, part 2").
// Site health: every page in the sitemap with status, speed and search fixes, the domain's mail records and renewal date
// (341, 360, 361, 397); a short line under answers that a round 6 check touched (211, 308, 291, 409, 467, 479); and Ctrl K
// commands for the round 6 thinking modes (404, 408, 443, 449, 490, 497, 498, 500, 507, 511, 520, 543, 651), plus logging
// a win and adding to the bucket list (582, 407).
// Loaded after assistant-smart5.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({
      'Site health':'صحة الموقع', 'Check now':'افحص الآن', 'Pages':'الصفحات', 'Did not open':'لم تفتح', 'Slow':'بطيئة', 'Search fixes':'إصلاحات البحث', 'Domain':'النطاق',
      'Mail records':'سجلات البريد', 'Renews by':'يتجدد قبل', 'Checked':'تم الفحص', 'Nothing checked yet.':'لم يتم الفحص بعد.', 'Bucket list':'قائمة الأمنيات',
      'Two other free brains checked this':'عقلان مجانيان آخران راجعا هذا', 'Read back into English':'تمت قراءته بالإنجليزية', 'Planned around your day':'تم التخطيط حول يومك', 'List scored by code':'تم تقييم القائمة بالكود',
    }, L.AR));
  })();

  async function call(C, path){
    const tk = await C.token();
    let r; try { r = await fetch(C.API + path, { headers:{ Authorization:'Bearer ' + tk } }); }
    catch (_) { throw new Error(C.tr('Atlas couldn’t be reached. Check your internet, then try again.')); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ? C.tr(String(j.error).replace(/^bad:\s*/, '')) : C.tr('That didn’t work. Try again in a minute.'));
    return j;
  }
  const day = iso => { if (!iso) return ''; const d = new Date(String(iso).length === 10 ? iso + 'T12:00:00Z' : iso); return isNaN(d) ? String(iso).slice(0, 10) : d.toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }); };

  // ---------------------------------------------------------------- a line under answers a round 6 check touched
  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r6) { ans.smart = ans.smart || {}; ans.smart.r6 = j.r6; return true; }
    return onEvent0(j, ans, setState);
  };
  X.hook('msg', m => {
    if (!m || m.role !== 'assistant' || m.live || !m.smart || !m.smart.r6) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const r = m.smart.r6, b = [];
    if (r.vote && r.vote.asked) b.push(C.tr('Two other free brains checked this'));
    if (r.readBack) b.push(C.tr('Read back into English'));
    if (r.hours || r.fixed) b.push(C.tr('Planned around your day'));
    if (r.list) b.push(C.tr('List scored by code'));
    return b.length ? '<p class="sm5-line">' + C.esc(b.join(' · ')) + '</p>' : '';
  });

  // ---------------------------------------------------------------- 341 + 360 + 361 + 397 site health
  const SH = { data:null, err:'', busy:false };
  function load(C, fresh){
    SH.busy = true; SH.err = '';
    call(C, '/site-health' + (fresh ? '?fresh=1' : '')).then(d => { SH.data = d; }).catch(e => { SH.err = e.message; SH.data = SH.data || {}; })
      .finally(() => { SH.busy = false; if (C.S.view === 'x-site') draw(C.panel, C); });
  }
  function draw(panel, C){
    const T = s => C.esc(C.tr(s)), E = C.esc;
    if (!SH.data && !SH.err) { panel.innerHTML = '<p class="as-none">' + T('Loading…') + '</p>'; load(C, false); return; }
    const d = SH.data || {}, pages = d.pages || [], dm = d.domain || null;
    const head = '<section class="as-grp"><h3>' + T('Site health') + (d.at ? ' <span>' + E(day(d.at)) + '</span>' : '') + '</h3>' +
      '<p class="am-hint">' + T('Atlas opens every page in your sitemap each Sunday, checks speed and search basics, and checks your domain\'s mail records and renewal date.') + '</p>' +
      '<div class="sm-row"><button type="button" class="as-pill" data-sm6="site-now"' + (SH.busy ? ' disabled' : '') + '>' + T(SH.busy ? 'Loading…' : 'Check now') + '</button></div>' + (SH.err ? '<p class="as-err">' + E(SH.err) + '</p>' : '') + '</section>';
    if (!pages.length) { panel.innerHTML = head + '<section class="as-grp"><p class="am-hint">' + T('Nothing checked yet.') + '</p></section>'; return; }
    panel.innerHTML = head +
      '<section class="as-grp"><h3>' + T('Pages') + ' <span>' + pages.length + '</span></h3><p>' + T('Did not open') + ': <b>' + (d.broken || 0) + '</b> · ' + T('Slow') + ': <b>' + (d.slow || 0) + '</b> · ' + T('Search fixes') + ': <b>' + (d.seo || 0) + '</b></p>' +
      '<table class="sm5-tbl"><tr><th>' + T('Page') + '</th><th>' + T('Status') + '</th><th>' + T('Time') + '</th><th>' + T('Fixes') + '</th></tr>' +
      pages.map(p => '<tr><td translate="no">' + E(p.path) + '</td><td' + (p.status !== 200 ? ' class="sm5-late"' : '') + '>' + (p.status || '–') + '</td><td>' + (Math.round((p.ms || 0) / 100) / 10) + ' s</td><td>' + E((p.issues || []).join(', ')) + '</td></tr>').join('') + '</table></section>' +
      (dm ? '<section class="as-grp"><h3>' + T('Domain') + ' <span translate="no">' + E(dm.domain) + '</span></h3><p>' + T('Mail records') + ': MX ' + (dm.mx ? '✓' : '✗') + ' · SPF ' + (dm.spf ? '✓' : '✗') + ' · DMARC ' + E(dm.dmarc || '✗') + '</p>' +
        (dm.expires ? '<p>' + T('Renews by') + ' <b>' + E(day(dm.expires)) + '</b></p>' : '') + ((dm.issues || []).length ? '<ul class="am-steps">' + dm.issues.map(x => '<li>' + T(x) + '</li>').join('') + '</ul>' : '') + '</section>' : '');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sm6]'); if (!b) return;
    const C = X.ctx && X.ctx(); if (!C) return;
    if (b.dataset.sm6 === 'site-now') { load(C, true); draw(C.panel, C); }
  });

  function putAsk(C, text){
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text; t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  X.addView('x-site', { title:'Site health', draw });
  X.addCommand({ lab:'Site health: pages, search fixes and domain', group:'Go', run:() => { const C = X.ctx(); if (C) { SH.data = null; SH.err = ''; C.setView('x-site'); } } });
  [['Own deals roadmap', 'deals roadmap'], ['My vision (1, 3 and 5 years)', 'my vision'], ['Journal entry', 'journal entry'], ['Arabic and English side by side', 'side by side'], ['Compare deals', 'compare deals'],
   ['Dispo plan', 'dispo plan'], ['Buyer questions', 'buyer questions'], ['JV split', 'jv split'], ['Tough buyer practice', 'tough buyer'], ['Lesson scenario', 'lesson scenario'], ['Interactive ideas for a lesson', 'interactive ideas'],
   ['Case study', 'case study'], ['Compare with another AI', 'compare answer']]
    .forEach(([lab, word]) => X.addCommand({ lab:'Thinking mode: ' + lab, group:'Do', run:() => { const C = X.ctx(); if (!C) return; C.setView('talk'); setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = word + ': ' + t.value.replace(/^[a-z0-9 ]{2,24}:\s*/i, ''); t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0); } }));
  X.addCommand({ lab:'Log a win', group:'Do', run:() => { const C = X.ctx(); if (C) putAsk(C, 'win: '); } });
  X.addCommand({ lab:'Add to my bucket list', group:'Do', run:() => { const C = X.ctx(); if (C) putAsk(C, 'bucket list: '); } });
})();
