// Client portal, invoice payment page (batch 1, Dec 2026). "Open invoice" on each sent invoice: lines, paid and left,
// how to pay (Amr's bank notes and his pasted payment link), and print. Read only: client_invoices() and
// client_invoice_page(), both of which take the company from the signed-in login. This page takes no payment.
(function(){
  'use strict';
  const list = document.getElementById('cInv'), cfg = window.TRACKER_CONFIG || {};
  if (!list || !window.supabase || !cfg.supabaseUrl) return;
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const usd = n => '$' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
  const hrs = n => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits:1, maximumFractionDigits:2 });
  const long = d => d ? new Date(String(d).length === 10 ? d + 'T12:00' : d).toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' }) : '';
  const lines = t => esc(t).replace(/\n/g, '<br>');

  const css = document.createElement('style');
  css.textContent = '#finInv{ margin:0 0 10px; } #finInv table{ width:100%; border-collapse:collapse; } #finInv th, #finInv td{ text-align:start; padding:7px 6px; border-bottom:1px solid var(--border); overflow-wrap:anywhere; }' +
    '#finInv .fin-bank{ overflow-wrap:anywhere; } #finInv .fin-acts{ display:flex; flex-wrap:wrap; gap:10px; margin-top:12px; } .fin-open{ margin-top:8px; margin-inline-end:8px; }' +
    '@media print{ body.fin-printing *{ visibility:hidden; } body.fin-printing #finInv, body.fin-printing #finInv *{ visibility:visible; } body.fin-printing #finInv{ position:absolute; left:0; top:0; width:100%; border:0; } body.fin-printing #finInv .fin-acts{ display:none; } }';
  document.head.appendChild(css);
  addEventListener('afterprint', () => document.body.classList.remove('fin-printing'));

  let rows = null, adding = false;
  async function add(){
    if (adding) return;
    const cards = list.querySelectorAll('article.inv:not([data-fin])');
    if (!cards.length) return;
    adding = true;
    if (!rows) { const r = await db.rpc('client_invoices'); if (!r.error) rows = r.data || []; }
    adding = false;
    if (!rows) return;
    // Same order as the list client.js draws (both come from client_invoices)
    list.querySelectorAll('article.inv').forEach((a, i) => {
      if (a.dataset.fin || !rows[i]) return;
      a.dataset.fin = '1';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost fin-open'; b.textContent = ar('Open invoice');
      b.addEventListener('click', () => open(rows[i], a, b));
      a.appendChild(b);
    });
  }

  async function open(x, after, btn){
    const old = document.getElementById('finInv'); if (old) old.remove();
    btn.disabled = true;
    const r = await db.rpc('client_invoice_page', { p_id:x.id });
    btn.disabled = false;
    if (r.error || !r.data) { btn.textContent = ar('Couldn’t open it. Try again'); return; }
    btn.textContent = ar('Open invoice');
    const d = r.data, paid = Math.max(0, (+x.amount || 0) - (+d.left || 0)), link = /^https:\/\/[^\s"'<>]+$/i.test(d.link || '') ? d.link : '';
    const row = (k, v, b) => '<tr><td>' + (b ? '<b>' : '') + esc(ar(k)) + (b ? '</b>' : '') + '</td><td></td><td>' + (b ? '<b>' : '') + esc(v) + (b ? '</b>' : '') + '</td></tr>';
    const box = document.createElement('section'); box.id = 'finInv'; box.className = 'inv'; box.tabIndex = -1;
    box.innerHTML = '<h2>' + esc(ar('Invoice')) + ' #' + esc(x.number) + '</h2>' +
      (d.from_name ? '<p><b data-no-ar dir="auto">' + esc(d.from_name) + '</b>' + (d.from_lines ? '<br><span data-no-ar dir="auto">' + lines(d.from_lines) + '</span>' : '') + '</p>' : '') +
      '<p class="muted small">' + esc(long(x.period_start)) + ' ' + esc(ar('to')) + ' ' + esc(long(x.period_end)) + (x.due_on ? '<br>' + esc(ar('Due')) + ': ' + esc(long(x.due_on)) : '') + '</p>' +
      '<table><thead><tr><th>' + esc(ar('Team member')) + '</th><th>' + esc(ar('Hours')) + '</th><th>' + esc(ar('Amount')) + '</th></tr></thead><tbody>' +
      (d.lines || []).map(l => '<tr><td data-no-ar dir="auto">' + esc(l.name) + '</td><td>' + esc(hrs(l.hours)) + '</td><td>' + esc(usd(l.amount)) + '</td></tr>').join('') +
      '<tr><td><b>' + esc(ar('Total')) + '</b></td><td><b>' + esc(hrs(x.hours)) + '</b></td><td><b>' + esc(usd(x.amount)) + '</b></td></tr>' +
      row('Paid', usd(paid)) + row('Left to pay', usd(d.left), true) + '</tbody></table>' +
      (x.note ? '<p data-no-ar dir="auto">' + lines(x.note) + '</p>' : '') +
      (d.bank ? '<h3>' + esc(ar('How to pay')) + '</h3><p class="fin-bank" data-no-ar dir="auto">' + lines(d.bank) + '</p>' : '') +
      (link ? '<p class="fin-bank"><a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + esc(link) + '</a></p>' : '') +
      (d.foot ? '<p class="muted small" data-no-ar dir="auto">' + lines(d.foot) + '</p>' : '') +
      '<div class="fin-acts">' + (link ? '<a class="btn" href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + esc(ar('Pay online')) + '</a>' : '') +
      '<button type="button" class="btn ghost" data-print>' + esc(ar('Print or save as PDF')) + '</button><button type="button" class="btn ghost" data-close>' + esc(ar('Close')) + '</button></div>';
    after.after(box);
    box.querySelector('[data-print]').addEventListener('click', () => { document.body.classList.add('fin-printing'); window.print(); });
    box.querySelector('[data-close]').addEventListener('click', () => { box.remove(); btn.focus(); });
    box.focus();
  }
  new MutationObserver(add).observe(list, { childList:true });
  add();
})();
