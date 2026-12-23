// Lane 7 batch 9: Lesson preview (#lessonpreview), Amr only. A real course page in a phone sized frame or a desktop
// sized one, side by side with a lesson picker. You see it signed in as yourself, so locks a learner has do not show.
// Needs l8b3-study.js (window.L8K) and lt1-tools.js loaded first.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { esc, card, f, opt, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const COURSES = () => (window.LT1 && window.LT1.COURSES) || {};
  const SIZES = { phone:[375, 700], desktop:[1280, 800] };
  const S = { course:'', lesson:'', size:'phone' };

  V.lessonpreview = { title:'Lesson preview', sec:'owner', async open(el){
    const body = page(el, 'Learning', 'Lesson preview', 'See a lesson the way it looks on a phone and on a computer. You are signed in as yourself, so learner locks do not show.');
    const player = id => COURSES()[id] && COURSES()[id].player;
    let list = [];
    async function show(){
      const ids = Object.keys(COURSES());
      if (!ids.includes(S.course)) S.course = ids.find(player) || ids[0];
      const want = S.course;
      list = [];
      // lesson by lesson links work in the module players; other courses open on their first page
      if (player(want)) { const C = await K.content(want).catch(() => null); if (C && C.modules && !Array.isArray(C.modules)) list = K.lessons(C); }
      if (!body.isConnected || want !== S.course) return;
      if (!list.some(l => l.key === S.lesson)) S.lesson = list.length ? list[0].key : '';
      const l = list.find(x => x.key === S.lesson), src = COURSES()[want].href + (l ? '#/' + l.mid + '/' + (l.i + 1) : '');
      body.innerHTML = '<div class="px-form">' + f('Course', '<select data-course>' + ids.map(id => opt(id, COURSES()[id].name || id, id === want)).join('') + '</select>') +
        (list.length ? f('Lesson', '<select data-lesson>' + list.map(x => opt(x.key, x.label + ' ' + x.title, x.key === S.lesson)).join('') + '</select>') : '') +
        f('Screen', '<select data-size>' + opt('phone', 'Phone', S.size === 'phone') + opt('desktop', 'Computer', S.size === 'desktop') + '</select>') + '</div>' +
        card('Preview', '<a href="' + esc(src) + '" target="_blank" rel="noopener">Open full page</a>', '<div class="l7-view" data-view><iframe title="Lesson preview" src="' + esc(src) + '"></iframe></div>');
      fit();
    }
    // draw the frame at its real size, then shrink it to fit the card
    function fit(){
      const box = body.querySelector('[data-view]'); if (!box) return;
      const frame = box.firstElementChild, [w, h] = SIZES[S.size], k = Math.min(1, (box.parentElement.clientWidth - 2) / w || 1);
      frame.style.width = w + 'px'; frame.style.height = h + 'px'; frame.style.transform = 'scale(' + k + ')';
      box.style.width = Math.floor(w * k) + 'px'; box.style.height = Math.floor(h * k) + 'px';
    }
    body.onchange = e => {
      if (e.target.matches('[data-course]')) { S.course = e.target.value; S.lesson = ''; show(); }
      else if (e.target.matches('[data-lesson]')) { S.lesson = e.target.value; show(); }
      else if (e.target.matches('[data-size]')) { S.size = e.target.value; fit(); }
    };
    const onResize = () => { if (!body.isConnected) return removeEventListener('resize', onResize); fit(); };
    addEventListener('resize', onResize);
    body.innerHTML = '<p class="p-loading">Loading…</p>';
    await show();
  } };
})();
