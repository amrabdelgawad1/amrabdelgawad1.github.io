// Probate Leads A to Z (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (probate/content.json) and download only after the access check in /app/course/player.js.
// Hidden until Amr has reviewed it: course-list.js has live:false, so no one is offered it.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.probate = {
  id:"probate1", title:"Probate Leads A to Z", pass:85,
  team:true, access:"probate", path:"/app/probate/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"How probate works, how to find and reach families with care, and how to hand over a clean deal. Training only, not legal advice.",
  stages:["Understand probate", "Reach out and follow through"],
  plan:[
    {id:"m01",stage:0,t:"How Probate Works",ready:true},
    {id:"m02",stage:1,t:"Finding and Reaching Families",ready:true},
    {id:"m03",stage:1,t:"The Conversation and the Deal",ready:true}
  ],
  look:{ bg:"#E3D9EF", kick:"#3A2E4F", num:"#524170",
    emblem:"<path d=\"M36 76L100 24l64 52v66H36z\" fill=\"#3A2E4F\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><rect x=\"70\" y=\"70\" width=\"60\" height=\"60\" rx=\"6\" fill=\"#F2EEF7\"/><path d=\"M82 88h36M82 101h36M82 114h22\" stroke=\"#D9A441\" stroke-width=\"7\" stroke-linecap=\"round\"/>" },
  ui:{ en:{
    brand:"Probate Leads", docTitle:"Probate Leads A to Z", modKick:n => "Probate Leads · Module " + n,
    homeFoot:n => n + " modules · from the court file to a clean handoff",
    caseKick:"Your practice case", b2bCase:"Second case:", caseBox:"On the call", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type your answer in your own words, then check it.",
    gl2:() => "A lesson quiz and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written drill with what a good answer includes",
    asgItem:"Written drill", asgCrumb:"Written drill", asgKick:n => "Module " + n + " · Written drill", asgTitleKick:n => "Module " + n + " written drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes.",
    findHint:"Type a word or term, like “letters” or “heir”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"On the call", b2b:"Case B", q:"Question", mod:"Module", asg:"Written drill", home:"Case file", recap:"Recap" }
  } }
};
if (location.pathname.indexOf("/app/probate/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.probate;
