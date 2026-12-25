// Public demo brain (idea 112). Every item here is made up for the demo; nothing comes from the portal or a database.
(function(){
  'use strict';
  const A = [
    ['You', 'Rules and notes about the owner', ['Always reply to new leads within 10 minutes', 'Never send a contract without a second read', 'Prefers short bullet answers', 'Works Monday to Friday, 9 to 5', 'Calls before texts for warm leads', 'Keeps Fridays for planning']],
    ['Sales', 'Calls, scripts and coaching', ['Opening script for cold calls', 'Five common objections and answers', 'Follow-up after a missed call', 'Booking a second call', 'Price objection: break it into monthly', 'Voicemail that gets callbacks', 'Closing questions that feel natural', 'Coaching notes from last week']],
    ['Marketing', 'Posts, copy and writing', ['Three post ideas a week', 'Short email for past clients', 'Plain-word ad copy', 'Case study outline', 'Landing page headline tests', 'Monthly newsletter plan']],
    ['Deals', 'Listings, offers and due diligence', ['Offer checklist', 'Comps in three steps', 'Questions to ask a seller', 'Title check before closing', 'Repair estimate rules of thumb', 'When to walk away']],
    ['Courses', 'Teaching and learning', ['Module 1: first conversations', 'Module 2: handling objections', 'Quiz: reading a seller', 'Practice drills for new callers', 'Glossary of deal terms']],
    ['Work', 'Team and operations', ['Weekly team check-in agenda', 'Vendor follow-up rules', 'How tasks are handed over', 'End-of-day report format', 'Who covers which accounts']],
    ['Life', 'Home, health and travel', ['Gym three times a week', 'Car service every 6 months', 'Pay bills on the 1st', 'Trip checklist']],
    ['World', 'Reference library and research', ['Market report summaries', 'Interest rate notes', 'County records how-to', 'Glossary of finance terms', 'Industry news digest', 'Tools the team uses']]];
  const SLOT = ['you', 'sales', 'marketing', 'deals', 'courses', 'work', 'life', 'world'];
  const TAGS = ['Rule', 'Skill', 'Note', 'Agent', 'Guide'];
  const items = [];
  A.forEach(([n, d, list], k) => list.forEach((t, i) => items.push({ type:'note', area:SLOT[k], id:'d' + k + '-' + i, title:t, text:t, tag:TAGS[(k + i) % TAGS.length], uses:(i * 7 + k * 3) % 11, what:t + '.', where:n + ' area of the demo brain', how:'In a real assistant, this would be read when a question is close in meaning.' })));
  function go(){ if (!window.AtlasBrain || !window.THREE) return;
    window.AtlasBrain.open({ brain:{ id:'demo', name:'Demo brain', sub:items.length + ' made-up things', areas:A.map(a => [a[0], a[1]]), items, compare:[], note:'Everything here is made up for the demo.' }, tr:s => s });
  }
  // one visit counted per page view; only a number per day is kept, nothing about the visitor
  try { if (!sessionStorage.getItem('bd-hit')) { sessionStorage.setItem('bd-hit', '1'); fetch('https://amr-assistant.amrabdelgawad423.workers.dev/public/hit', { method:'POST', keepalive:true, credentials:'omit', headers:{ 'Content-Type':'text/plain' }, body:'demo' }).catch(() => {}); } } catch (_) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
