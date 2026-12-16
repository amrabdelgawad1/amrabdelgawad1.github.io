// Land Investing A to Z (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (land/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Land Investing course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.land = {
  id:"land1", title:"Land Investing A to Z", pass:85,
  team:true, access:"land", path:"/app/land/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Buy and sell vacant land: pulling lists, mailers, pricing land, due diligence and closing.",
  stages:["Finding land", "Pricing and checking land", "Buying and selling land"],
  plan:[
    {id:"m01",stage:0,t:"How Land Investing Works",ready:true},
    {id:"m02",stage:0,t:"Pulling Lists and Sending Mail",ready:true},
    {id:"m03",stage:1,t:"Pricing Land",ready:true},
    {id:"m04",stage:1,t:"Due Diligence on Land",ready:true},
    {id:"m05",stage:2,t:"Closing and Selling Land",ready:true}
  ],
  look:{ bg:"#DAECC5", kick:"#3A2A12", num:"#4E3A1A",
    emblem:"<path d=\"M10 142c40-30 80-30 180-6v10H10z\" fill=\"#8BC34A\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M96 120V40\" stroke=\"#111\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M96 42l46 14-46 16z\" fill=\"#F1E9D8\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Land Investing", docTitle:"Land Investing A to Z", modKick:n => "Land Investing · Module " + n,
    homeFoot:n => n + " modules · from a mailing list to a parcel bought, checked and sold",
    caseKick:"The land sellers you’ll work with", b2bCase:"Second case:", caseBox:"Land examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “perc test” or “easement”.",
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
if (location.pathname.indexOf("/app/land/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.land;
