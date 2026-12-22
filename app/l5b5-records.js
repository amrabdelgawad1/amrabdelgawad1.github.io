// Lane 5 batch 5: Money records, Amr only (#moneyrecords). Private owner-only tables; Cash is not changed.
//   Family    expenses shared with someone, and who owes whom.
//   Loans     loans and installment plans, payments made, what is left and the next due date.
//   Deposits  money new clients paid up front, held until applied or returned.
//   Refunds   what was refunded and why.
// Needs l5b4-base.js (window.L5M).
(function(){
  'use strict';
  const PX = window.PX, M = window.L5M; if (!PX || !M) return;
  const { $, esc, safe, card, empty, f, opt, table, tr, pill, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const { db, toast, ask, btn, egp, money, cur, tile, day, today } = M;
  const WHY = { expectation:'Not what they expected', mistake:'Bought by mistake', double:'Charged twice', service:'Service not delivered', other:'Other' };
  const DEP = { held:['Held', ''], applied:['Applied', 'ok'], returned:['Returned', 'plain'] };
  const sums = list => { const by = {}; list.forEach(x => { by[x.currency] = (by[x.currency] || 0) + +x.amount; }); return Object.keys(by).map(c => money(by[c], c)).join(' · ') || '0'; };
  const nextDue = dom => { const t = today(), [y, m, d] = t.split('-').map(Number); for (let n = 0; n < 2; n++) { const last = new Date(y, m + n, 0).getDate(), x = PX.isoDay(new Date(y, m - 1 + n, Math.min(dom, last), 12)); if (x >= t) return x; } return t; };

  V.moneyrecords = M.page({ title:'Money records', sub:'Shared family expenses, loans and installments, client deposits and refunds. Only you can see this.',
    tabs:[['family', 'Family'], ['loans', 'Loans'], ['deposits', 'Deposits'], ['refunds', 'Refunds']],
    async load(ctx){
      const r = await Promise.all([M.all('money_shared', '*', 'day'), safe(db().from('money_loans').select('*').order('name')), M.all('money_loan_payments', '*', 'day'),
        M.all('money_deposits', '*', 'received_on'), M.all('money_refunds', '*', 'day'), safe(db().from('course_purchases').select('id,name,email,amount,currency,course,sandbox,status,created_at').eq('status', 'refunded').limit(200))]);
      if (r[0].error || r[1].error || r[3].error || r[4].error) return r[0].error || r[1].error || r[3].error || r[4].error;
      Object.assign(ctx.d, { shared:(r[0].data || []).slice().reverse(), loans:r[1].data || [], lpays:r[2].data || [], deps:(r[3].data || []).slice().reverse(), refunds:(r[4].data || []).slice().reverse(), bought:(r[5].data || []).filter(p => !p.sandbox) });
    },
    draw:{
      family(ctx){
        const { shared } = ctx.d, open = shared.filter(x => !x.settled), bal = {};
        open.forEach(x => { bal[x.person] = (bal[x.person] || 0) + (x.paid_by === 'me' ? +x.their_share : -(+x.amount - +x.their_share)); });
        return card('Who owes whom', '', Object.keys(bal).length ? Object.keys(bal).map(p => '<div class="l5-item" data-person="' + esc(p) + '"><b dir="auto">' + esc(p) + '</b><span dir="auto">' + esc(Math.abs(bal[p]) < 0.5 ? 'All even' : bal[p] > 0 ? 'Owes you ' + egp(bal[p]) : 'You owe ' + egp(-bal[p])) + '</span><span class="l5-tools">' + btn('settle', 'Mark all settled', true) + '</span></div>').join('') : empty('Nothing open.')) +
          card('Add a shared expense', '', '<form class="px-form" id="l5Share" novalidate>' + f('Day', '<input type="date" name="day" value="' + today() + '">') + f('What', '<input type="text" name="title" maxlength="120">') + f('With whom', '<input type="text" name="person" maxlength="60">') +
            f('Amount (EGP)', '<input type="number" name="amount" min="0" step="0.01">') + f('Who paid', '<select name="paid">' + opt('me', 'I paid', true) + opt('them', 'They paid', false) + '</select>') + f('Their part (empty means half)', '<input type="number" name="share" min="0" step="0.01">') + '<div class="px-wide">' + btn('share', 'Add') + '</div></form>') +
          card('Entries', '', shared.length ? table(['Day', 'What', 'With', 'Amount', 'Their part', 'Paid by', '', ''], shared.slice(0, 60).map(x => tr([esc(day(x.day)), esc(x.title), esc(x.person), esc(money(x.amount, 'EGP')), esc(money(x.their_share, 'EGP')), x.paid_by === 'me' ? 'Me' : 'Them', x.settled ? pill('Settled', 'ok') : pill('Open', ''), btn('unshare', 'Delete', true, ' data-g="' + x.id + '"')]))) : empty('Nothing yet.'));
      },
      loans(ctx){
        const { loans, lpays } = ctx.d;
        return card('Loans and installments', plural(loans.length, 'entry', 'entries'), loans.length ? loans.map(l => { const done = lpays.filter(p => p.loan_id === l.id).reduce((s, p) => s + +p.amount, 0), left = Math.max(0, +l.total - done), n = +l.installment > 0 ? Math.ceil(left / +l.installment) : 0;
            return '<div class="l5-item" data-id="' + l.id + '"><b dir="auto">' + esc(l.name) + '</b><small class="l5-sub">' + esc((l.direction === 'owe' ? 'I owe' : 'Owed to me') + ' · ' + money(left, l.currency) + ' left of ' + money(l.total, l.currency)) + '</small>' +
              '<progress class="l5-prog" max="' + Math.round(+l.total) + '" value="' + Math.round(Math.min(done, +l.total)) + '" aria-label="Paid so far"></progress>' +
              '<small class="l5-sub">' + esc(!left ? 'Paid off' : n ? plural(n, 'installment') + ' left · next on ' + day(nextDue(l.due_day)) : 'No fixed installment') + '</small>' +
              (left ? '<div class="px-form">' + f('Payment', '<input type="number" name="pay" min="0" step="0.01" value="' + esc(Math.min(+l.installment || left, left)) + '">') + f('Day', '<input type="date" name="day" value="' + today() + '">') + '</div>' : '') +
              '<span class="l5-tools">' + (left ? btn('lpay', 'Record payment') : '') + btn('undo', 'Undo last payment', true) + btn('unloan', 'Delete', true) + '</span></div>'; }).join('') : empty('Nothing yet.')) +
          card('Add one', '', '<form class="px-form" id="l5Loan" novalidate>' + f('Name', '<input type="text" name="name" maxlength="80">') + f('Kind', '<select name="dir">' + opt('owe', 'I owe', true) + opt('owed', 'Owed to me', false) + '</select>') + f('Total', '<input type="number" name="total" min="0" step="0.01">') +
            f('Each installment', '<input type="number" name="inst" min="0" step="0.01">') + f('Currency', cur('currency', 'EGP')) + f('Due day of the month', '<input type="number" name="due" min="1" max="31" value="1">') + '<div class="px-wide">' + btn('loan', 'Add') + '</div></form>');
      },
      deposits(ctx){
        const { deps } = ctx.d, held = deps.filter(x => x.status === 'held');
        return '<div class="p-tiles r20-tiles">' + tile(sums(held), 'held now') + tile(String(held.length), 'open deposits') + '</div>' +
          card('New deposit', '', '<form class="px-form" id="l5Dep" novalidate>' + f('Client', '<input type="text" name="client" maxlength="80">') + f('Amount', '<input type="number" name="amount" min="0" step="0.01">') + f('Currency', cur('currency', 'USD')) + f('Received on', '<input type="date" name="day" value="' + today() + '">') + f('Note', '<input type="text" name="note" maxlength="200">', 'px-wide') + '<div class="px-wide">' + btn('dep', 'Add') + '</div></form>') +
          card('Deposits', '', deps.length ? deps.map(x => '<div class="l5-item" data-id="' + x.id + '"><b dir="auto">' + esc(x.client) + ' · ' + esc(money(x.amount, x.currency)) + '</b><small class="l5-sub">' + esc('Received ' + day(x.received_on) + (x.closed_on ? ' · closed ' + day(x.closed_on) : '') + (x.note ? ' · ' + x.note : '')) + '</small><span>' + pill(DEP[x.status][0], DEP[x.status][1]) + '</span><span class="l5-tools">' +
            (x.status === 'held' ? btn('applied', 'Applied to an invoice', true) + btn('returned', 'Returned', true) : btn('reheld', 'Held again', true)) + btn('undep', 'Delete', true) + '</span></div>').join('') : empty('No deposits yet.'));
      },
      refunds(ctx){
        const { refunds, bought } = ctx.d, waiting = bought.filter(p => !refunds.some(x => x.purchase_id === p.id)), by = {};
        refunds.forEach(x => { by[x.reason] = (by[x.reason] || 0) + 1; });
        const why = name => '<select name="' + name + '" aria-label="Reason">' + Object.keys(WHY).map(k => opt(k, WHY[k], false)).join('') + '</select>';
        return (waiting.length ? card('Refunded course sales without a reason', plural(waiting.length, 'sale'), waiting.map(p => '<div class="l5-item" data-p="' + p.id + '"><b dir="auto">' + esc((p.name || p.email) + ' · ' + money(p.amount / 100, String(p.currency).toUpperCase())) + '</b><small class="l5-sub">' + esc(day(p.created_at)) + '</small>' + why('why') + '<span class="l5-tools">' + btn('reason', 'Save reason') + '</span></div>').join('')) : '') +
          card('Add a refund', '', '<form class="px-form" id="l5Ref" novalidate>' + f('Day', '<input type="date" name="day" value="' + today() + '">') + f('Who', '<input type="text" name="who" maxlength="120">') + f('Amount', '<input type="number" name="amount" min="0" step="0.01">') + f('Currency', cur('currency', 'USD')) + f('Reason', why('reason')) + f('Note', '<input type="text" name="note" maxlength="300">', 'px-wide') + '<div class="px-wide">' + btn('refund', 'Add') + '</div></form><p class="p-hint">This is a log. It does not refund any money.</p>') +
          card('Log', Object.keys(by).map(k => (WHY[k] || k) + ': ' + by[k]).join(' · '), refunds.length ? table(['Day', 'Who', 'Amount', 'Reason', 'Note', ''], refunds.map(x => tr([esc(day(x.day)), esc(x.who), esc(money(x.amount, x.currency)), esc(WHY[x.reason] || x.reason), esc(x.note), btn('unref', 'Delete', true, ' data-g="' + x.id + '"')]))) : empty('No refunds logged.'));
      }
    },
    async click(a, b, ctx){
      const row = b.closest('[data-id]'), id = row && +row.dataset.id, g = +b.dataset.g, bad = 'Couldn’t save that. Try again.';
      let r;
      const del = async (t, x) => { if (!(await ask('Delete this entry?'))) return false; r = await safe(db().from(t).delete().eq('id', x)); return true; };
      if (a === 'share') {
        const m = $('l5Share').elements, amount = +m.amount.value, share = m.share.value === '' ? Math.round(amount * 50) / 100 : +m.share.value;
        if (!m.title.value.trim() || !m.person.value.trim() || !(amount > 0) || share < 0 || share > amount) return toast('Give what, with whom and the amount. Their part cannot be more than the amount.');
        b.disabled = true; r = await safe(db().from('money_shared').insert({ day:m.day.value || today(), title:m.title.value.trim(), person:m.person.value.trim(), amount, paid_by:m.paid.value, their_share:share }));
      }
      else if (a === 'settle') { const p = b.closest('[data-person]').dataset.person; if (!(await ask('Mark everything with this person as settled?'))) return; r = await safe(db().from('money_shared').update({ settled:true }).eq('person', p)); }
      else if (a === 'unshare') { if (!(await del('money_shared', g))) return; }
      else if (a === 'loan') {
        const m = $('l5Loan').elements; if (!m.name.value.trim() || !(+m.total.value > 0)) return toast('Give a name and the total.');
        b.disabled = true; r = await safe(db().from('money_loans').insert({ name:m.name.value.trim(), direction:m.dir.value, total:+m.total.value, installment:Math.max(0, +m.inst.value || 0), currency:m.currency.value, due_day:Math.min(31, Math.max(1, Math.round(+m.due.value || 1))) }));
      }
      else if (a === 'lpay') { const v = +row.querySelector('[name=pay]').value; if (!(v > 0)) return toast('Give an amount.'); b.disabled = true; r = await safe(db().from('money_loan_payments').insert({ loan_id:id, day:row.querySelector('[name=day]').value || today(), amount:v })); }
      else if (a === 'undo') { const last = ctx.d.lpays.filter(p => p.loan_id === id).pop(); if (!last) return toast('No payment to undo.'); if (!(await del('money_loan_payments', last.id))) return; }
      else if (a === 'unloan') { if (!(await del('money_loans', id))) return; }
      else if (a === 'dep') {
        const m = $('l5Dep').elements; if (!m.client.value.trim() || !(+m.amount.value > 0)) return toast('Give the client and the amount.');
        b.disabled = true; r = await safe(db().from('money_deposits').insert({ client:m.client.value.trim(), amount:+m.amount.value, currency:m.currency.value, received_on:m.day.value || today(), note:m.note.value.trim() }));
      }
      else if (a === 'applied' || a === 'returned' || a === 'reheld') r = await safe(db().from('money_deposits').update({ status:a === 'reheld' ? 'held' : a, closed_on:a === 'reheld' ? null : today() }).eq('id', id));
      else if (a === 'undep') { if (!(await del('money_deposits', id))) return; }
      else if (a === 'refund') {
        const m = $('l5Ref').elements; if (!m.who.value.trim() || m.amount.value === '' || +m.amount.value < 0) return toast('Give who and the amount.');
        b.disabled = true; r = await safe(db().from('money_refunds').insert({ day:m.day.value || today(), who:m.who.value.trim(), amount:+m.amount.value, currency:m.currency.value, reason:m.reason.value, note:m.note.value.trim() }));
      }
      else if (a === 'reason') { const box = b.closest('[data-p]'), p = ctx.d.bought.find(x => x.id === +box.dataset.p); b.disabled = true; r = await safe(db().from('money_refunds').insert({ day:String(p.created_at).slice(0, 10), who:String(p.name || p.email).slice(0, 120), amount:p.amount / 100, currency:String(p.currency).toUpperCase() === 'EGP' ? 'EGP' : 'USD', reason:box.querySelector('[name=why]').value, purchase_id:p.id })); }
      else if (a === 'unref') { if (!(await del('money_refunds', g))) return; }
      if (r && r.error) toast(bad);
      await ctx.load();
    }
  });
})();
