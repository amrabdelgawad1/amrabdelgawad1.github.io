// Lane 2 batch 15: when the ? panel opens a help article that covers several pages, start at the current page's part.
(function(){
  'use strict';
  const help = window.PortalHelp; if (!help) return;
  window.PortalHelp = Object.assign({}, help, { open(key){
    help.open(key);
    const view = (window.PortalViews || {})[key], body = document.getElementById('r33PanelB');
    if (!view || !view.title || !body) return;
    const ar = (window.AppLang && window.AppLang.AR) || {}, names = [view.title, ar[view.title]];
    const jump = () => {
      const h = [...body.querySelectorAll('h2,h3,h4')].find(x => names.includes(x.textContent.trim()));
      if (!h) return false;
      h.scrollIntoView({ block:'start' }); return true;
    };
    const watch = new MutationObserver(() => { if (jump()) watch.disconnect(); });
    watch.observe(body, { childList:true, subtree:true });
    setTimeout(() => watch.disconnect(), 8000);
  } });
})();
