(function(){
  const $ = id => document.getElementById(id), n = id => Number(String($(id).value).replace(/[^0-9.]/g, '')) || 0;
  const money = v => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');
  $('mao').addEventListener('submit', e => e.preventDefault());
  $('mao').addEventListener('input', () => {
    const arv = n('arv'), pct = n('pct');
    if (!arv || !pct) { $('out').textContent = 'Enter the after repair value to start.'; return; }
    const m = arv * pct / 100 - n('rep') - n('fee');
    $('out').innerHTML = m > 0 ? '<p>Most you can offer</p><p class="tl-big">' + money(m) + '</p><p>' + money(arv) + ' × ' + pct + '% − ' + money(n('rep')) + ' repairs − ' + money(n('fee')) + ' fee</p>'
      : '<p>Repairs and fee are more than ' + pct + '% of the value, so there is no offer that works at these numbers.</p>';
    clearTimeout(window.__t); window.__t = setTimeout(() => window.toolResult && window.toolResult('mao'), 1200);
  });
})();
