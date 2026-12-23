// Lane 7 batch 6: Thumbnail from a frame (#framepick), Amr only. Pick a video file on this device, scrub to the moment,
// save that frame as a picture. The video never leaves the device: nothing is uploaded.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, card, page } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  let url = '';
  const drop = () => { if (url) URL.revokeObjectURL(url); url = ''; };
  addEventListener('hashchange', drop);
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  V.framepick = { title:'Thumbnail from a video', sec:'owner', async open(el){
    drop();
    const body = page(el, 'Media', 'Thumbnail from a video', 'Pick a video on this device, stop on the best moment and save it as a picture. Nothing is uploaded.');
    body.innerHTML = card('Video', '', '<label class="sc-f">Video file<input type="file" accept="video/*" data-file></label><p role="status" data-msg></p>' +
      '<div data-stage hidden><video class="l7-frame" data-video muted playsinline preload="auto"></video>' +
      '<label class="sc-f">Moment<input type="range" min="0" max="1000" value="0" data-seek></label><p data-time></p>' +
      '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-step="-0.1">' + esc('Back a little') + '</button><button type="button" class="p-btn is-ghost" data-step="0.1">' + esc('Forward a little') + '</button>' +
      '<label class="sc-f">Width<select data-width><option value="0">Same as the video</option><option value="1280">1280</option><option value="1920">1920</option></select></label>' +
      '<button type="button" class="p-btn" data-save>Save this frame</button></div></div>');
    const q = s => body.querySelector(s), video = q('[data-video]'), seek = q('[data-seek]'), msg = q('[data-msg]');
    const show = () => { q('[data-time]').textContent = clock(video.currentTime) + ' / ' + clock(video.duration || 0); };
    q('[data-file]').addEventListener('change', e => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      drop(); url = URL.createObjectURL(file); msg.textContent = ''; video.dataset.name = file.name.replace(/\.[^.]+$/, ''); video.src = url;
    });
    video.addEventListener('loadedmetadata', () => { q('[data-stage]').hidden = false; seek.value = 0; video.currentTime = Math.min(0.1, video.duration || 0); show(); });
    video.addEventListener('seeked', show);
    video.addEventListener('error', () => { if (!url) return; q('[data-stage]').hidden = true; msg.textContent = 'This browser can’t open that video.'; });
    seek.addEventListener('input', () => { if (video.duration) video.currentTime = seek.value / 1000 * video.duration; });
    body.onclick = e => {
      const step = e.target.closest('[data-step]');
      if (step && video.duration) { video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + +step.dataset.step)); seek.value = Math.round(video.currentTime / video.duration * 1000); return; }
      if (!e.target.closest('[data-save]') || !video.videoWidth) return;
      const w = +q('[data-width]').value || video.videoWidth, c = document.createElement('canvas');
      c.width = w; c.height = Math.round(w * video.videoHeight / video.videoWidth);
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      c.toBlob(blob => {
        if (!blob) { msg.textContent = 'Couldn’t save that frame.'; return; }
        const a = document.createElement('a'), href = URL.createObjectURL(blob);
        a.href = href; a.download = (video.dataset.name || 'video') + '-' + clock(video.currentTime).replace(':', 'm') + 's.png';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 4000);
        msg.textContent = 'Saved to your downloads.';
      }, 'image/png');
    };
  } };
})();
