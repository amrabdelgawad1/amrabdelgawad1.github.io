// Atlas quick capture (Dec 16 2026; voice notes Dec 18 2026). Saves to a queue on this device only (localStorage "atlas-notes-queue").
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
  const voice = p.get('voice') === '1';
  history.replaceState(null, '', location.pathname);
  function fill(){
    $('anTitle').value = title; $('anText').value = text;
    $('anLinkRow').hidden = !url; if (url) { $('anLink').href = url; $('anLink').textContent = url.length > 70 ? url.slice(0, 69) + '…' : url; }
    waiting();
  }
  function waiting(){
    const n = read().length;
    $('anWaiting').textContent = n ? 'Waiting for Atlas on this device: ' + n : '';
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
  // Voice notes (Dec 18 2026): recorded here and kept in this device's own storage (IndexedDB "atlas-voice").
  // Atlas writes each one out and adds it to the Library when it is open and online. Nothing is sent from this page.
  const VDB = 'atlas-voice', VST = 'clips', MAXS = 300;
  const vdb = () => new Promise((ok, no) => { const r = indexedDB.open(VDB, 1); r.onupgradeneeded = () => r.result.createObjectStore(VST, { keyPath:'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function vput(clip){ const d = await vdb(); return new Promise((ok, no) => { const tx = d.transaction(VST, 'readwrite'); tx.objectStore(VST).put(clip); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); }); }
  async function vcount(){ try { const d = await vdb(); return await new Promise(ok => { const r = d.transaction(VST).objectStore(VST).count(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(0); }); } catch (_) { return 0; } }
  let rec = null, chunks = [], started = 0, tick = null;
  const vstate = s => { $('anVoiceState').textContent = s; };
  const mmss = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  async function voiceWaiting(){ const n = await vcount(); if (!rec && n) vstate('Voice notes waiting for Atlas: ' + n); }
  async function startRec(){
    if (!navigator.mediaDevices || !window.MediaRecorder || !window.indexedDB) { vstate('This browser can’t record here. Type the note instead.'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); }
    catch (_) { vstate('The microphone is off for this page. Allow it in the browser and try again.'); return; }
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || '';
    try { rec = type ? new MediaRecorder(stream, { mimeType:type }) : new MediaRecorder(stream); } catch (_) { stream.getTracks().forEach(x => x.stop()); vstate('This browser can’t record here. Type the note instead.'); return; }
    chunks = []; started = Date.now();
    rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    rec.onstop = async () => {
      stream.getTracks().forEach(x => x.stop()); clearInterval(tick);
      const secs = Math.round((Date.now() - started) / 1000), mime = (rec && rec.mimeType) || type || 'audio/webm';
      rec = null; $('anMic').setAttribute('aria-pressed', 'false'); $('anMic').textContent = 'Record a voice note';
      const blob = new Blob(chunks, { type:mime }); chunks = [];
      if (!blob.size || secs < 1) { vstate('That was too short. Try again.'); return; }
      try {
        await vput({ id:'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at:new Date().toISOString(), title:$('anTitle').value.trim().slice(0, 190), secs, type:mime, blob });
        vstate('Kept (' + mmss(secs) + '). ' + (navigator.onLine ? 'Open Atlas and it goes to your Library.' : 'You are offline. It goes to your Library when Atlas is open online.'));
      } catch (_) { vstate('This browser didn’t let the page keep the recording.'); }
    };
    rec.start(1000);
    $('anMic').setAttribute('aria-pressed', 'true'); $('anMic').textContent = 'Stop and keep';
    tick = setInterval(() => { const s = Math.round((Date.now() - started) / 1000); vstate('Recording ' + mmss(s)); if (s >= MAXS && rec) rec.stop(); }, 500);
    vstate('Recording 0:00');
  }
  $('anMic').addEventListener('click', () => { if (rec) { if (rec.state !== 'inactive') rec.stop(); } else startRec(); });
  if (voice) { $('anHint').textContent = 'Tap Record, talk, then tap Stop. Atlas writes it out and adds it to your Library, even if you are offline now.'; $('anMic').focus(); }
  voiceWaiting();
  fill();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
