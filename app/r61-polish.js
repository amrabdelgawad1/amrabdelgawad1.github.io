// Round 61 of the Portal Master Feature Plan: messages and polish.
//   H14 Breadcrumbs everywhere   A line above every page: Home › section › page. The section is the one the menu and the tab row use.
//   I3  Helpful empty states     When a list is empty, a line says what it is for and a button says what to do next.
// (N2 channels and threads are in work.js, N9 the email template center is in r20-reps.js.)
// Nothing here sends anything. Reps only ever see links to pages their own menu already shows.
(function(){
  'use strict';
  const drawer = document.getElementById('drawer'), view = document.getElementById('pView');
  if (!drawer || !view) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const role = () => (window.TalentsApp || {}).role;
  const homeHash = () => role() === 'owner' ? '#admin' : '#home';
  const nameOf = a => { let t = ''; a.childNodes.forEach(n => { if (n.nodeType === 3) t += n.textContent; }); return t.trim(); };

  // ---------- H14 breadcrumbs ----------
  const bar = document.createElement('nav');
  bar.className = 'p-crumbs'; bar.setAttribute('aria-label', 'You are here'); bar.hidden = true;
  const anchor = document.querySelector('.p-ptabs') || view;
  anchor.parentNode.insertBefore(bar, anchor.classList && anchor.classList.contains('p-ptabs') ? anchor : view);
  function sectionOf(a){
    let n = a.closest('.mi-row') || a;
    while ((n = n.previousElementSibling)) if (n.matches('.sec')) { const c = n.cloneNode(true); c.querySelectorAll('button,svg').forEach(b => b.remove()); return c.textContent.trim(); }   // headings carry a See all button (look2-nav)
    return '';
  }
  function crumbs(){
    const hash = (location.hash || '').split('/')[0];
    const home = homeHash();
    if (view.hidden || !hash || hash === home || hash === '#home' || hash === '#admin' || hash === '#portal') { bar.hidden = true; return; }
    const a = drawer.querySelector('.mi[href="' + hash + '"]');
    const V = window.PortalViews || {}, v = V[hash.slice(1)];
    const page = (a && nameOf(a)) || (v && v.title) || '';
    if (!page) { bar.hidden = true; return; }
    let sec = '';
    const owner = role() === 'owner';
    if (a && owner) sec = sectionOf(a);
    const tabs = document.querySelector('.p-ptabs:not([hidden]) .p-ptabs-t');
    if (tabs) sec = tabs.textContent.trim();
    const parts = [['Home', home]];
    if (sec && sec.toLowerCase() !== page.toLowerCase()) parts.push([sec, '']);
    const sub = (location.hash || '').split('/').length > 1;
    parts.push([page, sub ? hash : '']);
    bar.innerHTML = '<ol>' + parts.map((p, i) => '<li' + (i === parts.length - 1 && !p[1] ? ' aria-current="page"' : '') + '>' + (p[1] ? '<a href="' + esc(p[1]) + '">' + esc(p[0]) + '</a>' : '<span>' + esc(p[0]) + '</span>') + '</li>').join('') + '</ol>';
    bar.hidden = false;
  }
  let t = 0;
  const later = () => { clearTimeout(t); t = setTimeout(crumbs, 120); };
  addEventListener('hashchange', later);
  new MutationObserver(later).observe(drawer, { attributes:true, attributeFilter:['hidden'], subtree:true });
  document.addEventListener('talents-signed-in', later);
  later();

  // ---------- I3 helpful empty states ----------
  // route -> [what it is for, button text, where it goes ('' = no button)]. Only pages whose empty text is a plain "nothing yet".
  const HELP = {
    tasks:['Tasks are what has to get done and by when. Add one in the box on the right, and give it a repeat if it comes back.', '', ''],
    messages:['Pick a person, the whole team or a channel on the left and write the first message. Reply under a message to keep a thread together.', '', ''],
    handbook:['The handbook is how you work, written once. Each page shows who has read it.', '', ''],
    announcements:['News for the team goes here. Mark one must-read and everyone has to confirm it.', '', ''],
    templates:['Templates are texts and emails you reuse. Pick one, fill in the blanks, copy it. The opt-out wording is added for you.', '', ''],
    subscriptions:['Add each tool you pay for. You get a bell before it renews and can log the payment into Cash.', '', ''],
    callbacks:['A callback is a lead you promised to ring at a set time. Set one from My lists, and you get a bell 10 minutes before.', 'Open My lists', '#mylists'],
    unusual:['Alerts show here when dials or spending move a lot compared with usual.', '', '']
  };
  function help(){
    const r = ((location.hash || '').split('/')[0] || '').slice(1), h = HELP[r];
    if (!h) return;
    view.querySelectorAll('.p-empty:not([data-r61])').forEach(p => {
      p.dataset.r61 = '1';
      if (/^(Loading|Checking)/.test(p.textContent) || p.closest('form') || p.closest('.px-form') || p.getAttribute('role') === 'status' || p.id) return;
      const card = p.closest('.p-card'); if (!card) return;
      const sib = [...card.children].filter(c => !c.matches('.p-card-head'));
      if (sib.length !== 1 || sib[0] !== p) return;                 // only a card that holds nothing but the empty line
      p.insertAdjacentHTML('afterend', '<p class="r61-help">' + esc(h[0]) + '</p>' + (h[2] ? '<a class="p-btn is-ghost r61-go" href="' + esc(h[2]) + '">' + esc(h[1]) + '</a>' : ''));
    });
  }
  new MutationObserver(() => { clearTimeout(help.t); help.t = setTimeout(help, 150); }).observe(view, { childList:true, subtree:true });
})();
