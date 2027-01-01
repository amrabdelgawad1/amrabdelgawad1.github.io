// New look, motion layer. Runs only with the new look on, and never when the device asks for reduced motion.
// 1) cards tilt under the pointer  2) "Mark paid" buttons get the liquid hover  3) the Home hero gets a dot portrait
// that moves away from the pointer. It reads the page only; it does not change any data or any other script.
(function(){
  'use strict';
  var root = document.documentElement;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) return;
  var NS = 'http://www.w3.org/2000/svg';

  function on(){ return root.classList.contains('look2'); }

  // one shared "goo" filter for the liquid buttons
  function ensureFilter(){
    if (document.getElementById('l2goo')) return;
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true'); s.style.position = 'absolute';
    s.innerHTML = '<defs><filter id="l2goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/>' +
      '<feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="g"/>' +
      '<feComposite in="SourceGraphic" in2="g" operator="atop"/></filter></defs>';
    document.body.appendChild(s);
  }

  function venom(b){
    if (b.classList.contains('l2-venom')) return;
    b.classList.add('l2-venom');
    var w = document.createElement('span');
    w.className = 'l2-goo'; w.setAttribute('aria-hidden', 'true');
    w.innerHTML = '<i class="base"></i><i></i><i></i><i></i><i></i>';
    b.insertBefore(w, b.firstChild);
  }

  // dot portrait inside the Home hero
  function portrait(hero){
    if (hero.querySelector('canvas.l2-pc')) return;
    var cv = document.createElement('canvas');
    cv.className = 'l2-pc'; cv.setAttribute('aria-hidden', 'true');
    hero.appendChild(cv);
    var cx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, P = [], m = { x: -999, y: -999 }, alive = true;
    function build(){
      W = cv.clientWidth; H = cv.clientHeight; if (!W || !H) return;
      cv.width = W * dpr; cv.height = H * dpr;
      var o = document.createElement('canvas'); o.width = W; o.height = H;
      var g = o.getContext('2d'), s = Math.min(W, H) * .36, ox = W * .5, oy = H * .5;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ox, oy - s * .45, s * .38, 0, 7); g.fill();
      g.beginPath(); g.moveTo(ox - s * .95, oy + s * 1.05);
      g.bezierCurveTo(ox - s * .95, oy + s * .3, ox - s * .5, oy + s * .12, ox, oy + s * .12);
      g.bezierCurveTo(ox + s * .5, oy + s * .12, ox + s * .95, oy + s * .3, ox + s * .95, oy + s * 1.05); g.fill();
      var d = g.getImageData(0, 0, W, H).data, st = Math.max(7, Math.round(W / 70));
      P = [];
      for (var y = 0; y < H; y += st) for (var x = 0; x < W; x += st)
        if (d[(y * W + x) * 4 + 3] > 128) P.push({ hx: x, hy: y, x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, r: 1.2 + Math.random() * 1.4, o: Math.random() < .18 });
    }
    hero.addEventListener('pointermove', function(e){ var r = cv.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; });
    hero.addEventListener('pointerleave', function(){ m.x = m.y = -999; });
    build(); window.addEventListener('resize', build);
    // draw only while the hero is actually on screen: it used to redraw (and measure the page) every frame even when hidden
    var seen = true, cs = null, frames = 0;
    if (window.IntersectionObserver) new IntersectionObserver(function(l){ seen = l[l.length - 1].isIntersecting; }).observe(hero);
    (function tick(){
      if (!alive || !document.contains(cv)) { window.removeEventListener('resize', build); return; }
      if (!seen) { requestAnimationFrame(tick); return; }
      var fits = hero.clientWidth >= 1000;   // on a narrow hero the dots would sit on the title, so they stay off
      cv.style.display = fits ? 'block' : 'none';
      if (fits && !W) build();
      if (fits && W && !document.hidden) {
        cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
        if (!cs || ++frames % 60 === 0) cs = getComputedStyle(root);
        var ink = cs.getPropertyValue('--p-on-dark').trim() || '#f4f0e8', acc = cs.getPropertyValue('--p-accent').trim() || '#e0561f';
        for (var i = 0; i < P.length; i++) {
          var p = P[i], dx = p.x - m.x, dy = p.y - m.y, d2 = dx * dx + dy * dy;
          if (d2 < 14000) { var f = (14000 - d2) / 14000 * 5, l = Math.sqrt(d2) || 1; p.vx += dx / l * f; p.vy += dy / l * f; }
          p.vx += (p.hx - p.x) * .035; p.vy += (p.hy - p.y) * .035; p.vx *= .86; p.vy *= .86; p.x += p.vx; p.y += p.vy;
          cx.fillStyle = p.o ? acc : ink; cx.globalAlpha = p.o ? .7 : .3; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill();
        }
      }
      requestAnimationFrame(tick);
    })();
  }

  function scan(){
    if (!on()) return;
    ensureFilter();
    document.querySelectorAll('[data-r19pay], .p-hero-act .p-btn').forEach(venom);
    var route = (location.hash || '').replace(/^#\/?/, '').split(/[/?]/)[0];
    if (route === 'home' || route === 'portal') {
      var hero = document.querySelector('#pViewBody .p-hero');
      if (hero) { hero.classList.add('l2-hero'); portrait(hero); }
    }
  }

  // tilt: one delegated listener, nothing attached per card
  var TILT = '.p-acard, .p-cont, .px-tile';
  var tilted = null;
  document.addEventListener('pointermove', function(e){
    if (!on() || e.pointerType === 'touch') return;
    var el = e.target.closest && e.target.closest(TILT);
    if (tilted && tilted !== el) { tilted.style.transform = ''; tilted = null; }
    if (!el) return;
    var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    el.style.transform = 'perspective(700px) rotateY(' + (x * 7).toFixed(2) + 'deg) rotateX(' + (-y * 7).toFixed(2) + 'deg)';
    tilted = el;
  }, { passive: true });
  document.addEventListener('pointerleave', function(){ if (tilted) { tilted.style.transform = ''; tilted = null; } }, true);

  var timer = 0;
  function later(){ clearTimeout(timer); timer = setTimeout(scan, 120); }
  function start(){
    var host = document.getElementById('pView') || document.body;
    new MutationObserver(later).observe(host, { childList: true, subtree: true });
    window.addEventListener('hashchange', later);
    scan();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
