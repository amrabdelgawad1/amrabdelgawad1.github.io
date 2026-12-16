// B2B Appointment Setting (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (b2b/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "B2B Appointment Setting course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.b2b = {
  id:"b2b1", title:"B2B Appointment Setting", pass:85,
  team:true, access:"b2b", path:"/app/b2b/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Book meetings with business owners: target lists, decision makers, gatekeepers, discovery, follow-up and your numbers.",
  stages:["The job and the list", "Calls and meetings", "Follow-up and numbers"],
  plan:[
    {id:"m01",stage:0,t:"The Setter’s Job",ready:true},
    {id:"m02",stage:0,t:"Target Lists and Decision Makers",ready:true},
    {id:"m03",stage:1,t:"Gatekeepers, Openers and Voicemail",ready:true},
    {id:"m04",stage:1,t:"Discovery and Booking the Meeting",ready:true},
    {id:"m05",stage:2,t:"Follow-Up, Show Rates and Your Week",ready:true}
  ],
  look:{ bg:"#F5E2CA", kick:"#0D1B2A", num:"#1B263B",
    emblem:"<rect x=\"28\" y=\"56\" width=\"110\" height=\"80\" rx=\"8\" fill=\"#E0A458\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M62 56V42a8 8 0 0 1 8-8h26a8 8 0 0 1 8 8v14\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"112\" y=\"76\" width=\"66\" height=\"64\" rx=\"6\" fill=\"#E8EEF4\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M112 94h66M130 110h8M152 110h8M130 124h8\" stroke=\"#111\" stroke-width=\"4\" stroke-linecap=\"round\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"B2B Appointment Setting", docTitle:"B2B Appointment Setting", modKick:n => "B2B Appointment Setting · Module " + n,
    homeFoot:n => n + " modules · from a cold list to meetings that actually happen",
    caseKick:"The calendar you’ll fill", b2bCase:"Second case:", caseBox:"Meeting examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “gatekeeper” or “show rate”.",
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
if (location.pathname.indexOf("/app/b2b/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.b2b;
