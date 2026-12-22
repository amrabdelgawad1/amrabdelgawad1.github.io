(function(){
  const f = document.getElementById('pr'), out = document.getElementById('out');
  function calc(){
    const h = Number(document.getElementById('hrs').value) || 0;
    let week = 0; f.querySelectorAll('[data-rate]').forEach(i => { week += (Number(i.value) || 0) * Number(i.dataset.rate) * h; });
    const m = n => '$' + Math.round(n).toLocaleString('en-US');
    out.textContent = week ? 'From ' + m(week) + ' a week, about ' + m(week * 52 / 12) + ' a month.' : 'Add at least one person.';
  }
  f.addEventListener('submit', e => e.preventDefault()); f.addEventListener('input', calc); calc();
})();
