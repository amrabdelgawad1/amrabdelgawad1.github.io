// SEO for Investor Websites (team course): the small public part only (title, pass mark, the switch and the module plan).
// The lessons, questions, drills and case are NOT on this website. They live in the private Supabase storage bucket
// "course-content" (seo/content.json) and download only after the access check in /app/course/player.js.
// Hidden until Amr has reviewed it: course-list.js has live:false, so no one is offered it.
window.EXTRA_COURSE_CFG = window.EXTRA_COURSE_CFG || {};
window.EXTRA_COURSE_CFG.seo = {
  id:"seo1", title:"SEO for Investor Websites", pass:85,
  team:true, access:"seo", path:"/app/seo/",
  noAr:true,      // English only for now
  hideRight:true, // checkpoint: show right or wrong and why, never the right option
  sub:"Help owners find a real estate website: the right pages, clear writing, an honest local profile and numbers you can act on.",
  stages:["Get found", "Turn visits into enquiries"],
  plan:[
    {id:"m01",stage:0,t:"Search and Topics",ready:true},
    {id:"m02",stage:1,t:"Pages People Can Use",ready:true},
    {id:"m03",stage:1,t:"Local Search and Results",ready:true}
  ],
  look:{ bg:"#D9E6F5", kick:"#173A63", num:"#25558C",
    emblem:"<circle cx=\"88\" cy=\"72\" r=\"40\" fill=\"#D9E6F5\" stroke=\"#173A63\" stroke-width=\"10\"/><path d=\"M118 102l34 34\" stroke=\"#F2A541\" stroke-width=\"14\" stroke-linecap=\"round\"/>" },
  ui:{ en:{
    brand:"Investor SEO", docTitle:"SEO for Investor Websites", modKick:n => "Investor SEO · Module " + n,
    homeFoot:n => n + " modules · from a search to an enquiry",
    caseKick:"Your practice case", b2bCase:"Second case:", caseBox:"On the call", b2bBox:"Case B",
    rebuilt:"Coming soon", rebuiltNote:"This module is being written.",
    pbH:"Lesson quiz", pbBlurb:n => n + " questions on this lesson. Type your answer in your own words, then check it.",
    gl2:() => "A lesson quiz and interactive pieces in every part",
    partLine:m => "· " + m + " min", checked:() => "Interactive lesson",
    wrongWhy:"Not this one. Look back at the lesson it comes from and think about why; you can retake the quiz.", gl3:"<b>1</b> written drill with what a good answer includes",
    asgItem:"Written drill", asgCrumb:"Written drill", asgKick:n => "Module " + n + " · Written drill", asgTitleKick:n => "Module " + n + " written drill",
    asgFoot:n => n + " tasks · what a good answer includes, after you submit", key:"What a good answer includes",
    markSelfP:"Give each task up to 5 points against what a good answer includes.",
    findHint:"Type a word or term, like “title” or “review”.",
    kinds:{ term:"Glossary", sec:"Lesson", part:"Part", case:"On the call", b2b:"Case B", q:"Question", mod:"Module", asg:"Written drill", home:"Case file", recap:"Recap" }
  } }
};
if (location.pathname.indexOf("/app/seo/") === 0) window.COURSE = window.EXTRA_COURSE_CFG.seo;
