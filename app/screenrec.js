// Screen recorder (Dec 2026, replaces Loom): record the screen with your voice in the browser and save it to Files.
// Nothing leaves the computer until you press Save. Used by the Files page (app/r17-files.js). Computers only:
// phones don't let a web page capture the screen, so the card doesn't show there.
(function(){
  'use strict';
  const MAX = 48 * 1048576;                    // Files takes 50 MB a file, so recording stops a little before that
  const can = () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.MediaRecorder);
  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const stopAll = list => list.forEach(s => s && s.getTracks().forEach(t => t.stop()));
  let live = null;                             // one recording at a time, kept while you move around the portal

  async function start(mic, say){
    const screen = await navigator.mediaDevices.getDisplayMedia({ video:{ frameRate:{ ideal:15, max:30 }, width:{ max:1920 }, height:{ max:1080 } }, audio:true });
    let voice = null, ctx = null, tracks = screen.getVideoTracks().slice();
    if (mic) { try { voice = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true } }); } catch(e) { say('No microphone, so only the screen is recorded.'); } }
    const sounds = [screen, voice].filter(s => s && s.getAudioTracks().length);
    if (sounds.length > 1) {                   // tab sound plus your voice, mixed into one track
      ctx = new AudioContext(); const out = ctx.createMediaStreamDestination();
      sounds.forEach(s => ctx.createMediaStreamSource(s).connect(out));
      tracks = tracks.concat(out.stream.getAudioTracks());
    } else if (sounds.length) tracks = tracks.concat(sounds[0].getAudioTracks());
    const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(new MediaStream(tracks), Object.assign({ videoBitsPerSecond:900000, audioBitsPerSecond:64000 }, type ? { mimeType:type } : {}));
    const parts = []; let size = 0, secs = 0;
    const timer = setInterval(() => { secs++; if (live) live.tick(secs, size); }, 1000);
    rec.ondataavailable = e => { if (!e.data.size) return; parts.push(e.data); size += e.data.size; if (size > MAX && rec.state !== 'inactive') rec.stop(); };
    rec.onstop = () => { clearInterval(timer); stopAll([screen, voice]); if (ctx) ctx.close(); const t = (rec.mimeType || type || 'video/webm').split(';')[0]; live = null; window.ScreenRec.done(new Blob(parts, { type:t }), secs); };
    screen.getVideoTracks()[0].addEventListener('ended', () => { if (rec.state !== 'inactive') rec.stop(); });   // the browser's own "Stop sharing"
    rec.start(1000);
    live = { rec, tick(){}, secs:0 };
    return live;
  }

  // box: an element to draw into. save(blob, name, where) resolves to an error text, or '' when saved.
  function mount(box, save){
    if (!box || !can()) { if (box) box.hidden = true; return; }
    let made = null;                           // { blob, url, secs }
    const say = t => { const m = box.querySelector('[data-srmsg]'); if (m) m.textContent = t; };
    function draw(){
      box.innerHTML = '<section class="p-card sr"><h2>Record your screen</h2><p class="p-hint">With your voice if you want. It stays on this computer until you press Save.</p>' +
        (made ? '<video controls playsinline src="' + made.url + '" style="width:100%;max-height:360px;background:#000;border-radius:10px"></video>' +
            '<p class="p-hint">' + clock(made.secs) + ' · ' + (made.blob.size / 1048576).toFixed(1) + ' MB</p>' +
            '<div class="px-tools"><label>Name <input type="text" data-srname maxlength="60" value="Screen recording"></label>' +
            '<label>Put it in <select data-srwhere><option value="mine">My files (only you)</option><option value="shared">Team shared (your team can open it)</option></select></label>' +
            '<button type="button" class="p-btn" data-sr="save">Save to Files</button><button type="button" class="p-btn is-ghost" data-sr="drop">Throw away</button></div>'
          : live ? '<div class="px-tools"><b data-srclock>0:00</b><button type="button" class="p-btn" data-sr="stop">Stop recording</button></div>'
          : '<div class="px-tools"><label><input type="checkbox" data-srmic checked> Record my voice</label><button type="button" class="p-btn" data-sr="start">Start recording</button></div>') +
        '<p class="p-hint" data-srmsg role="status"></p></section>';
      if (live) live.tick = (s, size) => { const c = box.querySelector('[data-srclock]'); if (c) c.textContent = clock(s) + ' · ' + (size / 1048576).toFixed(1) + ' MB'; };
    }
    function finished(blob, secs){
      if (!blob.size) { draw(); return say('Nothing was recorded.'); }
      made = { blob, secs, url:URL.createObjectURL(blob) };
      if (box.isConnected) draw(); else window.ScreenRec.pending = made;
    }
    const drop = () => { if (made) URL.revokeObjectURL(made.url); made = null; window.ScreenRec.pending = null; draw(); };
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-sr]'); if (!b) return;
      const act = b.dataset.sr;
      if (act === 'start') {
        const mic = box.querySelector('[data-srmic]').checked; b.disabled = true;
        try { let note = ''; await start(mic, t => { note = t; }); draw(); say(note); }
        catch(err) { b.disabled = false; say(err && err.name === 'NotAllowedError' ? 'Screen sharing was cancelled.' : 'This browser couldn’t start recording.'); }
      } else if (act === 'stop') { if (live && live.rec.state !== 'inactive') live.rec.stop(); }
      else if (act === 'drop') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure? Click again'; return; } drop(); }
      else if (act === 'save') {
        b.disabled = true; say('Saving…');
        const ext = made.blob.type.includes('mp4') ? '.mp4' : '.webm';
        const err = await save(made.blob, (box.querySelector('[data-srname]').value.trim() || 'Screen recording') + ext, box.querySelector('[data-srwhere]').value);
        if (err) { b.disabled = false; say(err); } else { drop(); say('Saved to Files.'); }
      }
    });
    window.ScreenRec.done = finished;
    if (window.ScreenRec.pending) made = window.ScreenRec.pending;
    draw();
  }
  window.ScreenRec = { can, mount, pending:null };
})();
