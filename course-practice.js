// Round RP2 (Dec 14 2026): "Practice this" at the end of each Cold Calling and Lead Management module.
// On a module's recap and on its quiz results, a card opens AI roleplay (/app#roleplay/ID) on the practice seller that fits
// the module best, with a second one to try. The roleplay page puts that seller first and marks it.
// The scenario ids are rows of roleplay_scenarios (Call scoring > practice scenarios). To change a match, change the ids here;
// if a scenario is switched off, the roleplay page says so and shows the others. Titles here are only the button's words.
// Loaded by /app/cold/ and /app/lead/ after /app/course/player.js. It watches #cpMain, so player.js needs no change.
(function(){
  'use strict';
  const S = {   // scenario id -> title, as in roleplay_scenarios
    3:'Callback that went cold', 4:'FSBO land, overpriced', 5:'Divorce, one spouse calling', 6:'Pre-foreclosure, scared',
    7:'Seller wants retail', 8:'Probate with three heirs', 9:'Tired landlord, problem tenant', 11:'Vacant house, out of state',
    12:'Hostile from the first line', 14:'Inherited land, two siblings', 15:'Wrong person, gatekeeper', 16:'Code violations and fire damage',
    24:'Blind-offer land seller', 25:'Seller with an agent', 26:'“Let me think about it”'
  };
  const MAP = {   // course -> module -> [best match, second choice]
    cold:{ m01:[11, 3], m02:[25, 15], m03:[12, 15], m04:[9, 11], m05:[26, 7], m06:[14, 4], m07:[3, 26], m08:[16, 6] },
    lead:{ m01:[11, 9], m02:[24, 3], m03:[8, 6], m04:[7, 4], m05:[5, 14], m06:[26, 3] }
  };
  const C = window.COURSE || {}, list = MAP[C.access];
  if (!list) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const link = id => '/app#roleplay/' + id;

  function card(mid){
    const ids = list[mid]; if (!ids) return null;
    const [a, b] = ids, el = document.createElement('div');
    el.className = 'cp-card cp-practice'; el.dataset.a = 'practice';
    el.innerHTML = '<span class="cp-kick">Practice this</span>' +
      '<h2>Try it on a call with an AI seller</h2>' +
      '<p class="cp-sub">Use what this module taught on a practice call. The AI plays the seller, then scores you on the 10 parts of a good call. Your score is saved and counts as practice.</p>' +
      '<p class="cp-sub"><b>Seller for this module:</b> ' + esc(S[a] || 'Practice seller') + '</p>' +
      '<div class="cp-practice-acts"><a class="btn" href="' + link(a) + '">Practice this</a>' +
      (b ? '<a class="btn ghost" href="' + link(b) + '">Or try: ' + esc(S[b] || 'another seller') + '</a>' : '') + '</div>';
    return el;
  }
  function place(){
    const m = location.hash.match(/^#\/?(m\d+)\/(results|recap)\b/);
    const main = document.getElementById('cpMain');
    if (!m || !main || main.querySelector('.cp-practice')) return;
    const wrap = main.querySelector('.cp-wrap'); if (!wrap) return;
    const el = card(m[1]); if (!el) return;
    const foot = wrap.querySelector('.cp-foot');
    if (foot) wrap.insertBefore(el, foot); else wrap.appendChild(el);
  }
  function start(){
    if (!document.getElementById('cpPracticeCss')) document.head.insertAdjacentHTML('beforeend', '<style id="cpPracticeCss">.cp-practice{margin-top:18px}.cp-practice h2{margin:4px 0 8px}.cp-practice-acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}</style>');
    const main = document.getElementById('cpMain'); if (!main) return;
    new MutationObserver(place).observe(main, { childList:true });
    window.addEventListener('hashchange', () => setTimeout(place, 0));
    place();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
