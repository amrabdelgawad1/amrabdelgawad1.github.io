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
    $('tCards').innerHTML = list.map(g => '<a class="ccard" href="' + esc(link('/talent/p/?u=' + encodeURIComponent(g.slug))) + '">' +
      '<h3>' + esc(g.name) + '</h3>' + (g.headline ? '<p>' + esc(g.headline) + '</p>' : '') +
      (g.location ? '<p class="fine">' + esc(g.location) + '</p>' : '') +
      '<div class="meta">' + (OPEN[g.open_to] ? '<span class="tag">' + OPEN[g.open_to] + '</span>' : '') +
      (g.certs || []).map(c => '<span class="tag ok">' + esc(COURSE[c] || c) + T(' certified', ' معتمد') + '</span>').join('') +
      (g.samples ? '<span class="tag">' + esc(g.samples) + T(g.samples === 1 ? ' practice call' : ' practice calls', ' مكالمة تدريبية') + '</span>' : '') +
      (g.best != null ? '<span class="tag">' + T('Best score ', 'أعلى درجة ') + esc(g.best) + '/50</span>' : '') + '</div>' +
      '<span class="go">' + T('See profile', 'شاهد الملف') + ' →</span></a>').join('');
  })();
})();
