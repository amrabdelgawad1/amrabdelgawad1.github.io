(function(){
  const CHECKS = [
    [10, /\b(this is|my name is|i'm|i am)\b/i, 'Say who you are early.'],
    [10, /\b(calling about|reason (for|i'm)|the (house|property|land|lot) (on|at))\b/i, 'Say why you are calling and name the property.'],
    [10, /\b(is (now|this) (a )?(good|bad|okay|ok)|got a minute|do you have (a|two)|did i catch)/i, 'Ask if now is a good time.'],
    [15, /(thinking about selling|why (are you|sell)|what has you|what would selling)/i, 'Ask why they might sell.'],
    [10, /(how soon|timeline|when would|by when)/i, 'Ask about timing.'],
    [10, /(condition|roof|repairs?|updated|furnace)/i, 'Ask about the condition.'],
    [10, /(price|number in mind|how much)/i, 'Ask if they have a price in mind, after the other questions.'],
    [15, /(tomorrow|call (you )?back|appointment|what time|schedule|set up)/i, 'End by booking a clear next step with a time.'],
  ];
  const f = document.getElementById('rs'), out = document.getElementById('out');
  f.addEventListener('submit', e => {
    e.preventDefault();
    const t = document.getElementById('txt').value;
    let score = 0; const good = [], fix = [];
    CHECKS.forEach(([p, re, tip]) => { if (re.test(t)) { score += p; good.push(tip); } else fix.push(tip); });
    const q = (t.match(/\?/g) || []).length;
    if (q >= 5) score += 10; else fix.push('Ask more questions. Yours has ' + q + '.');
    if (/(guarantee|today only|act now|last chance|you have to)/i.test(t)) { score = Math.max(0, score - 15); fix.push('Drop pressure lines and guarantees.'); }
    if (t.split(/\s+/).length > 450) fix.push('It is long. Cut anything you would not say to a neighbour.');
    out.hidden = false; out.textContent = '';
    const big = document.createElement('p'); big.className = 'tl-big'; big.textContent = score + ' / 100'; out.append(big);
    [['Fix these', fix], ['Already there', good]].forEach(([h, l]) => { if (!l.length) return; const h2 = document.createElement('h3'), ul = document.createElement('ul'); h2.textContent = h; l.forEach(x => { const li = document.createElement('li'); li.textContent = x; ul.append(li); }); out.append(h2, ul); });
    window.toolResult && window.toolResult('rate-my-script');
  });
})();
