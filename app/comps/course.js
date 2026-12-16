// Underwriting and Comps (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (comps/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Underwriting course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.comps = {
  id:"comps1", title:"Underwriting and Comps", pass:85,
  team:true, access:"comps", path:"/app/comps/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Price a house the way a buyer will: pulling comps, ARV, repair estimates and the offer math.",
  stages:["How deals are priced", "Value and repairs", "The offer"],
  plan:[
    {id:"m01",stage:0,t:"How Underwriting Works",ready:true},
    {id:"m02",stage:0,t:"Pulling Comps",ready:true},
    {id:"m03",stage:1,t:"Setting the ARV",ready:true},
    {id:"m04",stage:1,t:"Repair Estimates",ready:true},
    {id:"m05",stage:2,t:"Offer Math",ready:true}
  ],
  look:{ bg:"#C7F0EC", kick:"#102A43", num:"#1B3B5C",
    emblem:"<rect x=\"20\" y=\"96\" width=\"44\" height=\"46\" fill=\"#DCEEF2\" stroke=\"#111\" stroke-width=\"4\"/><polygon points=\"16,98 42,74 68,98\" fill=\"#4FD1C5\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"78\" y=\"80\" width=\"44\" height=\"62\" fill=\"#DCEEF2\" stroke=\"#111\" stroke-width=\"4\"/><polygon points=\"74,82 100,56 126,82\" fill=\"#4FD1C5\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"136\" y=\"64\" width=\"44\" height=\"78\" fill=\"#DCEEF2\" stroke=\"#111\" stroke-width=\"4\"/><polygon points=\"132,66 158,40 184,66\" fill=\"#4FD1C5\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Underwriting", docTitle:"Underwriting and Comps", modKick:n => "Underwriting · Module " + n,
    homeFoot:n => n + " modules · from sold comps to an offer you can explain and keep",
    caseKick:"The house you’ll price", b2bCase:"Second case:", caseBox:"Underwriting examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “ARV” or “cap rate”.",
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
if (location.pathname.indexOf("/app/comps/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.comps;
