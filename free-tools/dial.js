(function(){
  const f = document.getElementById('dp'), v = id => Number(document.getElementById(id).value) || 0, out = document.getElementById('out');
  function calc(){
    const g = v('goal'), c = v('contact') / 100, b = v('book') / 100, d = v('days'), r = v('rate');
    if (!(g && c && b && d && r)) { out.textContent = 'Fill in every box.'; return; }
    const talks = g / b, dials = talks / c, day = Math.ceil(dials / d);
    out.innerHTML = '<p>Dials per day</p><p class="tl-big">' + day.toLocaleString('en-US') + '</p><p>About ' + (day / r).toFixed(1) + ' hours of dialing a day, ' + Math.ceil(talks / d) + ' owner conversations a day.</p>';
  }
  f.addEventListener('submit', e => e.preventDefault());
  f.addEventListener('input', () => { calc(); clearTimeout(window.__t); window.__t = setTimeout(() => window.toolResult && window.toolResult('dial-planner'), 1500); });
  calc();
})();
