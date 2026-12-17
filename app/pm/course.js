// Property Management Basics (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (pm/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Property Management course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.pm = {
  id:"pm1", title:"Property Management Basics", pass:85,
  team:true, access:"pm", path:"/app/pm/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Run rentals for owners: marketing units, screening tenants, leases and rent, maintenance, owner reports and move-outs.",
  stages:["The job and the rules", "Leases and repairs", "Owners and move-outs"],
  plan:[
    {id:"m01",stage:0,t:"The Job and the Rules",ready:true},
    {id:"m02",stage:0,t:"Marketing Units and Screening Tenants",ready:true},
    {id:"m03",stage:1,t:"Leases, Deposits and Move-In",ready:true},
    {id:"m04",stage:1,t:"Maintenance and Tenant Relations",ready:true},
    {id:"m05",stage:2,t:"Owner Reports, Late Rent and Move-Outs",ready:true}
  ],
  look:{ bg:"#DFECC1", kick:"#1B3A4B", num:"#244E63",
    emblem:"<rect x=\"46\" y=\"26\" width=\"108\" height=\"118\" fill=\"#9BC53D\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M64 46h18v18H64zM118 46h18v18h-18zM64 82h18v18H64zM118 82h18v18h-18z\" fill=\"#E9F2EC\" stroke=\"#111\" stroke-width=\"3\"/><rect x=\"88\" y=\"112\" width=\"24\" height=\"32\" fill=\"#E9F2EC\" stroke=\"#111\" stroke-width=\"4\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Property Management", docTitle:"Property Management Basics", modKick:n => "Property Management · Module " + n,
    homeFoot:n => n + " modules · from an empty unit to a happy owner",
    caseKick:"The office you’ll help run", b2bCase:"Second case:", caseBox:"Property examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “deposit” or “work order”.",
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
if (location.pathname.indexOf("/app/pm/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.pm;
