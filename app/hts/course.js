// High-Ticket Sales course: the small public part only (title, the access switch and the module plan).
// The lessons are NOT on this website. Each module is one interactive page kept in the private Supabase storage bucket
// "course-content" (hts/m01.html, ...). It downloads only after the access check in /app/hts/hts.js:
// Amr, or team members with both "Learning Hub" and "High-Ticket Sales course" switched on in Invite and access.
// Practice products: Acres to Assets (real facts), ShiftNest (made-up SaaS) and Fieldline Growth (made-up service).
window.HTS_COURSE = {
  id:"hts1", title:"High-Ticket Sales", access:"hts", team:true, path:"/app/hts/",
  sub:"Close big purchases honestly: coaching programs, software and done-for-you services, from the first question to a clear decision.",
  plan:[
    {id:"m01", t:"Mindset and the Role of a Closer", file:"m01.html", ready:true, mins:110},
    {id:"m02", t:"Product Knowledge", file:"m02.html", ready:true, mins:105},
    {id:"m03", t:"How Buyers Decide", file:"m03.html", ready:true, mins:105},
    {id:"m04", t:"Tone and Conversation Skills", file:"m04.html", ready:true, mins:110},
    {id:"m05", t:"The Sales Call From Start to Close", file:"m05.html", ready:true, mins:110},
    {id:"m06", t:"Discovery", file:"m06.html", ready:true, mins:105},
    {id:"m07", t:"Qualifying", file:"m07.html", ready:true, mins:100},
    {id:"m08", t:"Objections", file:"m08.html", ready:true, mins:95},
    {id:"m09", t:"Follow-up", file:"m09.html", ready:true, mins:95},
    {id:"m10", t:"Your Numbers", file:"m10.html", ready:true, mins:95}
  ]
};
