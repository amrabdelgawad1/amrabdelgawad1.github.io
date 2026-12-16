// W1 item 94 (Dec 16 2026): a welcome video from Amr when someone finishes a course.
// A course counts as finished when its card says "Course finished" (r66-hub.js works that out).
// Amr pastes a video link per course in the portal (Learning > Content quality). Until then a short written note shows.
// Links open in a new tab because this page allows no embedded frames.
(function(){
  'use strict';
  const H = window.LearnHub; if (!H) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const finished = new Set();
  let videos = {};
  const prevLoad = H.load, prevCard = H.cardExtra, prevAfter = H.afterGridHtml;
  H.load = async function(){
    const a = typeof prevLoad === 'function' ? prevLoad.apply(this, arguments) : null;
    let b = null;
    if (H.db && !window.HUB_TEST) b = H.db.from('tracker_settings').select('value').eq('key', 'welcome_videos').maybeSingle().then(r => {
      try { const v = r && r.data && r.data.value; videos = (typeof v === 'string' ? JSON.parse(v) : v) || {}; } catch(e) { videos = {}; }
    }, () => {});
    await Promise.all([a, b]);
  };
  H.cardExtra = function(c, ok, p){
    const out = typeof prevCard === 'function' ? (prevCard(c, ok, p) || '') : '';
    if (ok && /r66-left is-done/.test(out)) finished.add(c.id); else finished.delete(c.id);
    return out;
  };
  const safeUrl = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? u : '';
  H.afterGridHtml = function(){
    const before = typeof prevAfter === 'function' ? (prevAfter() || '') : '';
    const list = (H.COURSES || []).filter(c => finished.has(c.id));
    if (!list.length) return before;
    const row = c => {
      const u = safeUrl(videos[c.id]);
      return `<li class="r66-rate"><span class="r66-rt"><b>${esc(c.title || c.name || c.id)}</b>${u
        ? `<small>Amr recorded a short message for you.</small></span><span class="r66-ra"><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">Watch the welcome video</a></span>`
        : `<small>You finished every module. Amr’s short welcome video for this course is on the way. In the meantime, ask Amr for your certificate if the course has one.</small></span>`}</li>`;
    };
    return `<section class="r66-ratings" aria-labelledby="w1WelcomeH"><span class="cp-kick">Well done</span>
      <h2 class="lh-h2" id="w1WelcomeH">${list.length === 1 ? 'You finished a course' : 'Courses you finished'}</h2>
      <ul class="r66-rlist">${list.map(row).join('')}</ul></section>` + before;
  };
})();
