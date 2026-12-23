// Lane 3 batch 8: team kit. No new tables.
//   #teamkit (Amr)      strengths per rep, document checklist by role, equipment to get back, monthly wins draft
//   #strengths (team)   a rep's own strengths and growth areas, from their scored calls
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed, pill, f, opt, errText, plural } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const me = () => (T().user || {}).id;
  const CAIRO = 'Africa/Cairo';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date());
  const inMonth = (at, month) => !!at && new Intl.DateTimeFormat('en-CA', { timeZone:CAIRO }).format(new Date(String(at).length === 10 ? at + 'T12:00:00Z' : at)).slice(0, 7) === month;
  const item = html => '<div class="l3k-item">' + html + '</div>';
  const btn = (t, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + (attrs || '') + '>' + esc(t) + '</button>';
  async function get(c, wanted){
    const res = await Promise.all(wanted.map(q => safe(q)));
    if (!c.ok()) return null;
    const bad = res.find(r => r.error);
    if (bad) { c.host.innerHTML = failed(bad.error); return null; }
    return res.map(r => r.data || []);
  }
  const qMembers = () => db().from('members').select('user_id,name,role,active').order('name');
  const reps = ppl => ppl.filter(p => p.role !== 'owner' && p.active);

  // ---------- strengths and growth areas ----------
  const PARTS = ['Opening and upfront agreement', 'Rapport', 'Property discovery', 'Pain depth', 'Timeline, money, decision makers',
    'Price conversation', 'Offer and reasoning', 'Objection handling', 'Close and next step', 'Tonality and listening'];
  async function strengths(c, uid){
    const d = await get(c, [db().from('roleplay_sessions').select('marks,created_at').eq('user_id', uid).order('created_at', { ascending:false }).limit(40),
      db().from('hub_uploads').select('score,created_at').eq('course', 'calls').eq('user_id', uid).not('score', 'is', null).order('created_at', { ascending:false }).limit(40)]);
    if (!d) return null;
    const all = d[0].map(x => ({ at:x.created_at, m:x.marks })).concat(d[1].map(u => ({ at:u.created_at, m:u.score && u.score.cats })))
      .filter(x => Array.isArray(x.m) && x.m.length === PARTS.length).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (all.length < 3) return card('Strengths and growth areas', '', empty('This shows after 3 scored calls.') + '<p><span>Scored calls so far:</span> <b>' + all.length + '</b></p>');
    const recent = all.slice(0, 10), before = all.slice(10, 20);
    const avg = (a, i) => a.reduce((t, x) => t + (+x.m[i] || 0), 0) / a.length;
    const rows = PARTS.map((p, i) => ({ p, now:avg(recent, i), then:before.length ? avg(before, i) : null })).sort((a, b) => b.now - a.now);
    const line = r => item('<b>' + esc(r.p) + '</b><br><span>' + r.now.toFixed(1) + ' / 5</span>' + (r.then == null ? '' : ' ' + (r.now - r.then > 0.2 ? pill('Up', 'ok') : r.now - r.then < -0.2 ? pill('Down', 'no') : pill('Same', 'plain'))));
    return card('Strongest', '', rows.slice(0, 3).map(line).join('')) + card('Work on next', '', rows.slice(-3).reverse().map(line).join('')) +
      '<p class="p-hint"><span>From the newest scored roleplays and reviewed recordings. Calls counted:</span> ' + recent.length + '</p>';
  }
  let who = null;
  async function strengthsTab(c){
    const d = await get(c, [qMembers()]); if (!d) return;
    const ppl = reps(d[0]);
    if (!ppl.length) { c.host.innerHTML = empty('No team members yet. Invite them in Invite and access.'); return; }
    const p = ppl.find(x => x.user_id === who) || ppl[0]; who = p.user_id;
    const html = await strengths(c, p.user_id); if (html == null) return;
    c.host.innerHTML = card('Team member', '', f('Pick one', '<select id="l3kWho">' + ppl.map(x => opt(x.user_id, x.name, x.user_id === p.user_id)).join('') + '</select>')) + html;
    c.host.querySelector('#l3kWho').addEventListener('change', e => { who = e.target.value; c.reload(); });
  }

  // ---------- document checklist by role ----------
  const KINDS = { agreement:'Agreement', offer:'Offer letter', id:'ID', tax:'Tax form' };
  const ROLES = { agent:'Team members', manager:'Managers' };
  const DEFAULTS = { agent:['agreement', 'offer', 'id', 'tax'], manager:['agreement', 'offer', 'id', 'tax'] };
  async function docsTab(c){
    const d = await get(c, [qMembers(), db().from('person_docs').select('id,user_id,kind,title,expires_on'), db().from('tracker_settings').select('key,value').eq('key', 'doc_checklist')]); if (!d) return;
    const [all, docs, set] = d;
    let need = DEFAULTS;
    try { const x = JSON.parse((set[0] || {}).value); if (x && x.agent && x.manager) need = x; } catch (e) {}
    const now = today();
    const rows = reps(all).map(p => {
      const want = need[p.role] || need.agent;
      const mine = docs.filter(x => x.user_id === p.user_id);
      const missing = want.filter(k => !mine.some(x => x.kind === k));
      const expired = want.filter(k => !missing.includes(k) && !mine.some(x => x.kind === k && (!x.expires_on || x.expires_on >= now)));
      return { p, want, missing, expired };
    }).sort((a, b) => (b.missing.length + b.expired.length) - (a.missing.length + a.expired.length));
    const names = list => list.map(k => '<span>' + esc(KINDS[k] || k) + '</span>').join(', ');
    c.host.innerHTML = card('Who is missing what', String(rows.filter(r => r.missing.length || r.expired.length).length), rows.length ? rows.map(r => item('<b>' + esc(r.p.name) + '</b> ' + (r.missing.length || r.expired.length ? pill('Not complete', 'no') : pill('Complete', 'ok')) +
        (r.missing.length ? '<br><span>Missing:</span> ' + names(r.missing) : '') + (r.expired.length ? '<br><span>Expired:</span> ' + names(r.expired) : '') +
        '<br><a href="#person/' + encodeURIComponent(r.p.user_id) + '">Open their file</a>')).join('') : empty('No team members yet. Invite them in Invite and access.')) +
      card('What each role needs', '', '<form class="px-form" id="l3kNeed" novalidate>' + Object.entries(ROLES).map(([role, label]) => '<fieldset class="sc-f px-wide"><legend>' + label + '</legend>' +
        Object.entries(KINDS).map(([k, n]) => '<label class="px-check"><input type="checkbox" name="' + role + '" value="' + k + '"' + (need[role].includes(k) ? ' checked' : '') + '> <span>' + n + '</span></label>').join('') + '</fieldset>').join('') +
        '<button class="p-btn" type="submit">Save</button><p class="p-empty px-wide" data-msg role="status"></p></form>');
    c.host.querySelector('#l3kNeed').addEventListener('submit', async e => {
      e.preventDefault();
      const fm = e.target, msg = fm.querySelector('[data-msg]'), value = {};
      Object.keys(ROLES).forEach(role => { value[role] = [...fm.querySelectorAll('[name=' + role + ']:checked')].map(x => x.value); });
      msg.textContent = 'Saving…';
      const r = await safe(db().from('tracker_settings').upsert({ key:'doc_checklist', value:JSON.stringify(value) }));
      if (r.error) { msg.textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      c.reload();
    });
  }

  // ---------- equipment to get back ----------
  async function returnsTab(c){
    const d = await get(c, [qMembers(), db().from('rep_equipment').select('*').order('given_on'), db().rpc('portal_offboardings')]); if (!d) return;
    const [ppl, gear, leaving] = d;
    const gone = new Set(ppl.filter(p => !p.active).map(p => p.user_id).concat(leaving.map(x => x.user_id)));
    const out = [...gone].map(id => ({ id, name:(ppl.find(p => p.user_id === id) || {}).name || (leaving.find(x => x.user_id === id) || {}).name || 'Former teammate',
      items:gear.filter(g => g.user_id === id && !g.returned_on) })).filter(x => x.items.length);
    c.host.innerHTML = (out.length ? out.map(x => card(x.name, String(x.items.length), x.items.map(g => item('<b>' + esc(g.item) + '</b>' + (g.serial ? ' · <span dir="ltr">' + esc(g.serial) + '</span>' : '') + '<br>' + btn('Mark returned', 'data-back="' + g.id + '"', true))).join(''))).join('')
        : card('Equipment to get back', '', empty('Nothing to collect. People who are leaving or have left show here while they still hold equipment.'))) +
      '<p class="p-hint">Equipment is added under Team records.</p><p class="p-empty" data-msg role="status"></p>';
    c.host.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Sure?'; return; }
      b.disabled = true;
      const r = await safe(db().from('rep_equipment').update({ returned_on:today() }).eq('id', +b.dataset.back));
      if (r.error) { b.disabled = false; c.host.querySelector('[data-msg]').textContent = errText(r, 'Couldn’t save. Try again.'); return; }
      c.reload();
    }));
  }

  // ---------- monthly wins ----------
  let month = null;
  async function winsTab(c){
    month = month || today().slice(0, 7);
    const d = await get(c, [qMembers(), db().from('job_applications').select('name,stage,stage_at').eq('stage', 'hired'), db().from('certificates').select('user_id,name,course,issued_on,revoked_at'),
      db().from('rep_goals').select('user_id,title,target,done,month').eq('month', month + '-01'), db().rpc('portal_coaching', { p_limit:200 })]); if (!d) return;
    const [ppl, hired, certs, goals, posts] = d;
    const name = id => (ppl.find(p => p.user_id === id) || {}).name || 'Former teammate';
    const title = new Intl.DateTimeFormat('en-US', { month:'long', year:'numeric', timeZone:'UTC' }).format(new Date(month + '-15T12:00:00Z'));
    const part = (head, lines) => lines.length ? head + '\n' + lines.map(x => '- ' + x).join('\n') : '';
    const sections = [
      part('Welcome', hired.filter(a => a.stage === 'hired' && inMonth(a.stage_at, month)).map(a => String(a.name).trim().split(/\s+/)[0] + ' joined the team')),
      part('Certificates', certs.filter(x => !x.revoked_at && inMonth(x.issued_on, month)).map(x => x.name + ', ' + x.course)),
      part('Goals reached', goals.filter(g => +g.done >= +g.target).map(g => name(g.user_id) + ': ' + g.title)),
      // only posts to the whole team: a note to one person stays private
      part('Shout-outs', posts.filter(p => p.kind === 'praise' && !p.user_id && inMonth(p.at, month)).map(p => p.title || p.body))
    ].filter(Boolean);
    const text = 'Team wins, ' + title + '\n\n' + (sections.length ? sections.join('\n\n') : 'Nothing recorded for this month yet.');
    c.host.innerHTML = card('Monthly wins draft', '', f('Month', '<input type="month" id="l3kMonth" value="' + month + '">') +
      f('Edit before you share', '<textarea id="l3kText" rows="14" dir="auto">' + esc(text) + '</textarea>', 'px-wide') + btn('Copy', 'data-copy') +
      '<p class="p-hint">Built from hires, certificates, reached goals and praise posted to the whole team. Nothing is sent; paste it where you like.</p>');
    c.host.querySelector('#l3kMonth').addEventListener('change', e => { if (e.target.value) { month = e.target.value; c.reload(); } });
    c.host.querySelector('[data-copy]').addEventListener('click', async e => {
      const t = c.host.querySelector('#l3kText');
      try { await navigator.clipboard.writeText(t.value); e.target.textContent = 'Copied'; } catch (x) { t.focus(); t.select(); }
    });
  }

  const TABS = [['strengths', 'Strengths', strengthsTab], ['documents', 'Documents', docsTab], ['returns', 'Equipment returns', returnsTab], ['wins', 'Monthly wins', winsTab]];
  V.teamkit = { title:'Team kit', sec:'owner', async open(el, ok){
    const cur = location.hash.split('/')[1], tab = TABS.find(t => t[0] === cur) || TABS[0];
    const box = PX.page(el, 'People', 'Team kit', 'Skills, documents, equipment and the month’s good news.');
    const body = document.createElement('div');
    body.innerHTML = '<nav class="l3k-tabs">' + TABS.map(t => '<a href="#teamkit/' + t[0] + '"' + (t === tab ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '</a>').join('') + '</nav><div><p class="p-loading">Loading…</p></div>';
    box.replaceChildren(body);
    await tab[2]({ host:body.lastChild, ok, reload:() => V.teamkit.open(el, ok) });
  }};
  V.strengths = { title:'My strengths', sec:'member', async open(el, ok){
    const body = PX.page(el, 'You', 'My strengths', 'What your scored calls say you do well, and what to practise next.');
    body.innerHTML = '<p class="p-loading">Loading…</p>';
    const html = await strengths({ host:body, ok }, me()); if (html == null) return;
    body.innerHTML = html + '<p><a href="#roleplay">Practise a call</a></p>';
  }};
})();
