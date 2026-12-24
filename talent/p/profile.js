// One graduate's public page (Round CS1). talent_profile_public() returns nothing unless the graduate listed themselves;
// scores and marks come back only if they switched "show scores" on, and only the calls they picked are included.
(function(){
  'use strict';
  const { esc, $, T, rpc, link, qs } = window.CS;
  const COURSE = { acq:'The Acquisitions Playbook', cold:'The Cold Calling Playbook', lead:'The Lead Management Playbook', own:'Wholesaling Your Own Deals' };
  (window.ALL_EXTRA_COURSES || []).forEach(x => { if (!COURSE[x.key]) COURSE[x.key] = x.title; });
  const OPEN = { full_time:T('Open to full-time work', 'متاح لدوام كامل'), part_time:T('Open to part-time work', 'متاح لدوام جزئي'), contract:T('Open to contract work', 'متاح للعمل بعقد'), not_looking:T('Not looking right now', 'غير متاح الآن') };
  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Getting their number', 'Offer framing', 'Objection handling', 'Listening and talk ratio', 'Close and next step'];
  const date = d => { const t = new Date(String(d) + 'T12:00:00'); return isNaN(t) ? esc(d) : t.toLocaleDateString(window.CS.lang === 'ar' ? 'ar-EG' : 'en-US', { year:'numeric', month:'short', day:'numeric' }); };
  // Graduate badge: shown only when the profile has a current certificate to back it.
  const BADGE = () => '<p style="display:inline-flex;align-items:center;gap:8px;margin:6px 0 0;font-weight:600">' +
    '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M10 20 6 32l6-2 3 4 3-11zM24 20l4 12-6-2-3 4-3-11z" fill="#8c6a2f"/><circle cx="17" cy="14" r="12" fill="#c9a24b"/><circle cx="17" cy="14" r="8.5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="m12.5 14 3 3 6-6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    T('Wexley graduate', 'خريج Wexley') + '</p>';
  const slug = (qs.get('u') || '').toLowerCase();
  const box = $('pBox');
  const none = () => { box.innerHTML = '<h1>' + T('Profile not found', 'الملف غير موجود') + '</h1><p>' + T('This graduate may have hidden their profile.', 'ربما أخفى الخريج ملفه.') + ' <a href="' + esc(link('/talent/')) + '">' + T('See everyone listed', 'شاهد كل الخريجين') + '</a></p>'; };
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) { none(); return; }
  (async function(){
    let g;
    try { g = await rpc('talent_profile_public', { p_slug:slug }); }
    catch(e) { box.innerHTML = '<p class="msg err">' + esc(e.message) + '</p>'; return; }
    if (!g) { none(); return; }
    document.title = g.name + ' · Wexley Talent';
    const initials = String(g.name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    box.innerHTML =
      '<div class="prof-head"><span class="avatar" aria-hidden="true">' + esc(initials) + '</span><div><h1>' + esc(g.name) + '</h1>' +
        (g.headline ? '<p class="lede">' + esc(g.headline) + '</p>' : '') + (g.certs && g.certs.length ? BADGE() : '') + '</div></div>' +
      '<p class="meta">' + [OPEN[g.open_to], g.location, g.hours].filter(Boolean).map(x => '<span class="tag">' + esc(x) + '</span>').join(' ') + '</p>' +
      (g.voice_url ? '<section><h2>' + T('Voice sample', 'عينة صوتية') + '</h2><p><a href="' + esc(g.voice_url) + '" target="_blank" rel="noopener nofollow">' + T('Listen', 'استمع') + ' →</a></p></section>' : '') +
      ((g.languages || []).length || (g.niches || []).length || (g.states || []).length ? '<section><h2>' + T('Experience', 'الخبرة') + '</h2><p>' + [(g.languages || []).join(', '), (g.niches || []).join(', '), (g.states || []).join(', ')].filter(Boolean).map(esc).join(' · ') + '</p></section>' : '') +
      (g.about ? '<section><h2>' + T('About', 'نبذة') + '</h2><p style="white-space:pre-line">' + esc(g.about) + '</p></section>' : '') +
      (g.certs && g.certs.length ? '<section><h2>' + T('Certificates', 'الشهادات') + '</h2><ul class="clist">' + g.certs.map(c =>
        '<li><b>' + esc(COURSE[c.course] || c.course) + '</b> · ' + T('valid until ', 'سارية حتى ') + date(c.valid_until) +
        ' · <a href="/cert/?c=' + encodeURIComponent(c.code) + '">' + T('Check certificate ', 'تحقق من الشهادة ') + esc(c.code) + '</a></li>').join('') + '</ul></section>' : '') +
      (g.samples && g.samples.length ? '<section><h2>' + T('Practice calls', 'مكالمات تدريبية') + '</h2><p class="fine">' + T('Calls with an AI seller, picked by the graduate. Scored on a 10-part, 50-point card when they chose to show scores.', 'مكالمات مع بائع افتراضي، اختارها الخريج. الدرجات من 50 تظهر فقط إذا اختار عرضها.') + '</p>' +
        g.samples.map(s => '<details class="sample"><summary>' + esc(s.title || T('Practice call', 'مكالمة تدريبية')) + ' <span class="fine">· ' + date(s.at) + (s.total != null ? ' · ' + esc(s.total) + '/50' : '') + '</span></summary><div class="lesson-body">' +
          (Array.isArray(s.marks) && s.marks.length ? '<div class="tw"><table><tbody>' + PARTS.map((p, i) => '<tr><th scope="row">' + esc(p) + '</th><td>' + esc(+s.marks[i] || 0) + '/5</td></tr>').join('') + '</tbody></table></div>' : '') +
          '<div class="transcript" dir="ltr" lang="en">' + (Array.isArray(s.transcript) ? s.transcript : []).map(l => '<p><b>' + (l.r === 'rep' ? esc(g.name.split(' ')[0]) : 'Seller') + ':</b> ' + esc(l.t) + '</p>').join('') + '</div></div></details>').join('') + '</section>' : '');
    $('pHire').hidden = false;
    $('pHireBtn').href = link('/talent/hire/?about=' + encodeURIComponent(g.slug));
  })();
})();
