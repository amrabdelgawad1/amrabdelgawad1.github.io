// Thank-you page after paying on Polar (Round CS1). Polar sends the buyer here with ?checkout_id=...;
// the course-checkout function checks with Polar that the payment succeeded and only then opens the courses.
(function(){
  'use strict';
  const { esc, $, qs, T, fn, rpc, link } = window.CS;
  const id = qs.get('checkout_id') || '';
  const box = $('dBox');
  function shown(title, html, wait){ box.classList.toggle('wait', !!wait); $('dT').textContent = title; $('dP').innerHTML = html; box.focus(); }
  const mail = '<a href="mailto:amr@amrabdelgawad.site">amr@amrabdelgawad.site</a>';

  async function names(keys){
    try { const all = await rpc('course_catalog_public'); return keys.map(k => { const c = all.find(x => x.key === k); return c ? (window.CS.lang === 'ar' && c.name_ar ? c.name_ar : c.name) : k; }); }
    catch(e) { return keys; }
  }
  async function confirm(tries){
    let r;
    try { r = await fn({ action:'confirm', checkout_id:id }); }
    catch(e) { return shown(T('We couldn’t check your payment yet', 'لم نتمكن من التحقق من الدفع بعد'), esc(e.message) + ' ' + T('If you paid, your access will still open; email ' + mail + ' if it hasn’t within the hour.', 'إن كنت دفعت فسيفتح الكورس على أي حال؛ راسلني على ' + mail + ' إن لم يفتح خلال ساعة.'), true); }
    if (r.state === 'pending' && tries < 8) return setTimeout(() => confirm(tries + 1), 2500);
    const what = r.keys && r.keys.length ? (await names(r.keys)).map(esc).join(' + ') : T('your course', 'الكورس');
    if (r.state === 'granted' && r.new_account)
      return shown(T('You’re in', 'تم بنجاح'), T('Thank you for buying ' + what + '. An invite is on its way to <b>' + esc(r.email) + '</b>. Open it to set your password, then start Module 1. If it isn’t in your inbox in a few minutes, check spam.',
        'شكرًا لشرائك ' + what + '. رسالة الدعوة في طريقها إلى <b>' + esc(r.email) + '</b>. افتحها لتضع كلمة المرور ثم ابدأ الوحدة الأولى. إن لم تجدها خلال دقائق فراجع البريد المزعج.'));
    if (r.state === 'granted')
      return shown(T('You’re in', 'تم بنجاح'), T('Thank you. ' + what + ' is open on your account (<b>' + esc(r.email) + '</b>). <a href="/app/learn/">Sign in and start</a>.', 'شكرًا. ' + what + ' مفتوح الآن على حسابك (<b>' + esc(r.email) + '</b>). <a href="/app/learn/">سجّل الدخول وابدأ</a>.'));
    if (r.state === 'needs_look' || r.state === 'pending')
      return shown(T('Payment received', 'تم استلام الدفع'), T('Thank you. Your access needs one quick step on my side, and you’ll get an email at the address you paid with, usually the same day. Questions: ' + mail + '.', 'شكرًا. يحتاج الوصول خطوة سريعة مني، وستصلك رسالة على البريد الذي دفعت به، عادة في نفس اليوم. للأسئلة: ' + mail + '.'), true);
    shown(T('Payment not finished', 'لم يكتمل الدفع'), T('The checkout wasn’t completed, so nothing was charged. <a href="/courses/">Back to the courses</a>.', 'لم تكتمل عملية الدفع، فلم يُخصم أي مبلغ. <a href="' + link('/courses/') + '">العودة للكورسات</a>.'), true);
  }
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(id)) { shown(T('Nothing to check here', 'لا يوجد ما نتحقق منه'), T('This page opens after paying. <a href="/courses/">See the courses</a>.', 'هذه الصفحة تفتح بعد الدفع. <a href="' + link('/courses/') + '">شاهد الكورسات</a>.'), true); return; }
  try { history.replaceState(null, '', location.pathname + (window.CS.lang === 'ar' ? '?lang=ar' : '')); } catch(e) {}
  confirm(0);
})();
