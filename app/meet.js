// Meeting rooms (Dec 2026, replaces Zoom or Meet for huddles and trainings): permanent free Jitsi rooms that open in a
// new tab. The room addresses are long and random and only signed-in members can read them (meeting_rooms). Amr adds,
// renames and removes rooms, and can give a room a new address if the old one was passed around.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, card, empty, f, failed, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const owner = () => T().role === 'owner';
  const link = r => 'https://meet.jit.si/' + r.slug;
  const newSlug = () => 'talents-' + crypto.randomUUID().replace(/-/g, '');

  V.meet = { title:'Meeting rooms', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'People', 'Meeting rooms', 'Join a huddle or a training. Rooms open in a new tab, free, with nothing to install on a computer.');
    let rooms = [];
    async function load(){
      const r = await safe(db().from('meeting_rooms').select('id,name,note,slug,sort').order('sort').order('id'));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      rooms = r.data || []; draw();
    }
    function draw(){
      body.innerHTML = (rooms.length ? rooms.map(r => card(r.name, esc(r.note), '<div class="px-tools"><a class="p-btn" href="' + esc(link(r)) + '" target="_blank" rel="noopener">Join</a>' +
          '<button type="button" class="p-btn is-ghost" data-mcopy="' + r.id + '">Copy link</button>' +
          (owner() ? '<button type="button" class="p-btn is-ghost" data-mnew="' + r.id + '">New address</button><button type="button" class="p-btn is-ghost" data-mrm="' + r.id + '">Delete</button>' : '') + '</div>')).join('') : empty('No rooms yet.')) +
        (owner() ? card('Add a room', '', '<form class="px-form r17-row" id="mrForm" novalidate>' + f('Name', '<input type="text" id="mrName" maxlength="60">') + f('What it is for', '<input type="text" id="mrNote" maxlength="200">', 'px-wide') +
          '<div class="px-tools px-wide"><button type="submit" class="p-btn">Add</button><span class="p-hint" id="mrMsg" role="status"></span></div></form>') : '') +
        '<p class="p-hint">The first person in a room may be asked by Jitsi to sign in with Google or GitHub to start it. Everyone else just joins.</p>';
    }
    body.addEventListener('click', async e => {
      const c = e.target.closest('[data-mcopy]'), n = e.target.closest('[data-mnew]'), d = e.target.closest('[data-mrm]');
      const b = c || n || d; if (!b) return;
      const r = rooms.find(x => String(x.id) === (b.dataset.mcopy || b.dataset.mnew || b.dataset.mrm)); if (!r) return;
      if (c) { try { await navigator.clipboard.writeText(link(r)); c.textContent = 'Link copied'; } catch(x) { window.prompt('Copy this link', link(r)); } return; }
      if (b.dataset.sure !== '1') { const label = b.textContent; b.dataset.sure = '1'; b.textContent = 'Sure? Click again'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = label; } }, 4000); return; }
      b.disabled = true;
      const x = await safe(n ? db().from('meeting_rooms').update({ slug:newSlug() }).eq('id', r.id) : db().from('meeting_rooms').delete().eq('id', r.id));
      if (x.error) { b.disabled = false; b.textContent = errText(x, 'Couldn’t save.'); return; }
      await load();
    });
    body.addEventListener('submit', async e => {
      if (e.target.id !== 'mrForm') return; e.preventDefault();
      const name = $('mrName').value.trim(); if (!name) { $('mrMsg').textContent = 'Give the room a name.'; return; }
      const x = await safe(db().from('meeting_rooms').insert({ name, note:$('mrNote').value.trim(), sort:rooms.length + 1 }));
      if (x.error) { $('mrMsg').textContent = errText(x, 'Couldn’t save.'); return; }
      await load();
    });
    await load();
  }};
})();
