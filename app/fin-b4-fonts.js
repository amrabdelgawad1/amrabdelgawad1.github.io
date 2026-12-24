// Owner only, #coursefonts: one place to set each course's heading and body font (read by /course-fonts.js).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, safe, esc, card, failed, opt } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const HEAD = ['Inter', 'Bricolage Grotesque', 'DM Serif Display', 'Instrument Serif', 'Big Shoulders Display', 'Barlow', 'Barlow Condensed', 'Bodoni Moda'];
  const BODY = ['Inter', 'Barlow', 'Bricolage Grotesque'];
  const BASE = [['re', 'Acquisitions Playbook'], ['mkt', 'Marketing'], ['psy', 'Psychology and coaching'], ['dsp', 'Dispositions'], ['hts', 'High-Ticket Sales']];

  V.coursefonts = { title:'Course fonts', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Courses', 'Course fonts', 'Pick the heading and body font for each course. “Course look” keeps the font the course was designed with. Arabic text and the reader’s easy-read font are not changed.');
    const r = await safe(db().from('course_fonts').select('course,heading,body'));
    if (!ok()) return;
    if (r.error) { body.innerHTML = failed(r.error); return; }
    const have = {}; (r.data || []).forEach(x => { have[x.course] = x; });
    const courses = BASE.concat((window.ALL_EXTRA_COURSES || []).filter(c => !BASE.some(b => b[0] === c.key)).map(c => [c.key, c.title]));
    const pick = (list, cur, label) => '<label style="display:grid;gap:4px;flex:1;min-width:140px"><span>' + label + '</span><select data-k="' + (label === 'Heading font' ? 'heading' : 'body') + '">' + opt('', 'Course look', !cur) + list.map(n => opt(n, n, n === cur)).join('') + '</select></label>';
    body.innerHTML = card('Courses', '', courses.map(([k, name]) => { const c = have[k] || {};
      return '<div class="p-row" data-course="' + esc(k) + '" style="flex-wrap:wrap;gap:8px;align-items:end"><b style="flex:1 1 100%" translate="no">' + esc(name) + '</b>' + pick(HEAD, c.heading, 'Heading font') + pick(BODY, c.body, 'Body font') + '<span role="status" data-st></span></div>'; }).join(''));
    body.addEventListener('change', async ev => {
      const row = ev.target.closest('[data-course]'); if (!row) return;
      const course = row.dataset.course, heading = row.querySelector('[data-k="heading"]').value || null, bf = row.querySelector('[data-k="body"]').value || null;
      const st = row.querySelector('[data-st]');
      const x = await safe(!heading && !bf ? db().from('course_fonts').delete().eq('course', course)
        : db().from('course_fonts').upsert({ course, heading, body:bf, updated_at:new Date().toISOString() }, { onConflict:'course' }));
      st.textContent = x.error ? 'Couldn’t save it.' : 'Saved.';
    });
  }};
})();
