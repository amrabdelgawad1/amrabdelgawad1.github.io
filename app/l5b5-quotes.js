// Lane 5 batch 5: Quotes, Amr only (#quotes).
//   Quotes   line by line, from your price list or typed, with a branded copy to print or save as PDF. Nothing is sent.
//   Prices   your price list (kept in Client desk) with how each price changed.
// Needs l5b4-base.js (window.L5M) and l5b2.css (the paper and print styles). Writes money_quotes.
(function(){
  'use strict';
  const PX = window.PX, M = window.L5M; if (!PX || !M) return;
  const { $, esc, safe, card, empty, f, opt, table, tr, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const { db, toast, ask, btn, money, cur, day, today, addDays } = M;
  const ST = { draft:['Draft', ''], sent:['Sent', 'warn'], accepted:['Accepted', 'ok'], declined:['Declined', 'no'] };
  const UNIT = { hour:'per hour', month:'per month', project:'per project', each:'each' };
  const total = q => q.lines.reduce((s, l) => s + (+l.qty || 0) * (+l.price || 0), 0);

  function paper(q, look){
    const head = '<div class="l5-ph"><div>' + (/^data:image\/png;base64,/.test(look.logo || '') ? '<img src="' + esc(look.logo) + '" alt="">' : '') + '</div><div class="l5-pfrom"><b>' + esc(look.name || 'Amr Abdelgawad') + '</b><p>' + esc(look.lines || 'amrabdelgawad.site').replace(/\n/g, '<br>') + '</p></div></div>';
    return '<div class="l5-paper" dir="ltr" lang="en" data-no-ar data-nx-off>' + head + '<h2>Quote #' + q.id + '</h2><p><b>For:</b> ' + esc(q.client) + '<br>Date: ' + esc(day(q.day)) + (q.valid_until ? '<br>Good until: ' + esc(day(q.valid_until)) : '') + '</p>' +
      '<table><thead><tr><th>Item</th><th>Quantity</th><th>Price</th><th>Amount</th></tr></thead><tbody>' + q.lines.map(l => '<tr><td>' + esc(l.name) + '</td><td>' + esc(l.qty) + '</td><td>' + esc(money(l.price, q.currency)) + '</td><td>' + esc(money(l.qty * l.price, q.currency)) + '</td></tr>').join('') +
      '<tr><td><b>Total</b></td><td></td><td></td><td><b>' + esc(money(total(q), q.currency)) + '</b></td></tr></tbody></table>' + (q.note ? '<p>' + esc(q.note).replace(/\n/g, '<br>') + '</p>' : '') + (look.foot ? '<p class="l5-pfoot">' + esc(look.foot) + '</p>' : '') + '</div>';
  }
  function print(html){
    let box = $('l5Print'); if (box) box.remove();
    box = document.createElement('div'); box.id = 'l5Print'; box.innerHTML = html; document.body.appendChild(box);
    document.body.classList.add('l5-printing');
    const done = () => { document.body.classList.remove('l5-printing'); box.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  V.quotes = M.page({ title:'Quotes and prices', sub:'Build a quote for a client and see how your prices changed. Nothing is sent from here.', tabs:[['list', 'Quotes'], ['prices', 'Price history']],
    async load(ctx){
      const r = await Promise.all([safe(db().from('money_quotes').select('*').order('id', { ascending:false }).limit(200)), safe(db().from('solo_items').select('*').eq('kind', 'price').order('title')),
        M.all('money_price_history', '*', 'changed_at'), safe(db().from('money_settings').select('*').eq('key', 'invoice'))]);
      if (r[0].error) return r[0].error;
      Object.assign(ctx.d, { quotes:r[0].data || [], prices:(r[1].data || []).filter(x => x.kind === 'price'), history:r[2].data || [], look:((r[3].data || []).find(x => x.key === 'invoice') || {}).data || {} });
      ctx.d.lines = ctx.d.lines || [{ name:'', qty:1, price:'' }];
    },
    draw:{
      list(ctx){
        const { quotes, prices, lines, view, look } = ctx.d, v = ctx.d.head || { client:'', currency:'USD', valid:addDays(today(), 14), note:'' };
        const shown = quotes.find(q => q.id === view);
        return card('New quote', '', '<form class="px-form" id="l5Q" novalidate>' + f('Client', '<input type="text" name="client" maxlength="80" value="' + esc(v.client) + '">') + f('Currency', cur('currency', v.currency)) + f('Good until', '<input type="date" name="valid" value="' + esc(v.valid) + '">') +
            '<div class="px-wide">' + lines.map((l, i) => '<div class="px-form l5-line-row" data-i="' + i + '">' + f('Item', '<input type="text" name="name" maxlength="120" value="' + esc(l.name) + '">') + f('Quantity', '<input type="number" name="qty" min="0" step="0.5" value="' + esc(l.qty) + '">') + f('Price', '<input type="number" name="price" min="0" step="0.01" value="' + esc(l.price) + '">') + (lines.length > 1 ? '<div>' + btn('unline', 'Remove', true) + '</div>' : '') + '</div>').join('') + '</div>' +
            (prices.length ? f('Add from your price list (US dollars)', '<select id="l5From">' + opt('', 'Choose', true) + prices.map(p => opt(p.id, p.title + ' · $' + (+p.data.price || 0), false)).join('') + '</select>', 'px-wide') : '') +
            f('Note on the quote', '<textarea name="note" rows="2" maxlength="500">' + esc(v.note) + '</textarea>', 'px-wide') + '<div class="px-wide l5-tools">' + btn('line', 'Add a line', true) + btn('save', 'Save quote') + '</div></form>') +
          card('Saved quotes', '', quotes.length ? quotes.map(q => '<div class="l5-item" data-id="' + q.id + '"><b dir="auto">#' + q.id + ' · ' + esc(q.client) + ' · ' + esc(money(total(q), q.currency)) + '</b><small class="l5-sub">' + esc(day(q.day) + (q.valid_until ? ' · good until ' + day(q.valid_until) : '')) + '</small><span>' + pill(ST[q.status][0], ST[q.status][1]) + '</span>' +
            '<span class="l5-tools">' + btn('view', 'Branded copy', true) + Object.keys(ST).filter(k => k !== q.status && k !== 'draft').map(k => btn('status', ST[k][0], true, ' data-s="' + k + '"')).join('') + btn('drop', 'Delete', true) + '</span></div>').join('') : empty('No quotes yet.')) +
          (shown ? card('Preview', '', paper(shown, look) + '<div class="l5-tools">' + btn('print', 'Print or save as PDF') + '</div><p class="p-hint">Your logo and lines come from Invoice tools.</p>') : '');
      },
      prices(ctx){
        const { prices, history } = ctx.d;
        return card('Price history', '', prices.length ? prices.map(p => { const h = history.filter(x => x.item_id === p.id).slice().reverse();
          return '<div class="l5-item"><b dir="auto">' + esc(p.title) + '</b><small class="l5-sub">' + esc('$' + (+p.data.price || 0) + ' ' + (UNIT[p.data.unit] || '')) + '</small>' + (h.length ? table(['Since', 'Price'], h.map(x => tr([esc(day(x.changed_at)), esc('$' + (+x.price) + ' ' + (UNIT[x.unit] || ''))]))) : '') + '</div>'; }).join('') : empty('Your price list is empty.')) +
          '<p class="p-hint"><a href="#clientdesk">Change prices in Client desk.</a></p>';
      }
    },
    change(e, ctx){
      if (e.target.id !== 'l5From' || !e.target.value) return;
      const p = ctx.d.prices.find(x => x.id === +e.target.value); if (!p) return;
      read(ctx); ctx.d.lines = ctx.d.lines.filter(l => l.name || l.price !== '').concat([{ name:p.title, qty:1, price:+p.data.price || 0 }]); ctx.draw();
    },
    async click(a, b, ctx){
      const row = b.closest('[data-id]'), id = row && +row.dataset.id, bad = 'Couldn’t save that. Try again.';
      if (a === 'line') { read(ctx); ctx.d.lines.push({ name:'', qty:1, price:'' }); return ctx.draw(); }
      if (a === 'unline') { read(ctx); ctx.d.lines.splice(+b.closest('[data-i]').dataset.i, 1); return ctx.draw(); }
      if (a === 'view') { read(ctx); ctx.d.view = id; ctx.draw(); return ctx.body.querySelector('.l5-paper').scrollIntoView({ block:'start' }); }
      if (a === 'print') { const q = ctx.d.quotes.find(x => x.id === ctx.d.view); return q && print(paper(q, ctx.d.look)); }
      read(ctx);
      let r;
      if (a === 'save') {
        const h = ctx.d.head, lines = ctx.d.lines.filter(l => l.name.trim()).map(l => ({ name:l.name.trim(), qty:Math.max(0, +l.qty || 0), price:Math.max(0, +l.price || 0) }));
        if (!h.client.trim() || !lines.length) return toast('Give the client and at least one item.');
        b.disabled = true; r = await safe(db().from('money_quotes').insert({ client:h.client.trim(), day:today(), valid_until:h.valid || null, currency:h.currency, lines, note:h.note.trim() }));
        if (!r.error) { ctx.d.lines = null; ctx.d.head = null; toast('Saved'); }
      }
      else if (a === 'status') r = await safe(db().from('money_quotes').update({ status:b.dataset.s }).eq('id', id));
      else if (a === 'drop') { if (!(await ask('Delete this quote?'))) return; r = await safe(db().from('money_quotes').delete().eq('id', id)); }
      if (r && r.error) toast(bad);
      await ctx.load();
    }
  });
  // Keep what is typed while the page redraws
  function read(ctx){
    const form = $('l5Q'); if (!form) return;
    const m = form.elements;
    ctx.d.head = { client:form.querySelector('[name=client]').value, currency:m.currency.value, valid:m.valid.value, note:m.note.value };
    ctx.d.lines = [...form.querySelectorAll('.l5-line-row')].map(x => ({ name:x.querySelector('[name=name]').value, qty:x.querySelector('[name=qty]').value, price:x.querySelector('[name=price]').value }));
  }
})();
