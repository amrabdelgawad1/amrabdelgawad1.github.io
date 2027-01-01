(function(){
  const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
  const all = window.OBJECTIONS, $ = id => document.getElementById(id), card = $('card');
  let deck = all.slice(), i = 0, back = false, seen = 0;
  const CATS = { 'All topics':'كل المواضيع', 'Not interested':'مش مهتم', 'Timing':'التوقيت', 'Price':'السعر', 'Trust':'الثقة', 'Agent and listing':'الوكيل والعرض', 'Family and decisions':'العيلة والقرار', 'Condition':'حالة العقار', 'Money problems':'مشاكل مادية', 'Land':'الأراضي', 'Process':'الإجراءات', 'Follow-up calls':'مكالمات المتابعة' };
  $('cat').innerHTML = ['All topics', ...new Set(all.map(o => o.cat))].map(c => '<option value="' + c + '">' + (AR && CATS[c] || c) + '</option>').join('');
  function show(){ const o = deck[i]; card.textContent = ''; const s = document.createElement('small'); s.textContent = back ? T('You say (tap to flip back)', 'انت بتقول (دوس عشان ترجع)') : T('Seller says (tap to flip)', 'البايع بيقول (دوس عشان تقلب)'); const en = document.createElement('span'); en.dir = 'ltr'; en.lang = 'en'; en.textContent = back ? o.a : '“' + o.q + '”'; card.append(s, en); $('pos').textContent = (i + 1) + T(' of ', ' من ') + deck.length; }
  card.addEventListener('click', () => { back = !back; show(); if (back && ++seen === 2) window.toolResult && window.toolResult('flashcards'); });
  $('next').addEventListener('click', () => { i = (i + 1) % deck.length; back = false; show(); });
  $('shuffle').addEventListener('click', () => { for (let j = deck.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [deck[j], deck[k]] = [deck[k], deck[j]]; } i = 0; back = false; show(); });
  $('cat').addEventListener('change', e => { deck = e.target.selectedIndex ? all.filter(o => o.cat === e.target.value) : all.slice(); i = 0; back = false; show(); });
  show();
})();
