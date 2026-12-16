// Free mini course (Round CS1, lead magnet). The email goes to course_lists (kind 'free') and is only stored;
// nothing is sent. The five lessons are written here in plain Markdown and shown with the shared reader.
(function(){
  'use strict';
  const { $, esc, T, md, listForm } = window.CS;
  const KEY = 'cs-free-open';

  const L = [
{ t:'1. The first 20 seconds', m:5, b:`
Most seller calls are decided before you ask a single real question. The person on the other end is busy, a little suspicious, and waiting for a reason to hang up. Your only job in the first 20 seconds is to sound like a normal person with a clear reason for calling.

### What a good opening has
- **Your first name and where you're calling from.** Short. No long company story.
- **The property.** Say the street so they know you're not guessing.
- **One plain question.** Something they can answer in a word.

> "Hi, is this Dana? This is Sam, I'm calling about the house on Maple Street. Are you still the owner there?"

That's it. Notice what's missing: no "how are you today", no pitch, no promise. Those make people brace for a sales call.

### Tone matters more than words
Slow down a little. Drop your voice at the end of the question instead of going up. Smile while you talk; it changes how you sound. If they sound rushed, say so: "Sounds like I caught you in the middle of something. Is now bad?" People relax when you notice.

### Try this
Write your own opening in one or two lines. Read it out loud five times until it sounds like you talking, not reading.
`},
{ t:'2. Finding the reason to sell', m:6, b:`
Nobody sells a house because a stranger called. They sell because something in their life changed: a move, a tenant problem, an inheritance, money pressure, a repair they can't face. That reason is called motivation, and finding it is the heart of the call.

### Ask, then wait
Open questions get stories. Closed questions get "yes" and "no".

| Instead of | Try |
|---|---|
| Do you want to sell? | What's got you thinking about the house these days? |
| Is it vacant? | Who's living there right now? |
| Do you need to sell fast? | If you did sell, what would the timing look like for you? |

After you ask, stop talking. Count to three in your head. The best information usually comes right after the pause, when they fill the silence.

### Follow the thread
When they mention something real ("my mom passed", "the tenants stopped paying"), don't jump to price. Ask one more question about it: "I'm sorry to hear that. How long ago was that?" Then: "How are you feeling about the house now?"

### What you're listening for
- **Why** they'd sell at all
- **When** it would need to happen
- **What happens** if they don't sell

If you can answer those three after the call, you did your job, even if there's no deal today.
`},
{ t:'3. When they say no', m:5, b:`
You'll hear "not interested" more than anything else. That's normal and it doesn't mean the call failed. Often it just means "I don't know you yet."

### Three kinds of no
1. **Reflex no.** Said in the first five seconds, before they've heard anything. Answer lightly and ask one easy question.
2. **Not now.** They might sell, just not this month. This is a follow-up, not a dead lead.
3. **Real no.** They've thought about it and they're staying. Respect it.

### A light response to the reflex no
> "Totally fair, I get a lot of that too. Just so I don't bother you again, is that a no for good, or just not right now?"

This gives them an easy way to tell you which kind of no it is. Many people will say "well, maybe in a year or so", and now you have a real conversation.

### Ending well
When it's a real no, thank them and get off the phone. "Thanks for being straight with me. Have a good one." People remember how a call ended. Some of them call back months later because you were the polite one.

### Never
Argue, guilt them, or call back the same day to try again. It costs you more than the lead is worth.
`},
{ t:'4. Notes that make follow-up work', m:4, b:`
The call ends and you remember everything. A month later you remember nothing. Your notes are the only thing that lets the next call pick up where this one stopped.

### Write these every time
- **Who you spoke to** and how they're connected to the property
- **The reason** in their words, short: "inherited from dad, siblings disagree"
- **Timing**: "after the school year", "needs out by March"
- **The next step** and the date you agreed on
- **One personal detail**: a dog's name, a trip they mentioned. It makes the next call warmer.

### Keep it short and plain
Good: "Owner Dana. Tenant left in Oct, house needs a roof. Wants to decide after holidays. Call back Jan 6, 10 AM."

Not useful: "Seemed kind of interested maybe, call back later."

### Write it right away
Take 60 seconds after every call, before you dial the next one. If you wait until the end of the day, half of it is gone.
`},
{ t:'5. Booking the next step', m:5, b:`
A good call that ends with "okay, talk soon" usually leads nowhere. Every conversation should end with a clear next step that both of you agreed to.

### Pick the right next step
- **They're ready to talk numbers:** set a call with whoever makes offers, or a time to see the property.
- **They need time:** agree on a specific day to check in. Not "in a few weeks". A day.
- **They need to talk to someone** (a spouse, a sibling): ask when that conversation will happen, and call the day after.

### Ask for the time directly
> "So I don't lose track, would Tuesday afternoon or Wednesday morning work better for a quick call?"

Two choices are easier to answer than "when are you free?"

### Confirm it out loud
Repeat the day and time back, and say what will happen on that call. "Great, Wednesday at 10 AM I'll call you back with what we talked about." Then keep that promise, even if all you have to say is that you need one more day.

### That's the mini course
Open well, find the reason, handle the no without a fight, write it down, and book the next step. Do those five things on every call and you'll already be ahead of most people dialing.
`},
  ];

  function show(){
    $('fGate').hidden = true; $('fLessons').hidden = false;
    $('fList').innerHTML = L.map((l, i) => '<details' + (i ? '' : ' open') + '><summary>' + esc(l.t) + ' <span class="fine">· ' + l.m + T(' min', ' دقائق') + '</span></summary><div class="lesson-body"' + (window.CS.lang === 'ar' ? ' dir="ltr" lang="en"' : '') + '>' + md(l.b) + '</div></details>').join('');
  }
  let open = false;
  try { open = localStorage.getItem(KEY) === '1'; } catch(e) {}
  if (open) show();
  listForm($('fForm'), 'free', null, T('Thank you. The lessons are open below.', 'شكرًا. الدروس مفتوحة بالأسفل.'), () => {
    try { localStorage.setItem(KEY, '1'); } catch(e) {}
    show(); $('fLessons').scrollIntoView({ behavior:'smooth', block:'start' });
  });
})();
