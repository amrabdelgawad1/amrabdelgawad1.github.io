/* Two visitor choices, kept on the device only: the language (English or Arabic) and whether to be counted. */
(function(){
  function get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function set(k, v){ try { localStorage.setItem(k, v); } catch(e){} }
  var lang = (document.documentElement.lang || "en").slice(0, 2);

  // Language: clicking the English or Arabic switch remembers it. Arriving from elsewhere opens the remembered one.
  document.addEventListener("click", function(e){
    var a = e.target.closest && e.target.closest("a[hreflang], a[lang]");
    if (!a) return;
    var l = (a.getAttribute("hreflang") || a.getAttribute("lang") || "").slice(0, 2);
    if (l === "ar" || l === "en") set("site-lang", l);
  }, true);
  var want = get("site-lang"), inside = false;
  try { inside = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch(e){}
  if (want && want !== lang && !inside){
    var alt = document.querySelector('link[rel="alternate"][hreflang="' + want + '"]');
    if (alt){
      var to = new URL(alt.href).pathname;
      if (to !== location.pathname) location.replace(to + location.search + location.hash);
    }
  }

  // Privacy choice bar: the most private button comes first
  document.addEventListener("DOMContentLoaded", function(){
    if (get("privacy-choice") || get("nocount") === "1" || navigator.globalPrivacyControl === true || navigator.doNotTrack === "1") return;
    if (/[?&]embed=1/.test(location.search)) return;
    var ar = lang === "ar";
    var box = document.createElement("div");
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", ar ? "الخصوصية" : "Privacy choice");
    box.style.cssText = "position:fixed;z-index:40;left:10px;right:70px;bottom:10px;max-width:520px;background:#14213D;color:#FAF7F1;border-radius:14px;padding:12px 14px;font:14px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3);display:flex;gap:10px;flex-wrap:wrap;align-items:center";
    var p = document.createElement("span");
    p.style.cssText = "flex:1 1 220px";
    p.textContent = ar ? "لا توجد كوكيز للتتبع. نحسب الزيارات بدون اسمك." : "No tracking cookies. Visits are counted without your name.";
    box.appendChild(p);
    [[ar ? "لا تحسبني" : "Don't count me", "off", "#E3AA35", "#14213D"], [ar ? "موافق" : "OK", "ok", "transparent", "#FAF7F1"]].forEach(function(c){
      var b = document.createElement("button");
      b.type = "button"; b.textContent = c[0];
      b.style.cssText = "border:1px solid #E3AA35;border-radius:999px;padding:7px 14px;cursor:pointer;font:600 13px system-ui,sans-serif;background:" + c[2] + ";color:" + c[3];
      b.addEventListener("click", function(){
        set("privacy-choice", c[1]);
        if (c[1] === "off") set("nocount", "1");
        box.remove();
      });
      box.appendChild(b);
    });
    document.body.appendChild(box);
  });
})();
