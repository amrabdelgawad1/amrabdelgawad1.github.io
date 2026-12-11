/* look2-side.js: Round 71, the header of the fixed left sidebar (prototype with motion).
   Adds AMR.PORTAL, a Back button and a search button that opens look2-nav.js's page search to the top of the menu, and marks the
   group heading that holds the page you are on. Styles are in look2-side.css and only show in the new look. */
(function(){
  'use strict';
  var BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  function el(tag, cls){ var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function goBack(){
    // the top bar's own Back (portal-shell.js) knows the in-app history; with none, Back goes to Home
    var b = document.querySelector('#vApp > .app-bar > .p-back');
    if (b && !b.hidden) b.click(); else location.hash = '#home';
  }
  function searchBtn(b){
    var mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
    b.textContent = '';
    var t = el('span'); t.textContent = 'Search'; b.appendChild(t);
    var k = el('kbd'); k.textContent = mac ? '⌘ K' : 'Ctrl K'; k.setAttribute('aria-hidden', 'true'); b.appendChild(k);
    b.setAttribute('aria-label', 'Search pages');
    return b;
  }
  function build(){
    var d = document.getElementById('drawer'); if (!d || d.querySelector('.l2s-head')) return;
    var head = el('div', 'l2s-head');
    var logo = el('a', 'l2s-logo'); logo.href = '#home'; logo.setAttribute('aria-label', 'Portal');
    logo.appendChild(document.createTextNode('AMR')); var dot = el('em'); dot.textContent = '.'; logo.appendChild(dot); logo.appendChild(document.createTextNode('PORTAL'));
    var tools = el('div', 'l2s-tools');
    var back = el('button', 'l2s-back'); back.type = 'button'; back.innerHTML = BACK; back.setAttribute('aria-label', 'Back to the page before'); back.title = 'Back';
    back.addEventListener('click', goBack);
    // look2-nav.js's own search button stays where it is for the Classic look; this one presses it
    var s = el('button', 'l2-sbtn l2s-sbtn'); s.type = 'button';
    s.addEventListener('click', function(){ var o = d.querySelector('.l2-sbtn:not(.l2s-sbtn)'); if (o) o.click(); });
    tools.appendChild(back); tools.appendChild(searchBtn(s));
    head.appendChild(logo); head.appendChild(tools);
    d.insertBefore(head, d.firstChild);
  }
  // the heading over the current page takes the accent colour, as in the prototype
  function markHere(){
    var d = document.getElementById('drawer'); if (!d) return;
    var cur = null, here = null, kids = d.children;
    for (var j = 0; j < kids.length; j++) {
      var n = kids[j];
      if (n.matches('p.sec')) { cur = n; continue; }
      if (n.matches('.bottom')) break;
      if (cur && (n.matches('.mi.on, .mi.grp-on') || n.querySelector('.mi.on, .mi.grp-on'))) { here = cur; break; }
    }
    // only touch a heading whose mark changes, so the class observer below does not loop
    var heads = d.querySelectorAll('p.sec');
    for (var i = 0; i < heads.length; i++) { var want = heads[i] === here; if (heads[i].classList.contains('l2s-here') !== want) heads[i].classList.toggle('l2s-here', want); }
  }
  function init(){
    build(); markHere();
    window.addEventListener('hashchange', function(){ setTimeout(markHere, 0); });
    // app.js moves the "on" mark after it draws each page
    var d = document.getElementById('drawer');
    if (d && window.MutationObserver) new MutationObserver(function(){ markHere(); }).observe(d, { subtree:true, attributes:true, attributeFilter:['class'] });
  }
  // after look2-nav.js has added its search button
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(init, 0); }); else setTimeout(init, 0);
})();
