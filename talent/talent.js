// Wexley Talent directory (Round CS1). talent_directory() returns only graduates who switched on their listing,
// hold a current certificate and aren't marked "not looking". Each shows only what they chose to share.
(function(){
  'use strict';
  const { esc, $, T, rpc, link } = window.CS;
  const COURSE = { acq:T('Acquisitions', 'الاستحواذ'), cold:T('Cold Calling', 'المكالمات الباردة'), lead:T('Lead Management', 'إدارة العملاء المحتملين'), own:T('Own Deals', 'صفقاتك الخاصة') };
  (window.ALL_EXTRA_COURSES || []).forEach(x => { if (!COURSE[x.key]) COURSE[x.key] = x.short; });
  const OPEN = { full_time:T('Full time', 'دوام كامل'), part_time:T('Part time', 'دوام جزئي'), contract:T('Contract', 'عقد') };
  (async function(){
    let list;
    try { list = await rpc('talent_directory'); }
    catch(e) { $('tCards').innerHTML = '<p class="msg err">' + esc(e.message) + '</p>'; return; }
    if (!list || !list.length) {
      $('tCards').innerHTML = '<p class="note">' + T('No graduates are listed yet. Send a request and I’ll tell you when someone who fits is ready.', 'لا يوجد خريجون معروضون بعد. أرسل طلبًا وسأبلغك عندما يكون هناك شخص مناسب.') +
        ' <a href="' + esc(link('/talent/hire/')) + '">' + T('Send a request', 'أرسل طلبًا') + '</a></p>';
      return;
    }
    const SHIFT = { morning:T('US morning', 'صباح أمريكا'), afternoon:T('US afternoon', 'ظهيرة أمريكا'), evening:T('US evening', 'مساء أمريكا'), flexible:T('Flexible hours', 'ساعات مرنة') };
    const draw = rows => { $('tCards').innerHTML = rows.length ? rows.map(g => '<a class="ccard" href="' + esc(link('/talent/p/?u=' + encodeURIComponent(g.slug))) + '">' +
      '<h3>' + esc(g.name) + '</h3>' + (g.headline ? '<p>' + esc(g.headline) + '</p>' : '') +
      (g.location ? '<p class="fine">' + esc(g.location) + '</p>' : '') +
      ((g.languages || []).length ? '<p class="fine">' + T('Speaks ', 'يتحدث ') + esc(g.languages.join(', ')) + '</p>' : '') +
      (g.hours ? '<p class="fine">' + esc(g.hours) + '</p>' : '') +
      ((g.niches || []).length || (g.states || []).length ? '<p class="fine">' + esc((g.niches || []).concat(g.states || []).join(' · ')) + '</p>' : '') +
      (g.voice_url ? '<p class="fine">' + T('Voice sample on the profile', 'عينة صوتية في الملف') + '</p>' : '') +
      '<div class="meta">' + (OPEN[g.open_to] ? '<span class="tag">' + OPEN[g.open_to] + '</span>' : '') +
      (g.certs || []).map(c => '<span class="tag ok">' + esc(COURSE[c] || c) + T(' certified', ' معتمد') + '</span>').join('') +
      (g.samples ? '<span class="tag">' + esc(g.samples) + T(g.samples === 1 ? ' practice call' : ' practice calls', ' مكالمة تدريبية') + '</span>' : '') +
      (g.best != null ? '<span class="tag">' + T('Best score ', 'أعلى درجة ') + esc(g.best) + '/50</span>' : '') + '</div>' +
      '<span class="go">' + T('See profile', 'شاهد الملف') + ' →</span></a>').join('') : '<p class="note">' + T('No one matches these filters.', 'لا أحد يطابق هذه الاختيارات.') + '</p>'; };
    const uniq = k => [...new Set(list.flatMap(g => g[k] || []))].sort();
    const pick = (id, label, opts) => opts.length ? '<label>' + esc(label) + '<select data-f="' + id + '"><option value="">' + T('Any', 'الكل') + '</option>' + opts.map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join('') + '</select></label>' : '';
    const bar = pick('niches', T('Niche', 'التخصص'), uniq('niches').map(x => [x, x])) + pick('states', T('State experience', 'خبرة الولاية'), uniq('states').map(x => [x, x])) +
      pick('shift', T('Shift', 'الوردية'), Object.entries(SHIFT).filter(([k]) => list.some(g => g.shift === k)));
    if (bar) {
      const el = document.createElement('div'); el.className = 'row2'; el.innerHTML = bar; $('tCards').before(el);
      el.addEventListener('change', () => { const f = [...el.querySelectorAll('select')].filter(s => s.value);
        draw(list.filter(g => f.every(s => s.dataset.f === 'shift' ? g.shift === s.value : (g[s.dataset.f] || []).includes(s.value)))); });
    }
    draw(list);
  })();
})();
