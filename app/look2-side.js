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
    b.insertAdjacentHTML('beforeend', '<svg class="l2s-sic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>');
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
    // Dec 17 2026: shrink the sidebar to icons and back (wide screens, remembered on this device)
    var rail = el('button', 'l2s-rail'); rail.type = 'button';
    rail.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/><path d="M16 10l-2 2 2 2"/></svg>';
    rail.addEventListener('click', function(){ setRail(!railOn()); });
    var top = el('div', 'l2s-top'); top.appendChild(logo); top.appendChild(rail);
    head.appendChild(top); head.appendChild(tools);
    d.insertBefore(head, d.firstChild);
    setRail(railOn(), true);
  }
  var RKEY = 'l2s-rail';
  function railOn(){ try { return localStorage.getItem(RKEY) === '1'; } catch (e) { return false; } }
  function setRail(on, quiet){
    var r = document.documentElement; r.classList.toggle('l2s-rail', !!on);
    if (!quiet) { try { localStorage.setItem(RKEY, on ? '1' : '0'); } catch (e) {} }
    var b = document.querySelector('#drawer .l2s-rail');
    if (b) { var t = on ? 'Show the full menu' : 'Shrink the menu to icons'; b.setAttribute('aria-label', t); b.title = t; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  }
  // nav.js asks this when a section is clicked in the icon-only menu (it opens the full menu on that section)
  window.L2Rail = { set: function(on){ setRail(on); }, active: function(){ return document.documentElement.classList.contains('l2s-rail') && document.documentElement.classList.contains('look2') && window.matchMedia('(min-width:1100px)').matches; } };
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
  // Round 76: a copy of the menu this person can see (names, links and icons only), so the Learning Hub can show the same
  // sidebar (app/learn/look2-hubside.js). Kept on this device under the signed-in person's id; nothing is sent anywhere.
  var saveT = 0;
  function saveMenu(){
    clearTimeout(saveT);
    saveT = setTimeout(function(){
      var d = document.getElementById('drawer'), T = window.TalentsApp, u = T && T.user;
      if (!d || !u || !u.id) return;
      var out = [], kids = d.children;
      for (var i = 0; i < kids.length; i++) {
        var n = kids[i];
        if (n.matches('.bottom')) break;
        if (n.matches('.nav-pins, .l2s-head')) continue;
        // Dec 17 2026: group rows (Hiring, Shifts and pay...) go along so the Learning Hub sidebar can fold the same way
        if (n.matches('p.grp')) {
          var gc = n.cloneNode(true), gb = gc.querySelectorAll('button,svg'); for (var q = 0; q < gb.length; q++) gb[q].remove();
          if (gc.textContent.trim()) out.push({ g: gc.textContent.trim() }); continue;
        }
        if (n.matches('p.sec')) {
          if (n.hidden) continue;
          var si = n.querySelector('svg.nav-si');
          var hc = n.cloneNode(true), hb = hc.querySelectorAll('button,svg'); for (var k = 0; k < hb.length; k++) hb[k].remove();
          out.push({ s: hc.textContent.trim(), i: si ? si.outerHTML : '' }); continue;
        }
        var list = n.matches('a.mi') ? [n] : Array.prototype.slice.call(n.querySelectorAll('a.mi'));
        for (var j = 0; j < list.length; j++) {
          var a = list[j], h = a.getAttribute('href') || '';
          if (a.closest('[hidden], .lt-in') || !/^(#|\/(?![\/\\]))/.test(h)) continue;
          var c = a.cloneNode(true), sv = c.querySelector('svg.i'), x = c.querySelectorAll('svg,.cnt,.nav-star');
          for (var m = 0; m < x.length; m++) x[m].remove();
          if (c.textContent.trim()) out.push({ n: c.textContent.trim(), h: h, i: sv ? sv.outerHTML : '' });
        }
      }
      // drop group rows with nothing under them, then headings with nothing under them
      out = out.filter(function(it, ix){ return !it.g || (out[ix + 1] && out[ix + 1].n); });
      out = out.filter(function(it, ix){ return !it.s || (out[ix + 1] && !out[ix + 1].s); });
      try { localStorage.setItem('l2sMenu', JSON.stringify({ u: u.id, m: out })); } catch (e) {}
    }, 900);
  }
  function init(){
    build(); markHere(); saveMenu();
    document.addEventListener('talents-signed-in', saveMenu);
    window.addEventListener('hashchange', function(){ setTimeout(markHere, 0); });
    // app.js moves the "on" mark after it draws each page
    var d = document.getElementById('drawer');
    if (d && window.MutationObserver) new MutationObserver(function(){ markHere(); }).observe(d, { subtree:true, attributes:true, attributeFilter:['class'] });
    if (d && window.MutationObserver) new MutationObserver(saveMenu).observe(d, { subtree:true, childList:true, attributes:true, attributeFilter:['hidden'] });
  }
  // after look2-nav.js has added its search button
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(init, 0); }); else setTimeout(init, 0);
})();
