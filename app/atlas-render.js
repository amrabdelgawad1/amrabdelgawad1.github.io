// Atlas "Video render status" (checklist 571): what the PC is narrating and rendering, read from the database.
// voice_worker (heartbeat, and video_status once the PC app sends it), course_video_builds, voice_jobs. Changes nothing.
(function(){
  'use strict';
  const X = window.AtlasX; if (!X || !X.addView) return;
  const V = { data:null, err:'', busy:false };
  const T = (C, s) => C.esc(C.tr(s));
  const when = (C, d) => C.fmtDay(d) + ' ' + C.fmtTime(d);
  const pct = p => Math.round(Math.max(0, Math.min(1, +p || 0)) * 100) + '%';
  const STATE = { queued:'Waiting', building:'Rendering', staged:'Ready for your OK', failed:'Failed', live:'Live', cancelled:'Cancelled' };

  async function read(C){
    const db = C.db(), count = s => db.from('voice_jobs').select('id', { count:'exact', head:true }).eq('status', s).eq('target->>mode', 'lesson');
    const wkCols = 'name,last_seen,busy_job';
    let wk = await C.safe(db.from('voice_worker').select(wkCols + ',video_status').eq('id', 'main').maybeSingle());
    if (wk.error) wk = await C.safe(db.from('voice_worker').select(wkCols).eq('id', 'main').maybeSingle());
    const [builds, waiting, running] = await Promise.all([
      C.safe(db.from('course_video_builds').select('lesson,module_id,status,progress,message,updated_at').in('status', ['queued', 'building', 'staged', 'failed']).order('updated_at', { ascending:false }).limit(500)),
      C.safe(count('queued')), C.safe(count('running'))]);
    if (wk.error || builds.error || waiting.error) throw new Error('read');
    return { wk:wk.data, builds:builds.data || [], waiting:waiting.count || 0, running:running.count || 0 };
  }

  function html(C, d){
    const wk = d.wk, on = !!(wk && Date.now() - new Date(wk.last_seen) < 120000), vs = wk && wk.video_status;
    const n = s => d.builds.filter(b => b.status === s).length;
    const line = (a, b) => '<p class="am-hint"><b>' + a + '</b> ' + b + '</p>';
    const rows = ['building', 'staged', 'failed', 'queued'].flatMap(s => d.builds.filter(b => b.status === s)).slice(0, 12);
    return '<section class="as-grp"><h3>' + T(C, 'Video render status') + '</h3>' +
      line(T(C, 'Your PC:'), !wk ? T(C, 'never connected') : on ? T(C, 'online') : T(C, 'offline, last seen') + ' ' + C.esc(when(C, wk.last_seen))) +
      line(T(C, 'Narration:'), C.esc(C.tr('{} being made, {} waiting').replace('{}', d.running).replace('{}', d.waiting))) +
      line(T(C, 'Videos you asked for:'), C.esc(C.tr('{} rendering, {} waiting, {} ready for your OK, {} failed').replace('{}', n('building')).replace('{}', n('queued')).replace('{}', n('staged')).replace('{}', n('failed')))) +
      (vs && vs.at ? line(T(C, 'Video batch on the PC:'), C.esc((vs.lesson ? C.tr('lesson') + ' ' + vs.lesson + ', ' : '') + C.tr(vs.state === 'rendering' ? 'rendering' : 'waiting for work') + ' · ' + C.tr('{} done, {} failed').replace('{}', +vs.done || 0).replace('{}', +vs.failed || 0) + ' · ' + when(C, vs.at)))
        : line(T(C, 'Video batch on the PC:'), T(C, 'not reported yet. It needs the updated PC app.'))) +
      (rows.length ? '<ul>' + rows.map(b => '<li><b>' + C.esc(b.lesson) + '</b> ' + T(C, STATE[b.status] || b.status) + (b.status === 'building' ? ' ' + pct(b.progress) : '') +
        (b.message && b.status !== 'queued' ? ' · <span dir="auto">' + C.esc(b.message) + '</span>' : '') + '</li>').join('') + '</ul>' : '') +
      '<div class="sm9-row"><button type="button" class="as-pill" data-render="again">' + T(C, 'Check again') + '</button><a class="as-link" href="#voice/projects">' + T(C, 'Open Voice Studio') + '</a></div></section>';
  }

  function draw(panel, C){
    if (V.data) panel.innerHTML = html(C, V.data);
    else panel.innerHTML = '<p class="as-none">' + T(C, V.err ? 'Couldn’t read the status. Check your connection and try again.' : 'Loading…') + '</p>' +
      (V.err ? '<button type="button" class="as-pill" data-render="again">' + T(C, 'Check again') + '</button>' : '');
    panel.querySelectorAll('[data-render]').forEach(b => b.addEventListener('click', () => load(panel, C)));
    if (!V.data && !V.err) load(panel, C);
  }
  function load(panel, C){
    if (V.busy) return;
    V.busy = true; V.data = null; V.err = ''; draw(panel, C);
    read(C).then(d => { V.data = d; }, () => { V.err = 'read'; }).finally(() => { V.busy = false; if (C.S.view === 'x-render') draw(panel, C); });
  }
  X.addView('x-render', { title:'Video render status', draw });
  X.addCommand({ lab:'Video render status from your PC', group:'Go', run:() => { const C = X.ctx(); if (C) { V.data = null; V.err = ''; C.setView('x-render'); } } });
  // typing it in the chat opens the same view, without using AI units
  X.hook('intercept', (text, hasFiles, C) => {
    if (hasFiles || !/^\s*(\/render|(video )?render(ing)? status\??)\s*$/i.test(text)) return false;
    V.data = null; V.err = ''; C.setView('x-render'); return true;
  });
})();
