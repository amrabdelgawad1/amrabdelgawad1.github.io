// Round AU1 (Dec 12 2026): "Flagged for you", the assistant's inbox, Amr only, at the top of #admin.
// Every tab reports into one ranked list: the database job private.assistant_collect() runs every 15 minutes and keeps
// one row per kind of waiting work in assistant_flags (time off, swaps, missed-shift requests, applicants, sign-ups,
// access asks, site messages, course purchases, buyer sign-ups, reviews, drills, lesson questions, feedback,
// automation drafts, unpaid pay slips past pay day, invoice drafts and overdue invoices, the Arabic queue), each scored
// 0 to 100 (private.assistant_flag_score). At 9 AM and 5 PM Cairo the top 3 go to Amr's bell and phone as one
// "Atlas" alert, which also lands in his daily email. Done hides a flag until its items change; Later hides it for a day.
// Nothing here sends anything to anyone else, moves money or deletes data.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner } = PX;
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); };
  const TOP = 70;   // score at or above this shows as "Top"

  async function load(d){
    const r = await safe((d || db()).from('assistant_flags').select('kind,tag,title,link,score,money,oldest_at,snoozed_until,dismissed_at')
      .is('resolved_at', null).order('score', { ascending:false }).limit(60));
    const now = Date.now();
    return (r.data || []).filter(f => !f.dismissed_at && !(f.snoozed_until && new Date(f.snoozed_until).getTime() > now));
  }
  const ago = at => {
    if (!at) return '';
    const h = (Date.now() - new Date(at).getTime()) / 3600e3, d = Math.round(h / 24);
    if (h < 1) return 'New';
    if (h < 24) return 'waiting ' + Math.round(h) + 'h';
    return d === 1 ? 'waiting 1 day' : 'waiting ' + d + ' days';
  };
  function rowHtml(f){
    return '<div class="p-wait-row" data-au1-row="' + esc(f.kind) + '"><span class="p-pill' + (f.score >= TOP ? '' : ' is-plain') + '">' + esc(f.score >= TOP ? 'Top' : f.tag) + '</span>' +
      '<span class="p-wait-txt">' + esc(f.title) + ' <span>' + esc(f.tag) + '</span> · <span>' + esc(ago(f.oldest_at)) + '</span></span>' +
      '<a href="' + esc(f.link) + '">Open</a>' +
      '<button type="button" class="p-btn is-ghost" data-au1-later="' + esc(f.kind) + '" aria-label="Remind me tomorrow about ' + esc(f.title) + '">Later</button>' +
      '<button type="button" class="p-btn is-ghost" data-au1-done="' + esc(f.kind) + '" aria-label="Hide until it changes: ' + esc(f.title) + '">Done</button></div>';
  }
  // HTML for the Admin overview; '' for anyone but Amr or when the table is not there yet
  async function box(d){
    if (!isOwner || !isOwner()) return '';
    const list = await load(d);
    const top = list.filter(f => f.score >= TOP).length;
    return '<section aria-labelledby="au1H" id="au1Box"><h2 class="p-h2" id="au1H">Flagged for you</h2>' +
      '<p class="p-hint">' + esc(!list.length ? 'Atlas checks every tab every 15 minutes and sends the top items to your phone at 9 AM and 5 PM.'
        : !top ? 'Nothing urgent. Ranked by how much it matters and how long it has waited.'
        : top === 1 ? '1 top item, ranked by how much it matters and how long it has waited.'
        : top + ' top items, ranked by how much they matter and how long they have waited.') + '</p>' +
      (list.length ? '<div class="p-card p-wait">' + list.slice(0, 8).map(rowHtml).join('') +
        (list.length > 8 ? '<div data-au1-more hidden>' + list.slice(8).map(rowHtml).join('') + '</div>' : '') + '</div>' : '<p class="p-card p-empty">Nothing is flagged right now.</p>') +
      '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-au1-refresh>Check again now</button>' +
        (list.length > 8 ? ' <button type="button" class="p-btn is-ghost" data-au1-all aria-expanded="false">Show all ' + list.length + '</button>' : '') + '</div></section>';
  }
  function wire(el, rerender){
    if (!el) return;
    el.querySelectorAll('[data-au1-done],[data-au1-later]').forEach(b => b.addEventListener('click', async () => {
      const done = b.hasAttribute('data-au1-done'), kind = b.getAttribute(done ? 'data-au1-done' : 'data-au1-later');
      const patch = done ? { dismissed_at:new Date().toISOString() } : { snoozed_until:new Date(Date.now() + 24 * 3600e3).toISOString() };
      b.disabled = true;
      const r = await safe(db().from('assistant_flags').update(patch).eq('kind', kind));
      if (r.error) { b.disabled = false; toast('Could not save that. Try again.'); return; }
      const row = el.querySelector('[data-au1-row="' + kind + '"]'); if (row) row.remove();
      toast(done ? 'Hidden until something new comes in' : 'I will show it again tomorrow');
    }));
    // Round AU8: more kinds of flags, so the list shows 8 and the rest behind "Show all"
    const ab = el.querySelector('[data-au1-all]'), more = el.querySelector('[data-au1-more]');
    if (ab && more) ab.addEventListener('click', () => {
      const open = more.hidden; more.hidden = !open; ab.setAttribute('aria-expanded', String(open));
      ab.textContent = open ? 'Show fewer' : 'Show all ' + (8 + more.children.length);
    });
    const rb = el.querySelector('[data-au1-refresh]');
    if (rb) rb.addEventListener('click', async () => {
      rb.disabled = true;
      const r = await safe(db().rpc('assistant_flags_refresh'));
      rb.disabled = false;
      if (r.error) { toast('Could not check right now'); return; }
      if (rerender) rerender(); else toast('Checked every tab');
    });
  }
  async function refreshBox(){
    const old = document.getElementById('au1Box'); if (!old) return;
    const html = await box(); if (!html) return;
    const t = document.createElement('div'); t.innerHTML = html;
    const fresh = t.firstElementChild; old.replaceWith(fresh); wire(fresh, refreshBox);
  }
  window.AU1Flags = { box, wire:el => wire(el, refreshBox), load };
})();
