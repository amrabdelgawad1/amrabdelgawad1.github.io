// Lane 9 batch 5: the member area (#community/<tab>) for students and graduates.
//   home       next member call, newest wins, perks
//   wins       the member wins wall: members post, Amr can hide
//   directory  members who switched themselves on, with their skills
//   calls      the monthly member call calendar (Amr adds the dates)
//   perks      member perks (Amr adds them)
// Database: cm_profiles, cm_wins, cm_calls, cm_perks, all behind cm_can() (Amr, or an active member who has the Learning
// Hub or a course switched on, or a current certificate). Nothing is emailed or texted from here.
(function(){
  'use strict';
  const PX = window.PX, L = window.L9; if (!PX || !L) return;
  const { $, T, esc, safe, isOwner, plural, card, empty, loading, failed, pill, f, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const webUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
  const lines = s => esc(s || '').replace(/\n/g, '<br>');
  const when = at => new Date(at).toLocaleString('en-US', { weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const dayOf = at => new Date(at).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  const monthOf = at => new Date(at).toLocaleDateString('en-US', { month:'long', year:'numeric' });
  // For a datetime-local box, in the reader's own time
  const localValue = at => { const d = new Date(at); return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const stamp = at => new Date(at).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const googleLink = c => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(c.title) + '&dates=' + stamp(c.starts_at) + '/' + stamp(+new Date(c.starts_at) + c.minutes * 60000) + (c.link ? '&location=' + encodeURIComponent(c.link) : '');
  const ago = () => new Date(Date.now() - 3 * 3600000).toISOString();
  const bad = (el, ...rs) => { const x = rs.find(r => r && r.error); if (x) el.innerHTML = failed(x.error); return !!x; };
  const sure = (b, text) => { if (b.dataset.sure === '1') return true; b.dataset.sure = '1'; b.textContent = text; return false; };
  const act = (label, attrs) => '<button type="button" class="p-btn is-ghost" ' + attrs + '>' + esc(label) + '</button>';
  async function remove(table, id, b, again){ if (!sure(b, 'Delete it for good?')) return; b.disabled = true; await safe(db().from(table).delete().eq('id', id)); again(); }

  const upcoming = () => safe(db().from('cm_calls').select('*').gte('starts_at', ago()).order('starts_at').limit(60));
  const callRow = (c, owner) => '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(c.title) + '</b><small>' + esc(when(c.starts_at)) + ' · ' + esc(c.minutes + ' min') + '</small>' + (c.notes ? '<small>' + lines(c.notes) + '</small>' : '') +
    '<div class="l9-acts">' + (webUrl(c.link) ? '<a class="p-btn" href="' + esc(c.link) + '" target="_blank" rel="noopener noreferrer">Join the call</a>' : '') + '<a class="p-btn is-ghost" href="' + esc(googleLink(c)) + '" target="_blank" rel="noopener noreferrer">Add to Google Calendar</a></div></div>' +
    (owner ? '<span class="l9-acts">' + act('Edit', 'data-edit="' + c.id + '"') + act('Delete', 'data-del="' + c.id + '"') + '</span>' : '') + '</div>';
  const winRow = (w, owner) => '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(w.name) + '</b> ' + (w.hidden ? pill('Hidden', 'warn') : '') + '<small>' + esc(dayOf(w.created_at)) + '</small><p>' + lines(w.body) + '</p></div><span class="l9-acts">' +
    (owner ? act(w.hidden ? 'Show' : 'Hide', 'data-hide="' + w.id + '"') : '') + (owner || w.user_id === uid() ? act('Delete', 'data-del="' + w.id + '"') : '') + '</span></div>';
  const perkRow = (p, owner) => '<div class="l9-row l9-block"><div class="l9-main" dir="auto"><b>' + esc(p.title) + '</b> ' + (p.active ? '' : pill('Off', 'plain')) + (p.body ? '<small>' + lines(p.body) + '</small>' : '') + (p.code ? '<small>Code: <b dir="ltr">' + esc(p.code) + '</b></small>' : '') +
    (webUrl(p.link) ? '<small><a href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">Open</a></small>' : '') + '</div>' + (owner ? '<span class="l9-acts">' + act('Edit', 'data-edit="' + p.id + '"') + act('Delete', 'data-del="' + p.id + '"') + '</span>' : '') + '</div>';

  async function home(el){
    const [c, w, p] = await Promise.all([upcoming(), safe(db().from('cm_wins').select('*').eq('hidden', false).order('created_at', { ascending:false }).limit(5)), safe(db().from('cm_perks').select('*').eq('active', true).order('sort').order('id'))]);
    if (bad(el, c, w, p)) return;
    const next = (c.data || [])[0], perks = p.data || [];
    el.innerHTML = card('Next member call', '', next ? callRow(next, false) : empty('No call is scheduled yet.')) +
      card('Newest wins', '', ((w.data || []).length ? w.data.map(x => winRow(Object.assign({}, x, { user_id:null }), false)).join('') : empty('No wins posted yet.')) + '<a class="p-btn" href="#community/wins">Post a win</a>') +
      card('Member perks', plural(perks.length, 'perk'), '<p class="p-hint">For students and graduates.</p><a class="p-btn is-ghost" href="#community/perks">See the perks</a> <a class="p-btn is-ghost" href="#community/directory">Meet the members</a>');
  }

  async function wins(el, again){
    const r = await safe(db().from('cm_wins').select('*').order('created_at', { ascending:false }).limit(200));
    if (bad(el, r)) return;
    const rows = r.data || [], owner = isOwner();
    el.innerHTML = card('Post a win', '', '<form class="px-form" id="l9WF" novalidate>' + f('What went well?', '<textarea id="l9WB" rows="3" maxlength="600"></textarea>', 'px-wide') + '<button class="p-btn" type="submit">Post it</button><p class="p-empty" id="l9Msg" role="status"></p></form><p class="p-hint">Other members see your name and the post. Leave out seller names, addresses and phone numbers.</p>') +
      card('Member wins wall', plural(rows.length, 'win'), rows.length ? rows.map(w => winRow(w, owner)).join('') : empty('No wins posted yet.'));
    $('l9WF').addEventListener('submit', async e => {
      e.preventDefault(); const body = $('l9WB').value.trim();
      if (!body) return say('l9Msg', 'Write your win first.');
      say('l9Msg', 'Saving…');
      const s = await safe(db().from('cm_wins').insert({ body }));
      if (s.error) return say('l9Msg', errText(s, 'Couldn’t save. Try again.'));
      again();
    });
    el.onclick = async e => {
      const h = e.target.closest('[data-hide]'); if (h) { const x = rows.find(y => String(y.id) === h.dataset.hide); h.disabled = true; await safe(db().from('cm_wins').update({ hidden:!x.hidden }).eq('id', x.id)); return again(); }
      const d = e.target.closest('[data-del]'); if (d) remove('cm_wins', +d.dataset.del, d, again);
    };
  }

  let find = '';
  async function directory(el, again){
    const r = await safe(db().from('cm_profiles').select('*').order('display_name').limit(1000));
    if (bad(el, r)) return;
    const all = r.data || [], mine = all.find(x => x.user_id === uid()) || {}, shown = all.filter(x => x.visible);
    const box = (id, v, max) => '<input type="text" id="' + id + '" maxlength="' + max + '" value="' + esc(v || '') + '">';
    el.innerHTML = card('My directory card', mine.visible ? 'Shown to members' : 'Not shown', '<form class="px-form" id="l9PF" novalidate>' + f('Name to show', box('l9PN', mine.display_name || (T().profile || {}).name, 60)) + f('One line about you', box('l9PH', mine.headline, 120)) +
        f('Skills, separated by commas', box('l9PS', mine.skills, 300), 'px-wide') + f('City or country', box('l9PC', mine.country, 60)) + f('How to reach you (only what you want members to see)', box('l9PR', mine.contact, 120)) + f('Link (LinkedIn or your profile)', '<input type="url" id="l9PL" maxlength="300" dir="ltr" value="' + esc(mine.link || '') + '">', 'px-wide') +
        '<label class="l9-check px-wide"><input type="checkbox" id="l9PV"' + (mine.visible ? ' checked' : '') + '><span>Show me in the member directory</span></label><button class="p-btn" type="submit">Save my card</button><p class="p-empty" id="l9Msg" role="status"></p></form>') +
      card('Member directory', plural(shown.length, 'member'), shown.length ? '<div class="px-form">' + f('Search by name or skill', '<input type="search" id="l9PQ" autocomplete="off">', 'px-wide') + '</div>' + shown.map(p => '<div class="l9-row l9-block" data-find="' + esc([p.display_name, p.skills, p.headline, p.country].join(' ').toLowerCase()) + '"><div class="l9-main" dir="auto"><b>' + esc(p.display_name) + '</b>' + (p.headline ? '<small>' + esc(p.headline) + '</small>' : '') + (p.country ? '<small>' + esc(p.country) + '</small>' : '') +
        '<div class="l9-facts">' + String(p.skills || '').split(',').map(s => s.trim()).filter(Boolean).map(s => pill(s, 'plain')).join(' ') + '</div>' + (p.contact ? '<small>' + esc(p.contact) + '</small>' : '') + (webUrl(p.link) ? '<small><a href="' + esc(p.link) + '" target="_blank" rel="noopener noreferrer">Link</a></small>' : '') + '</div></div>').join('') : empty('Nobody is listed yet.'));
    $('l9PF').addEventListener('submit', async e => {
      e.preventDefault(); const name = $('l9PN').value.trim(), link = $('l9PL').value.trim();
      if (!name) return say('l9Msg', 'Add your name.');
      if (link && !webUrl(link)) return say('l9Msg', 'The link must start with https://');
      say('l9Msg', 'Saving…');
      const s = await safe(db().from('cm_profiles').upsert({ user_id:uid(), display_name:name, headline:$('l9PH').value.trim(), skills:$('l9PS').value.trim(), country:$('l9PC').value.trim(), contact:$('l9PR').value.trim(), link, visible:$('l9PV').checked, updated_at:new Date().toISOString() }, { onConflict:'user_id' }));
      if (s.error) return say('l9Msg', errText(s, 'Couldn’t save. Try again.'));
      again();
    });
    const q = $('l9PQ');
    if (q) { const run = () => el.querySelectorAll('[data-find]').forEach(row => { row.hidden = !!find && !row.dataset.find.includes(find); }); q.value = find; run(); q.oninput = () => { find = q.value.trim().toLowerCase(); run(); }; }
  }

  async function calls(el, again){
    const [u, p] = await Promise.all([upcoming(), safe(db().from('cm_calls').select('*').lt('starts_at', ago()).order('starts_at', { ascending:false }).limit(24))]);
    if (bad(el, u, p)) return;
    const next = u.data || [], past = p.data || [], owner = isOwner(), months = [...new Set(next.map(c => monthOf(c.starts_at)))];
    let editing = null;
    el.innerHTML = '<div id="l9Box"></div>' + card('Member call calendar', plural(next.length, 'call') + ' coming', (next.length ? months.map(m => '<h3 class="l9-h">' + esc(m) + '</h3>' + next.filter(c => monthOf(c.starts_at) === m).map(c => callRow(c, owner)).join('')).join('') : empty('No call is scheduled yet.')) + '<p class="p-hint">Times are shown in your own time zone.</p>') +
      (past.length ? card('Past calls', '', past.map(c => '<div class="l9-row"><div class="l9-main" dir="auto"><b>' + esc(c.title) + '</b><small>' + esc(when(c.starts_at)) + '</small></div>' + (owner ? act('Delete', 'data-del="' + c.id + '"') : '') + '</div>').join('')) : '');
    const form = () => {
      if (!owner) return;
      const c = editing || {};
      $('l9Box').innerHTML = card(editing ? 'Edit' : 'Add a member call', 'Only you see this form', '<form class="px-form" id="l9CF" novalidate>' + f('Title', '<input type="text" id="l9CT" maxlength="120" value="' + esc(c.title || 'Monthly member call') + '">') +
        f('Date and time (your time)', '<input type="datetime-local" id="l9CW" value="' + esc(c.starts_at ? localValue(c.starts_at) : '') + '">') + f('Length (minutes)', '<input type="number" id="l9CM" min="10" max="240" value="' + esc(c.minutes || 60) + '">') +
        f('Call link', '<input type="url" id="l9CL" maxlength="300" dir="ltr" value="' + esc(c.link || '') + '">', 'px-wide') + f('What it covers', '<textarea id="l9CN" rows="2" maxlength="600">' + esc(c.notes || '') + '</textarea>', 'px-wide') +
        '<button class="p-btn" type="submit">' + (editing ? 'Save changes' : 'Add call') + '</button><p class="p-empty" id="l9Msg" role="status"></p></form>');
      $('l9CF').addEventListener('submit', async e => {
        e.preventDefault(); const title = $('l9CT').value.trim(), at = $('l9CW').value, link = $('l9CL').value.trim();
        if (!title || !at) return say('l9Msg', 'Add a title, date and time.');
        if (link && !webUrl(link)) return say('l9Msg', 'The link must start with https://');
        const row = { title, starts_at:new Date(at).toISOString(), minutes:Math.min(240, Math.max(10, +$('l9CM').value || 60)), link, notes:$('l9CN').value.trim() };
        const s = await safe(editing ? db().from('cm_calls').update(row).eq('id', editing.id) : db().from('cm_calls').insert(row));
        if (s.error) return say('l9Msg', errText(s, 'Couldn’t save. Try again.'));
        again();
      });
    };
    form();
    el.onclick = e => {
      const ed = e.target.closest('[data-edit]'); if (ed) { editing = next.find(c => String(c.id) === ed.dataset.edit); form(); $('l9Box').scrollIntoView({ block:'start' }); return; }
      const d = e.target.closest('[data-del]'); if (d) remove('cm_calls', +d.dataset.del, d, again);
    };
  }

  async function perks(el, again){
    const r = await safe(db().from('cm_perks').select('*').order('sort').order('id'));
    if (bad(el, r)) return;
    const rows = r.data || [], owner = isOwner(), list = owner ? rows : rows.filter(p => p.active);
    let editing = null;
    el.innerHTML = '<div id="l9Box"></div>' + card('Member perks', plural(list.length, 'perk'), list.length ? list.map(p => perkRow(p, owner)).join('') : empty('No perks yet.'));
    const form = () => {
      if (!owner) return;
      const p = editing || { active:true };
      $('l9Box').innerHTML = card(editing ? 'Edit' : 'Add a perk', 'Only you see this form', '<form class="px-form" id="l9KF" novalidate>' + f('Title', '<input type="text" id="l9KT" maxlength="120" value="' + esc(p.title || '') + '">') + f('Code', '<input type="text" id="l9KC" maxlength="60" dir="ltr" value="' + esc(p.code || '') + '">') +
        f('Link', '<input type="url" id="l9KL" maxlength="300" dir="ltr" value="' + esc(p.link || '') + '">', 'px-wide') + f('What members get', '<textarea id="l9KB" rows="3" maxlength="800">' + esc(p.body || '') + '</textarea>', 'px-wide') +
        '<label class="l9-check px-wide"><input type="checkbox" id="l9KA"' + (p.active ? ' checked' : '') + '><span>Members can see it</span></label><button class="p-btn" type="submit">' + (editing ? 'Save changes' : 'Add perk') + '</button><p class="p-empty" id="l9Msg" role="status"></p></form>');
      $('l9KF').addEventListener('submit', async e => {
        e.preventDefault(); const title = $('l9KT').value.trim(), link = $('l9KL').value.trim();
        if (!title) return say('l9Msg', 'Add a title.');
        if (link && !webUrl(link)) return say('l9Msg', 'The link must start with https://');
        const row = { title, code:$('l9KC').value.trim(), link, body:$('l9KB').value.trim(), active:$('l9KA').checked };
        const s = await safe(editing ? db().from('cm_perks').update(row).eq('id', editing.id) : db().from('cm_perks').insert(row));
        if (s.error) return say('l9Msg', errText(s, 'Couldn’t save. Try again.'));
        again();
      });
    };
    form();
    el.onclick = e => {
      const ed = e.target.closest('[data-edit]'); if (ed) { editing = rows.find(p => String(p.id) === ed.dataset.edit); form(); $('l9Box').scrollIntoView({ block:'start' }); return; }
      const d = e.target.closest('[data-del]'); if (d) remove('cm_perks', +d.dataset.del, d, again);
    };
  }

  const TABS = [['home', 'Home', home], ['wins', 'Wins', wins], ['directory', 'Directory', directory], ['calls', 'Calls', calls], ['perks', 'Perks', perks]];
  V.community = { title:'Member area', sec:'hub', async open(el, ok){
    const part = location.hash.split('/')[1], tab = TABS.find(t => t[0] === part) || TABS[0];
    const body = PX.page(el, 'Community', 'Member area', 'For students and graduates: wins, members, monthly calls and perks.');
    body.innerHTML = loading;
    const can = await safe(db().rpc('cm_can'));
    if (!ok()) return;
    if (can.error) { body.innerHTML = failed(can.error); return; }
    if (!can.data) { body.innerHTML = card('Member area', '', empty('This area opens when you have a course switched on or hold a current certificate.')); return; }
    body.innerHTML = L.tabsHtml('community', TABS, tab[0]) + '<div id="l9Body">' + loading + '</div>';
    const again = async () => {
      const old = $('l9Body'); if (!old || !ok()) return;
      const box = document.createElement('div'); box.id = 'l9Body'; box.innerHTML = old.innerHTML; old.replaceWith(box);
      await tab[2](box, again);
    };
    await again();
  }};
})();
