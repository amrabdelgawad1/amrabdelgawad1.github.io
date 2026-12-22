// Round 69, item T16 of the Portal Master Feature Plan: the kudos wall.
//   #kudos (everyone): thank a teammate in a line or two. The wall shows the latest kudos to the whole team, and a count of who
//   was thanked most this month. The person gets a bell. Up to 10 kudos a day each; you can delete your own, Amr can delete any.
// Nothing is emailed or texted. Database: portal_kudos, kudos_give().
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, isOwner, fmtDay, fmtTime, plural, card, empty, failed, opt, f, say, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const when = at => fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at);
  const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };

  V.kudos = { title:'Kudos wall', sec:'everyone', async open(el, ok){
    const body = PX.page(el, 'Team', 'Kudos wall', 'Thank a teammate for something specific. The whole team sees it, and they get a bell.');
    const [wall, ppl] = await Promise.all([safe(db().from('portal_kudos').select('id,from_user,from_name,to_user,to_name,message,created_at').order('created_at', { ascending:false }).limit(100)), safe(db().rpc('mention_people'))]);
    if (!ok()) return;
    if (wall.error) { body.innerHTML = failed(wall.error); return; }
    const list = wall.data || [], team = (ppl.data || []).filter(p => p.user_id && p.name && p.user_id !== uid());
    const tally = {};
    list.filter(k => new Date(k.created_at).getTime() >= monthStart()).forEach(k => { tally[k.to_name] = (tally[k.to_name] || 0) + 1; });
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const form = team.length ? '<form id="r69kForm" class="sc-form" novalidate>' + f('Who', '<select id="r69kTo">' + opt('', 'Pick a teammate') + team.map(p => opt(p.user_id, p.name)).join('') + '</select>') +
      f('What they did', '<textarea id="r69kMsg" rows="3" maxlength="280" placeholder="Stayed late to finish the call list"></textarea>') +
      '<button class="p-btn" type="submit">Give kudos</button><span class="p-hint" id="r69kMsgOut" role="status"></span></form>' : empty('There is nobody else on the team to thank yet.');
    body.innerHTML = '<div class="wk-two"><div>' + card('Wall', plural(list.length, 'kudos', 'kudos'),
        list.length ? list.map(k => '<article class="r69k-post"><p><b>' + esc(k.from_name) + '</b> thanked <b>' + esc(k.to_name) + '</b></p><p class="r69k-msg">' + esc(k.message) + '</p><small>' + esc(when(k.created_at)) + '</small>' +
          (k.from_user === uid() || isOwner() ? '<button type="button" class="p-btn is-ghost" data-r69kdel="' + k.id + '">Delete</button>' : '') + '</article>').join('') : empty('No kudos yet. Be the first to thank someone.')) +
      '</div><div>' + card('Give kudos', 'Up to 10 a day', form) +
      card('Most thanked this month', '', top.length ? top.map(t => '<div class="p-row"><span>' + esc(t[0]) + '</span><span class="p-pill">' + t[1] + '</span></div>').join('') : empty('Nobody yet this month.')) + '</div></div>';
    const form$ = $('r69kForm');
    if (window.L2Kudos) L2Kudos.after(body, list);
    if (form$) form$.addEventListener('submit', async e => {
      e.preventDefault(); say('r69kMsgOut', '');
      const to = $('r69kTo').value, msg = $('r69kMsg').value.trim();
      if (!to) return say('r69kMsgOut', 'Pick who to thank.');
      if (msg.length < 3) return say('r69kMsgOut', 'Say what they did, in a few words.');
      const x = await safe(window.L2Kudos ? L2Kudos.give(to, msg) : db().rpc('kudos_give', { p_to:to, p_msg:msg }));
      if (x.error) return say('r69kMsgOut', errText(x, 'Couldn’t send it. Try again.'));
      V.kudos.open(el, ok);
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('[data-r69kdel]'); if (!b) return;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Delete'; } }, 4000); return; }
      const x = await safe(db().from('portal_kudos').delete().eq('id', +b.dataset.r69kdel));
      if (x.error) return say('r69kMsgOut', errText(x, 'Couldn’t delete it.'));
      V.kudos.open(el, ok);
    });
  }};
})();
