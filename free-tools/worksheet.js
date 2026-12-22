(function(){
  const t = document.getElementById('ws'), extra = document.getElementById('extra'), out = document.getElementById('total');
  const num = i => Number(String(i.value).replace(/[^0-9.]/g, '')) || 0, money = v => '$' + Math.round(v).toLocaleString('en-US');
  let sum = 0;
  function calc(){
    let s = 0;
    t.querySelectorAll('tbody tr').forEach(r => { const [q, c] = r.querySelectorAll('input'); const v = (q.value ? num(q) : (c.value ? 1 : 0)) * num(c); s += v; r.querySelector('[data-line]').textContent = money(v); });
    sum = s * (1 + num(extra) / 100); out.textContent = money(sum);
    if (s > 0) { clearTimeout(window.__t); window.__t = setTimeout(() => window.toolResult && window.toolResult('repair-worksheet'), 1500); }
  }
  t.addEventListener('input', calc); extra.addEventListener('input', calc);
  document.getElementById('pr').addEventListener('click', () => window.print());
  document.getElementById('dl').addEventListener('click', () => {
    const rows = [['Item', 'Quantity', 'Cost each', 'Total']];
    t.querySelectorAll('tbody tr').forEach(r => { const [q, c] = r.querySelectorAll('input'); rows.push([r.cells[0].textContent, q.value, c.value, r.querySelector('[data-line]').textContent]); });
    rows.push(['Extra for surprises %', extra.value], ['Estimated repairs', '', '', Math.round(sum)]);
    window.csvDownload('repair-worksheet.csv', rows);
  });
})();
