/* look2.js: switches the new look on/off and picks a mood. Saved on this device only.
   Default is the new look. Classic restores the old look instantly (the CSS is all scoped to html.look2). */
(function(){
  var K='portalLook', M='portalMood', root=document.documentElement;
  function get(k,d){ try{ return localStorage.getItem(k)||d; }catch(e){ return d; } }
  function set(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  function apply(){
    var look=get(K,'new'), mood=get(M,'paper');
    root.classList.toggle('look2', look!=='classic');
    if(mood==='paper') root.removeAttribute('data-mood'); else root.setAttribute('data-mood',mood);
  }
  apply();
  var MOODS=[['paper','Paper','#C2410C'],['forest','Forest','#2F6B4F'],['sand','Sand','#0F766E'],['berry','Berry','#A21C5B'],['midnight','Midnight','#201D18']];
  function build(){
    var d=document.getElementById('drawer'); if(!d||d.querySelector('.p-looksw')) return;
    var box=document.createElement('div'); box.className='p-looksw'; box.setAttribute('role','group'); box.setAttribute('aria-label','Look');
    var lab=document.createElement('b'); lab.textContent='look'; box.appendChild(lab);
    function mk(txt,dot,on,fn){ var b=document.createElement('button'); b.type='button'; b.setAttribute('aria-pressed',on?'true':'false');
      if(dot){ var i=document.createElement('i'); i.style.background=dot; b.appendChild(i); } b.appendChild(document.createTextNode(txt)); b.onclick=function(){ fn(); apply(); refresh(); }; box.appendChild(b); return b; }
    var btns=[];
    function refresh(){ var look=get(K,'new'), mood=get(M,'paper');
      btns.forEach(function(x){ x.b.setAttribute('aria-pressed', x.k==='classic' ? String(look==='classic') : String(look!=='classic' && mood===x.k)); }); }
    MOODS.forEach(function(m){ btns.push({k:m[0], b:mk(m[1],m[2],false,function(){ set(K,'new'); set(M,m[0]); })}); });
    btns.push({k:'classic', b:mk('Classic look',null,false,function(){ set(K,'classic'); })});
    refresh(); d.appendChild(box);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',build); else build();
})();
