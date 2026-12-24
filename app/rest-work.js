// Lane "rest" (Dec 24 2026). Database: rest_mail_rules, rest_mail_seen, rest_mail_setup().
//   #emailtasks   Amr only: forward an email to make a task, and rules that make a task when an email arrives.
// A Google Apps Script in his own Gmail (rest-mail-script.txt) reads the mail; nothing is ever sent.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, safe, isOwner, card, empty, failed, pill, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => PX.T().db;
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const when = at => at ? fmtDay(at, { month:'short', day:'numeric' }) + ', ' + fmtTime(at) : '';
  const f = (label, inner) => '<label><span>' + label + '</span>' + inner + '</label>';

  V.emailtasks = { title:'Email to task', sec:'owner', async open(el, ok){
    if (!isOwner()) { el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>'; return; }
    const body = PX.page(el, 'Work', 'Email to task', 'Forward an email to yourself and it becomes a task. Rules make a task when a matching email arrives.');
    let rules = [], seen = [], setup = null, show = false, script = '', msg = '';
    async function load(){
      const [r, s, m] = await Promise.all([safe(db().from('rest_mail_rules').select('*').order('id')),
        safe(db().from('rest_mail_seen').select('message_id,sender,subject,received_at').order('received_at', { ascending:false }).limit(20)),
        safe(db().rpc('rest_mail_setup'))]);
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      rules = r.data || []; seen = s.data || []; setup = m.error ? null : m.data; draw();
    }
    async function loadScript(){
      if (script || !setup) return;
      const c = window.TRACKER_CONFIG || {};
      try { const t = await (await fetch('rest-mail-script.txt?v=1', { cache:'no-store' })).text(); script = t.replace('{{URL}}', c.supabaseUrl).replace('{{APIKEY}}', c.supabaseKey).replace('{{KEY}}', setup.key); } catch(e) { script = ''; }
    }
    function draw(){
      body.innerHTML =
        card('Connection', setup && setup.last_seen ? pill('Connected', 'ok') : pill('Not connected yet', 'plain'),
          (setup && setup.last_seen ? '<p><span>Your Gmail last checked in</span> <bdi>' + esc(when(setup.last_seen)) + '</bdi></p>' : '') +
          '<div class="px-tools"><button type="button" class="p-btn is-ghost" data-show>' + (show ? 'Hide setup' : 'Show setup') + '</button></div>' +
          (show ? '<ol><li>Open script.google.com while signed in to your Gmail, and start a new project.</li><li>Delete what is in the editor, paste the script below, and save.</li><li>Pick setup in the list of functions next to Run, then press Run, and allow it when Google asks.</li><li>Then forward any email to your own address with +task before the @ sign.</li></ol>' +
            '<textarea class="r21-script" readonly rows="8" dir="ltr" style="width:100%" aria-label="Gmail script">' + esc(script) + '</textarea>' +
            '<div class="px-tools"><button type="button" class="p-btn" data-copy>Copy script</button><button type="button" class="p-btn is-ghost" data-key>New key</button></div>' : '') +
          '<p class="p-hint" role="status">' + esc(msg) + '</p>') +
        card('Rules', String(rules.length), (rules.length ? rules.map(r => '<div class="p-row"><span><b data-no-ar dir="auto">' + esc(r.name) + '</b><br><small>' +
            (r.from_has ? '<span>From contains</span> <bdi data-no-ar>' + esc(r.from_has) + '</bdi> ' : '') + (r.subject_has ? '<span>Subject contains</span> <bdi data-no-ar>' + esc(r.subject_has) + '</bdi>' : '') + '</small></span>' +
            '<span><button type="button" class="p-btn is-ghost" data-on="' + r.id + '">' + (r.active ? 'Turn off' : 'Turn on') + '</button> <button type="button" class="p-btn is-ghost" data-del="' + r.id + '">Delete</button></span></div>').join('') : empty('No rules yet.')) +
          '<form class="px-form" data-rule>' + f('Rule name', '<input name="name" maxlength="100" required dir="auto">') + f('From contains', '<input name="from_has" maxlength="200" dir="ltr">') +
            f('Subject contains', '<input name="subject_has" maxlength="200" dir="auto">') + f('Priority', '<select name="priority"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select>') +
            f('Due in days', '<input name="due_days" type="number" min="0" max="365">') + '<button type="submit" class="p-btn">Add rule</button></form>') +
        card('Tasks made from email', '', seen.length ? seen.map(x => '<div class="p-row"><span><b data-no-ar dir="auto">' + esc(x.subject || '') + '</b><br><small data-no-ar dir="auto">' + esc(x.sender || '') + '</small></span><small>' + esc(when(x.received_at)) + '</small></div>').join('') + '<p><a href="#tasks">Open tasks</a></p>' : empty('None yet.'));
    }
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.hasAttribute('data-show')) { show = !show; if (show) await loadScript(); return draw(); }
      if (b.hasAttribute('data-copy')) { try { await navigator.clipboard.writeText(script); msg = 'Copied.'; } catch(x) { msg = 'Couldn’t copy. Select the text and copy it yourself.'; } return draw(); }
      if (b.hasAttribute('data-key')) {
        if (!window.confirm(ar('Make a new key? The script you pasted stops working until you paste the new one.'))) return;
        const r = await safe(db().rpc('rest_mail_setup', { p_new_key:true }));
        if (!r.error) { setup = r.data; script = ''; await loadScript(); }
        return draw();
      }
      if (b.dataset.on) { const r = rules.find(x => String(x.id) === b.dataset.on); await safe(db().from('rest_mail_rules').update({ active:!r.active }).eq('id', r.id)); return load(); }
      if (b.dataset.del && window.confirm(ar('Delete this rule?'))) { await safe(db().from('rest_mail_rules').delete().eq('id', b.dataset.del)); load(); }
    });
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const x = e.target.elements;
      const row = { name:x.name.value.trim(), from_has:x.from_has.value.trim(), subject_has:x.subject_has.value.trim(), priority:x.priority.value, due_days:x.due_days.value === '' ? null : +x.due_days.value };
      if (!row.name || !(row.from_has || row.subject_has)) { msg = 'Give the rule a name and something to match.'; return draw(); }
      const r = await safe(db().from('rest_mail_rules').insert(row));
      msg = r.error ? 'Couldn’t save it. Try again.' : 'Saved.';
      load();
    });
    await load();
  } };
})();
