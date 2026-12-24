// Lane web: #publicsite (Amr: what the public site shows) and #myvideo (a learner offers a story or video).
// Database: lane-web.sql. Nothing here sends a message or charges anyone.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, card, empty, failed } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const bucket = n => db().storage.from(n);
  const KINDS = [['client', 'Client'], ['seller', 'Seller'], ['student', 'Student'], ['press', 'Press or podcast'], ['logo', 'Client logo']];
  const ROLES = [['caller', 'Cold caller'], ['lead', 'Lead manager'], ['acq', 'Acquisition rep'], ['va', 'Virtual assistant']];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const TABS = [['proof', 'Reviews and stories'], ['numbers', 'Public numbers'], ['hours', 'Rep open hours'], ['pof', 'Buyer proof of funds']];
  const opts = (list, cur) => list.map(([v, l]) => '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
  const fld = (label, input) => '<label class="px-field"><span>' + esc(label) + '</span>' + input + '</label>';
  const btn = (label, attrs, ghost) => '<button type="button" class="p-btn' + (ghost ? ' is-ghost' : '') + '" ' + attrs + '>' + esc(label) + '</button>';
  const submit = label => '<button type="submit" class="p-btn">' + esc(label) + '</button>';
  const msg = '<p class="p-hint" role="status" data-lw-msg></p>';
  const say = (root, t) => { const m = root.querySelector('[data-lw-msg]'); if (m) m.textContent = t; };
  const when = s => new Date(s).toLocaleString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const clock = s => new Date('2000-01-01T' + s).toLocaleTimeString('en-US', { hour:'numeric', minute:'2-digit', hour12:true });
  const uid = async () => ((await db().auth.getUser()).data.user || {}).id;
  const sure = b => { if (b.dataset.sure) return true; b.dataset.sure = '1'; b.textContent = 'Press again to confirm'; return false; };

  async function upload(file){
    const ext = { 'video/mp4':'mp4', 'video/webm':'webm', 'video/quicktime':'mov', 'image/jpeg':'jpg', 'image/png':'png', 'image/webp':'webp' }[file.type];
    if (!ext || file.size > 26214400) throw new Error('Use a JPG, PNG, WEBP, MP4, WEBM or MOV file under 25 MB.');
    const path = (await uid()) + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ext;
    const r = await bucket('proof-media').upload(path, file, { contentType:file.type });
    if (r.error) throw new Error('The file did not upload. Please try again.');
    return path;
  }
  async function view(store, path){
    const r = await bucket(store).createSignedUrl(path, 600);
    if (r.data && r.data.signedUrl) window.open(r.data.signedUrl, '_blank', 'noopener');
  }

  const stateName = { draft:'Waiting', live:'On the site', hidden:'Hidden' };
  const proofRow = (p, owner) => '<div class="p-row"><span><b dir="auto" data-no-ar>' + esc(p.name) + '</b> <span class="p-pill' + (p.status === 'live' ? ' is-ok' : '') + '">' + stateName[p.status] + '</span><br><small>' +
    esc((KINDS.find(k => k[0] === p.kind) || ['', ''])[1]) + ' · ' + esc(when(p.created_at)) + '</small>' + (p.quote ? '<br><span dir="auto" data-no-ar>' + esc(p.quote) + '</span>' : '') +
    (owner ? '<br><small dir="auto" data-no-ar>' + esc(p.permission_note) + '</small>' : '') + '</span><span>' +
    (p.video_path ? btn('Watch', 'data-lw-view="' + esc(p.video_path) + '"', true) : '') + (p.photo_path ? btn('Photo', 'data-lw-view="' + esc(p.photo_path) + '"', true) : '') +
    (owner ? (p.status === 'live' ? btn('Hide', 'data-lw-set="hidden" data-id="' + p.id + '"', true) : btn('Show on the site', 'data-lw-set="live" data-id="' + p.id + '"')) : '') +
    btn('Delete', 'data-lw-del="' + p.id + '"', true) + '</span></div>';

  V.publicsite = { title:'Public site content', sec:'owner', async open(el, ok){
    const body = PX.page(el, 'Selling', 'Public site content', 'What visitors see. Add only real words and real results, from people who said yes.');
    let tab = 'proof';
    const draw = async note => {
      let html = '';
      if (tab === 'proof') {
        const r = await safe(db().from('public_proof').select('*').order('created_at', { ascending:false }).limit(200));
        if (r.error) html = failed(r.error);
        else html = card('Add one', '', '<form class="px-form" data-lw-form="proof">' + fld('Type', '<select name="kind">' + opts(KINDS, 'client') + '</select>') +
          fld('Name or outlet', '<input name="name" required maxlength="120" dir="auto">') + fld('Company', '<input name="company" maxlength="120" dir="auto">') +
          fld('Their words or the headline', '<textarea name="quote" rows="3" maxlength="1200" dir="auto"></textarea>') + fld('Link to check it (https)', '<input name="link" type="url" maxlength="500" dir="ltr">') +
          fld('Course key for student stories', '<input name="course" maxlength="40" dir="ltr" placeholder="acq">') + fld('Photo or logo', '<input name="photo" type="file" accept="image/jpeg,image/png,image/webp">') +
          fld('Video', '<input name="video" type="file" accept="video/mp4,video/webm,video/quicktime">') +
          fld('How and when they said yes', '<input name="permission_note" required minlength="3" maxlength="300" dir="auto">') + submit('Save as waiting') + '</form>') +
          card('All', String((r.data || []).length), (r.data || []).length ? r.data.map(p => proofRow(p, true)).join('') : empty('Nothing yet. The public pages hide these blocks until something is shown.'));
      } else if (tab === 'numbers') {
        const [s, t] = await Promise.all([safe(db().from('public_switch').select('key,is_on')), safe(db().rpc('public_totals'))]);
        if (s.error || t.error) html = failed(s.error || t.error);
        else {
          const on = k => (s.data || []).some(x => x.key === k && x.is_on), n = t.data || {};
          const row = (k, label) => '<div class="p-row"><span><b>' + esc(label) + '</b> <span class="p-pill' + (on(k) ? ' is-ok' : '') + '">' + (on(k) ? 'Shown' : 'Hidden') + '</span></span>' + btn(on(k) ? 'Hide' : 'Show on the site', 'data-lw-switch="' + k + '" data-on="' + (on(k) ? '0' : '1') + '"') + '</div>';
          html = card('Totals from your logs', '', '<div class="px-tiles">' + [['calls', 'Calls made'], ['conversations', 'Conversations'], ['appointments', 'Appointments'], ['deals', 'Deals closed']].map(x => '<div class="px-tile"><b>' + (+n[x[0]] || 0).toLocaleString('en-US') + '</b><span>' + x[1] + '</span></div>').join('') + '</div>' +
            '<p class="p-hint">Calls are the portal call log plus your dial log. If you write the same calls in both, do not switch this on until that is fixed. Check that clients allow totals to be shown.</p>' + row('totals', 'Home page counter and results page')) +
            card('Land price lookup', '', '<p class="p-hint">Counties with 3 or more sales from your land comps and land deals. Check the source of the comps allows publishing medians.</p>' + row('landprice', 'Land price page'));
        }
      } else if (tab === 'hours') {
        const r = await safe(db().from('public_rep_slot').select('*').order('role'));
        if (r.error) html = failed(r.error);
        else html = card('Add open hours', '', '<form class="px-form" data-lw-form="slot">' + fld('Name shown in public', '<input name="label" required maxlength="60" dir="auto" placeholder="Caller A">') +
          fld('Role', '<select name="role">' + opts(ROLES, 'caller') + '</select>') + fld('From (US Eastern)', '<input name="from_time" type="time" required value="09:00">') + fld('To', '<input name="to_time" type="time" required value="17:00">') +
          fld('Free from', '<input name="starts_on" type="date" required value="' + PX.isoDay(new Date()) + '">') + fld('Until (optional)', '<input name="until_on" type="date">') +
          '<fieldset><legend>Days</legend>' + DAYS.map((d, i) => '<label><input type="checkbox" name="day" value="' + i + '"' + (i > 0 && i < 6 ? ' checked' : '') + '> <span>' + d + '</span></label> ').join('') + '</fieldset>' + submit('Save') + '</form>') +
          card('Posted', String((r.data || []).length), (r.data || []).length ? r.data.map(s => '<div class="p-row"><span><b dir="auto" data-no-ar>' + esc(s.label) + '</b><br><small dir="ltr">' + esc(s.days.map(d => DAYS[d]).join(', ')) + ' · ' + clock(s.from_time) + ' - ' + clock(s.to_time) + '</small></span>' + btn('Delete', 'data-lw-slot="' + s.id + '"', true) + '</div>').join('') : empty('None posted.'));
      } else {
        const r = await safe(db().rpc('buyer_pof_list'));
        if (r.error) html = failed(r.error);
        else html = card('Files buyers uploaded', String((r.data || []).length), (r.data || []).length ? r.data.map(x => '<div class="p-row"><span><b dir="auto" data-no-ar>' + esc(x.buyer || 'Unknown') + '</b><br><small>' + esc(when(x.at)) + '</small></span><span>' + btn('Open', 'data-lw-pof="' + esc(x.path) + '"') + btn('Delete', 'data-lw-pofdel="' + esc(x.path) + '"', true) + '</span></div>').join('') : empty('No files yet. Buyers add them from their private buyer page.'));
      }
      if (!ok()) return;
      body.innerHTML = '<div class="p-seg lw-seg" role="group" aria-label="Show" style="flex-wrap:wrap;max-width:100%">' + TABS.map(t => '<button type="button" class="p-seg-b" data-lw-tab="' + t[0] + '" aria-pressed="' + (t[0] === tab) + '">' + t[1] + '</button>').join('') + '</div>' + html + msg;
      if (note) say(body, note);
    };
    const done = r => { if (r.error) say(body, 'Couldn’t save it. Try again.'); else draw('Saved.'); };
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target, f = form.elements, b = form.querySelector('[type=submit]'); b.disabled = true;
      try {
        if (form.dataset.lwForm === 'proof') {
          const row = { kind:f.kind.value, name:f.name.value.trim(), company:f.company.value.trim() || null, quote:f.quote.value.trim() || null, link:f.link.value.trim() || null, course:f.course.value.trim() || null, permission_note:f.permission_note.value.trim() };
          if (f.photo.files[0]) row.photo_path = await upload(f.photo.files[0]);
          if (f.video.files[0]) row.video_path = await upload(f.video.files[0]);
          done(await safe(db().from('public_proof').insert(row)));
        } else {
          const days = [...form.querySelectorAll('[name=day]:checked')].map(x => +x.value);
          if (!days.length) { say(body, 'Pick at least one day.'); }
          else done(await safe(db().from('public_rep_slot').insert({ label:f.label.value.trim(), role:f.role.value, from_time:f.from_time.value, to_time:f.to_time.value, starts_on:f.starts_on.value, until_on:f.until_on.value || null, days })));
        }
      } catch(err) { say(body, err.message); }
      b.disabled = false;
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      const d = b.dataset;
      if (d.lwTab) { tab = d.lwTab; draw(); }
      else if (d.lwView) view('proof-media', d.lwView);
      else if (d.lwPof) view('buyer-pof', d.lwPof);
      else if (d.lwSet) done(await safe(db().from('public_proof').update({ status:d.lwSet }).eq('id', d.id)));
      else if (d.lwDel) { if (!sure(b)) return; done(await safe(db().from('public_proof').delete().eq('id', d.lwDel))); }
      else if (d.lwSlot) { if (!sure(b)) return; done(await safe(db().from('public_rep_slot').delete().eq('id', d.lwSlot))); }
      else if (d.lwPofdel) { if (!sure(b)) return; done(await bucket('buyer-pof').remove([d.lwPofdel])); }
      else if (d.lwSwitch) done(await safe(db().from('public_switch').upsert({ key:d.lwSwitch, is_on:d.on === '1', updated_at:new Date().toISOString() })));
    });
    await draw();
  } };

  V.myvideo = { title:'Share your story', sec:'hub', async open(el, ok){
    const body = PX.page(el, 'Learning', 'Share your story', 'Send a short video or a few lines about a course. Nothing shows on the website until Amr approves it.');
    const me = await uid();
    const draw = async note => {
      const r = await safe(db().from('public_proof').select('*').eq('submitted_by', me).order('created_at', { ascending:false }));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      body.innerHTML = card('Send one', '', '<form class="px-form">' + fld('Name to show', '<input name="name" required maxlength="120" dir="auto">') +
        fld('Course', '<select name="course">' + opts([['acq', 'Acquisitions'], ['cold', 'Cold Calling'], ['lead', 'Lead Management'], ['own', 'Own Deals']]) + '</select>') +
        fld('A few lines', '<textarea name="quote" rows="4" maxlength="1200" dir="auto"></textarea>') + fld('Video (optional, under 25 MB)', '<input name="video" type="file" accept="video/mp4,video/webm,video/quicktime">') +
        '<label><input type="checkbox" name="ok" required> <span>I agree that my name, words and video can be shown on amrabdelgawad.site. I can delete them here any time.</span></label>' + submit('Send') + '</form>') +
        card('What you sent', String((r.data || []).length), (r.data || []).length ? r.data.map(p => proofRow(p, false)).join('') : empty('Nothing yet.')) + msg;
      if (note) say(body, note);
    };
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target.elements, b = e.target.querySelector('[type=submit]'); b.disabled = true;
      try {
        const file = f.video.files[0];
        if (!file && !f.quote.value.trim()) throw new Error('Add a few lines or a video.');
        say(body, 'Uploading…');
        const row = { submitted_by:me, kind:'student', status:'draft', name:f.name.value.trim(), course:f.course.value, quote:f.quote.value.trim() || null, permission_note:'Sent by the learner with the consent box ticked' };
        if (file) row.video_path = await upload(file);
        const r = await safe(db().from('public_proof').insert(row));
        if (r.error) throw new Error('Couldn’t save it. Try again.');
        return draw('Sent. Amr will look at it.');
      } catch(err) { say(body, err.message); }
      b.disabled = false;
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.dataset.lwView) view('proof-media', b.dataset.lwView);
      else if (b.dataset.lwDel) {
        if (!sure(b)) return;
        const r = await safe(db().from('public_proof').delete().eq('id', b.dataset.lwDel));
        if (r.error) say(body, 'Couldn’t save it. Try again.'); else draw('Removed.');
      }
    });
    await draw();
  } };
})();
