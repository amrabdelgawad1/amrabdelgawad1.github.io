/* Jump strip for module pages (Marketing course). Shows Part 1..N, Recap, Assignment and Quiz as chips, the current one marked,
   so a learner can move between parts in one tap. Reads the module list the player already has (COURSE.modules). Changes no lesson text. */
(function(){
  'use strict';
  var ID = 'cpsStrip';
  function ar(){ return /^ar/i.test(document.documentElement.lang || '') || document.documentElement.dir === 'rtl'; }
  function words(){ return ar() ? { part:'جزء', recap:'ملخص', assignment:'واجب', quiz:'اختبار', label:'أجزاء الوحدة' } : { part:'Part', recap:'Recap', assignment:'Assignment', quiz:'Quiz', label:'Module parts' }; }
  function remove(){ var o = document.getElementById(ID); if (o) o.remove(); }
  function render(){
    var m = /^#\/(m\d+)(?:\/([^/?]+))?$/.exec(location.hash || '');
    var host = document.getElementById('cpMain');
    var mod = m && window.COURSE && COURSE.modules && COURSE.modules[m[1]];
    if (!m || !host || !mod || !mod.parts) { remove(); return; }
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
