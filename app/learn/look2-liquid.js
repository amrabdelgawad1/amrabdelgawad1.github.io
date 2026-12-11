// Learning Hub: a course cover ripples like liquid while the pointer is on it. Hover only; it leaves the cover as it was afterwards.
(function(){
  'use strict';
  try { if (localStorage.getItem('portalLook') === 'classic') return; } catch (e) {}
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var NS = 'http://www.w3.org/2000/svg', state = new WeakMap(), n = 0;
  var host = document.createElementNS(NS, 'svg');
  host.setAttribute('width', '0'); host.setAttribute('height', '0'); host.setAttribute('aria-hidden', 'true'); host.style.position = 'absolute';
  if (document.body) document.body.appendChild(host); else document.addEventListener('DOMContentLoaded', function(){ document.body.appendChild(host); });
  function get(el){
    var s = state.get(el); if (s) return s;
    var id = 'lhliq' + (n++);
    var f = document.createElementNS(NS, 'filter'); f.setAttribute('id', id); f.setAttribute('x', '-5%'); f.setAttribute('y', '-5%'); f.setAttribute('width', '110%'); f.setAttribute('height', '110%');
    var tb = document.createElementNS(NS, 'feTurbulence'); tb.setAttribute('type', 'fractalNoise'); tb.setAttribute('baseFrequency', '0.008 0.014'); tb.setAttribute('numOctaves', '2'); tb.setAttribute('seed', String(2 + n));
    var dm = document.createElementNS(NS, 'feDisplacementMap'); dm.setAttribute('in', 'SourceGraphic'); dm.setAttribute('scale', '0'); dm.setAttribute('xChannelSelector', 'R'); dm.setAttribute('yChannelSelector', 'G');
    f.appendChild(tb); f.appendChild(dm); host.appendChild(f);
    s = { id: id, tb: tb, dm: dm, cur: 0, tg: 0, t: 0, run: false }; state.set(el, s); return s;
  }
  function loop(el, s){
    s.cur += (s.tg - s.cur) * .12; s.t += .012;
    s.dm.setAttribute('scale', s.cur.toFixed(1));
    s.tb.setAttribute('baseFrequency', (.008 + Math.sin(s.t) * .003).toFixed(4) + ' ' + (.014 + Math.cos(s.t) * .004).toFixed(4));
    if (s.tg > 0 || s.cur > .4) requestAnimationFrame(function(){ loop(el, s); });
    else { s.run = false; el.style.filter = ''; }
  }
  function go(el, to){
    var s = get(el); s.tg = to;
    if (to > 0) el.style.filter = 'url(#' + s.id + ')';
    if (!s.run) { s.run = true; loop(el, s); }
  }
  document.addEventListener('pointerover', function(e){
    var el = e.target.closest && e.target.closest('.lh-cv'); if (!el || el.contains(e.relatedTarget)) return; go(el, 55);
  });
  document.addEventListener('pointerout', function(e){
    var el = e.target.closest && e.target.closest('.lh-cv'); if (!el || el.contains(e.relatedTarget)) return; go(el, 0);
  });
})();
