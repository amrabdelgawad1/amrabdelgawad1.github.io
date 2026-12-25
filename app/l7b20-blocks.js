// Lane 7 batch 20: #blocklib (Amr). Every interactive lesson block from /course-ix.js, with its text to copy into a lesson and a live preview.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, isOwner, card, empty, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const BLOCKS = [
    ['Flip cards', ':::flip New words\nARV | what the home is worth after repairs\nEMD | the good faith deposit\n:::'],
    ['Steps', ':::steps How a deal moves\n# First call\nFind out why they would sell.\n# Offer\nSay the number, then stop talking.\n:::'],
    ['Tabs', ':::tabs Same idea, two cases\n# House\nRepairs change the price.\n# Land\nAccess changes the price.\n:::'],
    ['Hidden answer', ':::reveal What would you say?\nAsk what made them think about selling.\n:::'],
    ['Scenario', ':::scenario The seller pushes back\nThe seller says the offer is too low.\n? Raise the offer at once\n= bad | You gave money away before learning anything.\n? Ask what number they had in mind\n= good | Now you know the gap.\n:::'],
    ['Tap to explore', ':::hotspots The handoff, point by point\nLead | who called and why\nNumbers | price and repairs\n:::'],
    ['Deal split bar', ':::split One deal, to scale\ntotal: 200000 | After repair value\nSeller | 120000 | seller | what the owner gets\nRepairs | 40000 | cost | work before resale\n:::'],
    ['Routine clock', ':::clock Your day\n8:00 AM - 10:00 AM | Calls | best pickup time\n10:00 AM - 11:00 AM | Follow ups | yesterday’s leads\n:::'],
    ['Scorecard numbers', ':::kpi Your scorecard\nContacts | 40 | this week | spark: 22,31,40 | target: 50 | people who answered\n:::'],
    ['Call dialogue', ':::call A first call\nSam: Hi, is this the owner?\nSeller: Who is asking?\n> Give your name and reason in one breath.\n:::'],
    ['Word meaning', 'Ask about the [[EMD::earnest money, the good faith deposit]] before you sign.']
  ];
  const md = s => String(s).split(/\n{2,}/).filter(x => x.trim()).map(x => '<p>' + esc(x) + '</p>').join('');
  const CSS = '.l7x textarea{ width:100%; box-sizing:border-box; font-family:ui-monospace,monospace; } .l7x-view{ overflow-wrap:anywhere; min-width:0; }';
  V.blocklib = { title:'Block library', sec:'owner', async open(el){
    const body = page(el, 'Learning', 'Block library', 'Copy a block into a lesson, change the words, and check the preview.');
    body.classList.add('l7x');
    if (!isOwner()) { body.innerHTML = card('Block library', '', empty('This page is Amr’s.')); return; }
    const IX = window.CourseIX;
    if (!IX) { body.innerHTML = card('Block library', '', empty('The lesson blocks did not load. Refresh the page.')); return; }
    body.innerHTML = '<link rel="stylesheet" href="/course-ix.css?v=3"><style>' + CSS + '</style>' + BLOCKS.map(([name, src], i) => card(name, '',
      '<textarea data-src="' + i + '" rows="' + Math.min(9, src.split('\n').length + 1) + '" aria-label="' + esc(name) + '" dir="auto">' + esc(src) + '</textarea>' +
      '<p><button type="button" class="p-btn" data-copy="' + i + '">Copy</button> <span role="status" data-said="' + i + '"></span></p><div class="l7x-view" data-view="' + i + '"></div>')).join('');
    const paint = i => { body.querySelector('[data-view="' + i + '"]').innerHTML = IX.render(body.querySelector('[data-src="' + i + '"]').value, md); };
    BLOCKS.forEach((_, i) => paint(i));
    IX.mount(body);
    body.oninput = e => { if (e.target.dataset.src != null) paint(+e.target.dataset.src); };
    body.onclick = async e => {
      const b = e.target.closest('[data-copy]'); if (!b) return;
      const t = body.querySelector('[data-src="' + b.dataset.copy + '"]'), said = body.querySelector('[data-said="' + b.dataset.copy + '"]');
      try { await navigator.clipboard.writeText(t.value); said.textContent = 'Copied.'; }
      catch (err) { t.select(); said.textContent = 'Press copy on your keyboard.'; }
    };
  } };
})();
