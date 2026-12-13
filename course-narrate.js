// Round 70 (Dec 2026): narration and video for one PART (English; Arabic narration is /course-narrate-ar.js and is left out here) of the Dispositions, Psychology and Marketing courses.
// The part's approved video script (course_video_scripts) is what gets narrated: "Narrate this part in my voice" (owner only)
// sends it to Voice Studio (voice_jobs). The PC narrates it and saves it in Cloudflare R2:
//   course/content/<course>/narration/en/<module>/<part>.mp3 (+ .json)
// then the video runner on the PC builds the lesson video and stages it at
//   course/content/<course>/videos/_new/<module>/<part>.mp4
// The owner previews it here and presses "Make this video live", which copies it to
//   course/content/<course>/videos/<module>/<part>.mp4
// and everyone who can open the course sees it under the part. Needs /media.js.
//
//   CourseNarrate.mount(box, { db, course:'dsp'|'mkt'|'psy', moduleId:'m01'|'m5', partId:'l1'|'p1', owner:true|false, title:'...' })
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]; }); };
  var words = { queued:'waiting for your PC', running:'being narrated', done:'narrated', failed:'failed', cancelled:'cancelled' };
  var notAllowed = function (e) { return /row-level|permission|policy|JWT|42501/i.test((e && e.message) || ''); };

  // ---- the script: spoken text + where each cue sits (same rules as course/narrate.js and the PC side) ----
  var CUE = /\[(show diagram \d+|card [^\]]+|flip [^\]]+|point [^\]]+|new word [^\]]+|call)\]/g;
  function parseScript(src) {
    var len = function (t) { return Array.from(t).length; }, squash = function (t) { return t.replace(/\s{2,}/g, ' '); };
    var lines = String(src || '').replace(/﻿/g, '').replace(/\r\n/g, '\n').split('\n'), out = [], cues = [];
    lines.forEach(function (line) {
      var last = 0, parts = [], m; CUE.lastIndex = 0;
      while ((m = CUE.exec(line))) { parts.push(line.slice(last, m.index)); cues.push({ cue:m[1], _l:out.length, _c:len(squash(parts.join('')).replace(/^\s+/, '')) }); last = m.index + m[0].length; }
      parts.push(line.slice(last));
      out.push(squash(parts.join('')).trim());
    });
    var keep = [], map = {};
    out.forEach(function (l, i) { if (l || (keep.length && keep[keep.length - 1] !== '')) { map[i] = keep.length; keep.push(l); } else map[i] = keep.length; });
    while (keep.length && keep[keep.length - 1] === '') keep.pop();
    var starts = [], n = 0; keep.forEach(function (l) { starts.push(n); n += len(l) + 1; });
    cues.forEach(function (c) { var li = map[c._l], col = c._c; c.at = (li < starts.length ? starts[li] : n) + (col ? Math.min(col, li < keep.length ? len(keep[li]) : 0) : 0); delete c._l; delete c._c; });
    return { text:keep.join('\n').replace(/\n{3,}/g, '\n\n').trim(), cues:cues };
  }

  // content.json calls the Psychology module m5, the scripts call it psy-m05
  var scriptModule = function (course, mod) { return course === 'psy' ? 'psy-m' + ('0' + parseInt(String(mod).replace(/\D/g, ''), 10)).slice(-2) : course + '-' + mod; };
  var key = function (course, mod, part, kind, staged) { return 'course/content/' + course + (kind === 'narration' ? '/narration/en/' : '/videos/' + (staged ? '_new/' : '')) + mod + '/' + part; };

  async function mount(box, o) {
    if (!box || !o || !o.db || !window.AmrMedia) return;
    var db = o.db, M = window.AmrMedia(db), owner = !!o.owner;
    var smod = scriptModule(o.course, o.moduleId);
    var draw = async function () {
      if (!document.contains(box)) return;
      var live = await M.url(key(o.course, o.moduleId, o.partId + '.mp4', 'video'), true);
      var html = '';
      if (live) html += '<video controls preload="metadata" controlsList="nodownload noplaybackrate" disablepictureinpicture playsinline style="width:100%;max-width:960px;border-radius:12px;background:#000" src="' + esc(live) + '"></video>';
      if (owner) {
        var sc = await db.from('course_video_scripts').select('version,script,status,source_hash').eq('module_id', smod).eq('item_id', o.partId).order('version', { ascending:false }).limit(10);
        var ok = ((sc.data || []).find(function (r) { return r.status === 'approved'; })) || null;
        var jr = await db.from('voice_jobs').select('id,status,progress,message,created_at').eq('target->>course', o.course).eq('target->>module', o.moduleId).eq('target->>lesson', o.partId).eq('target->>lang', 'en').order('created_at', { ascending:false }).limit(1);
        var j = (jr.data || [])[0] || null;
        var audio = (j && j.status === 'done') ? await M.url(key(o.course, o.moduleId, o.partId + '.mp3', 'narration'), true) : null;
        var staged = await M.url(key(o.course, o.moduleId, o.partId + '.mp4', 'video', true), true);
        html += '<div class="vbox narr" dir="ltr"><div class="row">' +
          '<button type="button" class="btn ghost" id="cnGo"' + (ok ? '' : ' disabled') + '>' + (j ? 'Narrate this part again in my voice' : 'Narrate this part in my voice') + '</button>' +
          (staged ? '<button type="button" class="btn ghost" id="cnLive">' + (live ? 'Replace the live video with the new one' : 'Make the new video live') + '</button>' : '') + '</div>' +
          '<span class="note" id="cnState" role="status">' + (ok ? 'Approved script v' + ok.version + '. ' : 'No approved script for this part yet. ') +
          (j ? 'Narration: ' + esc(words[j.status] || j.status) + (j.status === 'running' ? ' (' + Math.round((j.progress || 0) * 100) + '%)' : '') + (j.status === 'failed' && j.message ? ' · ' + esc(j.message) : '') + '. ' : 'Not narrated yet. ') +
          (staged ? 'A new video is ready to preview below. ' : '') + '<a href="/app/#voice">Open Voice Studio</a></span>' +
          (audio ? '<audio controls preload="none" src="' + esc(audio) + '"></audio>' : '') +
          (staged ? '<video controls preload="metadata" playsinline style="width:100%;max-width:960px;border-radius:12px;background:#000;margin-top:8px" src="' + esc(staged) + '"></video>' : '') + '</div>';
        box.innerHTML = html;
        var go = box.querySelector('#cnGo'), st = box.querySelector('#cnState');
        if (go && ok) go.addEventListener('click', async function (ev) {
          ev.target.disabled = true;
          var p = parseScript(ok.script);
          var row = { title:(o.title || (o.course + ' ' + o.moduleId + ' ' + o.partId)) + ' · script v' + ok.version, text:p.text, language:'en', mood:'teaching',
            target:{ mode:'lesson', course:o.course, module:o.moduleId, lesson:o.partId, lang:'en', script:{ version:ok.version, hash:ok.source_hash || null, cues:p.cues } } };
          var r = await db.from('voice_jobs').insert(row);
          if (r.error) { st.textContent = notAllowed(r.error) ? 'Not allowed here. Sign in to the portal with your authenticator code, then try again.' : 'Couldn’t send it. Try again.'; ev.target.disabled = false; return; }
          draw();
        });
        var lv = box.querySelector('#cnLive');
        if (lv) lv.addEventListener('click', async function (ev) {
          ev.target.disabled = true; st.textContent = 'Copying the new video…';
          var base = [o.moduleId, o.partId].join('/'), names = ['.mp4', '.json', '.jpg'], bad = 0;
          for (var i = 0; i < names.length; i++) {
            var from = 'course/content/' + o.course + '/videos/_new/' + base + names[i], to = 'course/content/' + o.course + '/videos/' + base + names[i];
            if (names[i] !== '.mp4' && !(await M.url(from, true))) continue;
            var c = await M.copy(from, to); if (c && c.error) bad++;
          }
          st.textContent = bad ? 'Couldn’t copy it. Try again.' : 'The video is live.';
          if (!bad) draw(); else ev.target.disabled = false;
        });
        if (j && (j.status === 'queued' || j.status === 'running')) setTimeout(draw, 8000);
      } else {
        box.innerHTML = html ? '<div class="vbox">' + html + '</div>' : '';
      }
    };
    draw();
  }

  window.CourseNarrate = { mount:mount, parseScript:parseScript, scriptModule:scriptModule };
})();
