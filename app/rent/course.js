// Buy-and-Hold and Section 8 Rentals (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case files are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (rent/content.json) and download only after the access check in /app/course/player.js:
// Amr, or team members with both "Learning Hub" and "Rentals and Section 8 course" switched on in Invite and access.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.rent = {
  id:"rent1", title:"Buy-and-Hold and Section 8 Rentals", pass:85,
  team:true, access:"rent", path:"/app/rent/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Rental math, the Housing Choice Voucher program, inspections and tenants, and how to find Section 8 landlords who want to sell.",
  stages:["Rental math and buying", "Section 8 and tenants", "Buying from landlords"],
  plan:[
    {id:"m01",stage:0,t:"Rental Math That Holds Up",ready:true},
    {id:"m02",stage:0,t:"Financing and Buying a Rental",ready:true},
    {id:"m03",stage:1,t:"How Section 8 Works",ready:true},
    {id:"m04",stage:1,t:"Inspections, Tenants and Leases",ready:true},
    {id:"m05",stage:2,t:"Finding Section 8 Landlords Who Want to Sell",ready:true}
  ],
  look:{ bg:"#FCE7BB", kick:"#2D1E2F", num:"#43293F",
    emblem:"<polygon points=\"34,80 100,26 166,80\" fill=\"#F7B32B\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"50\" y=\"80\" width=\"100\" height=\"62\" fill=\"#F5ECEF\" stroke=\"#111\" stroke-width=\"4\"/><rect x=\"88\" y=\"104\" width=\"24\" height=\"38\" fill=\"#F7B32B\" stroke=\"#111\" stroke-width=\"4\"/><circle cx=\"120\" cy=\"56\" r=\"9\" fill=\"#F5ECEF\" stroke=\"#111\" stroke-width=\"4\"/>" },
  // Words that differ from the Marketing course
  ui:{ en:{
    brand:"Rentals and Section 8", docTitle:"Buy-and-Hold and Section 8 Rentals", modKick:n => "Rentals and Section 8 · Module " + n,
    homeFoot:n => n + " modules · from rent roll to a rental that pays every month",
    caseKick:"The rental you’ll run", b2bCase:"Second case:", caseBox:"Rental examples", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type the letter (A, B, C or D) or the answer in your own words, then check it.",
    gl2:() => "A lesson quiz, practice drills and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written skill drill with what a good answer includes",
    asgItem:"Written skill drill", asgCrumb:"Skill drill", asgKick:n => "Module " + n + " · Written skill drill", asgTitleKick:n => "Module " + n + " written skill drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes. Your manager reviews it too.",
    findHint:"Type a word or term, like “cap rate” or “payment standard”.",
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
if (location.pathname.indexOf("/app/rent/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.rent;
