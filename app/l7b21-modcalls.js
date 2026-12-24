// Lane 7 batch 21: #modulecalls. A learner hands in one scored practice call for each module; Amr sees them all.
(function(){
  'use strict';
  const PX = window.PX, K = window.L8K; if (!PX || !K) return;
  const { T, esc, safe, isOwner, card, empty, failed, f, opt, table, tr, page, errText, fmtDay } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const uid = () => (T().user || {}).id;
  const S = { course:'' };
  function all(){
    const lt = (window.LT1 && window.LT1.COURSES) || {};
    const base = Object.keys(lt).filter(id => lt[id].player && id !== 'psy').map(id => ({ id, key:lt[id].key, name:lt[id].short }));
    return base.concat((window.EXTRA_COURSES || []).filter(c => !base.some(b => b.key === c.key)).map(c => ({ id:c.key, key:c.key, name:c.short || c.title })));
  }
  V.modulecalls = { title:'Module practice calls', sec:'hub', async open(el, ok){
    const body = page(el, 'Learning', 'Module practice calls', 'After a module, hand in one scored practice call. It is marked out of 50 on the call scorecard.');
    if (isOwner()) return ownerView(body, ok);
    const list = all();
    const got = await Promise.all(list.map(c => safe(db().rpc('learn_can_open', { p_course:c.key }))));
    const courses = list.filter((_, i) => got[i].data === true);
    if (ok && !ok()) return;
    if (!courses.length) { body.innerHTML = card('Module practice calls', '', empty('Open a course first.')); return; }
    if (!courses.some(c => c.id === S.course)) S.course = courses[0].id;
    const cur = courses.find(c => c.id === S.course);
    const [C, calls, sent] = await Promise.all([K.content(cur.id).catch(() => null),
      safe(db().from('roleplay_sessions').select('id,scenario_title,total,created_at').eq('user_id', uid()).eq('server', true).order('created_at', { ascending:false }).limit(100)),
      safe(db().from('l7_module_calls').select('module,session_id').eq('user_id', uid()).eq('course', cur.key))]);
    if ((ok && !ok()) || cur.id !== S.course) return;
    if (calls.error || sent.error) { body.innerHTML = failed(calls.error || sent.error); return; }
    const mods = C && C.modules && !Array.isArray(C.modules) ? K.modules(C) : [];
    const sessions = (calls.data || []).filter(x => x.total != null), byMod = {};
    (sent.data || []).forEach(x => byMod[x.module] = String(x.session_id));
    const label = s => s.scenario_title + ' · ' + s.total + '/50 · ' + fmtDay(s.created_at);
    body.innerHTML = '<div class="px-form">' + f('Course', '<select data-course>' + courses.map(c => opt(c.id, c.name, c.id === S.course)).join('') + '</select>') + '</div>' +
      (!mods.length ? card('Module practice calls', '', empty('This course could not be read. Try again.'))
        : !sessions.length ? card('No scored calls yet', '', '<p>Do a practice call first, then come back to hand it in.</p><p><a class="p-btn" href="#roleplay">Start a practice call</a></p>')
        : mods.map(m => card(m.n + '. ' + m.t, byMod[m.id] ? PX.pill('Handed in', 'ok') : '', '<form class="px-form" data-mod="' + esc(m.id) + '">' +
            f('Your call', '<select name="s">' + opt('', 'Choose a call', !byMod[m.id]) + sessions.map(s => opt(s.id, label(s), byMod[m.id] === String(s.id))).join('') + '</select>', 'px-wide') +
            '<button type="submit" class="p-btn">Hand in</button><p role="status"></p></form>')).join(''));
    body.querySelector('[data-course]').onchange = e => { S.course = e.target.value; V.modulecalls.open(el, ok); };
    body.onsubmit = async e => {
      e.preventDefault(); const fm = e.target.closest('[data-mod]'); if (!fm) return;
      const msg = fm.querySelector('[role=status]'), id = +fm.elements.s.value;
      if (!id) { msg.textContent = 'Choose a call first.'; return; }
      const r = await safe(db().from('l7_module_calls').upsert({ user_id:uid(), course:cur.key, module:fm.dataset.mod, session_id:id }, { onConflict:'user_id,course,module' }));
      msg.textContent = r.error ? errText(r, 'Couldn’t save. Try again.') : 'Handed in.';
    };
  } };
  async function ownerView(body, ok){
    const r = await safe(db().from('l7_module_calls').select('course,module,session_id,created_at').order('created_at', { ascending:false }).limit(200));
    const ids = (r.data || []).map(x => x.session_id);
    const s = ids.length ? await safe(db().from('roleplay_sessions').select('id,who,scenario_title,total').in('id', ids)) : { data:[] };
    if (ok && !ok()) return;
    if (r.error || s.error) { body.innerHTML = failed(r.error || s.error); return; }
    const by = {}; (s.data || []).forEach(x => by[x.id] = x);
    const name = k => { const c = all().find(x => x.key === k); return c ? c.name : k; };
    body.innerHTML = card('Handed in calls', '', (r.data || []).length ? table(['Who', 'Course', 'Module', 'Call', 'Score', 'Date'], r.data.map(x => { const c = by[x.session_id] || {};
      return tr([esc(c.who || ''), esc(name(x.course)), esc(x.module), esc(c.scenario_title || ''), c.total != null ? esc(c.total) + '/50' : '', esc(fmtDay(x.created_at))]); })) + '<p><a href="#rpreview">Open a call to replay it</a></p>' : empty('Nothing handed in yet.'));
  }
})();
