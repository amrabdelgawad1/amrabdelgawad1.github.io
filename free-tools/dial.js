(function(){
  const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
  const f = document.getElementById('dp'), v = id => Number(document.getElementById(id).value) || 0, out = document.getElementById('out');
  function calc(){
    const g = v('goal'), c = v('contact') / 100, b = v('book') / 100, d = v('days'), r = v('rate');
    if (!(g && c && b && d && r)) { out.textContent = T('Fill in every box.', 'املا كل الخانات.'); return; }
    const talks = g / b, dials = talks / c, day = Math.ceil(dials / d);
    out.innerHTML = '<p>' + T('Dials per day', 'عدد المكالمات في اليوم') + '</p><p class="tl-big">' + day.toLocaleString('en-US') + '</p><p>' + T('About ' + (day / r).toFixed(1) + ' hours of dialing a day, ' + Math.ceil(talks / d) + ' owner conversations a day.', 'حوالي ' + (day / r).toFixed(1) + ' ساعة اتصال في اليوم، و' + Math.ceil(talks / d) + ' محادثة مع ملاك في اليوم.') + '</p>';
  }
  f.addEventListener('submit', e => e.preventDefault());
  f.addEventListener('input', () => { calc(); clearTimeout(window.__t); window.__t = setTimeout(() => window.toolResult && window.toolResult('dial-planner'), 1500); });
  calc();
})();
