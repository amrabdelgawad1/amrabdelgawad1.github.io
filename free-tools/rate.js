(function(){
  const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
  const CHECKS = [
    [10, /\b(this is|my name is|i'm|i am)\b/i, T('Say who you are early.', 'قول انت مين من الأول.')],
    [10, /\b(calling about|reason (for|i'm)|the (house|property|land|lot) (on|at))\b/i, T('Say why you are calling and name the property.', 'قول بتتصل ليه وسمّي العقار.')],
    [10, /\b(is (now|this) (a )?(good|bad|okay|ok)|got a minute|do you have (a|two)|did i catch)/i, T('Ask if now is a good time.', 'اسأل لو الوقت مناسب.')],
    [15, /(thinking about selling|why (are you|sell)|what has you|what would selling)/i, T('Ask why they might sell.', 'اسأل ليه ممكن يبيعوا.')],
    [10, /(how soon|timeline|when would|by when)/i, T('Ask about timing.', 'اسأل عن التوقيت.')],
    [10, /(condition|roof|repairs?|updated|furnace)/i, T('Ask about the condition.', 'اسأل عن حالة العقار.')],
    [10, /(price|number in mind|how much)/i, T('Ask if they have a price in mind, after the other questions.', 'اسأل لو في دماغهم سعر، بعد باقي الأسئلة.')],
    [15, /(tomorrow|call (you )?back|appointment|what time|schedule|set up)/i, T('End by booking a clear next step with a time.', 'اختم بخطوة جاية واضحة بميعاد.')],
  ];
  const f = document.getElementById('rs'), out = document.getElementById('out');
  f.addEventListener('submit', e => {
    e.preventDefault();
    const t = document.getElementById('txt').value;
    let score = 0; const good = [], fix = [];
    CHECKS.forEach(([p, re, tip]) => { if (re.test(t)) { score += p; good.push(tip); } else fix.push(tip); });
    const q = (t.match(/\?/g) || []).length;
    if (q >= 5) score += 10; else fix.push(T('Ask more questions. Yours has ' + q + '.', 'اسأل أسئلة أكتر. السكريبت فيه ' + q + ' بس.'));
    if (/(guarantee|today only|act now|last chance|you have to)/i.test(t)) { score = Math.max(0, score - 15); fix.push(T('Drop pressure lines and guarantees.', 'شيل جمل الضغط والضمانات.')); }
    if (t.split(/\s+/).length > 450) fix.push(T('It is long. Cut anything you would not say to a neighbour.', 'السكريبت طويل. شيل أي حاجة مش هتقولها لجارك.'));
    out.hidden = false; out.textContent = '';
    const big = document.createElement('p'); big.className = 'tl-big'; big.textContent = score + ' / 100'; out.append(big);
    [[T('Fix these', 'صلّح دول'), fix], [T('Already there', 'موجود بالفعل'), good]].forEach(([h, l]) => { if (!l.length) return; const h2 = document.createElement('h3'), ul = document.createElement('ul'); h2.textContent = h; l.forEach(x => { const li = document.createElement('li'); li.textContent = x; ul.append(li); }); out.append(h2, ul); });
    window.toolResult && window.toolResult('rate-my-script');
  });
})();
