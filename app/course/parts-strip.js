/* Jump strip for module pages (Marketing course). Shows Part 1..N, Recap, Assignment and Quiz as chips, the current one marked,
   so a learner can move between parts in one tap. Reads the module list the player already has (COURSE.modules). Changes no lesson text. */
(function(){
  'use strict';
  var ID = 'cpsStrip';
  function ar(){ return /^ar/i.test(document.documentElement.lang || '') || document.documentElement.dir === 'rtl'; }
  function words(){ return ar() ? { part:'جزء', recap:'ملخص', assignment:'واجب', quiz:'اختبار', label:'أجزاء الوحدة' } : { part:'Part', recap:'Recap', assignment:'Assignment', quiz:'Quiz', label:'Module parts' }; }
  function remove(){ var o = document.getElementById(ID); if (o) o.remove(); }
  function renderPsy(m, mod, host){
    var cur = m[2] || '', W = words(), key = m[1] + '|' + cur + '|' + W.part;
    var old = document.getElementById(ID); if (old && old.getAttribute('data-k') === key) return;
    remove();
    var items = mod.items || [];
    var curPart = (/^[sq](\d+)/.exec(cur) || [])[1];
    var nav = document.createElement('nav'); nav.id = ID; nav.className = 'cps'; nav.setAttribute('aria-label', W.label); nav.setAttribute('data-k', key);
    mod.parts.forEach(function(p){
      var first = items.filter(function(it){ return new RegExp('^s' + p.n + '-').test(it.id); })[0];
      if (!first) return;
      var a = document.createElement('a'); a.href = '#/' + m[1] + '/' + first.id; a.textContent = W.part + ' ' + p.n;
      if (String(curPart) === String(p.n)) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });
    if (nav.children.length) host.insertBefore(nav, host.firstChild);
  }
  function render(){
    var m = /^#\/(m\d+)(?:\/([^/?]+))?$/.exec(location.hash || '');
    var host = document.getElementById('cpMain');
    var mods = window.COURSE && COURSE.modules;
    var mod = m && mods && (Array.isArray(mods) ? mods.filter(function(x){ return x.id === m[1]; })[0] : mods[m[1]]);
    if (!m || !host || !mod || !mod.parts) { remove(); return; }
    // Psychology player: modules are arrays of sections (s1-1...) and quizzes (q1...), grouped in numbered parts
    if (Array.isArray(mods)) { renderPsy(m, mod, host); return; }
    var cur = m[2] || '', W = words(), key = m[1] + '|' + cur + '|' + W.part;
    var old = document.getElementById(ID);
    if (old && old.getAttribute('data-k') === key) return;
    remove();
    var nav = document.createElement('nav'); nav.id = ID; nav.className = 'cps'; nav.setAttribute('aria-label', W.label); nav.setAttribute('data-k', key);
    function chip(href, txt, id, title){
      var a = document.createElement('a'); a.href = href; a.textContent = txt; if (title) a.title = title;
      if (cur === id) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    }
    mod.parts.forEach(function(p, i){ chip('#/' + m[1] + '/' + (i + 1), W.part + ' ' + (i + 1), String(i + 1), p.t); });
    if (mod.recap) chip('#/' + m[1] + '/recap', W.recap, 'recap');
    if (mod.assignment) chip('#/' + m[1] + '/assignment', W.assignment, 'assignment');
    if (mod.quiz && mod.quiz.length) chip('#/' + m[1] + '/quiz', W.quiz, 'quiz');
    host.insertBefore(nav, host.firstChild);
  }
  addEventListener('hashchange', function(){ setTimeout(render, 60); });
  setInterval(render, 800);
  setTimeout(render, 300);
})();
