/* look2-nav.js: easier navigation (look2 phase 2). Built from the real drawer, so it follows permissions.
   1. Search palette: Ctrl/Cmd+K, or "/" when not typing. Finds every page the person can open.
   2. Breadcrumb bar under the header: Portal / Group / Page, with a Back button.
   3. Group pages: tap a section heading in the menu to see every page in that group as cards.
   Works in both looks; styles live in look2.css and only use html.look2 for the visual polish. */
(function(){
  'use strict';
  var drawer, items = [], groups = {}, stack = [];
  function $(s,r){ return (r||document).querySelector(s); }
  function el(tag, cls, txt){ var e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; }
  function visible(a){ return !a.closest('[hidden]'); }
  function label(a){ var c=a.cloneNode(true); var k=c.querySelectorAll('svg,.cnt'); for(var i=0;i<k.length;i++) k[i].remove(); return c.textContent.trim(); }
  function scan(){
    drawer = document.getElementById('drawer'); if(!drawer) return;
    items = []; groups = {};
    var cur = {key:'main', name:'Portal'};
    var kids = drawer.children;
    for(var i=0;i<kids.length;i++){
      var n = kids[i];
      if(n.classList.contains('nav-pins') || n.classList.contains('l2s-head')) continue;
      if(n.classList.contains('sec')){ var hc=n.cloneNode(true), hb=hc.querySelectorAll('button,svg'); for(var j=0;j<hb.length;j++) hb[j].remove(); cur = {key:n.getAttribute('data-nav')||hc.textContent, name:hc.textContent.trim()}; if(!groups[cur.key]) groups[cur.key]={name:cur.name,items:[]}; continue; }
      var list = n.classList.contains('mi') ? [n] : Array.prototype.slice.call(n.querySelectorAll('a.mi'));
      for(var j=0;j<list.length;j++){
        var a = list[j]; if(!visible(a)) continue;
        var it = {name:label(a), href:a.getAttribute('href'), group:cur.name, gkey:cur.key, a:a};
        if(!it.name || !it.href) continue;
        items.push(it);
        if(!groups[cur.key]) groups[cur.key]={name:cur.name,items:[]};
        groups[cur.key].items.push(it);
      }
    }
  }
  function go(it){
    closeAll();
    if(it.href.charAt(0)==='#') location.hash = it.href; else location.href = it.href;
  }
  /* ---------- overlay shell (shared by search and group pages) ---------- */
  var ov, panel, input, list, mode, sel=0, shown=[];
  function buildOverlay(){
    if(ov) return;
    ov = el('div','l2-ov'); ov.hidden = true;
    ov.addEventListener('mousedown', function(e){ if(e.target===ov) closeAll(); });
    panel = el('div','l2-panel'); panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true');
    ov.appendChild(panel); document.body.appendChild(ov);
  }
  function closeAll(){ if(ov){ ov.hidden = true; panel.textContent=''; } document.removeEventListener('keydown', onKey, true); }
  function openSearch(){
    scan(); buildOverlay(); mode='search'; panel.textContent=''; panel.setAttribute('aria-label','Search the portal');
    input = el('input','l2-in'); input.type='search'; input.placeholder='Search every page: payroll, templates, calculator...'; input.setAttribute('aria-label','Search pages'); input.autocomplete='off';
    list = el('div','l2-list'); list.setAttribute('role','listbox');
    var hint = el('div','l2-hint','Enter to open · Up and Down to move · Esc to close');
    panel.appendChild(input); panel.appendChild(list); panel.appendChild(hint);
    input.addEventListener('input', render); ov.hidden=false; render(); input.focus();
    document.addEventListener('keydown', onKey, true);
  }
  function render(){
    var q = input.value.trim().toLowerCase(); list.textContent=''; shown=[]; sel=0;
    var pool = items.filter(function(it){ return !q || (it.name+' '+it.group).toLowerCase().indexOf(q)>-1; });
    pool.sort(function(a,b){ var as=a.name.toLowerCase().indexOf(q)===0?0:1, bs=b.name.toLowerCase().indexOf(q)===0?0:1; return as-bs; });
    shown = pool.slice(0,40);
    // Dec 17 2026: one search box. Past the pages, the same words can search people, files and lessons (team-plus.js #search)
    var deep = null;
    if(q){ deep = {name:'Search people, files and lessons for “'+input.value.trim()+'”', href:'#search/'+encodeURIComponent(input.value.trim()), group:''}; }
    if(!shown.length && !deep){ list.appendChild(el('div','l2-empty','No page matches that. Try a shorter word.')); return; }
    if(deep) shown.push(deep);
    shown.forEach(function(it,i){
      var r = el('button','l2-row'); r.type='button'; r.setAttribute('role','option');
      r.appendChild(el('span','l2-rn',it.name)); r.appendChild(el('span','l2-rg',it.group));
      r.addEventListener('click', function(){ go(it); });
      r.addEventListener('mousemove', function(){ sel=i; mark(); });
      list.appendChild(r);
    });
    mark();
  }
  function mark(){ var rows=list.children; for(var i=0;i<rows.length;i++){ rows[i].setAttribute('aria-selected', i===sel?'true':'false'); if(i===sel && rows[i].scrollIntoView) rows[i].scrollIntoView({block:'nearest'}); } }
  function onKey(e){
    if(e.key==='Escape'){ e.preventDefault(); closeAll(); return; }
    if(mode!=='search') return;
    if(e.key==='ArrowDown'){ e.preventDefault(); sel=Math.min(sel+1,shown.length-1); mark(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); sel=Math.max(sel-1,0); mark(); }
    else if(e.key==='Enter' && shown[sel]){ e.preventDefault(); go(shown[sel]); }
  }
  /* ---------- group pages ---------- */
  function openGroup(key){
    scan(); var g = groups[key]; if(!g) return; buildOverlay(); mode='group'; panel.textContent=''; panel.setAttribute('aria-label', g.name);
    var head = el('div','l2-gh'); head.appendChild(el('h2','l2-gt',g.name)); head.appendChild(el('span','l2-gc', g.items.length+' pages'));
    var x = el('button','l2-x','Close'); x.type='button'; x.addEventListener('click', closeAll); head.appendChild(x);
    var grid = el('div','l2-cards');
    g.items.forEach(function(it){ var c = el('button','l2-card'); c.type='button'; c.appendChild(el('span','l2-cn',it.name)); c.addEventListener('click', function(){ go(it); }); grid.appendChild(c); });
    if(!g.items.length) grid.appendChild(el('div','l2-empty','Nothing in this group is open to you yet.'));
    panel.appendChild(head); panel.appendChild(grid); ov.hidden=false; document.addEventListener('keydown', onKey, true);
    var f = $('.l2-card', panel) || x; f.focus();
  }
  /* ---------- breadcrumb + back ---------- */
  var bar, crumb, back;
  function buildBar(){
    var top = $('#vApp > header.p-top'); if(!top || bar) return;
    bar = el('nav','l2-bar'); bar.setAttribute('aria-label','You are here');
    back = el('button','l2-back','Back'); back.type='button'; back.addEventListener('click', function(){ if(stack.length>1){ stack.pop(); var p=stack.pop(); location.hash = p; } else history.back(); });
    crumb = el('ol','l2-crumb'); bar.appendChild(back); bar.appendChild(crumb);
    top.parentNode.insertBefore(bar, top.nextSibling);
  }
  function updateBar(){
    buildBar(); if(!bar) return; scan();
    var h = location.hash || '#home'; if(stack[stack.length-1]!==h) stack.push(h); if(stack.length>30) stack.shift();
    var hit = items.filter(function(it){ return it.href===h; })[0];
    crumb.textContent='';
    function li(txt, fn){ var l=el('li'); if(fn){ var b=el('button','l2-cb',txt); b.type='button'; b.addEventListener('click',fn); l.appendChild(b); } else { l.textContent=txt; l.setAttribute('aria-current','page'); } crumb.appendChild(l); }
    li('Portal', function(){ location.hash='#home'; });
    if(hit && hit.gkey!=='main'){ li(hit.group, function(){ openGroup(hit.gkey); }); }
    li(hit ? hit.name : (document.getElementById('title')||{}).textContent || 'Page');
    back.disabled = stack.length<2 && history.length<2;
    bar.hidden = !hit && h==='#home';
  }
  /* ---------- wire up ---------- */
  function init(){
    scan();
    document.addEventListener('keydown', function(e){
      var t = e.target, typing = t && (t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable);
      if((e.key==='k'||e.key==='K') && (e.ctrlKey||e.metaKey)){ if(window.R59Home) return; e.preventDefault(); openSearch(); }   // signed in, r59-home.js's command bar has Ctrl K
      else if(e.key==='/' && !typing && !e.ctrlKey && !e.metaKey && (!ov || ov.hidden)){ e.preventDefault(); openSearch(); }
    });
    var d = document.getElementById('drawer');
    if(d){
      var heads=d.querySelectorAll('p.sec[data-nav]');
      for(var i=0;i<heads.length;i++){ (function(h){ if(h.querySelector('.l2-all')) return; var b=el('button','l2-all','See all'); b.type='button'; b.addEventListener('click',function(e){ e.stopPropagation(); e.preventDefault(); openGroup(h.getAttribute('data-nav')); }); h.appendChild(b); })(heads[i]); }
      var sb = el('button','l2-sbtn','Search pages  (Ctrl K)'); sb.type='button'; sb.addEventListener('click', openSearch);
      var h3 = d.querySelector('p.who'); if(h3 && h3.parentNode) h3.parentNode.insertBefore(sb, h3.nextSibling);
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
