// Learning Hub: a "Spiral view" of the course covers. Drag to turn it, or use the arrows. It is an extra view of the same
// cards (the grid stays and is one tap away); a locked course shows its lock and does not open.
(function(){
  'use strict';
  try { if (localStorage.getItem('portalLook') === 'classic') return; } catch (e) {}
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KEY = 'hubSpiral', main = null, timer = 0, ang = 0, raf = 0, drag = null, moved = false;
  function isOn(){ try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function setOn(v){ try { sessionStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} }

  function ring(w){
    var n = w.querySelectorAll('.l2-sp').length || 1, iw = w.clientWidth < 520 ? 210 : 290, R = Math.round((iw / 2) / Math.tan(Math.PI / n)) + 24;
    w.style.setProperty('--iw', iw + 'px'); w.style.setProperty('--ih', Math.round(iw * 9 / 16) + 'px');
    w.style.setProperty('--R', R + 'px'); w.style.setProperty('--n', n);
  }
  function paint(w){ w.querySelector('.l2-spc').style.transform = 'translateZ(calc(var(--R) * -1)) rotateY(' + ang.toFixed(2) + 'deg)'; }

  function build(grid){
    var w = document.createElement('div'); w.className = 'l2-spw'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Courses, spiral view');
    var items = [].slice.call(grid.querySelectorAll('.lh-course')), n = items.length, html = '';
    items.forEach(function(c, i){
      var art = c.querySelector('.lh-cv'); if (!art) return;
      var title = (c.querySelector('.lh-cv-title') || {}).textContent || '', locked = c.classList.contains('is-locked'), href = c.getAttribute('href') || '';
      html += '<div class="l2-sp" style="--i:' + i + '"' + (locked ? ' aria-disabled="true"' : '') + ' data-href="' + href + '"><div class="l2-spi">' + art.outerHTML + '</div></div>';
    });
    w.innerHTML = '<div class="l2-sps"><div class="l2-spc">' + html + '</div></div>' +
      '<div class="l2-spb"><button type="button" class="btn" data-sp="-1" aria-label="Previous course">&larr;</button><button type="button" class="btn" data-sp="1" aria-label="Next course">&rarr;</button></div>';
    ring(w); ang = 0; paint(w);
    var step = 360 / Math.max(n, 1);
    w.addEventListener('click', function(e){
      var b = e.target.closest('[data-sp]'); if (b) { ang -= (+b.dataset.sp) * step; w.querySelector('.l2-spc').style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)'; paint(w); return; }
      var s = e.target.closest('.l2-sp'); if (s && !moved && s.dataset.href && !s.hasAttribute('aria-disabled')) location.href = s.dataset.href;
    });
    var stage = w.querySelector('.l2-sps');
    stage.addEventListener('pointerdown', function(e){ drag = { x: e.clientX, a: ang }; moved = false; w.querySelector('.l2-spc').style.transition = 'none'; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', function(e){ if (!drag) return; var dx = e.clientX - drag.x; if (Math.abs(dx) > 4) moved = true; ang = drag.a + dx * .35; paint(w); });
    stage.addEventListener('pointerup', function(){ drag = null; setTimeout(function(){ moved = false; }, 0); });
    window.addEventListener('resize', function(){ ring(w); paint(w); });
    // gentle drift while nobody is touching it, unless the device asks for calm
    if (!calm) (function tick(){ if (!document.contains(w)) return; if (!drag && !w.matches(':hover')) { ang += .06; paint(w); w.querySelector('.l2-spc').style.transition = 'none'; } raf = requestAnimationFrame(tick); })();
    return w;
  }

  function sync(){
    var grid = main && main.querySelector('.lh-grid'); if (!grid) return;
    var tg = main.querySelector('.l2-spt');
    if (!tg) {
      tg = document.createElement('div'); tg.className = 'l2-spt';
      tg.innerHTML = '<span class="cp-kick">View</span><button type="button" class="l2-vb" data-v="grid">Grid</button><button type="button" class="l2-vb" data-v="spiral">Spiral</button>';
      grid.insertAdjacentElement('beforebegin', tg);
      tg.addEventListener('click', function(e){ var b = e.target.closest('[data-v]'); if (!b) return; setOn(b.dataset.v === 'spiral'); sync(); });
    }
    var on = isOn(), sp = main.querySelector('.l2-spw');
    tg.querySelectorAll('.l2-vb').forEach(function(b){ var a = (b.dataset.v === 'spiral') === on; b.classList.toggle('on', a); b.setAttribute('aria-pressed', a); });
    grid.style.display = on ? 'none' : '';
    if (on && !sp) grid.insertAdjacentElement('afterend', build(grid));
    if (!on && sp) sp.remove();
  }
  function later(){ clearTimeout(timer); timer = setTimeout(sync, 120); }
  function start(){ main = document.getElementById('lhMain'); if (!main) return; new MutationObserver(later).observe(main, { childList: true, subtree: false }); sync(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
