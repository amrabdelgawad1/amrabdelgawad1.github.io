// Wholesaling Your Own Deals course: the interactive pieces inside the lessons (copied from the Dispositions course, Dec 2026).
// A lesson's HTML (from the private own/content.json) marks each piece as
//   <div class="dw" data-w="TYPE" data-id="STABLE-ID"><script type="application/json">{...}</script></div>
// The JSON is data only, never run. This file turns each mark into the piece once the player draws the page.
// Types: flip (flip cards), steps (stepper), quiz (lesson quiz, pass 80%, shows right/wrong and why, never the right option),
// read / respond / run (practice drills, like the Acquisitions Playbook), scenario (branching case), tool (deal calculators).
// What each person does saves on their device (localStorage), per person, and adds XP shown at the top of the lesson.
(function(){
  'use strict';
  const main = document.getElementById('cpMain'); if (!main) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const money = n => isFinite(n) ? (n < 0 ? '−$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US') : '–';
  const pct = n => isFinite(n) ? (Math.round(n * 10) / 10) + '%' : '–';
  const XP = { flip:5, steps:5, read:10, respond:10, run:20, scenario:15, tool:5, quizPass:30 };

  // ---------- saved state, per person ----------
  const uid = () => (window.LH_DB && window.LH_DB.uid) || 'me';
  const KEY = () => 'dw1:' + uid() + ':own1';
  let S = null;
  function st(){ if (!S || S._u !== uid()) { try { S = JSON.parse(localStorage.getItem(KEY()) || 'null'); } catch(e){ S = null; } if (!S || !S.w) S = { w:{} }; S._u = uid(); } return S; }
  const W = id => st().w[id] || (st().w[id] = {});
  function save(){ try { localStorage.setItem(KEY(), JSON.stringify(st())); } catch(e){} xpBadge(); }
  function award(id, kind){ const w = W(id); if (w.xp) return; w.xp = XP[kind] || 5; save(); }
  const totalXp = () => Object.values(st().w).reduce((a, w) => a + (w.xp || 0), 0);
  function xpBadge(){
    const host = main.querySelector('.cp-tools .cp-meta'); if (!host) return;
    let b = host.querySelector('.dw-xp'); if (!b) { b = document.createElement('span'); b.className = 'dw-xp'; host.appendChild(b); }
    b.textContent = '⚡ ' + totalXp() + ' XP';
    b.title = 'XP from the quizzes, drills and tools in this course (saved on this device)';
  }
  const cfg = el => { try { return JSON.parse((el.querySelector('script[type="application/json"]') || {}).textContent || '{}'); } catch(e){ return {}; } };
  const head = (kind, title, id) => `<div class="dw-head"><span class="dw-kind">${esc(kind)}</span><b>${esc(title || '')}</b><span class="dw-done"${W(id).xp ? '' : ' hidden'}>✓ Done · +${W(id).xp || 0} XP</span></div>`;
  function markDone(el, id, kind){ award(id, kind); const d = el.querySelector('.dw-done'); if (d) { d.hidden = false; d.textContent = '✓ Done · +' + W(id).xp + ' XP'; } }

  // ---------- flip cards ----------
  function flip(el, c, id){
    const w = W(id); w.seen = w.seen || {};
    el.innerHTML = head('Flip cards', c.title || 'Tap each card to see the meaning', id) + `<div class="dw-cards">${c.cards.map((x, i) => `
      <button type="button" class="dw-card${w.seen[i] ? ' seen' : ''}" data-i="${i}" aria-pressed="false"><span class="dw-f">${esc(x[0])}</span><span class="dw-b">${esc(x[1])}</span></button>`).join('')}</div>`;
    el.addEventListener('click', e => {
      const b = e.target.closest('.dw-card'); if (!b) return;
      const on = b.classList.toggle('flipped'); b.setAttribute('aria-pressed', on); b.classList.add('seen');
      w.seen[b.dataset.i] = 1; save();
      if (Object.keys(w.seen).length >= c.cards.length) markDone(el, id, 'flip');
    });
  }

  // ---------- stepper ----------
  function steps(el, c, id){
    let i = 0; const n = c.steps.length;
    const draw = () => {
      const s = c.steps[i];
      el.querySelector('.dw-stepbody').innerHTML = `<div class="dw-dots">${c.steps.map((x, j) => `<button type="button" class="dw-dot${j === i ? ' on' : ''}${j < i ? ' past' : ''}" data-go="${j}" aria-label="Step ${j + 1}">${j + 1}</button>`).join('')}</div>
        <h4>${esc(s.h)}</h4><div class="dw-stepb">${s.b}</div>
        <div class="dw-row"><button type="button" class="btn ghost" data-prev${i ? '' : ' disabled'}>← Back</button><span class="dw-meta">Step ${i + 1} of ${n}</span><button type="button" class="btn" data-next>${i + 1 < n ? 'Next →' : 'Finish'}</button></div>`;
    };
    el.innerHTML = head('Step by step', c.title, id) + '<div class="dw-stepbody"></div>';
    el.addEventListener('click', e => {
      if (e.target.closest('[data-next]')) { if (i + 1 < n) { i++; draw(); } else markDone(el, id, 'steps'); }
      else if (e.target.closest('[data-prev]')) { if (i) { i--; draw(); } }
      else { const d = e.target.closest('[data-go]'); if (d) { i = +d.dataset.go; draw(); } }
    });
    draw();
  }

  // ---------- lesson quiz: right or wrong and why; the right option is never shown ----------
  function quiz(el, c, id){
    const w = W(id), n = c.qs.length, pass = c.pass || 80, need = Math.ceil(n * pass / 100);
    let ans = {}, pick = {};   // ans[j]: true/false once answered; pick[j]: the option chosen
    const draw = () => {
      const done = Object.keys(ans).length, right = Object.values(ans).filter(Boolean).length;
      el.innerHTML = head('Lesson quiz', n + ' questions · pass ' + need + ' of ' + n + ' (' + pass + '%)', id) +
        `<p class="dw-meta">${w.best != null ? `Best: <b>${w.best} of ${n}</b>${w.passed ? ' · <span class="dw-ok">Passed ✓</span>' : ''} · Last: ${w.last} of ${n} · ` : ''}Pick an answer to see if it’s right and why. Passed stays passed; you can retake any time.</p>` +
        c.qs.map((q, j) => {
          const a = ans[j];
          return `<div class="dw-q${a == null ? '' : a ? ' ok' : ' no'}"><p><b>${j + 1}.</b> ${esc(q.q)}</p><div class="dw-opts">${q.o.map((o, k) =>
            `<button type="button" class="dw-opt${a != null && pick[j] === k ? (a ? ' ok' : ' no') : ''}" data-q="${j}" data-o="${k}"${a != null ? ' disabled' : ''}>${'ABCD'[k]}. ${esc(o)}</button>`).join('')}</div>
            ${a == null ? '' : `<p class="dw-fb"><b>${a ? 'Right.' : 'Not quite.'}</b> ${a ? esc(q.why) : 'Think about why, and look back at the part this question comes from. You can retake the quiz.'}</p>`}</div>`; }).join('') +
        (done === n ? `<div class="dw-result ${right >= need ? 'ok' : 'no'}"><b>${right} of ${n} right.</b> ${right >= need ? 'Passed.' : 'You need ' + need + ' of ' + n + ' to pass.'} <button type="button" class="btn ghost" data-retake>Retake</button></div>` : '');
    };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-retake]')) { ans = {}; pick = {}; draw(); return; }
      const b = e.target.closest('[data-o]'); if (!b || b.disabled) return;
      const j = +b.dataset.q, k = +b.dataset.o; ans[j] = k === c.qs[j].c; pick[j] = k;
      if (Object.keys(ans).length === n) {
        const r = Object.values(ans).filter(Boolean).length; w.last = r; w.best = Math.max(w.best || 0, r);
        if (r >= need) { w.passed = true; award(id, 'quizPass'); } save();
      }
      const y = window.scrollY; draw(); window.scrollTo(0, y);
    });
    draw();
  }

  // ---------- drills ----------
  function read(el, c, id){
    el.innerHTML = head('Practice · Read', c.title, id) + (c.intro ? `<p class="dw-meta">${esc(c.intro)}</p>` : '') +
      `<div class="ds-talk">${c.lines.map(([who, say]) => `<div class="ds-line${who === 'You' ? ' ds-you' : ''}"><b>${esc(who)}</b><span>${esc(say)}</span></div>`).join('')}</div>
      <div class="dw-row"><span class="dw-meta">Say your lines out loud twice, at a calm pace, as if you’re on the call.</span><button type="button" class="btn" data-said>I said it out loud</button></div>`;
    el.addEventListener('click', e => { if (e.target.closest('[data-said]')) markDone(el, id, 'read'); });
  }
  function respond(el, c, id){
    let pick = null;
    const draw = () => {
      el.innerHTML = head('Practice · Respond', c.title, id) + `<div class="ds-line"><b>${esc(c.who || 'Buyer')}</b><span>“${esc(c.them)}”</span></div>
        <p class="dw-meta">What do you say back?</p><div class="dw-opts">${c.opts.map((o, k) => `<button type="button" class="dw-opt${pick === k ? (o.ok ? ' ok' : ' no') : ''}" data-k="${k}">${esc(o.t)}</button>`).join('')}</div>
        ${pick == null ? '' : `<p class="dw-fb"><b>${c.opts[pick].ok ? 'Strong reply.' : 'Not this one.'}</b> ${esc(c.opts[pick].why)}</p>`}`;
      const d = el.querySelector('.dw-done'); if (d && W(id).xp) d.hidden = false;
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; pick = +b.dataset.k; if (c.opts[pick].ok) award(id, 'respond'); draw(); });
    draw();
  }
  function run(el, c, id){
    const w = W(id); let phase = 0;
    const draw = () => {
      el.innerHTML = head('Practice · Run the call', c.title, id) + `<div class="dw-brief"><p><b>Who:</b> ${esc(c.who)}</p><p><b>Your goal:</b> ${esc(c.goal)}</p>
        ${c.know && c.know.length ? `<p><b>What you know:</b></p><ul>${c.know.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` +
        (phase === 0 ? `<p class="dw-meta">Run it out loud with a partner playing the other side (give them the hidden card), or say both sides yourself. Then tap finish.</p><div class="dw-row"><button type="button" class="btn ghost" data-partner>Show the partner card</button><button type="button" class="btn" data-fin>I ran the call</button></div>`
        : phase === 1 ? `<div class="dw-hidden"><b>Partner card (what the other side knows)</b><ul>${c.hidden.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><div class="dw-row"><button type="button" class="btn" data-fin>I ran the call</button></div>`
        : `<div class="dw-hidden"><b>What the other side knew</b><ul>${c.hidden.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
           <p><b>Score yourself:</b></p><div class="dw-checks">${c.score.map((s, k) => `<label><input type="checkbox" data-s="${k}"${(w.s || {})[k] ? ' checked' : ''}> ${esc(s)}</label>`).join('')}</div>
           <p class="dw-meta" data-tot>${Object.values(w.s || {}).filter(Boolean).length} of ${c.score.length}</p>`);
      const d = el.querySelector('.dw-done'); if (d && w.xp) d.hidden = false;
    };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-partner]')) { phase = 1; draw(); }
      else if (e.target.closest('[data-fin]')) { phase = 2; award(id, 'run'); draw(); }
    });
    el.addEventListener('change', e => { const x = e.target.closest('[data-s]'); if (!x) return; w.s = w.s || {}; w.s[x.dataset.s] = x.checked; save(); const t = el.querySelector('[data-tot]'); if (t) t.textContent = Object.values(w.s).filter(Boolean).length + ' of ' + c.score.length; });
    draw();
  }

  // ---------- branching scenario ----------
  function scenario(el, c, id){
    let at = c.start || 'a', path = [];
    const draw = () => {
      const node = c.nodes[at];
      el.innerHTML = head('Scenario', c.title, id) + path.map(p => `<p class="dw-path">→ ${esc(p)}</p>`).join('') +
        `<div class="dw-scene${node.end ? ' end-' + node.end : ''}"><p>${esc(node.text)}</p></div>` +
        (node.end ? `<p class="dw-fb"><b>${node.end === 'good' ? 'Strong outcome.' : node.end === 'ok' ? 'It works, with a cost.' : 'This one hurts.'}</b> ${esc(node.why || '')}</p><div class="dw-row"><button type="button" class="btn ghost" data-again>Try a different path</button></div>`
          : `<div class="dw-opts">${node.choices.map((ch, k) => `<button type="button" class="dw-opt" data-c="${k}">${esc(ch.t)}</button>`).join('')}</div>`);
      const d = el.querySelector('.dw-done'); if (d && W(id).xp) d.hidden = false;
    };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-again]')) { at = c.start || 'a'; path = []; draw(); return; }
      const b = e.target.closest('[data-c]'); if (!b) return;
      const ch = c.nodes[at].choices[+b.dataset.c]; path.push(ch.t); at = ch.to;
      if (c.nodes[at].end === 'good') award(id, 'scenario');
      draw();
    });
    draw();
  }

  // ---------- deal tools ----------
  const DAYNAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fmtD = d => DAYNAMES[d.getDay()] + ' ' + d.toLocaleDateString('en-US', { month:'short', day:'numeric' });
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const weekend = d => d.getDay() === 0 || d.getDay() === 6;
  const backToFri = d => { let x = new Date(d); while (weekend(x)) x = addD(x, -1); return x; };
  const TOOLS = {
    days:{ t:'Deal day counter', f:[['date', 'Day 0 (contract fully signed)', '2026-09-24', 'date'], ['insp', 'Inspection period (days)', 14], ['close', 'Closing (days after Day 0)', 21]],
      out:v => { const d0 = new Date(v.date + 'T12:00'); if (isNaN(d0)) return '<p>Pick a date.</p>';
        const row = (label, n, note) => { const d = addD(d0, n), w = weekend(d); return `<tr><td>${esc(label)}</td><td>Day ${n}</td><td>${fmtD(d)}${w ? ' <span class="dw-warn">weekend</span>' : ''}</td><td>${w && note ? esc(note) + ' ' + fmtD(backToFri(d)) : ''}</td></tr>`; };
        const gng = v.insp - 2;
        return `<table class="dw-t"><tr><th>Step</th><th>Day</th><th>Date</th><th>If it’s a weekend</th></tr>${row('Title-open check', 2, 'Do it the business day before:')}${row('Buyer deposit at title (target)', 9, 'Move it up to')}${row('Go/no-go call (2 days before the end)', gng, 'Hold it on')}${row('Inspection period ends', v.insp, '')}${row('Closing', v.close, 'Check the contract; title is usually closed. Ask acq about')}</table>`; } },
    funnel:{ t:'Rejection math', f:[['conv', 'Owners you talk to', 100], ['lead', 'Of those, % who become real leads', 10], ['offer', 'Of leads, % who take an offer conversation', 40], ['sign', 'Of offer talks, % who sign', 25]],
      out:v => { const leads = v.conv * v.lead / 100, offers = leads * v.offer / 100, signed = offers * v.sign / 100, per = signed > 0 ? v.conv / signed : Infinity;
        return `<table class="dw-t"><tr><td>Real leads</td><td><b>${Math.round(leads * 10) / 10}</b></td></tr><tr><td>Offer conversations</td><td><b>${Math.round(offers * 10) / 10}</b></td></tr><tr><td>Signed contracts</td><td><b>${Math.round(signed * 100) / 100}</b></td></tr></table><p class="dw-big">${isFinite(per) ? Math.round(per) + ' conversations per contract' : 'No contracts at these rates'}</p><p class="dw-meta">Example rates only. Track your own for two to four weeks, then put the real ones here. Not every contract closes.</p>`; } },
    window:{ t:'Calling window in Cairo', f:[['behind', 'Hours the homeowner is behind Cairo (Eastern: 7, or 6 for a few weeks)', 7], ['from', 'Window opens (homeowner time, 24h)', 9], ['to', 'Window closes (homeowner time, 24h)', 20]],
      out:v => { const h = n => { const x = ((Math.round(n) % 24) + 24) % 24, ap = x < 12 ? 'AM' : 'PM', d = x % 12 === 0 ? 12 : x % 12; return d + ' ' + ap; };
        return `<p class="dw-big">${h(v.from + v.behind)} to ${h(v.to + v.behind)} Cairo</p><p>${h(v.from)} to ${h(v.to)} for the homeowner, ${v.behind} hours behind Cairo.</p><p class="dw-meta">Federal limit: 8 AM to 9 PM homeowner time. Wexley uses 9 AM to 8 PM. Texas Sundays: noon to 9 PM only. Alabama and Louisiana: no Sundays or state holidays.</p>`; } },
    fee:{ t:'Fee and split', f:[['price', 'Buyer price ($)', 91500], ['contract', 'Contract price with the seller ($)', 74000], ['ridge', 'Company share (%)', 60], ['acq', 'Acq rep share (%)', 20], ['dsp', 'Dispo rep share (%)', 20]],
      out:v => { const fee = v.price - v.contract; return `<p class="dw-big">${money(fee)} fee</p><p>${money(v.price)} − ${money(v.contract)}. Company ${money(fee * v.ridge / 100)} · acq ${money(fee * v.acq / 100)} · you ${money(fee * v.dsp / 100)}${v.ridge + v.acq + v.dsp !== 100 ? ' <span class="dw-warn">shares add to ' + (v.ridge + v.acq + v.dsp) + '%</span>' : ''}</p>`; } },
    title:{ t:'Can the seller close at this price?', f:[['contract', 'Contract price ($)', 74000], ['mort', 'Mortgage payoff ($)', 0], ['liens', 'Liens and judgments ($)', 400], ['tax', 'Taxes owed or prorated ($)', 1455], ['cost', 'Seller closing costs ($)', 0]],
      out:v => { const owed = v.mort + v.liens + v.tax + v.cost, net = v.contract - owed;
        return `<p class="dw-big ${net >= 0 ? 'dw-ok' : 'dw-bad'}">${net >= 0 ? 'Seller nets ' + money(net) : 'Short by ' + money(-net)}</p><p>${money(v.contract)} − ${money(owed)} owed.</p><p>${net >= 0 ? 'Payoffs fit inside the price, so title can pay them from the sale. Clean enough on money; still check ownership and authority to sign.' : 'The seller can’t deliver clear title at this price without bringing money or a lender agreeing to take less (a short sale). Don’t launch. Tell your manager and acq.'}</p>`; } },
    kpi:{ t:'KPI calculator', f:[['viewers', 'Unique buyers who viewed', 53], ['offers', 'Written offers', 17], ['final', 'Deals with a final result', 6], ['lost', 'Of those, did not close', 2], ['signed', 'Deals with a signed buyer', 5], ['lostSigned', 'Signed but did not close', 1], ['fees', 'Fees on funded deals ($)', 54500], ['funded', 'Funded deals', 4]],
      out:v => `<table class="dw-t"><tr><td>Show-to-offer</td><td><b>${pct(v.offers / v.viewers * 100)}</b></td></tr><tr><td>Overall fall-through</td><td><b>${pct(v.lost / v.final * 100)}</b></td></tr><tr><td>Post-assignment fall-through</td><td><b>${pct(v.lostSigned / v.signed * 100)}</b></td></tr><tr><td>Average fee</td><td><b>${money(v.fees / v.funded)}</b></td></tr></table>` },
    score:{ t:'Market scorecard', f:[['price', 'Price point (1 to 5)', 3], ['inv', 'Investor activity (1 to 5)', 3], ['buyers', 'Cash-buyer volume (1 to 5)', 3], ['dom', 'Days on market (1 to 5)', 3], ['rent', 'Rental demand (1 to 5)', 3], ['legal', 'Legal friendliness (1 to 5)', 3]],
      out:v => { const ks = ['price','inv','buyers','dom','rent','legal'], bad = ks.some(k => !(v[k] >= 1 && v[k] <= 5)), tot = ks.reduce((a, k) => a + (v[k] || 0), 0);
        return `<p class="dw-big">${tot} out of 30</p>${bad ? '<p><span class="dw-warn">Each score must be between 1 and 5.</span></p>' : ''}${v.legal <= 2 ? '<p><span class="dw-warn">Legal friendliness is a filter. A low score here means park this market for now.</span></p>' : ''}<p class="dw-meta">Example scores only. The total is a guide, not a command. Ask one more question: can I build real knowledge of this market in the next 30 days?</p>`; } },
    hit:{ t:'Records to right-party contacts', f:[['rec', 'Records you send to the provider', 1000], ['hit', 'Hit rate (% of records that return a number)', 90], ['rp', 'Right-party rate (% of returned numbers that reach the owner)', 18]],
      out:v => { const nums = v.rec * v.hit / 100, own = nums * v.rp / 100;
        return `<table class="dw-t"><tr><td>Records with a number</td><td><b>${Math.round(nums).toLocaleString('en-US')}</b></td></tr><tr><td>Owners actually reached</td><td><b>${Math.round(own).toLocaleString('en-US')}</b></td></tr><tr><td>Cost to reach one owner</td><td><b>${own > 0 ? Math.round(v.rec / own * 10) / 10 + ' records' : '–'}</b></td></tr></table><p class="dw-meta">Example rates only. A high hit rate shows coverage, not accuracy. Track the right-party rate from your own calls.</p>`; } },
    mao:{ t:'Buyer price and MAO', f:[['arv', 'ARV ($)', 180000], ['pct', 'Buyer percentage (%)', 70], ['repairs', 'Estimated repairs ($)', 35000], ['fee', 'Your target fee ($)', 10000]],
      out:v => { const all = v.arv * v.pct / 100, buyer = all - v.repairs, mao = buyer - v.fee;
        return `<table class="dw-t"><tr><td>Buyer all-in target</td><td><b>${money(all)}</b></td></tr><tr><td>Price your buyer can pay</td><td><b>${money(buyer)}</b></td></tr></table><p class="dw-big ${mao > 0 ? 'dw-ok' : 'dw-bad'}">MAO ${money(mao)}</p><p>${money(v.arv)} × ${v.pct}% − ${money(v.repairs)} − ${money(v.fee)}.</p><p class="dw-meta">${mao > 0 ? 'Open below this number if you like, never above it.' : 'No room for a fee at these numbers. Do not sign.'} Example values only.</p>`; } },
    budget:{ t:'Monthly budget', f:[['team', 'Team ($)', 6000], ['data', 'Data and lists ($)', 1200], ['skip', 'Skip tracing ($)', 600], ['dnc', 'DNC scrubbing ($)', 200], ['dialer', 'Dialer seats ($)', 900], ['crm', 'CRM ($)', 300], ['phone', 'Phone numbers and texting ($)', 400], ['mail', 'Direct mail or ads ($)', 0], ['software', 'E-signature and software ($)', 200], ['agent', 'Registered agent and compliance ($)', 200], ['pro', 'Professional fees ($)', 1000], ['reserve', 'Reserve for slow months ($)', 1000]],
      out:v => { const tot = Object.values(v).reduce((a, n) => a + (isFinite(n) ? n : 0), 0), team = v.team || 0;
        return `<p class="dw-big">${money(tot)} a month</p><p>${money(team)} is team cost (${tot > 0 ? pct(team / tot * 100) : '–'} of the total).</p><p class="dw-meta">Example values. Replace each line with a current quote before you rely on it.</p>`; } },
    unit:{ t:'One month, unit economics', f:[['spend', 'Total spend ($)', 12000], ['leads', 'Leads', 120], ['l2c', 'Lead to contract (%)', 5], ['c2cl', 'Contract to closed (%)', 67], ['fee', 'Average fee ($)', 9000]],
      out:v => { const con = Math.round(v.leads * v.l2c / 100), deals = Math.round(con * v.c2cl / 100), rev = deals * v.fee, per = deals > 0 ? v.spend / deals : NaN;
        return `<table class="dw-t"><tr><td>Contracts</td><td><b>${Math.round(con * 10) / 10}</b></td></tr><tr><td>Closed deals</td><td><b>${Math.round(deals * 10) / 10}</b></td></tr><tr><td>Revenue</td><td><b>${money(rev)}</b></td></tr><tr><td>Cost per lead</td><td><b>${v.leads > 0 ? money(v.spend / v.leads) : '–'}</b></td></tr><tr><td>Cost per deal</td><td><b>${money(per)}</b></td></tr></table><p class="dw-big ${rev - v.spend >= 0 ? 'dw-ok' : 'dw-bad'}">${rev - v.spend >= 0 ? 'Profit ' : 'Loss '}${money(Math.abs(rev - v.spend))}</p><p class="dw-meta">Before taxes and overhead. Example values. Contracts and deals are rounded to whole numbers.</p>`; } },
    pay:{ t:'Compare pay plans', f:[['deals', 'Funded deals a month', 4], ['fee', 'Average fee ($)', 13000], ['b1', 'Plan A: base ($)', 3500], ['per', 'Plan A: per deal ($)', 1000], ['b2', 'Plan B: base ($)', 2500], ['p2', 'Plan B: % of fees', 10], ['p3', 'Plan C: commission only (%)', 20]],
      out:v => { const fees = v.deals * v.fee, a = v.b1 + v.deals * v.per, b = v.b2 + fees * v.p2 / 100, c = fees * v.p3 / 100, mx = Math.max(a, b, c) || 1;
        const bar = (l, x) => `<div class="dw-bar"><span>${esc(l)}</span><i style="width:${Math.max(2, x / mx * 100)}%"></i><b>${money(x)}</b></div>`;
        return `<p class="dw-meta">${money(fees)} in funded fees this month.</p>${bar('A: base + per deal', a)}${bar('B: base + % of fees', b)}${bar('C: commission only', c)}<p class="dw-meta">A month with 0 deals pays A ${money(v.b1)}, B ${money(v.b2)}, C $0.</p>`; } }
  };
  function tool(el, c, id){
    const T = TOOLS[c.kind]; if (!T) return;
    const w = W(id); w.v = w.v || {};
    const val = (k, d) => w.v[k] != null ? w.v[k] : d;
    el.innerHTML = head('Tool', c.title || T.t, id) + (c.intro ? `<p class="dw-meta">${esc(c.intro)}</p>` : '') +
      `<div class="dw-form">${T.f.map(([k, l, d, type]) => `<label><span>${esc(l)}</span><input type="${type || 'number'}" ${type ? '' : 'inputmode="decimal" step="any"'} data-k="${k}" value="${esc(val(k, (c.values || {})[k] != null ? c.values[k] : d))}"></label>`).join('')}</div><div class="dw-out"></div>`;
    const calc = () => {
      const v = {}; el.querySelectorAll('[data-k]').forEach(i => { v[i.dataset.k] = i.type === 'date' ? i.value : +i.value; });
      el.querySelector('.dw-out').innerHTML = T.out(v);
    };
    el.addEventListener('input', e => { const i = e.target.closest('[data-k]'); if (!i) return; w.v[i.dataset.k] = i.value; save(); calc(); award(id, 'tool'); const d = el.querySelector('.dw-done'); if (d) { d.hidden = false; d.textContent = '✓ Done · +' + W(id).xp + ' XP'; } });
    calc();
  }

  const KINDS = { flip, steps, quiz, read, respond, run, scenario, tool };
  function enhance(){
    main.querySelectorAll('.dw:not(.on)').forEach(el => {
      const k = KINDS[el.dataset.w], id = el.dataset.id; el.classList.add('on');
      if (!k || !id) return;
      try { k(el, cfg(el), id); } catch(e) { el.innerHTML = '<p class="dw-meta">This practice piece couldn’t load. Refresh the page.</p>'; }
    });
    xpBadge();
  }
  new MutationObserver(enhance).observe(main, { childList:true });
  enhance();
})();
