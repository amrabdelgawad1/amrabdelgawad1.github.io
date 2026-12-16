// Round LT1 (idea 45): counts study time. While a course page is open, in view and in use (a tap, a key, scrolling or a
// video playing in the last 3 minutes), it adds one minute a minute to learn_study_time. The database ignores pings closer
// than 50 seconds apart and caps a day at 12 hours, so two open tabs don't double the count.
(function(){
  'use strict';
  const MAP = [[/^\/app\/course\//, 'mkt'], [/^\/app\/dispo\//, 'dsp'], [/^\/app\/own\//, 'own'], [/^\/app\/cold\//, 'cold'], [/^\/app\/lead\//, 'lead'],
    [/^\/app\/psychology\//, 'psy'], [/^\/app\/hts\//, 'hts'], [/^\/app\/close\//, 'close'], [/^\/course\//, 'acq']];
  const hit = MAP.find(x => x[0].test(location.pathname));
  if (!hit || window.LT_PING) return;
  window.LT_PING = true;
  const course = hit[1];
  let last = Date.now(), own = null;
  ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, () => { last = Date.now(); }, { passive:true, capture:true }));
  const playing = () => [...document.querySelectorAll('video,audio')].some(v => !v.paused && !v.ended);
  function db(){
    if (window.LH_DB && window.LH_DB.db) return window.LH_DB.db;
    const cfg = window.TRACKER_CONFIG || {};
    if (!own && window.supabase && /^https:\/\//.test(cfg.supabaseUrl || '')) own = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    return own;
  }
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - last > 180e3 && !playing()) return;
    const c = db(); if (!c) return;
    c.rpc('learn_study_ping', { p_course:course }).then(() => {}, () => {});
  }, 60e3);
})();
