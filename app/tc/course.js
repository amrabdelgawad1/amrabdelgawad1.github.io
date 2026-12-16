// Transaction Coordination (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (tc/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Transaction Coordination course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.tc = {
  id:"tc1", title:"Transaction Coordination", pass:85,
  team:true, access:"tc", path:"/app/tc/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Run a deal from signed contract to closing: the file, title, deadlines, assignments and closing day.",
  stages:["Opening the file", "Deadlines and deal structure", "Closing"],
  plan:[
    {id:"m01",stage:0,t:"The TC’s Job and the Deal File",ready:true},
    {id:"m02",stage:0,t:"Opening Title and Escrow",ready:true},
    {id:"m03",stage:1,t:"Deadlines and Contingencies",ready:true},
    {id:"m04",stage:1,t:"Assignments and Double Closes",ready:true},
    {id:"m05",stage:2,t:"Closing Day and After",ready:true}
  ],
  look:{ bg:"#FBDFB3", kick:"#22313F", num:"#2E4053",
    emblem:"<rect x=\"50\" y=\"30\" width=\"100\" height=\"116\" rx=\"8\" fill=\"#ECF0F1\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"78\" y=\"20\" width=\"44\" height=\"20\" rx=\"5\" fill=\"#F39C12\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M66 70l8 8 14-16M66 102l8 8 14-16\" fill=\"none\" stroke=\"#F39C12\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M100 72h34M100 104h34\" stroke=\"#111\" stroke-width=\"5\" stroke-linecap=\"round\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Transaction Coordination", docTitle:"Transaction Coordination", modKick:n => "Transaction Coordination · Module " + n,
    homeFoot:n => n + " modules · from signed contract to a seller who’s been paid",
    caseKick:"The deal you’ll run", b2bCase:"Second case:", caseBox:"Deal examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “title commitment” or “assignment”.",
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
if (location.pathname.indexOf("/app/tc/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.tc;
