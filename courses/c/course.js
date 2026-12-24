// One sales page for every course (Round CS1): /courses/c/?id=cold (key or slug), ?lang=ar for Arabic.
// Everything comes from course_catalog_one() (filled by the nightly outline sync and the portal's Course pages)
// and the course-checkout edge function (Polar products tagged with the course key). A course added later shows here
// as soon as it has a row in Course pages, with no new page to build.
(function(){
  'use strict';
  const { esc, $, qs, lang, T, rpc, fn, money, egp, stars, ref, cleanHtml, md, listForm, link } = window.CS;
  const id = (qs.get('id') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  // Date of the terms and refund policy the buyer ticks to agree to (terms updated Dec 17 2026, refund policy Nov 26 2026). Change it when either page changes.
  const TERMS_VERSION = '2026-12-17';
  const say = t => { $('cMsg').textContent = t; $('cMsg').hidden = !t; };
  const L = (c, f) => lang === 'ar' && c[f + '_ar'] ? c[f + '_ar'] : c[f];
  let C = null, offers = [], picked = null;

  function missing(){ $('cName').textContent = T('Course not found', 'لم نجد هذا الكورس'); $('cMissing').hidden = false; document.title = T('Course not found', 'لم نجد هذا الكورس') + ' · Amr Abdelgawad'; }

  // ---------- buy box ----------
  const kindLine = o => o.kind === 'team' ? T('Team plan: you plus ' + (o.seats - 1) + ' teammates', 'خطة فريق: أنت و' + (o.seats - 1) + ' من زملائك')
    : o.kind === 'plan' ? T(o.plan_months + ' monthly payments', o.plan_months + ' دفعات شهرية')
    : o.kind === 'bundle' ? T('Bundle', 'باقة') : T('One payment, lifetime access', 'دفعة واحدة ووصول دائم');
  const priceLine = o => money(o.price_cents, o.currency) + (o.interval ? T(' a ' + o.interval, ' / ' + (o.interval === 'month' ? 'شهر' : o.interval)) : '');
  function showOffer(o){
    picked = o;
    $('cPrice').textContent = money(o.price_cents, o.currency);
    $('cPriceSub').textContent = o.kind === 'plan' ? T(o.plan_months + ' monthly payments of ' + priceLine(o) + '. Access opens with the first one.', o.plan_months + ' دفعات شهرية، كل دفعة ' + priceLine(o) + '. يفتح الكورس مع أول دفعة.')
      : o.kind === 'team' ? T('For a team of ' + o.seats + '. You add your teammates from the portal after paying.', 'لفريق من ' + o.seats + '. تضيف زملاءك من البوابة بعد الدفع.')
      : (C.key === 'course' && o.price_cents < 29700 ? T('Launch price for the first 50 students, then $297. One payment, lifetime access.', 'سعر الإطلاق لأول 50 طالبًا، ثم 297 دولارًا. دفعة واحدة ووصول دائم.')
      : o.interval ? T('per ' + o.interval + ', cancel any time', 'كل ' + (o.interval === 'month' ? 'شهر' : o.interval) + '، ويمكنك الإلغاء في أي وقت') : T('One payment, lifetime access.', 'دفعة واحدة ووصول دائم.'));
    $('cGo').textContent = o.kind === 'team' ? T('Buy for my team', 'اشترِ لفريقي') : T('Buy the course', 'اشترِ الكورس');
  }
  function offersBox(list, sandbox){
    offers = list.slice().sort((a, b) => ({ single:0, plan:1, bundle:2, team:3 }[a.kind] - { single:0, plan:1, bundle:2, team:3 }[b.kind]) || a.price_cents - b.price_cents);
    $('cBuy').hidden = false; $('cTest').hidden = !sandbox;
    if (offers.length > 1) {
      $('cOffers').innerHTML = offers.map((o, i) => '<label class="offer"><input type="radio" name="offer" value="' + i + '"' + (i ? '' : ' checked') + '>' +
        '<span><b>' + esc(o.kind === 'bundle' ? o.name : kindLine(o)) + '</b><small>' + esc(o.kind === 'bundle' ? kindLine(o) : o.name) + '</small></span><span class="amt">' + esc(priceLine(o)) + '</span></label>').join('');
      $('cOffers').addEventListener('change', e => { if (e.target.name === 'offer') showOffer(offers[+e.target.value]); });
    } else $('cOffers').hidden = true;
    // A bundle card on the all-courses page links here with &offer=ID: start on that one
    const want = window.CS.qs.get('offer'), wi = want ? offers.findIndex(o => o.id === want) : -1;
    if (wi > 0) { const r = $('cOffers').querySelector('input[value="' + wi + '"]'); if (r) r.checked = true; }
    showOffer(offers[wi > 0 ? wi : 0]);
    $('cGo').disabled = false;
    if (ref()) $('cRef').hidden = false;
  }
  $('cGo').addEventListener('click', async () => {
    say('');
    if (!$('cAgree').checked) { say(T('Tick the box to agree to the terms and the refund policy first.', 'من فضلك ضع علامة في المربع للموافقة على الشروط وسياسة الاسترداد أولًا.')); $('cAgree').focus(); return; }
    const email = $('cEmail').value.trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) { say(T('Please check your email, or leave it empty.', 'من فضلك راجع البريد الإلكتروني أو اتركه فارغًا.')); $('cEmail').focus(); return; }
    const label = $('cGo').textContent;
    $('cGo').disabled = true; $('cGo').textContent = T('Opening checkout…', 'جارٍ فتح صفحة الدفع…');
    try {
      const r = await fn({ action:'start', course:C.key, offer:picked.id, email, ref:ref(), page:'generic', agreed:TERMS_VERSION });
      if (!r.url || !/^https:\/\/([a-z0-9-]+\.)*polar\.sh\//.test(r.url)) throw new Error(T('Checkout couldn’t start. Please try again.', 'تعذّر فتح صفحة الدفع. حاول مرة أخرى.'));
      location.href = r.url;
    } catch(e) { say(e.message); $('cGo').disabled = false; $('cGo').textContent = label; }
  });

  function waitlist(soon){
    $('cWait').hidden = false;
    if (soon) {
      $('cWaitT').textContent = T('Checkout opens soon', 'الدفع يفتح قريبًا');
      $('cWaitP').textContent = T('The course is ready, and buying it here opens shortly. Leave your email and I’ll write once when it does.', 'الكورس جاهز، والشراء من هنا يفتح قريبًا. اترك بريدك وسأراسلك مرة واحدة عند الفتح.');
    } else {
      const r = C.modules_ready || 0, t = C.modules_total || 0;
      $('cWaitT').textContent = T('Join the waitlist', 'انضم لقائمة الانتظار');
      $('cWaitP').textContent = T('This course is being written' + (t ? ': ' + r + ' of ' + t + ' modules are ready.' : '.') + ' Join the waitlist and you’ll hear first when it opens.',
        'هذا الكورس قيد الكتابة' + (t ? ': ' + r + ' من ' + t + ' وحدات جاهزة.' : '.') + ' انضم لقائمة الانتظار وستعرف أولًا عند فتحه.');
    }
    listForm($('cWaitForm'), 'waitlist', C.key, T('You’re on the list. I’ll write once when it opens.', 'تم تسجيلك. سأراسلك مرة واحدة عند الفتح.'));
  }

  // Dates set in the portal: a countdown on a course that isn't open yet, and the next live group
  function dates(){
    const day = s => new Date(s + 'T12:00:00'), today = new Date(); today.setHours(12, 0, 0, 0);
    const left = s => Math.round((day(s) - today) / 864e5);
    const show = s => day(s).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month:'long', day:'numeric', year:'numeric' });
    const add = (id, text) => { const p = document.createElement('p'); p.className = 'fine'; p.id = id; p.textContent = text; $('cLede').after(p); };
    if (C.live_on && left(C.live_on) >= 0) add('cLive', T('Next live group starts ' + show(C.live_on) + '.', 'المجموعة المباشرة القادمة تبدأ ' + show(C.live_on) + '.'));
    if (C.status === 'waitlist' && C.launch_on && left(C.launch_on) >= 0) { const n = left(C.launch_on);
      add('cCount', n === 0 ? T('Opens today.', 'يفتح اليوم.') : T('Opens in ' + n + (n === 1 ? ' day' : ' days') + ', on ' + show(C.launch_on) + '.', 'يفتح بعد ' + n + ' يوم، في ' + show(C.launch_on) + '.')); }
  }

  // ---------- page parts ----------
  function points(){
    const mods = C.outline && C.outline.modules ? C.outline.modules.length : (C.modules_ready || C.modules_total || 0);
    const total = C.modules_total || mods;
    const P = [];
    if (total) P.push([C.status === 'waitlist' ? T(mods + ' of ' + total + ' modules ready', mods + ' من ' + total + ' وحدات جاهزة') : T(total + ' modules', total + ' وحدة'), L(C, 'level') || T('Start from zero and build up.', 'تبدأ من الصفر وتتدرج.')]);
    if (C.lessons) P.push([T(C.lessons + ' lessons', C.lessons + ' درسًا'), T('Short lessons, each with a quiz so you know it stuck.', 'دروس قصيرة، ولكل درس اختبار لتتأكد أنك فهمت.')]);
    if (C.has_drills) P.push([T('Practice, not only reading', 'تدريب وليس قراءة فقط'), T('Skill drills and written tasks built around real conversations.', 'تمارين مهارات ومهام كتابية مبنية على محادثات حقيقية.')]);
    if (C.has_cert) P.push([T('Certificate', 'شهادة'), T('Pass every checkpoint to earn a certificate anyone can check on this site.', 'اجتز كل الاختبارات لتحصل على شهادة يمكن لأي شخص التحقق منها على هذا الموقع.')]);
    P.push([T('Language', 'اللغة'), C.has_ar ? T('English, with Arabic in the lessons.', 'الإنجليزية، ومعها العربية داخل الدروس.') : T('Lessons are in English.', 'الدروس باللغة الإنجليزية.')]);
    if (L(C, 'audience')) P.push([T('Who it’s for', 'لمن هذا الكورس'), L(C, 'audience')]);
    $('cPoints').innerHTML = P.map(p => '<li><b>' + esc(p[0]) + '</b>' + esc(p[1]) + '</li>').join('');
    const out = (lang === 'ar' && C.outcomes_ar && C.outcomes_ar.length ? C.outcomes_ar : C.outcomes) || [];
    if (out.length) { $('cOutcomesBox').hidden = false; $('cOutcomes').innerHTML = out.map(o => '<li>' + esc(o) + '</li>').join(''); }
  }
  function outline(){
    const mods = (C.outline && C.outline.modules) || [];
    if (!mods.length) return;
    const n = mods.reduce((a, m) => a + (m.lessons || []).length, 0);
    $('cOutlineBox').hidden = false;
    $('cOutlineNote').textContent = T(mods.length + ' modules, ' + n + ' lessons' + (C.status === 'waitlist' ? ' so far.' : '.') + ' Lesson titles are in English.', mods.length + ' وحدة و' + n + ' درسًا' + (C.status === 'waitlist' ? ' حتى الآن.' : '.') + ' عناوين الدروس بالإنجليزية.');
    $('cOutline').innerHTML = mods.map(m => '<details><summary><span class="n">' + T('Module ', 'الوحدة ') + esc(m.n) + '</span>' + esc(m.t) + '</summary>' +
      (m.about ? '<p class="about">' + esc(m.about) + '</p>' : '') +
      '<ul>' + (m.lessons || []).map(l => '<li>' + esc(l) + '</li>').join('') + '</ul></details>').join('');
  }
  function extras(){
    $('cSyll').href = '/courses/syllabus/?id=' + encodeURIComponent(C.key);
    if (C.has_cert) $('cCertBox').hidden = false;
    if (C.key === 'mkt' || C.key === 'psy') $('cTry').hidden = true;
    let back = false;
    $('cFlip').onclick = () => { back = !back; $('cFlip').innerHTML = back
      ? '<b>"Happy to. So the number is fair to you, can I ask a few quick things about the house?"</b><span>Tap to flip back</span>'
      : '<b>Seller says: "Send me an offer."</b><span>Tap to see a good reply</span>'; };
    $('cDrill').querySelectorAll('button').forEach(b => b.onclick = () => { $('cDrillSay').textContent = b.dataset.ok === '1'
      ? 'Yes. Find the real question first, then agree a time to talk again.' : 'Not first. You still do not know what is holding them back.'; });
  }
  function preview(){
    const p = C.preview;
    if (!p || !p.lessons || !p.lessons.length) return;
    $('cPreviewBox').hidden = false;
    $('cPreviewNote').textContent = T('Module ' + p.module + ', ' + p.title + ': the lessons exactly as they appear in the course' + (p.cut ? ', up to a point' : '') + '. Quizzes, drills and checkpoints are inside the course.',
      'الوحدة ' + p.module + '، ' + p.title + ': الدروس كما تظهر في الكورس تمامًا' + (p.cut ? '، إلى حد معيّن' : '') + '. الاختبارات والتمارين داخل الكورس.');
    $('cPreview').innerHTML = p.lessons.map((l, i) => '<details' + (i ? '' : ' open') + '><summary>' + esc(l.t) + '</summary><div class="lesson-body" data-i="' + i + '"></div></details>').join('');
    // Lesson text is cleaned only when opened, so a long module doesn't slow the page
    const fill = d => { const b = d.querySelector('.lesson-body'); if (b.dataset.done) return; const l = p.lessons[+b.dataset.i]; b.innerHTML = l.md != null ? md(l.md) : cleanHtml(l.html); b.dataset.done = '1'; };
    $('cPreview').querySelectorAll('details').forEach(d => { if (d.open) fill(d); d.addEventListener('toggle', () => d.open && fill(d)); });
  }
  function reviews(){
    const R = C.review_list || [];
    if (C.stars) { $('cStars').hidden = false; $('cStars').innerHTML = '<span class="stars">' + stars(C.stars) + '</span> ' + esc(C.stars) + T(' from ' + R.length + (R.length === 1 ? ' review' : ' reviews'), ' من ' + R.length + ' تقييم'); }
    $('cReviews').innerHTML = R.length ? R.map(r => '<div class="review"><span class="stars">' + stars(r.stars) + '</span> <b>' + esc(r.title || '') + '</b><p>' + esc(r.body) + '</p><p class="who">' + esc(r.name || T('A student', 'طالب')) + ' · ' + esc(r.at) + '</p></div>').join('')
      : '<p class="fine">' + esc(T('No reviews yet. Students can leave one from inside the course, and they show here once checked.', 'لا توجد تقييمات بعد. يمكن للطلاب كتابة تقييم من داخل الكورس، ويظهر هنا بعد مراجعته.')) + '</p>';
  }
  function faq(){
    const Q = [
      [T('Who is this for?', 'لمن هذا الكورس؟'), L(C, 'audience') || T('Anyone who wants to learn this seat from the start. No experience is needed.', 'لأي شخص يريد تعلّم هذا الدور من البداية. لا تحتاج خبرة سابقة.')],
      [T('Can I pay in parts, or buy for a team?', 'هل يمكنني الدفع على أجزاء أو الشراء لفريق؟'), T('Where a payment plan or a team plan is offered, it shows as a choice in the buy box above. If you don’t see one, email me and ask.', 'إن وُجدت خطة تقسيط أو خطة فريق فستظهر كخيار في صندوق الشراء بالأعلى. إن لم تجدها راسلني واسأل.')],
      [T('Do you have discount codes?', 'هل توجد أكواد خصم؟'), T('When there is a launch discount or a code, you type it on the checkout page. A friend’s referral link is saved for you automatically.', 'عند وجود خصم إطلاق أو كود، تكتبه في صفحة الدفع. ورابط الإحالة من صديق يُحفظ لك تلقائيًا.')],
      [T('Can I pay in Egyptian pounds?', 'هل يمكنني الدفع بالجنيه المصري؟'), T('Yes. Use the form on this page and I’ll reply with the price and how to pay.', 'نعم. استخدم النموذج في هذه الصفحة وسأرد عليك بالسعر وطريقة الدفع.')],
      [T('Will I make money from this?', 'هل سأربح مالًا من هذا الكورس؟'), T('The course teaches skills, not a promise. Results depend on your own work, your market and who you work with, and no income or deal results are promised. It isn’t legal, tax or financial advice.', 'الكورس يعلّمك مهارات وليس وعدًا. النتائج تعتمد على مجهودك وسوقك ومن تعمل معه، ولا يوجد أي وعد بدخل أو صفقات. وهو ليس استشارة قانونية أو ضريبية أو مالية.')],
      [T('Can I get a refund?', 'هل يمكنني استرداد المال؟'), T('Yes, within 14 days of buying, if you finished less than 30% of the lessons and no final certificate was issued. The full rules are in the refund policy.', 'نعم، خلال 14 يومًا من الشراء إذا أنهيت أقل من 30% من الدروس ولم تصدر شهادة نهائية. القواعد كاملة في سياسة الاسترداد.')],
      [T('I already have an account on this site.', 'عندي حساب بالفعل على هذا الموقع.'), T('Pay with the same email you sign in with. The course opens on your account and no new invite is sent.', 'ادفع بنفس البريد الذي تسجل به الدخول. سيفتح الكورس على حسابك دون دعوة جديدة.')],
    ];
    $('cFaq').innerHTML = Q.map(q => '<details><summary>' + esc(q[0]) + '</summary><p>' + esc(q[1]) + (/refund/i.test(q[0]) || /استرداد/.test(q[0]) ? ' <a href="/refunds/">' + esc(T('Refund policy', 'سياسة الاسترداد')) + '</a>' : '') + '</p></details>').join('');
  }
  // Checklist round 6 (Dec 22 2026): the course's own update log, from the site's public update history (read by Atlas' public door)
  function updates(){
    fetch('https://amr-assistant.amrabdelgawad423.workers.dev/public/changelog?course=' + encodeURIComponent(C.key)).then(r => r.ok ? r.json() : null).then(j => {
      const c = j && j.courses && j.courses[0]; if (!c || !c.items || !c.items.length) return;
      $('cLogBox').hidden = false;
      $('cLog').innerHTML = c.items.slice(0, 6).map(i => '<li><b>' + esc(new Date(i.day + 'T12:00:00Z').toLocaleDateString(window.CS.lang === 'ar' ? 'ar-EG' : 'en-US', { month:'short', day:'numeric', year:'numeric' })) + '</b> ' + esc(i.what) + '</li>').join('');
    }).catch(() => {});
  }
  function egpBox(){
    $('cEgp').hidden = false;
    $('cEgpP').textContent = C.egp_price ? T('Price in Egypt: ' + egp(C.egp_price) + '. Send your details and I’ll reply with how to pay; the course opens once the payment arrives.', 'السعر في مصر: ' + egp(C.egp_price) + '. أرسل بياناتك وسأرد عليك بطريقة الدفع، ويفتح الكورس بمجرد وصول المبلغ.')
      : T('Send your details and I’ll reply with the price in Egyptian pounds and how to pay.', 'أرسل بياناتك وسأرد عليك بالسعر بالجنيه المصري وطريقة الدفع.');
    listForm($('cEgpForm'), 'egp', C.key, T('Thanks. I’ll reply by email, usually within a day.', 'شكرًا. سأرد عليك بالبريد عادة خلال يوم.'));
  }
  function nextBox(){
    const n = C.next; if (!n) return;
    $('cNext').hidden = false;
    $('cNext').innerHTML = '<div><p class="fine" style="margin:0">' + esc(T('Often taken next', 'غالبًا ما يُؤخذ بعده')) + '</p><h3>' + esc(L(n, 'name')) + '</h3><p style="margin:0">' + esc(L(n, 'tagline') || '') + '</p></div>' +
      '<a class="btn inline ghost" href="' + esc(link('/courses/c/?id=' + encodeURIComponent(n.slug || n.key))) + '">' + esc(T('See the course', 'شاهد الكورس')) + '</a>';
  }

  async function load(){
    if (!id) return missing();
    let c;
    try { c = await rpc('course_catalog_one', { p_id:id }); } catch(e) { $('cName').textContent = T('This page couldn’t load', 'تعذّر تحميل الصفحة'); $('cLede').textContent = e.message; return; }
    if (!c) return missing();
    C = c;
    const name = L(C, 'name');
    $('cName').textContent = name; document.title = name + ' · Amr Abdelgawad';
    $('cEyebrow').textContent = C.status === 'waitlist' ? T('Course · coming soon', 'كورس · قريبًا') : T('Course', 'كورس');
    $('cLede').textContent = L(C, 'about') || L(C, 'tagline') || '';
    // A link can name who it is for (?for=new, caller, investor) and the page opens with a line for them
    const forWho = { new:T('New to real estate? Start from zero and learn the seat step by step.', 'جديد على المجال؟ ابدأ من الصفر وتعلّم الدور خطوة بخطوة.'),
      caller:T('Already on the phone? Turn more of your calls into real next steps.', 'تعمل على الهاتف بالفعل؟ حوّل مكالمات أكثر إلى خطوات حقيقية.'),
      investor:T('Running your own deals or team? Give yourself and your callers one clear way to work.', 'تدير صفقاتك أو فريقك؟ اعتمدوا طريقة عمل واحدة واضحة.') }[new URLSearchParams(location.search).get('for')];
    if (forWho) { const h = document.createElement('p'); h.className = 'lede'; const b = document.createElement('b'); b.textContent = forWho; h.appendChild(b); $('cName').after(h); }
    if (L(C, 'disclaimer')) { $('cDisclaimer').hidden = false; $('cDisclaimer').textContent = L(C, 'disclaimer'); }
    // Course details for search engines
    const ld = document.createElement('script'); ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({ '@context':'https://schema.org', '@type':'Course', name, description:L(C, 'tagline') || L(C, 'about') || name, provider:{ '@type':'Person', name:'Amr Abdelgawad', url:'https://amrabdelgawad.site/' } });
    document.head.appendChild(ld);
    points(); dates(); outline(); extras(); preview(); reviews(); faq(); nextBox(); egpBox(); updates();
    if (C.status === 'waitlist') return waitlist(false);
    try {
      const i = await fn({ action:'info', course:C.key });
      if (i.ready && i.offers && i.offers.length) offersBox(i.offers, i.sandbox); else waitlist(true);
    } catch(e) { waitlist(true); }
  }
  if (!window.CS.cfg.supabaseUrl) return missing();
  load();
})();
