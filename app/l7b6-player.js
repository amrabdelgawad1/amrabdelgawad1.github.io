// Lane 7 batch 6: floating mini player. When a lesson video is playing and you scroll past it, it shrinks into a
// corner of the same page (browser picture in picture stays off). It goes back when you scroll up to it.
// Loaded by /lesson-rate.js on every course player. No data is read or saved.
(function(){
  'use strict';
  if (window.L7Mini || !window.IntersectionObserver) return;
  window.L7Mini = true;
  const ar = () => document.documentElement.lang === 'ar';
  if (!document.querySelector('link[href^="/app/l7b6-player.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/app/l7b6-player.css?v=1'; document.head.appendChild(l); }
  let cur = null;
  function release(){
    if (!cur) return;
    cur.io.disconnect(); float(false); cur.x.remove(); cur = null;
  }
  function float(on){
    const c = cur; if (!c) return;
    if (on === c.wrap.classList.contains('l7-mini')) return;
    // keep the room the video took, so the page does not jump
    c.box.style.minHeight = on ? c.box.offsetHeight + 'px' : '';
    c.wrap.classList.toggle('l7-mini', on);
    c.x.hidden = !on;
  }
  function watch(video){
    const wrap = video.closest('.vwrap'), box = wrap && wrap.parentElement;
    if (!box) return;
    if (cur && cur.wrap === wrap) return;
    release();
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'l7-mini-x'; x.textContent = '×'; x.hidden = true;
    x.setAttribute('aria-label', ar() ? 'أغلق المشغّل المصغّر' : 'Close mini player');
    wrap.appendChild(x);
    const c = cur = { wrap, box, video, x, off:false, seen:true };
    x.addEventListener('click', e => { e.stopPropagation(); c.off = true; video.pause(); float(false); });
    c.io = new IntersectionObserver(es => {
      if (cur !== c) return;
      if (!wrap.isConnected) return release();
      c.seen = es[es.length - 1].intersectionRatio > 0.25;
      if (c.seen) { c.off = false; float(false); }
      else if (!c.off && !video.paused && !video.ended && !wrap.classList.contains('vfill') && !document.fullscreenElement) float(true);
    }, { threshold:[0, 0.25, 0.5] });
    c.io.observe(box);
  }
  // media events do not bubble, so listen on the way down
  document.addEventListener('play', e => {
    const v = e.target;
    if (!v || v.id !== 'lv') return;
    watch(v);
    if (cur && cur.video === v) { cur.off = false; if (!cur.seen) float(true); }
  }, true);
  addEventListener('hashchange', release);
})();
