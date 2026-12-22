(function(){
  const all = window.OBJECTIONS, $ = id => document.getElementById(id), card = $('card');
  let deck = all.slice(), i = 0, back = false, seen = 0;
  $('cat').innerHTML = ['All topics', ...new Set(all.map(o => o.cat))].map(c => '<option>' + c + '</option>').join('');
  function show(){ const o = deck[i]; card.textContent = ''; const s = document.createElement('small'); s.textContent = back ? 'You say (tap to flip back)' : 'Seller says (tap to flip)'; card.append(s, back ? o.a : '“' + o.q + '”'); $('pos').textContent = (i + 1) + ' of ' + deck.length; }
  card.addEventListener('click', () => { back = !back; show(); if (back && ++seen === 2) window.toolResult && window.toolResult('flashcards'); });
  $('next').addEventListener('click', () => { i = (i + 1) % deck.length; back = false; show(); });
  $('shuffle').addEventListener('click', () => { for (let j = deck.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [deck[j], deck[k]] = [deck[k], deck[j]]; } i = 0; back = false; show(); });
  $('cat').addEventListener('change', e => { deck = e.target.selectedIndex ? all.filter(o => o.cat === e.target.value) : all.slice(); i = 0; back = false; show(); });
  show();
})();
