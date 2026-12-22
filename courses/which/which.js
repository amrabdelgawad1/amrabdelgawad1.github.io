(function(){
  const C = { cold:['The Cold Calling Playbook','Opening calls, handling objections and booking the next step.'],
    lead:['The Lead Management Playbook','Following up, keeping a pipeline clean and moving sellers forward.'],
    course:['The Acquisitions Playbook','The full acquisitions seat, from first call to signed contract.'],
    own:['Wholesaling Your Own Deals','Finding, contracting and assigning your own deals.'],
    dsp:['The Dispositions Playbook','Selling contracts to buyers. Waitlist for now.'],
    mkt:['Marketing','Getting sellers and clients to come to you.'] };
  const Q = [
    ['What do you want to do?', [['Get hired to make calls',{cold:3,lead:1}],['Move up from calling',{lead:2,course:2}],['Do my own deals',{own:3,course:1,dsp:1}],['Bring in more leads or clients',{mkt:4}]]],
    ['How much real estate calling have you done?', [['None yet',{cold:2}],['Some, up to a year',{lead:2,cold:1}],['More than a year',{course:2,own:1}]]],
    ['Which part do you find hardest?', [['Starting the conversation',{cold:2}],['Following up',{lead:2}],['Numbers, offers and contracts',{course:2,own:1}],['Finding a buyer',{dsp:3,own:1}]]] ];
  const box = document.getElementById('wq'); let n = 0, score = {};
  function el(tag, text){ const e = document.createElement(tag); if (text) e.textContent = text; return e; }
  function show(){
    box.textContent = '';
    if (n === Q.length) {
      const top = Object.keys(score).sort((a, b) => score[b] - score[a]).slice(0, 2);
      box.append(el('h2', 'Start with ' + C[top[0]][0]), el('p', C[top[0]][1]));
      const a = el('a', 'See the course'); a.className = 'btn btn-primary'; a.href = '/courses/c/?id=' + top[0]; box.append(a);
      if (top[1]) { const p = el('p', 'Also worth a look: '); const l = el('a', C[top[1]][0]); l.href = '/courses/c/?id=' + top[1]; p.append(l); box.append(p); }
      const r = el('button', 'Start again'); r.className = 'btn btn-ghost btn-sm'; r.type = 'button'; r.onclick = () => { n = 0; score = {}; show(); }; box.append(r);
      return;
    }
    box.append(el('p', 'Question ' + (n + 1) + ' of ' + Q.length), el('h2', Q[n][0]));
    Q[n][1].forEach(([label, pts]) => { const b = el('button', label); b.type = 'button'; b.className = 'btn btn-ghost'; b.style.margin = '0 8px 8px 0';
      b.onclick = () => { for (const k in pts) score[k] = (score[k] || 0) + pts[k]; n++; show(); }; box.append(b); });
  }
  show();
})();
