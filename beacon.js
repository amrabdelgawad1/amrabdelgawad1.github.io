// Round 63, S10: first-party page counter for the public pages.
// Sends the page, the site the visitor came from and any utm tags to our own page-beacon function.
// No cookies, no outside scripts, no IP stored (the function only keeps a daily salted hash).
// Skipped when the browser says Do Not Track or Global Privacy Control, on Amr's own devices ("nocount"), and off the real site.
(function () {
  "use strict";
  var cfg = window.TRACKER_CONFIG || {};
  if (!cfg.supabaseUrl) return;
  if (!/^(www\.)?amrabdelgawad\.site$/.test(location.hostname)) return;
  var nav = navigator;
  if (nav.doNotTrack === "1" || window.doNotTrack === "1" || nav.msDoNotTrack === "1" || nav.globalPrivacyControl === true) return;
  try { if (localStorage.getItem("nocount") === "1") return; } catch (e) {}
  if (/[?&]embed=1/.test(location.search)) return;

  function clean(v) { v = (v || "").trim().toLowerCase().slice(0, 60); return /^[\w .\-+%]{1,60}$/.test(v) ? v : ""; }

  // Where this visit came from is decided once per browser tab (kept in sessionStorage, which is not a cookie and
  // goes away when the tab closes), so a sign-up later in the visit is counted for the source that brought the person.
  var KEY = "pv-src", src = null;
  try { src = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (e) {}
  if (!src) {
    var q = new URLSearchParams(location.search), ref = "";
    try { var h = new URL(document.referrer).hostname.replace(/^www\./, ""); if (h && !/(^|\.)amrabdelgawad\.site$/.test(h)) ref = h; } catch (e) {}
    src = { r: ref, s: clean(q.get("utm_source")), m: clean(q.get("utm_medium")), c: clean(q.get("utm_campaign")) };
    try { sessionStorage.setItem(KEY, JSON.stringify(src)); } catch (e) {}
  }

  function send(kind, form) {
    try {
      fetch(cfg.supabaseUrl + "/functions/v1/page-beacon", {
        method: "POST", keepalive: true, credentials: "omit",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify({ k: kind, p: location.pathname, r: src.r, s: src.s, m: src.m, c: src.c, f: form || "" })
      }).catch(function () {});
    } catch (e) {}
  }

  // The sign-up forms call this after a successful send: "signup", "apply", "buyers" or "seller"
  window.pvSignup = function (form) { send("signup", form); };
  send("view");
})();
