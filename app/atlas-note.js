// Atlas quick capture (Dec 16 2026). Saves to a queue on this device only (localStorage "atlas-notes-queue").
// Atlas (assistant-helpers4.js) sends the queue to his Library when it is open and online. Nothing leaves this page.
(function(){
  'use strict';
  const QKEY = 'atlas-notes-queue', $ = id => document.getElementById(id);
  const read = () => { try { const q = JSON.parse(localStorage.getItem(QKEY) || '[]'); return Array.isArray(q) ? q : []; } catch (_) { return []; } };
  const okUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (_) { return ''; } };
  // The bookmark button sends u, t and s; the phone's Share menu sends title, text and url (see atlas.webmanifest).
  const p = new URLSearchParams(location.search);
  const pick = (...k) => { for (const x of k) { const v = p.get(x); if (v) return v; } return ''; };
  let url = okUrl(pick('u', 'url')), title = pick('t', 'title').slice(0, 190), text = pick('s', 'text').slice(0, 20000);
  // Some phones put the link inside the shared text instead of url.
  if (!url) { const m = text.match(/https?:\/\/\S+/); if (m && okUrl(m[0]) && text.trim() === m[0]) { url = okUrl(m[0]); text = ''; } }
  history.replaceState(null, '', location.pathname);
  function fill(){
    $('anTitle').value = title; $('anText').value = text;
    $('anLinkRow').hidden = !url; if (url) { $('anLink').href = url; $('anLink').textContent = url.length > 70 ? url.slice(0, 69) + '…' : url; }
    waiting();
  }
  function waiting(){
    const n = read().length;
    $('anWaiting').textContent = n ? n + (n === 1 ? ' note is' : ' notes are') + ' waiting for Atlas on this device.' : '';
  }
  $('anForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const tt = $('anTitle').value.trim().slice(0, 190), tx = $('anText').value.trim().slice(0, 20000);
    const err = $('anErr'); err.hidden = true;
    if (!tx && !url) { err.textContent = 'Type a note first.'; err.hidden = false; return; }
    const q = read();
    q.push({ id:'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at:new Date().toISOString(), title:tt, text:tx, url:url || undefined });
    try { localStorage.setItem(QKEY, JSON.stringify(q.slice(-200))); }
    catch (_) { err.textContent = 'This browser didn’t let the page keep the note. Copy it instead.'; err.hidden = false; return; }
    $('anForm').hidden = true; $('anDone').hidden = false;
    $('anDoneWhy').textContent = navigator.onLine ? 'Open Atlas and it goes to your Library.' : 'You are offline. Open Atlas when you are back online and it goes to your Library.';
    waiting();
  });
  $('anClose').addEventListener('click', () => { window.close(); setTimeout(() => { location.href = './?atlas#assistant'; }, 150); });
  $('anMore').addEventListener('click', () => { url = ''; title = ''; text = ''; fill(); $('anForm').hidden = false; $('anDone').hidden = true; $('anText').focus(); });
  fill();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
