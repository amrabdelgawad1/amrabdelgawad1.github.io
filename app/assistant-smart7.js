// Atlas smartness, round 7, page side (Dec 21 2026, from "Atlas idea bank, part 2").
// Ctrl K commands for the round 7 thinking modes (495, 499, 488, 509, 510, 514, 516, 518, 542, 554, 568, 584, 587, 635, 636,
// 641, 644, 647, 358, 403, 468, 471, 473, 450, 586, 577, 547, 348, 573, 569, 504), quick starts for the pronunciation list (570),
// ZIP notes (322), cash runway (550), shift reminders (580, 581), the daily lesson (591) and the daily question (398),
// and a short line under answers that round 7 worked out by code.
// Loaded after assistant-smart5.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX, S1 = window.AtlasSmart; if (!X || !S1) return;

  (function(){
    const L = window.AppLang; if (!L || !L.AR) return;
    Object.assign(L.AR, Object.assign({ 'Worked out by code':'تم الحساب بالكود', 'Subtitle lines':'سطور الترجمة' }, L.AR));
  })();

  const onEvent0 = S1.onEvent;
  S1.onEvent = (j, ans, setState) => {
    if (j.r7) { ans.smart = ans.smart || {}; ans.smart.r7 = j.r7; return true; }
    return onEvent0(j, ans, setState);
  };
  const CODE = [550, 556, 648, 547, 348, 573, 569, 504];
  X.hook('msg', m => {
    if (!m || m.role !== 'assistant' || m.live || !m.smart || !m.smart.r7) return '';
    const C = X.ctx && X.ctx(); if (!C) return '';
    const u = m.smart.r7.used || [];
    return u.some(n => CODE.includes(n)) ? '<p class="sm5-line">' + C.esc(C.tr('Worked out by code')) + '</p>' : '';
  });

  function putAsk(text){
    const C = X.ctx && X.ctx(); if (!C) return;
    C.setView('talk');
    setTimeout(() => { const t = C.ask || C.q('#asAsk') || C.q('textarea'); if (!t) return; t.value = text + t.value.replace(/^[a-z0-9 ]{2,24}:\s*/i, ''); t.focus(); try { t.setSelectionRange(t.value.length, t.value.length); } catch (_) {} if (C.grow) C.grow(); }, 0);
  }
  [['Buyer call script', 'buyer script'], ['Assignment contract checklist', 'assignment checklist'], ['Closing cost estimate', 'closing costs'], ['Mindset card before calls', 'mindset card'],
    ['Outline to full module', 'full module'], ['Lesson checker', 'lesson check'], ['Consistency check across modules', 'consistency check'], ['Course pricing', 'course price'],
    ['Raise timing', 'raise'], ['Company setup checklist', 'company setup'], ['Narration moods', 'moods'], ['Errands and cleaning plan', 'errands'], ['Gift ideas', 'gift ideas'],
    ['Comment replies', 'comment replies'], ['Brand check', 'brand check'], ['Print queue plan', 'print queue'], ['Caller training pack', 'training pack'], ['Hiring call grader', 'grade hire'],
    ['Outline to slides', 'slides'], ['Milestone plan', 'milestones'], ['County of the week', 'county pick'], ['Objection answer', 'objection'], ['Next stage from call notes', 'next stage'],
    ['Course translator', 'translate course'], ['Family events planner', 'family plan'], ['Meal estimate', 'meal estimate'], ['Profile keywords from job posts', 'keywords'],
    ['Fill my template', 'fill template'], ['Subtitles (SRT)', 'subtitles'], ['Pronunciation check', 'pronounce check'], ['Pace and pauses', 'pace']]
    .forEach(([lab, word]) => X.addCommand({ lab:'Thinking mode: ' + lab, group:'Do', run:() => putAsk(word + ': ') }));
  [['Add a word to my pronunciation list', 'say WORD as RESPELLING'], ['Add a market note for a ZIP', 'note for 48201: '], ['How long will my savings last', 'how long will my savings last?'],
    ['Turn on break reminders', 'turn on break reminders'], ['Turn on water reminders', 'turn on water reminders'], ['Start a daily lesson', 'daily lesson: '], ['Turn on the daily question', 'turn on the daily question']]
    .forEach(([lab, text]) => X.addCommand({ lab, group:'Do', run:() => putAsk(text) }));
})();
