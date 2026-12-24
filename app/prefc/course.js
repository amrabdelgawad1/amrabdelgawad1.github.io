// Pre-Foreclosure and Foreclosure Calling (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (prefc/content.json) and download only after the access check in /app/course/player.js.
// Hidden until Amr has reviewed it: course-list.js has live:false, so no one is offered it.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.prefc = {
  id:"prefc1", title:"Pre-Foreclosure and Foreclosure Calling", pass:85,
  team:true, access:"prefc", path:"/app/prefc/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"How foreclosure works, what you may never promise, and how to call owners who are behind with honesty. Training only, not legal advice.",
  stages:["Understand foreclosure", "Stay safe and help honestly"],
  plan:[
    {id:"m01",stage:0,t:"How Foreclosure Works",ready:true},
    {id:"m02",stage:1,t:"Rules That Protect the Owner",ready:true},
    {id:"m03",stage:1,t:"The Conversation and the Deal",ready:true}
  ],
  look:{ bg:"#F2D9D4", kick:"#7A2E2E", num:"#9A3F3F",
    emblem:"<path d=\"M36 76L100 24l64 52v66H36z\" fill=\"#7A2E2E\" stroke=\"#111\" stroke-width=\"4\" stroke-linejoin=\"round\"/><circle cx=\"100\" cy=\"96\" r=\"34\" fill=\"#FBEDEA\"/><path d=\"M100 74v24l18 10\" fill=\"none\" stroke=\"#E9A23B\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>" },
  ui:{ en:{
    brand:"Foreclosure Calling", docTitle:"Pre-Foreclosure and Foreclosure Calling", modKick:n => "Foreclosure Calling · Module " + n,
    homeFoot:n => n + " modules · from the first notice to a clean handoff",
    caseKick:"Your practice case", b2bCase:"Second case:", caseBox:"On the call", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type your answer in your own words, then check it.",
    gl2:() => "A lesson quiz and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written drill with what a good answer includes",
    asgItem:"Written drill", asgCrumb:"Written drill", asgKick:n => "Module " + n + " · Written drill", asgTitleKick:n => "Module " + n + " written drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes.",
    findHint:"Type a word or term, like “payoff” or “redemption”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"On the call", b2b:"Case B", q:"Question", mod:"Module", asg:"Written drill", home:"Case file", recap:"Recap" }
  } }
};
if (location.pathname.indexOf("/app/prefc/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.prefc;
