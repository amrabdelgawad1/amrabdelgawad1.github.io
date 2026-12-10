/* Copies the portal's look and mood onto this page (it runs inside the portal's frame, same site). */
(function(){
  function sync(){
    try{
      var p = window.parent && window.parent !== window ? window.parent.document.documentElement : null;
      var r = document.documentElement;
      var on = p ? p.classList.contains('look2') : (localStorage.getItem('portalLook') !== 'classic');
      var m = p ? p.getAttribute('data-mood') : localStorage.getItem('portalMood');
      r.classList.toggle('look2', !!on);
      if (m && m !== 'paper') r.setAttribute('data-mood', m); else r.removeAttribute('data-mood');
    }catch(e){}
  }
  sync(); setInterval(sync, 1000);
})();
