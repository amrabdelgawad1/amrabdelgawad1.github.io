/* Homepage additions: call replay, deal board, FAQ filter, roles toggle, phone Book a Call bar */
(function(){
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- call scene: lines from the real Donna call sample ---------- */
  var call = document.querySelector('[data-pv-call]');
  if (call) {
    var STEPS = [
      {t:7,   k:1, s:"This is Kyle and I'm calling about the house on 2250 Maple Hill Drive in Lakeland."},
      {t:31,  k:0, s:"Honestly, I'm not really interested."},
      {t:35,  k:1, s:"Is that like more of a not right now or you would never sell the property?"},
      {t:56,  k:0, s:"No, it's empty right now... The last tenants moved out in spring.", n:['occ','Vacant since spring']},
      {t:75,  k:0, s:"It's really been such a headache.", n:['mot','Tired landlord, lives in Orlando']},
      {t:121, k:0, s:"The air conditioning unit died over the summer.", n:['cond','AC out, roof about 18 years, 90s kitchen']},
      {t:231, k:0, s:"Probably before the end of the year would be ideal.", n:['time','Before the end of the year']},
      {t:333, k:0, s:"Right off the bat, I'm thinking around 190.", n:['ask','$190k (started at about 300)'], st:['Qualified','q']},
      {t:373, k:0, s:"Yeah, I think 4 is fine.", n:['next','Offer call tomorrow, 4 PM'], st:['Offer call booked','ok']}
    ];
    var lines = call.querySelector('.pv-lines'), wave = call.querySelector('.pv-wave'),
        timer = call.querySelector('[data-timer]'), pill = call.querySelector('.pv-pill'),
        bars = [];
    for (var i = 0; i < 30; i++) { var b = document.createElement('span'); wave.appendChild(b); bars.push(b); }
    var secs = 0, step = 0, talking = 0, visible = true;

    function fmt(s){ return Math.floor(s/60) + ':' + ('0' + (s%60)).slice(-2); }
    function esc(s){ return s.replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
    function reset(){
      lines.innerHTML = ''; step = 0; secs = 0;
      call.querySelectorAll('dd').forEach(function(d){ d.textContent = ''; d.classList.remove('new'); });
      pill.textContent = 'On the call'; pill.className = 'pv-pill';
    }
    function next(){
      if (step >= STEPS.length) { reset(); return; }
      var x = STEPS[step++];
      secs = x.t;
      var li = document.createElement('li');
      if (x.k) li.className = 'k';
      li.innerHTML = '<small>' + fmt(x.t) + '</small><span><b>' + (x.k ? 'Kyle' : 'Donna') + '</b>' + esc(x.s) + '</span>';
      lines.appendChild(li);
      while (lines.children.length > 6) lines.removeChild(lines.firstChild);
      wave.className = 'pv-wave ' + (x.k ? 'kyle' : 'donna');
      talking = 9;
      if (x.n) { var d = call.querySelector('dd[data-n="' + x.n[0] + '"]'); d.textContent = x.n[1]; d.classList.remove('new'); void d.offsetWidth; d.classList.add('new'); }
      if (x.st) { pill.textContent = x.st[0]; pill.className = 'pv-pill ' + x.st[1]; }
    }
    function tickWave(){
      bars.forEach(function(b, i){
        var h = talking > 0 ? 6 + Math.abs(Math.sin(i * 1.7 + Date.now() / 140)) * 22 * Math.random() + 4 : 4;
        b.style.height = h + 'px';
      });
      if (talking > 0) talking--;
    }
    reset();
    if (reduce) { STEPS.forEach(function(){ next(); }); var tm0 = call.querySelector('[data-timer]'); if (tm0) tm0.textContent = '6:13'; }
    else {
      next();
      setInterval(function(){ if (!visible) return; secs++; var tm = call.querySelector('[data-timer]'); if (tm) tm.textContent = fmt(secs); }, 1000);
      setInterval(function(){ if (visible) tickWave(); }, 120);
      var hold = 0;
      setInterval(function(){
        if (!visible) return;
        if (step >= STEPS.length) { if (++hold < 3) return; hold = 0; }
        next();
      }, 2500);
      new IntersectionObserver(function(es){ visible = es[0].isIntersecting; }).observe(call);
      /* gentle tilt with the mouse on desktop */
      var rig = call.querySelector('.pv-rig');
      call.addEventListener('pointermove', function(e){
        if (innerWidth <= 960) return;
        var r = call.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        rig.style.transform = 'rotateY(' + (-9 + x * 8) + 'deg) rotateX(' + (4 - y * 6) + 'deg)';
      });
      call.addEventListener('pointerleave', function(){ rig.style.transform = ''; });
    }
  }

  /* ---------- Deal CRM board ---------- */
  var cols = [].slice.call(document.querySelectorAll('.pv-col'));
  if (!cols.length) return;
  /* what each card says in each stage */
  function meta(d, c){
    return [
      '<em>' + d.src + '</em>',
      '<em class="gold">Offer $' + d.offer + 'k sent</em>',
      '<em class="due">Follow up by ' + d.due + '</em>',
      '<em class="gold">Title opened</em>',
      '<em class="green">Closed ' + d.close + '</em>'
    ][c];
  }
  var DEALS = [
    {a:'2250 Maple Hill Dr', p:'Lakeland, FL · Vacant', src:'Cold call', offer:142, due:'3 PM', close:'Dec 18', c:0},
    {a:'14 Birch Ln', p:'Flint, MI · Inherited', src:'SMS reply', offer:58, due:'11 AM', close:'Dec 22', c:0},
    {a:'5 ac off Rt 17', p:'Polk County, FL · Land', src:'Cold call', offer:21, due:'2 PM', close:'Jan 6', c:1},
    {a:'908 Oak St', p:'Tampa, FL · Landlord', src:'Cold call', offer:210, due:'4 PM', close:'Jan 9', c:2},
    {a:'31 Cedar Ct', p:'Toledo, OH · Behind on taxes', src:'Mail', offer:64, due:'10 AM', close:'Jan 12', c:2},
    {a:'77 Elm Ave', p:'Dayton, OH · As is', src:'Cold call', offer:88, due:'1 PM', close:'Dec 30', c:3},
    {a:'420 Pine Rd', p:'Ocala, FL · Seller finance', src:'Referral', offer:175, due:'9 AM', close:'Dec 11', c:4}
  ];
  var SPARE = [
    {a:'63 Walnut Dr', p:'Akron, OH · Divorce', src:'Cold call', offer:96, due:'12 PM', close:'Jan 14'},
    {a:'12 Lake View', p:'Kissimmee, FL · Vacant', src:'SMS reply', offer:185, due:'3 PM', close:'Jan 16'},
    {a:'2 ac lot', p:'Lapeer, MI · Land', src:'Mail', offer:14, due:'5 PM', close:'Jan 20'},
    {a:'145 River Rd', p:'Lansing, MI · Repairs', src:'Cold call', offer:72, due:'11 AM', close:'Jan 21'}
  ], si = 0;
  function el(d){
    var c = document.createElement('div'); c.className = 'pv-card'; c._d = d; paint(c); return c;
  }
  function paint(c){
    var d = c._d;
    c.innerHTML = '<b>' + d.a + '</b><i>' + d.p + '</i>' + meta(d, d.c);
  }
  DEALS.forEach(function(d){ cols[d.c].appendChild(el(d)); });
  function counts(){ cols.forEach(function(c){ c.querySelector('h4 span').textContent = c.querySelectorAll('.pv-card').length; }); }
  counts();

  var CAP = 3; /* most cards a column shows, so the board keeps one height */
  function cnt(c){ return cols[c].querySelectorAll('.pv-card').length; }
  function move(){
    if (cnt(4) >= CAP) { var old = cols[4].querySelectorAll('.pv-card'); old[old.length - 1].remove(); }
    var ok = [0, 1, 2, 3].filter(function(c){ return cnt(c) > 0 && cnt(c + 1) < CAP; });
    if (!ok.length) return;
    /* fill the emptiest stage first so every column stays busy */
    var low = Math.min.apply(null, ok.map(function(c){ return cnt(c + 1); }));
    ok = ok.filter(function(c){ return cnt(c + 1) === low; });
    var from = ok[Math.floor(Math.random() * ok.length)];
    var card = cols[from].querySelector('.pv-card'); if (!card) return;
    var a = card.getBoundingClientRect();
    card._d.c = from + 1; paint(card);
    cols[from + 1].insertBefore(card, cols[from + 1].querySelector('.pv-card'));
    var b = card.getBoundingClientRect();
    card.classList.add('moving');
    card.animate([{transform:'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(1.04)'},{transform:'none'}],
      {duration:850, easing:'cubic-bezier(.2,.8,.2,1)'}).onfinish = function(){ card.classList.remove('moving'); };
    if (cnt(0) < 3) {
      var onBoard = [].map.call(document.querySelectorAll('.pv-card b'), function(b){ return b.textContent; });
      var pool = DEALS.concat(SPARE).filter(function(x){ return onBoard.indexOf(x.a) < 0; });
      if (!pool.length) { counts(); return; }
      var pick = pool[si++ % pool.length];
      var d = Object.assign({}, pick, {c:0}), n = el(d);
      cols[0].appendChild(n); n.animate([{opacity:0, transform:'translateY(-8px)'},{opacity:1, transform:'none'}], {duration:500});
    }
    counts();
  }
  var sys = document.getElementById('how-i-work'), timer = null, done = false;
  new IntersectionObserver(function(es){
    var on = es[0].isIntersecting;
    if (on && !reduce && !timer) timer = setInterval(move, 1900);
    if (!on && timer) { clearInterval(timer); timer = null; }
    if (on && !done) {
      done = true;
      document.querySelectorAll('[data-n-to]').forEach(function(e, i){
        var n = +e.dataset.nTo, t0 = performance.now() + i * 180, dur = reduce ? 0 : 1100;
        (function st(now){ var k = dur ? Math.min(1, Math.max(0, (now - t0) / dur)) : 1; k = 1 - Math.pow(1 - k, 3);
          e.textContent = '$' + Math.round(n * (0.6 + 0.4 * k)).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(st); })(performance.now());
      });
    }
  }, {threshold:.2}).observe(sys);

  var board = document.querySelector('.pv-board');
  function tilt(){
    if (innerWidth <= 960) return;
    var r = sys.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 1.1))), k = 1 - p;
    board.style.transform = 'rotateX(' + (5 + 15 * k) + 'deg) rotateY(' + (-5 - 11 * k) + 'deg) rotateZ(' + (1 + 2 * k) + 'deg)';
  }
  if (!reduce) { addEventListener('scroll', tilt, {passive:true}); tilt(); }
})();

/* FAQ filter and search */
(function(){
  var list = document.querySelector('.pv-faq-list'); if (!list) return;
  var items = [].slice.call(list.querySelectorAll('details')), none = list.querySelector('.pv-faq-none'),
      q = document.querySelector('[data-faq-search]'), f = 'all';
  function run(){
    var term = (q.value || '').trim().toLowerCase(), shown = 0;
    items.forEach(function(d){
      var hit = (f === 'all' || d.dataset.cat === f) && (!term || d.textContent.toLowerCase().indexOf(term) > -1);
      d.hidden = !hit; if (hit) shown++;
      if (term && hit) d.open = true;
    });
    none.hidden = shown > 0;
  }
  document.querySelectorAll('.pv-chips button').forEach(function(b){
    b.addEventListener('click', function(){
      document.querySelectorAll('.pv-chips button').forEach(function(x){ x.classList.toggle('on', x === b); });
      f = b.dataset.f; run();
    });
  });
  q.addEventListener('input', run);
})();

/* Experience: reveal the older roles */
(function(){
  var btn = document.querySelector('[data-more-roles]'); if (!btn) return;
  btn.addEventListener('click', function(){
    document.querySelectorAll('.pv-more').forEach(function(a){ a.hidden = false; });
    btn.parentNode.remove();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });
})();

/* Book a Call bar: shows after the hero, hides near the booking section */
(function(){
  var bar = document.querySelector('[data-pv-bar]'); if (!bar) return;
  var hero = document.getElementById('hero'), book = document.getElementById('lets-talk'), msg = document.getElementById('message');
  function upd(){
    var past = hero.getBoundingClientRect().bottom < 0;
    var near = [book, msg].some(function(el){ if (!el) return false; var r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
    bar.classList.toggle('on', past && !near);
  }
  addEventListener('scroll', upd, {passive:true}); upd();
})();
