(function(){
  const $ = id => document.getElementById(id), m = n => '$' + Math.round(n).toLocaleString('en-US');
  function calc(){
    const a = Number($('arv').value), r = Number($('rep').value);
    if (!a || $('rep').value === '') { $('out').textContent = 'Enter both numbers.'; return; }
    const lo = a * .65 - r, hi = a * .75 - r;
    $('out').textContent = hi <= 0 ? 'The repairs are too high for this rule of thumb. It needs a closer look.' : 'Roughly ' + m(Math.max(0, lo)) + ' to ' + m(hi) + ' as it is.';
  }
  $('io').addEventListener('submit', e => e.preventDefault()); $('io').addEventListener('input', calc);
})();
