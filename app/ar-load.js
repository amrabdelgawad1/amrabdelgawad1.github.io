// Round 63 (P7, first step of the speed pass): the Arabic strings file (ar-more.js, about 690 KB) is only needed when the
// page is in Arabic, and switching language reloads the page, so it is loaded only then. English pages skip downloading
// and running it (about 20 ms of script time on a desktop, more on a phone).
// index.html keeps the normal  <script ... src="ar-more.js?v=N">  line, marked type="text/x-lazy-ar" so the browser skips it;
// release scripts that bump that version keep working. This file reads that tag and, for Arabic, writes the real one
// at the same spot, so the order of scripts does not change. The service worker still keeps ar-more.js for offline use.
(function(){
  'use strict';
  var t = document.getElementById('arMoreLazy'); if (!t) return;
  var ar = false; try { ar = localStorage.getItem('appLang') === 'ar'; } catch (e) {}
  if (ar) document.write('<script src="' + t.getAttribute('src') + '"><\/script>');
})();
