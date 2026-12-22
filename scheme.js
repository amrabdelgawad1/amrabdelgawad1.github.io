/* Light / dark switch for the pages that keep their colors inside prefers-color-scheme rules.
   Same saved choice as theme.js ("theme"). With no saved choice the page follows the device. */
(function(){
  var rules = [];
  function collect(list){
    for (var i = 0; i < list.length; i++){
      var r = list[i];
      if (r.media && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)) rules.push([r, r.media.mediaText]);
      else if (r.styleSheet){ try { collect(r.styleSheet.cssRules); } catch(e){} }
    }
  }
  function saved(){ try { return localStorage.getItem("theme"); } catch(e){ return null; } }
  function isDark(){ var s = saved(); return s ? s === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches; }
  function apply(){
    var s = saved();
    rules.forEach(function(p){ p[0].media.mediaText = s === "dark" ? "all" : s === "light" ? "not all" : p[1]; });
    document.documentElement.style.colorScheme = s || "";
    var b = document.getElementById("scheme-btn");
    if (b){ b.textContent = isDark() ? "\u2600" : "\u263E"; b.setAttribute("aria-label", isDark() ? "Switch to light mode" : "Switch to dark mode"); }
  }
  for (var i = 0; i < document.styleSheets.length; i++){ try { collect(document.styleSheets[i].cssRules); } catch(e){} }
  apply();
  document.addEventListener("DOMContentLoaded", function(){
    var b = document.createElement("button");
    b.type = "button"; b.id = "scheme-btn";
    b.style.cssText = "position:fixed;z-index:30;right:14px;bottom:14px;width:42px;height:42px;border-radius:50%;border:1px solid #9a8f78;background:#14213D;color:#FAF7F1;font-size:19px;cursor:pointer";
    b.addEventListener("click", function(){
      try { localStorage.setItem("theme", isDark() ? "light" : "dark"); } catch(e){}
      apply();
    });
    document.body.appendChild(b);
    apply();
  });
  window.addEventListener("storage", function(e){ if (e.key === "theme") apply(); });
})();
