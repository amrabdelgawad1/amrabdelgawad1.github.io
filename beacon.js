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
    // Dec 26 2026: the device's first outside source, kept 30 days, so a course checkout can say where the buyer came from
    try {
      var first = src.s ? "utm:" + src.s.replace(/[^a-z0-9._-]/g, "").slice(0, 40) : src.r.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 60);
      var kept = JSON.parse(localStorage.getItem("cs-src") || "null");
      if (first && first !== "utm:" && !(kept && Date.now() - kept.at < 30 * 864e5)) localStorage.setItem("cs-src", JSON.stringify({ s: first, at: Date.now() }));
    } catch (e) {}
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
  // Where people click, for the owner's click map: position and the button or link text only. No typed values.
  var clicks = 0;
  document.addEventListener("click", function (e) {
    if (clicks >= 30 || !e.isTrusted || !e.pageY) return;
    try { if (localStorage.getItem("nocount") === "1") return; } catch (x) {}
    var t = e.target && e.target.closest ? e.target.closest("a,button,summary,label") : null;
    var label = t ? (t.getAttribute("aria-label") || (t.tagName === "LABEL" ? "" : t.textContent) || "").replace(/\s+/g, " ").trim() : "";
    if (/@|\d{5,}/.test(label)) label = "";
    var w = document.documentElement.clientWidth || 1;
    clicks++;
    try {
      fetch(cfg.supabaseUrl + "/rest/v1/rpc/click_record", { method: "POST", keepalive: true, credentials: "omit",
        headers: { apikey: cfg.supabaseKey, "Content-Type": "application/json" },
        body: JSON.stringify({ p_page: location.pathname, p_device: w < 700 ? "phone" : "desktop", p_x: Math.round(e.pageX / w * 100), p_y: Math.round(e.pageY), p_label: label.slice(0, 40) }) }).catch(function () {});
    } catch (x) {}
  }, true);

  send("view");
})();
