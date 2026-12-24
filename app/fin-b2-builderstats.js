// Batch 2: per-lesson numbers inside the course builder (people, difficulty, questions). Owner only, counts only.
// Load after r31-course.js, r55-builder.js and r69-schedule.js (it chains CourseBuilder.hooks.afterDraw).
(function(){
  'use strict';
  const PX = window.PX, CB = window.CourseBuilder; if (!PX || !CB || !CB.hooks || !CB.api) return;
  const { T, esc, safe, isOwner, card, table, tr } = PX;
  const cache = {};
  async function stats(course){
    const hit = cache[course];
    if (hit && Date.now() - hit.at < 60e3) return hit.p;
    const p = safe(course === 'mkt' ? T().db.rpc('l7_lesson_stats', { p_course:'mkt', p_key:'mkt' }) : T().db.rpc('fin_builder_stats', { p_course:course }));
    cache[course] = { at:Date.now(), p };
    return p;
  }
  const level = x => x.ratings ? Number(x.level).toFixed(1) + ' of 3 (' + x.ratings + ')' : '';
  async function place(ctx, body){
    if (!isOwner() || !ctx.work) return;
    const box = document.createElement('div'); box.id = 'b2Stats'; body.appendChild(box);
    const r = await stats(ctx.course);
    if (!box.isConnected) return;
    if (r.error) { delete cache[ctx.course]; return; }   // the numbers are extra: the builder works without them
    const by = (r.data || {}).lessons || {};
    const C = CB.api.C[ctx.course];
    const list = C.outline(ctx.work).filter(x => !ctx.lesson || String(x.key) === String(ctx.lesson));
    const rows = list.map(x => { const n = by[ctx.module + '/' + x.key] || {};
      return tr([esc(x.title), esc(n.people || 0), esc(level(n)), esc(n.questions || 0), esc(n.waiting || 0)]); });
    if (rows.length) box.innerHTML = card(ctx.lesson ? 'This lesson’s numbers' : 'Numbers by lesson', '', '<div style="overflow-wrap:anywhere">' + table(['Lesson', 'People', 'Difficulty', 'Questions', 'Waiting for you'], rows) + '</div>');
  }
  const prev = CB.hooks.afterDraw;
  CB.hooks.afterDraw = (ctx, body) => {
    if (prev) try { prev(ctx, body); } catch(e) { console.warn('builder hook', e); }
    place(ctx, body).catch(e => console.warn(e));
  };
})();
