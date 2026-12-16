// All-courses page (Round CS1): cards and the comparison table come from course_catalog (Amr edits it in the portal,
// and a nightly job fills module and lesson counts), prices and bundles come from the Polar products the checkout reads.
// A course added later shows here as soon as it has a catalog row; it becomes buyable once it has a Polar product.
(function(){
  'use strict';
  const { esc, $, T, rpc, fn, money, stars, link, listForm } = window.CS;
  const ar = window.CS.lang === 'ar';
  const nm = c => ar && c.name_ar ? c.name_ar : c.name;
  const tx = (c, k) => ar && c[k + '_ar'] ? c[k + '_ar'] : (c[k] || '');
  const yes = b => b ? '<span class="tag ok">' + T('Yes', 'نعم') + '</span>' : '<span class="fine">' + T('No', 'لا') + '</span>';
  const per = o => o.interval === 'month' ? T(' a month', ' شهريًا') : o.interval === 'year' ? T(' a year', ' سنويًا') : '';

  listForm($('kNewsForm'), 'newsletter', null, T('You’re on the list. Thank you.', 'تم تسجيلك. شكرًا لك.'));

  function cards(list, prices){
    $('kCards').innerHTML = list.map(c => {
      const p = prices[c.key];
      const status = c.status === 'open' ? (p ? '<span class="tag ok">' + esc(money(p.price_cents, p.currency)) + '</span>' : '<span class="tag soon">' + T('Checkout opens soon', 'الدفع يفتح قريبًا') + '</span>')
        : '<span class="tag soon">' + T('Waitlist', 'قائمة الانتظار') + '</span>';
      const bits = [];
      if (c.modules_total) bits.push(esc(c.modules_total) + ' ' + T('modules', 'وحدة'));
      if (c.lessons) bits.push(esc(c.lessons) + ' ' + T('lessons', 'درس'));
      if (c.has_cert) bits.push(T('Certificate', 'شهادة'));
      if (c.has_ar) bits.push(T('Arabic too', 'متاح بالعربية'));
      return '<a class="ccard" href="' + esc(link('/courses/c/?id=' + encodeURIComponent(c.key))) + '">' +
        '<h3>' + esc(nm(c)) + '</h3>' +
        (tx(c, 'tagline') ? '<p>' + esc(tx(c, 'tagline')) + '</p>' : '') +
        (c.reviews ? '<p class="stars" aria-label="' + esc(c.stars) + ' / 5">' + stars(c.stars) + ' <span class="fine">(' + esc(c.reviews) + ')</span></p>' : '') +
        '<div class="meta">' + status + bits.map(b => '<span class="tag">' + b + '</span>').join('') + '</div>' +
        '<span class="go">' + (c.status === 'open' ? T('See the course', 'شاهد الكورس') : T('Join the waitlist', 'انضم لقائمة الانتظار')) + ' →</span></a>';
    }).join('') || '<p class="note">' + T('No courses are listed right now.', 'لا توجد كورسات معروضة الآن.') + '</p>';
  }

  function compare(list, prices){
    const rows = [
      [T('Level', 'المستوى'), c => esc(tx(c, 'level') || '')],
      [T('Modules ready', 'الوحدات الجاهزة'), c => c.modules_total ? esc((c.modules_ready || c.modules_total) + ' / ' + c.modules_total) : ''],
      [T('Lessons', 'الدروس'), c => esc(c.lessons || '')],
      [T('Hours', 'الساعات'), c => esc(c.hours || '')],
      [T('Certificate', 'شهادة'), c => yes(c.has_cert)],
      [T('Practice drills', 'تمارين عملية'), c => yes(c.has_drills)],
      [T('In Arabic', 'بالعربية'), c => yes(c.has_ar)],
      [T('Price', 'السعر'), c => { const p = prices[c.key]; return p ? esc(money(p.price_cents, p.currency) + per(p)) : (c.status === 'open' ? T('Soon', 'قريبًا') : T('Waitlist', 'قائمة الانتظار')); }],
    ];
    $('kCmp').innerHTML = '<thead><tr><th scope="col"></th>' + list.map(c => '<th scope="col"><a href="' + esc(link('/courses/c/?id=' + encodeURIComponent(c.key))) + '">' + esc(nm(c)) + '</a></th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr><th scope="row">' + r[0] + '</th>' + list.map(c => '<td>' + r[1](c) + '</td>').join('') + '</tr>').join('') + '</tbody>';
  }

  function bundles(list, offers){
    const byKey = Object.fromEntries(list.map(c => [c.key, c]));
    const b = offers.filter(o => o.kind === 'bundle' && o.keys.every(k => byKey[k]));
    if (!b.length) return;
    $('kBundlesBox').hidden = false;
    $('kBundles').innerHTML = b.map(o => {
      const sum = o.keys.reduce((s, k) => { const one = offers.find(x => x.kind === 'single' && x.keys.length === 1 && x.keys[0] === k); return one ? s + one.price_cents : NaN; }, 0);
      return '<a class="ccard" href="' + esc(link('/courses/c/?id=' + encodeURIComponent(o.keys[0]) + '&offer=' + encodeURIComponent(o.id))) + '">' +
        '<h3>' + esc(o.name) + '</h3><p>' + o.keys.map(k => esc(nm(byKey[k]))).join(' + ') + '</p>' +
        '<div class="meta"><span class="tag ok">' + esc(money(o.price_cents, o.currency) + per(o)) + '</span>' +
        (sum > o.price_cents ? '<span class="tag">' + T('Bought one by one: ', 'منفصلة: ') + esc(money(sum, o.currency)) + '</span>' : '') + '</div>' +
        '<span class="go">' + T('See what’s inside', 'شاهد المحتوى') + ' →</span></a>';
    }).join('');
  }

  (async function(){
    let list = [];
    try { list = await rpc('course_catalog_public'); }
    catch(e) { $('kCards').innerHTML = '<p class="msg err">' + esc(e.message) + '</p>'; return; }
    list = (list || []).filter(c => c.status !== 'hidden');
    let offers = [];
    try { const r = await fn({ action:'offers' }); offers = r.offers || []; } catch(e) {}
    const prices = {};
    offers.filter(o => o.kind === 'single' && o.keys.length === 1).forEach(o => { const k = o.keys[0]; if (!prices[k] || o.price_cents < prices[k].price_cents) prices[k] = o; });
    cards(list, prices); compare(list, prices); bundles(list, offers);
  })();
})();
