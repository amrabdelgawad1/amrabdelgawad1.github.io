(function(){
  const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
  const f = document.getElementById('quiz'), out = document.getElementById('out');
  f.addEventListener('submit', e => {
    e.preventDefault();
    const s = [...f.querySelectorAll('input:checked')].reduce((a, i) => a + Number(i.value), 0);
    const r = s >= 17 ? [T('Ready to practise on real calls', 'جاهز تتمرن على مكالمات حقيقية'), T('You have the habits. Work on offers and negotiation.', 'عندك العادات الصح. اشتغل على العروض والتفاوض.'), '/courses/c/?id=course', T('See the Acquisitions Playbook', 'شوف كورس الاستحواذ')]
      : s >= 11 ? [T('Close, with gaps to fill', 'قربت، بس فيه حاجات ناقصة'), T('Learn follow-up and qualifying until they feel automatic.', 'اتعلم المتابعة وفرز العملاء لحد ما يبقوا تلقائيين.'), '/courses/c/?id=lead', T('See the Lead Management Playbook', 'شوف كورس إدارة العملاء المحتملين')]
      : [T('Start with the phone', 'ابدأ بالتليفون'), T('Calling comes first. The rest gets easier once you are comfortable talking to owners.', 'المكالمات الأول. الباقي بيبقى أسهل لما تتعود تكلم الملاك.'), '/courses/c/?id=cold', T('See the Cold Calling Playbook', 'شوف كورس المكالمات الباردة')];
    out.hidden = false;
    out.innerHTML = '<p class="tl-big">' + s + ' / 20</p><h2>' + r[0] + '</h2><p>' + r[1] + '</p><p><a class="btn btn-primary" href="' + r[2] + '">' + r[3] + '</a></p><p class="tl-count">' + T('This quiz is a rough guide, not a hiring decision.', 'الاختبار ده دليل تقريبي، مش قرار توظيف.') + '</p>';
    out.scrollIntoView({ behavior:'smooth', block:'nearest' });
    window.toolResult && window.toolResult('ready-quiz');
  });
})();
