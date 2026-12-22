(function(){
  const $ = id => document.getElementById(id), m = n => '$' + Math.round(n).toLocaleString('en-US');
  function calc(){
    const a = Number($('arv').value), r = Number($('rep').value);
    if (!a || $('rep').value === '') { $('out').textContent = 'Enter both numbers.'; return; }
    const lo = a * .65 - r, hi = a * .75 - r;
    $('out').textContent = hi <= 0 ? 'The repairs are too high for this rule of thumb. It needs a closer look.' : 'Roughly ' + m(Math.max(0, lo)) + ' to ' + m(hi) + ' as it is.';
    // Checklist round 6: one tap carries the numbers into the seller form (nothing is sent until they press Send there)
    let go = $('ioSell'); if (!go) { go = document.createElement('p'); go.id = 'ioSell'; $('out').after(go); }
    const cond = r <= 0 ? 'good' : r > a * .15 ? 'major' : 'some';
    go.innerHTML = 'Want a real number for your property? <a href="/sell/?cond=' + cond + '&arv=' + Math.round(a) + '&rep=' + Math.round(r) + '">Send me the details</a> and you\u2019ll hear back with a real offer, with no obligation.';
  }
  $('io').addEventListener('submit', e => e.preventDefault()); $('io').addEventListener('input', calc);
})();
