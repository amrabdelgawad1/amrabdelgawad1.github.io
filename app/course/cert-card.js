// Round CT1 (Dec 14 2026): the certificate card on the course home page of The Cold Calling Playbook (/app/cold/),
// The Lead Management Playbook (/app/lead/) and, since Dec 16, Wholesaling Your Own Deals (/app/own/). Loaded only there, after player.js.
// With a certificate: its code, dates and a link to the public check page. Without one: what is still needed
// (every module checkpoint at 85% or more and every skill drill), counted from the learner's saved progress.
// Amr issues the certificate by hand from the portal (Learning › Course certificates).
(function(){
  'use strict';
  const X = (window.EXTRA_COURSES || []).find(x => location.pathname.indexOf(x.path) === 0);   // Dec 2026 team courses (course-list.js)
  const COURSE = X ? X.key : /\/app\/lead\//.test(location.pathname) ? 'lead' : /\/app\/cold\//.test(location.pathname) ? 'cold' : /\/app\/own\//.test(location.pathname) ? 'own' : /\/app\/dispo\//.test(location.pathname) ? 'dsp' : null;
  if (!COURSE) return;
  const CFG = X ? { prog:X.id, mods:X.modules, title:X.title } : { cold:{ prog:'cold1', mods:8, title:'The Cold Calling Playbook' }, lead:{ prog:'lead1', mods:6, title:'The Lead Management Playbook' }, own:{ prog:'own1', mods:15, title:'Wholesaling Your Own Deals' }, dsp:{ prog:'dsp1', mods:10, title:'The Dispositions Playbook' } }[COURSE];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const fmt = s => { if (!s) return ''; try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', { month:'long', day:'numeric', year:'numeric', timeZone:'UTC' }); } catch(e) { return s; } };
  const isAr = () => document.documentElement.lang === 'ar';
  const tr = (en, ar) => isAr() ? ar : en;
  const title = () => { const u = isAr() && window.COURSE && window.COURSE.ui && window.COURSE.ui.ar; return u && u.docTitle || CFG.title; };
  let busy = false;

  async function fill(box){
    const L = window.LH_DB; if (!L || !L.db || !L.uid) { box.remove(); return; }
    const [mine, prog] = await Promise.all([
      L.db.rpc('course_cert_mine', { p_course:COURSE }).then(r => r, () => ({})),
      L.db.from('learn_progress').select('data').eq('user_id', L.uid).eq('course', CFG.prog).maybeSingle().then(r => r, () => ({}))
    ]);
    const c = mine && !mine.error && (mine.data || [])[0];
    if (c) {
      box.innerHTML = '<span class="cp-kick">' + tr('Your certificate', 'شهادتك') + '</span><h2>' + tr('You’re certified', 'حصلت على الشهادة') + '</h2>' +
        '<p class="cp-sub">' + esc(title()) + ' · ' + tr('code', 'الرمز') + ' <b dir="ltr">' + esc(c.code) + '</b> · ' + (c.due ? tr('renewal was due ' + esc(fmt(c.valid_until)) + '. Pass the Module ' + CFG.mods + ' checkpoint again (85% or more) and Amr can renew it.', 'كان موعد التجديد ' + esc(fmt(c.valid_until)) + '. اجتز اختبار الموديول ' + CFG.mods + ' مرة أخرى (85% أو أكثر) ليجددها Amr.') : tr('valid until ' + esc(fmt(c.valid_until)) + '.', 'صالحة حتى ' + esc(fmt(c.valid_until)) + '.')) + '</p>' +
        '<div class="row"><a class="btn" href="/cert/?c=' + encodeURIComponent(c.code) + '" target="_blank" rel="noopener">' + tr('View your certificate', 'عرض شهادتك') + '</a></div>';
      return;
    }
    const m = (prog && prog.data && prog.data.data && prog.data.data.m) || {};
    let cp = 0, dr = 0;
    for (let i = 1; i <= CFG.mods; i++) {
      const x = m['m' + String(i).padStart(2, '0')] || {};
      if (+((x.quiz || {}).best || 0) >= 85) cp++;
      const d = (x.asg || {}).done; if (d === true || d === 'true') dr++;
    }
    const all = cp === CFG.mods && dr === CFG.mods;
    box.innerHTML = '<span class="cp-kick">' + tr('Certificate', 'الشهادة') + '</span><h2>' + (all ? tr('You’ve met every requirement', 'استوفيت كل المتطلبات') : tr('Earn your certificate', 'احصل على شهادتك')) + '</h2>' +
      '<p class="cp-sub">' + (all ? tr('Amr will review your work and issue your certificate. You’ll get a notice when it’s ready.', 'سيراجع Amr عملك ويصدر شهادتك. سيصلك إشعار حين تجهز.') :
        tr('Pass every module checkpoint at 85% or more and submit every module’s skill drill. Amr then reviews your work and issues the certificate, valid for one year.', 'اجتز اختبار كل موديول بنسبة 85% أو أكثر وسلّم تدريب المهارة لكل موديول. بعدها يراجع Amr عملك ويصدر الشهادة، وهي صالحة لمدة سنة.')) + '</p>' +
      '<p class="cp-meta"><span>' + tr('<b>' + cp + '</b> of ' + CFG.mods + ' checkpoints passed', 'اجتزت <b>' + cp + '</b> من ' + CFG.mods + ' اختبارات') + '</span><span>' + tr('<b>' + dr + '</b> of ' + CFG.mods + ' skill drills submitted', 'سلّمت <b>' + dr + '</b> من ' + CFG.mods + ' تدريبات') + '</span></p>';
  }

  function place(){
    const main = document.getElementById('cpMain'); if (!main || busy) return;
    const hero = main.querySelector('.cp-hero');
    if (!hero || main.querySelector('.ct1-cert')) return;
    const box = document.createElement('section'); box.className = 'cp-card ct1-cert'; box.setAttribute('aria-live', 'polite');
    hero.insertAdjacentElement('afterend', box);
    busy = true; fill(box).catch(() => box.remove()).finally(() => { busy = false; });
  }

  function start(){
    const main = document.getElementById('cpMain'); if (!main) return;
    new MutationObserver(place).observe(main, { childList:true });
    place();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
