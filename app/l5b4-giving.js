// Lane 5 batch 4: Investing and giving, Amr only (#investing). Private owner-only tables.
//   Investments   what you put in, what it is worth now (you type the value), gain or loss.
//   Charity       what you gave, to whom, per year, against your own yearly goal.
// Database: money_investments, money_invest_moves, money_charity, money_settings ('plan'), fx_rates. Cash is not touched.
(function(){
  'use strict';
  const PX = window.PX, M = window.L5M; if (!PX || !M) return;
  const { $, esc, safe, card, empty, f, opt, table, tr, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const { db, toast, ask, btn, egp, num, money, cur, tile, day, today } = M;

  V.investing = M.page({ title:'Investing and giving', sub:'Money you invest and money you give. Only you can see this.', tabs:[['inv', 'Investments'], ['give', 'Charity']],
    async load(ctx){
      const r = await Promise.all([safe(db().from('money_investments').select('*').order('name')), M.all('money_invest_moves', '*', 'day'), M.all('money_charity', '*', 'day'),
        safe(db().from('fx_rates').select('from_date,rate').order('from_date')), M.plan()]);
      if (r[0].error || r[2].error) return r[0].error || r[2].error;
      Object.assign(ctx.d, { inv:r[0].data || [], moves:r[1].data || [], gave:(r[2].data || []).slice().reverse(), rateOn:M.rates(r[3].data || []), plan:r[4].data });
      ctx.d.year = ctx.d.year || today().slice(0, 4);
    },
    draw:{
      inv(ctx){
        const { inv, moves, rateOn } = ctx.d, rate = rateOn(today()), inE = (a, c) => c === 'USD' ? a * rate : +a;
        const put = i => moves.filter(m => m.investment_id === i.id).reduce((s, m) => s + +m.amount, 0);
        const totPut = inv.reduce((s, i) => s + inE(put(i), i.currency), 0), totVal = inv.reduce((s, i) => s + inE(+i.value, i.currency), 0);
        return '<div class="p-tiles r20-tiles">' + tile(egp(totPut), 'put in') + tile(egp(totVal), 'worth now') + tile(egp(totVal - totPut), 'gain or loss') + '</div>' +
          card('Your investments', plural(inv.length, 'investment'), inv.length ? inv.map(i => { const p = put(i);
            return '<div class="l5-item" data-id="' + i.id + '"><b dir="auto">' + esc(i.name) + '</b><small class="l5-sub">' + esc('Put in ' + money(p, i.currency) + ' · worth ' + money(i.value, i.currency) + ' · as of ' + day(i.value_on)) + '</small><span>' + num(inE(+i.value - p, i.currency)) + ' <small class="l5-sub">gain or loss</small></span>' +
              '<div class="px-form">' + f('Add money (minus to take out)', '<input type="number" name="move" step="0.01">') + f('Day', '<input type="date" name="day" value="' + today() + '">') + f('Worth now', '<input type="number" name="value" min="0" step="0.01">') + '</div>' +
              '<span class="l5-tools">' + btn('move', 'Add money') + btn('value', 'Update value', true) + btn('drop', 'Delete', true) + '</span></div>'; }).join('') : empty('Nothing here yet. Add one below.')) +
          card('New investment', '', '<form class="px-form" id="l5Inv" novalidate>' + f('Name', '<input type="text" name="name" maxlength="80">') + f('Currency', cur('currency', 'EGP')) + f('Money put in so far', '<input type="number" name="put" min="0" step="0.01">') + f('Worth now', '<input type="number" name="value" min="0" step="0.01">') + '<div>' + btn('add', 'Add') + '</div></form>' +
            '<p class="p-hint">Values are the ones you type. Nothing is fetched and this is not investment advice.</p>');
      },
      give(ctx){
        const { gave, rateOn, plan, year } = ctx.d, years = [...new Set(gave.map(g => g.day.slice(0, 4)).concat(today().slice(0, 4)))].sort().reverse();
        const list = gave.filter(g => g.day.startsWith(year)), inE = g => g.currency === 'USD' ? +g.amount * rateOn(g.day) : +g.amount, tot = list.reduce((s, g) => s + inE(g), 0), goal = +plan.charityYear || 0;
        return '<div class="p-tiles r20-tiles">' + tile(egp(tot), 'given this year') + tile(goal ? egp(goal) : '–', 'your yearly goal') + tile(goal ? egp(Math.max(0, goal - tot)) : '–', 'still to give') + '</div>' +
          card('Add a gift', '', '<form class="px-form" id="l5Give" novalidate>' + f('Day', '<input type="date" name="day" value="' + today() + '">') + f('Amount', '<input type="number" name="amount" min="0" step="0.01">') + f('Currency', cur('currency', 'EGP')) + f('To whom', '<input type="text" name="to" maxlength="80">') + f('Note', '<input type="text" name="note" maxlength="200">', 'px-wide') + '<div class="px-wide">' + btn('give', 'Add') + '</div></form>') +
          card('Given', '', '<div class="px-tools"><select id="l5Year" aria-label="Year">' + years.map(y => opt(y, y, y === year)).join('') + '</select></div>' +
            (list.length ? table(['Day', 'To whom', 'Amount', 'Note', ''], list.map(g => tr([esc(day(g.day)), esc(g.to_whom), esc(money(g.amount, g.currency)), esc(g.note), btn('ungive', 'Delete', true, ' data-g="' + g.id + '"')]))) : empty('Nothing recorded for this year.'))) +
          card('Yearly goal', '', '<form class="px-form" id="l5Goal" novalidate>' + f('Goal for a year (EGP)', '<input type="number" name="goal" min="0" step="100" value="' + esc(goal || '') + '">') + '<div>' + btn('goal', 'Save') + '</div></form>');
      }
    },
    change(e, ctx){ if (e.target.id === 'l5Year') { ctx.d.year = e.target.value; ctx.draw(); } },
    async click(a, b, ctx){
      const row = b.closest('[data-id]'), id = row && +row.dataset.id, bad = 'Couldn’t save that. Try again.';
      let r;
      if (a === 'add') {
        const m = $('l5Inv').elements, name = m.name.value.trim(), put = +m.put.value || 0; if (!name) return toast('Give it a name.');
        r = await safe(db().from('money_investments').insert({ name, currency:m.currency.value, value:m.value.value === '' ? put : +m.value.value, value_on:today() }).select('id').single());
        if (!r.error && put > 0) r = await safe(db().from('money_invest_moves').insert({ investment_id:r.data.id, day:today(), amount:put }));
      }
      else if (a === 'move') { const v = +row.querySelector('[name=move]').value; if (!v) return toast('Give an amount.'); b.disabled = true; r = await safe(db().from('money_invest_moves').insert({ investment_id:id, day:row.querySelector('[name=day]').value || today(), amount:v })); }
      else if (a === 'value') { const v = row.querySelector('[name=value]').value; if (v === '' || +v < 0) return toast('Give an amount.'); r = await safe(db().from('money_investments').update({ value:+v, value_on:today() }).eq('id', id)); }
      else if (a === 'drop') { if (!(await ask('Delete this investment and its history?'))) return; r = await safe(db().from('money_investments').delete().eq('id', id)); }
      else if (a === 'give') { const m = $('l5Give').elements; if (!(+m.amount.value > 0) || !m.day.value) return toast('Give a day and an amount.'); b.disabled = true; r = await safe(db().from('money_charity').insert({ day:m.day.value, amount:+m.amount.value, currency:m.currency.value, to_whom:m.to.value.trim(), note:m.note.value.trim() })); }
      else if (a === 'ungive') { if (!(await ask('Delete this entry?'))) return; r = await safe(db().from('money_charity').delete().eq('id', +b.dataset.g)); }
      else if (a === 'goal') { if (!(await M.savePlan({ charityYear:Math.max(0, +$('l5Goal').elements.goal.value || 0) }))) return; }
      if (r && r.error) toast(bad);
      await ctx.load();
    }
  });
})();
