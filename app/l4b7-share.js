// Lane 4 batch 7: read-only calculator links. Used by the portal (to make a link) and by l4b7-share.html (to show it).
// The link carries only a calculator name, a date and result numbers, after the # so it is never sent to a server.
// Nothing free text is accepted: the calculator and every label must be on the lists below, and every value must look
// like money, a percent, a number or a date. So a made up link cannot put its own words on the page.
(function(){
  'use strict';
  const TITLES = {'wholesale': 'Wholesale fee calculator', 'flip': 'Flip profit calculator', 'brrrr': 'BRRRR calculator', 'strental': 'Short-term rental estimator', 'subdivide': 'Land subdivision calculator', 'landnote': 'Land note calculator', 'mobilehome': 'Mobile home value estimator', 'netsheet': 'Seller net sheet', 'closecost': 'Closing cost estimator', 'transfertax': 'Transfer tax by state', 'rental': 'Rental and DSCR calculator', 'holding': 'Holding cost calculator', 'equity': 'Equity and payoff estimator', 'novation': 'Novation calculator', 'subtocash': 'Subject-to cash flow', 'wrap': 'Wrap mortgage calculator', 'leaseoption': 'Lease option calculator', 'noteyield': 'Note investor yield', 'lotrent': 'Mobile home park calculator', 'selfstorage': 'Self-storage calculator', 'multifamily': 'Small multifamily calculator', 'caprate': 'Cap rate calculator', 'sellercompare': 'Seller financing or cash', 'assigndc': 'Assignment or double close', 'vacutil': 'Vacant home utility costs', 'taxjump': 'Property tax after a sale', 'closedate': 'Closing date estimator', 'inspremium': 'Insurance premium estimate', 'draws': 'Contractor draw schedule', 'renoplan': 'Renovation timeline', 'repairlib': 'Repair line library', 'buyermax': 'Buyer max price', 'investorret': 'Investor return', 'reservecalc': 'Vacancy and repair reserve', 'section8': 'Section 8 rent limits'};
  const LABELS = ['70% rule price', 'A day', 'A month', 'A year', 'ARV, middle value', 'Acres per lot', 'All running deals, a day', 'Ask your buyer for', 'Asking price above your value', 'Assignment keeps this much more', 'Assignment: you keep', 'At the start', 'Average days to close', 'Average profit', 'Balloon', 'Basic rental', 'Behind now', 'Break-even price per lot', 'Break-even sale price', 'Buyer pays you a month', 'Buyer sends each month', 'Cap rate', 'Cap rate at the asking price', 'Cap rate at this price', 'Cash flow a month', 'Cash left in the deal', 'Cash offer: seller gets today', 'Cash offer: seller keeps', 'Cash on cash', 'Cash to put in', 'Cash you put in', 'Cash-on-cash', 'Change a month', 'Change a year', 'Closed deals', 'Compared with wholesaling', 'Confidence', 'Current effective rate', 'DSCR', 'Days from signing', 'Deals counting', 'Debt coverage', 'Deposit', 'Difference at the end', 'Double close: you keep', 'Equity', 'Equity kept', 'Estimated closing', 'Estimated closing costs', 'Estimated new bill a year', 'Estimated payoff', 'Estimated premium a year', 'Expense ratio', 'Expenses per unit a year', 'Financed minus cash, today', 'Financed: each month', 'Financed: seller gets in all', 'Financed: seller gets today', 'Financed: worth today', 'Finish if nothing slips', 'Finish with the cushion', 'Flipper can pay up to', 'From replacement cost', 'From similar sales', 'Held back to the end', 'High', 'High end', 'Highest contract price', 'Holding cost a month', 'Holding cost to date', 'If the sale slips', 'Job price', 'Kept from the balloon', 'Land sales read', 'Landlord can pay up to', 'Left after selling costs', 'Left each month', 'Likely rent ceiling', 'Listing minus cash offer', 'Listing: seller keeps', 'Loan payment', 'Loan payment a month', 'Local part included', 'Long-term rent instead', 'Lots to sell to get your money back', 'Low', 'Lowest sale price with no loss', 'Middle nightly price', 'Middle price per acre', 'Months to get your cost back', 'Most you could make', 'Net operating income a year', 'Nights booked to break even', 'Of the rent', 'Of the sale price', 'Payment a month', 'Per day', 'Price compared with land value', 'Price for the yield you want', 'Price per unit', 'Profit', 'Profit over the whole term', 'Profit per day under contract', 'Rebuild cost used', 'Repair total at this level', 'Return a year', 'Return on cost', 'Return on your cash', 'Room above your price', 'Set aside a month', 'Short at the next balloon', 'Spare days before the contract date', 'Spent so far on them', 'Spread', 'Standard', 'Time left on the loan', 'Total if they buy', 'Total if they do not buy', 'Total profit', 'Total you would collect', 'Transfer tax on this sale', 'Until you sell', 'Usually paid by the buyer', 'Usually paid by the seller', 'Value at the market cap rate', 'Value at your cap rate', 'While you hold it', 'Working days', 'You collect in all', 'You keep each month', 'You pay the first loan', 'Your cash in', 'Your profit', 'Your rent above the ceiling', 'Your yearly yield'];
  const MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
  const VALUE = new RegExp('^(?:-?\\$?\\d[\\d,]{0,14}(?:\\.\\d{1,4})?%?|\\d{1,3} / 100|(?:(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat), )?' + MON + ' (?:\\d{1,2}, )?\\d{4}|None)$');
  const known = new Set(LABELS);
  const good = r => Array.isArray(r) && r.length === 2 && known.has(r[0]) && typeof r[1] === 'string' && VALUE.test(r[1]);
  function make(key, rows){
    if (!Object.prototype.hasOwnProperty.call(TITLES, key)) return '';
    const list = rows.filter(good).slice(0, 12); if (!list.length) return '';
    const d = new Date(), date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return 'v1.' + btoa(JSON.stringify({ k:key, d:date, r:list })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function read(hash){
    try {
      const m = String(hash || '').match(/^#?v1\.([A-Za-z0-9_-]{1,4000})$/); if (!m) return null;
      const o = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!o || !Object.prototype.hasOwnProperty.call(TITLES, o.k) || !/^\d{4}-\d{2}-\d{2}$/.test(o.d) || !Array.isArray(o.r)) return null;
      const rows = o.r.filter(good).slice(0, 12);
      return rows.length ? { title:TITLES[o.k], date:o.d, rows } : null;
    } catch (e) { return null; }
  }
  window.L4Share = { make, read, LABELS };

  // ---------- the public page ----------
  const box = document.getElementById('l4share'); if (!box) return;
  const el = (tag, text, cls) => { const x = document.createElement(tag); if (text != null) x.textContent = text; if (cls) x.className = cls; return x; };
  function show(){
    const data = read(location.hash);
    box.textContent = '';
    if (!data) { box.append(el('h1', 'This link cannot be read'), el('p', 'Ask the person who sent it for a new one.')); return; }
    const when = new Date(data.date + 'T12:00').toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' });
    const list = el('dl');
    data.rows.forEach(([l, v]) => { const row = el('div'); row.append(el('dt', l), el('dd', v)); list.append(row); });
    box.append(el('h1', data.title), el('p', 'Shared on ' + when, 'small'), list,
      el('p', 'These are estimates typed into a calculator. They are not an offer, an appraisal or legal, tax or investment advice. Anyone can edit the numbers in a link, so confirm them with the person who sent it.', 'small'));
  }
  addEventListener('hashchange', show); show();
})();
