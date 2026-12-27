// Night look for the shell around the Deal CRM frame: when the portal look is Midnight, the top bar and page
// background turn dark too, so they match the CRM inside (which follows the same setting).
(function(){
  'use strict';
  const root = document.documentElement;
  const get = k => { try { return localStorage.getItem(k); } catch(e) { return null; } };
  const st = document.createElement('style');
  st.textContent = 'html.cf-dark,html.cf-dark body{background:#16140F}' +
    'html.cf-dark .p-top{filter:invert(.9) hue-rotate(180deg)}' +
    'html.cf-dark .p-top img,html.cf-dark .p-top picture,html.cf-dark .p-top video{filter:invert(1) hue-rotate(180deg)}' +
    '@media print{html.cf-dark .p-top{filter:none}}';
  (document.head || root).appendChild(st);
  function sync(){ root.classList.toggle('cf-dark', get('portalMood') === 'midnight' && get('portalLook') !== 'old'); }
  sync();
  addEventListener('storage', sync);
  addEventListener('focus', sync);
})();
