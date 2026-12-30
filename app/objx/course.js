// Objection Handling Mastery (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (objx/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Objection Handling course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.objx = {
  id:"objx1", title:"Objection Handling Mastery", pass:85,
  team:true, access:"objx", path:"/app/objx/",
  noAr:false,     // English and Arabic (Arabic lessons live in content.json "ar")
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Twelve objection frameworks and the nine kinds of objection, with the exact words for each one on a real call.",
  stages:["How objections work", "The frameworks", "Objections by kind"],
  plan:[
    {id:"m01",stage:0,t:"How Objections Work",ready:true},
    {id:"m02",stage:0,t:"Listening Frameworks: LAER, Labels and Questions",ready:true},
    {id:"m03",stage:1,t:"New Ways to See It: Four More Frameworks",ready:true},
    {id:"m04",stage:1,t:"Objections by Kind: The First Five",ready:true},
    {id:"m05",stage:2,t:"Objections by Kind: Money, People and Practice",ready:true}
  ],
  look:{ bg:"#F8C7CB", kick:"#2B1B3D", num:"#3D2856",
    emblem:"<path d=\"M30 30h120a14 14 0 0 1 14 14v52a14 14 0 0 1-14 14H86l-30 24v-24H30a14 14 0 0 1-14-14V44a14 14 0 0 1 14-14z\" fill=\"#E8505B\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M90 46v30\" stroke=\"#F4E1E3\" stroke-width=\"10\" stroke-linecap=\"round\"/><circle cx=\"90\" cy=\"92\" r=\"6\" fill=\"#F4E1E3\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Objection Handling", docTitle:"Objection Handling Mastery", modKick:n => "Objection Handling · Module " + n,
    homeFoot:n => n + " modules · from the first “not interested” to a clear answer",
    caseKick:"The people you’ll practice on", b2bCase:"Second case:", caseBox:"Call examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "Examples and practice in every part; the questions on their own page",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “label” or “accusation audit”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"Call example", b2b:"Case B", q:"Question", mod:"Module", asg:"Skill drill", home:"Case file", recap:"Recap" }
  }, ar:{
    brand:"التعامل مع الاعتراضات", docTitle:"إتقان التعامل مع الاعتراضات", modKick:n => "التعامل مع الاعتراضات · الوحدة " + n,
    homeFoot:n => n + " وحدات · من أول «لست مهتمًا» إلى إجابة واضحة",
    caseKick:"الأشخاص الذين ستتدرب عليهم", b2bCase:"الحالة الثانية:", caseBox:"أمثلة مكالمات", b2bBox:"الحالة B",
    rebuilt:"قريبًا", rebuiltNote:"هذه الوحدة قيد الكتابة.",
    pbH:"اختبار الدرس", pbBlurb:n => n + " أسئلة على هذا الدرس. اكتب الحرف (A أو B أو C أو D) أو الإجابة بكلماتك، ثم تحقق منها.",
    gl2:() => "أمثلة وتدريب في كل جزء، والأسئلة في صفحة مستقلة",
    partLine:m => "· " + m + " دقيقة", checked:() => "درس تفاعلي",
    wrongWhy:"ليست هذه. ارجع إلى الدرس الذي جاء منه السؤال وفكّر في السبب؛ يمكنك إعادة الاختبار.", gl3:"<b>1</b> تدريب مهارة مكتوب مع ما تتضمنه الإجابة الجيدة",
    asgItem:"تدريب مهارة مكتوب", asgCrumb:"تدريب المهارة", asgKick:n => "الوحدة " + n + " · تدريب مهارة مكتوب", asgTitleKick:n => "تدريب المهارة المكتوب للوحدة " + n,
    asgFoot:n => n + " مهام · ما تتضمنه الإجابة الجيدة يظهر بعد التسليم", key:"ما تتضمنه الإجابة الجيدة",
    markSelfP:"أعطِ كل مهمة حتى 5 نقاط وفق ما تتضمنه الإجابة الجيدة. ومديرك يراجعها أيضًا.",
    findHint:"اكتب كلمة أو مصطلحًا، مثل «التسمية» أو «تدقيق الاتهامات».",
    kinds:{ term:"مصطلح", sec:"درس", part:"جزء", case:"مثال مكالمة", b2b:"الحالة B", q:"سؤال", mod:"وحدة", asg:"تدريب مهارة", home:"ملف الحالة", recap:"ملخّص" }
  } }
};
if (location.pathname.indexOf("/app/objx/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.objx;
