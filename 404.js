/* Suggest the closest real pages from the sitemap */
(function(){
  var box = document.getElementById("near");
  if (!box) return;
  function dist(a, b){
    var prev = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++){
      var cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(cur[j-1] + 1, prev[j] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function norm(p){ return p.toLowerCase().replace(/index\.html$|\.html$/g, "").replace(/^\/+|\/+$/g, ""); }
  var want = norm(location.pathname).slice(0, 80);
  if (!want) return;
  fetch("/sitemap.xml").then(function(r){ return r.text(); }).then(function(x){
    var list = (x.match(/<loc>[^<]+<\/loc>/g) || []).map(function(m){ return new URL(m.slice(5, -6)).pathname; });
    var scored = list.map(function(p){
      var n = norm(p), last = n.split("/").pop(), mine = want.split("/").pop();
      var s = Math.min(dist(want, n) / Math.max(want.length, n.length, 1), last ? dist(mine, last) / Math.max(mine.length, last.length) : 1);
      if (last && (want.indexOf(last) > -1 || n.indexOf(mine) > -1)) s -= 0.3;
      return [s, p];
    }).filter(function(x){ return x[1] !== "/" && x[0] < 0.55; }).sort(function(a, b){ return a[0] - b[0]; }).slice(0, 3);
    if (!scored.length) return;
    box.textContent = "Did you mean: ";
    scored.forEach(function(s, i){
      if (i) box.appendChild(document.createTextNode(" \u00B7 "));
      var a = document.createElement("a"); a.href = s[1];
      var parts = s[1].replace(/\/$/, "").split("/"); if (parts[parts.length - 1].length < 3) parts.pop();
      a.textContent = parts.pop().replace(/-/g, " ");
      box.appendChild(a);
    });
    box.hidden = false;
  }).catch(function(){});
})();
