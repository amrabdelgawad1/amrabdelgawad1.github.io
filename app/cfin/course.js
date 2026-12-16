// Creative Finance Deals (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (cfin/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Creative Finance course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.cfin = {
  id:"cfin1", title:"Creative Finance Deals", pass:85,
  team:true, access:"cfin", path:"/app/cfin/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"When a cash offer can’t work: subject-to, seller financing, novation and lease options, with the math and the risks.",
  stages:["When cash doesn’t work", "Taking over and carrying loans", "Other structures and closing"],
  plan:[
    {id:"m01",stage:0,t:"When Cash Doesn’t Work",ready:true},
    {id:"m02",stage:1,t:"Subject-To: Taking Over the Payments",ready:true},
    {id:"m03",stage:1,t:"Seller Financing and Michigan Land Contracts",ready:true},
    {id:"m04",stage:2,t:"Novation and Lease Options",ready:true},
    {id:"m05",stage:2,t:"Putting a Creative Deal Together",ready:true}
  ],
  look:{ bg:"#FBEBC6", kick:"#0B3B2E", num:"#145240",
    emblem:"<polygon points=\"40,78 100,30 160,78\" fill=\"#F2C14E\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"54\" y=\"78\" width=\"92\" height=\"64\" fill=\"#E3F1EA\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"84\" cy=\"102\" r=\"9\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"116\" cy=\"124\" r=\"9\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><path d=\"M122 96l-44 34\" stroke=\"#111\" stroke-width=\"4\" stroke-linecap=\"round\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Creative Finance", docTitle:"Creative Finance Deals", modKick:n => "Creative Finance · Module " + n,
    homeFoot:n => n + " modules · from a seller cash can’t help to a deal that holds up for years",
    caseKick:"The sellers you’ll work with", b2bCase:"Second case:", caseBox:"Deal examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “subject-to” or “land contract”.",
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
if (location.pathname.indexOf("/app/cfin/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.cfin;
