// Course home: an "Exploded view" of the modules. Each module is a layer in a tilted stack; the slider pulls the layers apart.
// It is an extra view of the same module cards (the list stays one tap away). A locked module shows dim and does not open.
(function(){
  'use strict';
  try { if (localStorage.getItem('portalLook') === 'classic') return; } catch (e) {}
  var KEY = 'courseExplode';
  function isOn(){ try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function setOn(v){ try { sessionStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); }

  function cards(){
    return [].slice.call(document.querySelectorAll('#cpMain .cp-mcard')).map(function(c, i){
      var bar = c.querySelector('.pbar i'), pct = bar ? parseInt(bar.style.width, 10) || 0 : 0;
      return { href: c.getAttribute('href') || '', title: (c.querySelector('h3') || {}).textContent || '', locked: c.classList.contains('locked') || c.classList.contains('soon') || !c.getAttribute('href'), pct: pct, n: i + 1 };
    });
  }

  function build(list){
    var n = list.length, gapMax = Math.max(14, Math.min(48, Math.floor(620 / n))), gap0 = Math.round(gapMax * .45);
    var w = document.createElement('section'); w.className = 'l2-ex'; w.setAttribute('aria-label', 'Modules, exploded view');
    var papers = list.map(function(m, i){
      return '<' + (m.locked ? 'div' : 'a href="' + esc(m.href) + '"') + ' class="l2-pp' + (m.locked ? ' lk' : '') + (m.pct >= 100 ? ' dn' : '') + '" style="--k:' + i + '"><b>' + String(m.n).padStart(2, '0') + '</b><span>' + esc(m.title) + '</span>' +
        (m.locked ? '' : '<i style="width:' + m.pct + '%"></i>') + '</' + (m.locked ? 'div' : 'a') + '>';
    }).join('');
    w.innerHTML = '<div class="l2-exs"><div class="l2-stack" style="--g:' + gap0 + 'px">' + papers + '</div></div>' +
      '<div class="l2-exc"><label for="l2Gap">Pull the layers apart</label><input id="l2Gap" type="range" min="2" max="' + gapMax + '" value="' + gap0 + '"></div>';
    w.querySelector('#l2Gap').addEventListener('input', function(e){ w.querySelector('.l2-stack').style.setProperty('--g', e.target.value + 'px'); });
    return w;
  }

  function sync(){
    var main = document.getElementById('cpMain'); if (!main) return;
    var first = main.querySelector('.cp-stagehead'), tg = main.querySelector('.l2-ext'), ex = main.querySelector('.l2-ex');
    if (!first) { return; }
    if (!tg) {
      tg = document.createElement('div'); tg.className = 'l2-ext';
      tg.innerHTML = '<button type="button" class="l2-vb" data-v="list">List</button><button type="button" class="l2-vb" data-v="ex">Exploded view</button>';
      first.insertAdjacentElement('beforebegin', tg);
      tg.addEventListener('click', function(e){ var b = e.target.closest('[data-v]'); if (!b) return; setOn(b.dataset.v === 'ex'); sync(); });
    }
    var on = isOn();
    tg.querySelectorAll('.l2-vb').forEach(function(b){ var a = (b.dataset.v === 'ex') === on; b.classList.toggle('on', a); b.setAttribute('aria-pressed', a); });
    main.querySelectorAll('.cp-stagehead, .cp-grid').forEach(function(e){ e.style.display = on ? 'none' : ''; });
    if (on && !ex) tg.insertAdjacentElement('afterend', build(cards()));
    if (!on && ex) ex.remove();
  }
  setInterval(sync, 800); window.addEventListener('hashchange', function(){ setTimeout(sync, 100); });
})();
