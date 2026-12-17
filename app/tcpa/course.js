// TCPA and Calling Rules (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (tcpa/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "TCPA course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.tcpa = {
  id:"tcpa1", title:"TCPA and Calling Rules", pass:85,
  team:true, access:"tcpa", path:"/app/tcpa/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"The calling and texting rules in plain words: Do Not Call lists, calling hours, consent, autodialers and state rules.",
  stages:["The rules", "Consent and dialers", "Running a compliant floor"],
  plan:[
    {id:"m01",stage:0,t:"What the Calling Rules Cover",ready:true},
    {id:"m02",stage:0,t:"Do Not Call Lists and Calling Hours",ready:true},
    {id:"m03",stage:1,t:"Consent, Dialers and Recorded Voices",ready:true},
    {id:"m04",stage:2,t:"Texting and a Compliance Plan",ready:true}
  ],
  look:{ bg:"#CBEBEA", kick:"#1C2541", num:"#2A3560",
    emblem:"<path d=\"M100 22l58 20v40c0 34-26 54-58 64-32-10-58-30-58-64V42z\" fill=\"#5BC0BE\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M74 82l18 18 36-38\" fill=\"none\" stroke=\"#E0F2F1\" stroke-width=\"10\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"TCPA", docTitle:"TCPA and Calling Rules", modKick:n => "TCPA · Module " + n,
    homeFoot:n => n + " modules · from a raw list to calls that follow the rules",
    caseKick:"The floor you’ll run", b2bCase:"Second case:", caseBox:"Calling examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “do not call” or “written consent”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"Call example", b2b:"Case B", q:"Question", mod:"Module", asg:"Skill drill", home:"Case file", recap:"Recap" }
  }, ar:{
    brand:"إدارة العملاء المحتملين", docTitle:"دليل إدارة العملاء المحتملين", modKick:n => "إدارة العملاء المحتملين · الموديول " + n,
    homeFoot:n => n + " موديولات · من أول ما العميل يوصل لحد التسليم النضيف ومسار مرتّب",
    caseKick:"العملاء اللي هتشتغل عليهم", b2bCase:"الحالة التانية:", caseBox:"أمثلة مكالمات", b2bBox:"الحالة B",
    rebuilt:"قريب", rebuiltNote:"الموديول ده بيتكتب دلوقتي.",
    pbH:"أسئلة الدرس", pbBlurb:n => n + " أسئلة على الدرس ده. اكتب الحرف (A أو B أو C أو D) أو الإجابة بكلامك، وبعدين اتأكد منها.",
    gl2:() => "أسئلة على الدرس وتدريبات وأجزاء تفاعلية في كل جزء",
    partLine:m => "· " + m + " دقيقة", checked:() => "درس تفاعلي",
    wrongWhy:"مش دي. ارجع للدرس اللي السؤال جاي منه وفكّر ليه؛ تقدر تعيد الاختبار.", gl3:"<b>1</b> تدريب مهارة مكتوب مع اللي لازم الإجابة الكويسة تشمله",
    asgItem:"تدريب مهارة مكتوب", asgCrumb:"تدريب المهارة", asgKick:n => "الموديول " + n + " · تدريب مهارة مكتوب", asgTitleKick:n => "تدريب المهارة المكتوب للموديول " + n,
    asgFoot:n => n + " مهام · اللي لازم الإجابة الكويسة تشمله بيظهر بعد ما تسلّم", key:"اللي لازم الإجابة الكويسة تشمله",
    markSelfP:"ادّي كل مهمة لحد 5 نقط على حسب اللي لازم الإجابة الكويسة تشمله. المدير بتاعك بيراجعها كمان.",
    findHint:"اكتب كلمة أو مصطلح، زي “سرعة الرد” أو “ملاحظة التسليم”.",
    kinds:{ term:"مصطلح", sec:"درس", part:"جزء", case:"مثال مكالمة", b2b:"الحالة B", q:"سؤال", mod:"موديول", asg:"تدريب مهارة", home:"ملف الحالة", recap:"ملخّص" }
  } }
};
if (location.pathname.indexOf("/app/tcpa/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.tcpa;
