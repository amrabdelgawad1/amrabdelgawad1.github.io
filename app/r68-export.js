// Round 68 (plan P15): "Download my data".
//   Settings > Download my data: one zip with everything the portal holds about the person who asks (profile, shifts, numbers, pay lines,
//   payslips, reviews, tasks, messages they sent, consents, course progress, their files). Amr can make the same zip for anyone from the
//   person's file (People). Each export is logged (data_exports), by the database function export_person_data, which also decides who may ask.
//   Left out on purpose: other people's private data, one-to-one private notes, Deal CRM content (encrypted, kept in the CRM),
//   prospects' details (callbacks), secrets (push and journal keys), what clients pay. The README inside the zip says so.
//   The zip is built in the browser (stored, no compression), so it works without a library. Files too big for the zip are listed, not included.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner } = PX;
  const db = () => T().db;
  const MAX_FILE = 25 * 1048576, MAX_ALL = 150 * 1048576;
  const te = new TextEncoder();

  // ---------- zip (stored) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files){
    const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [], central = []; let off = 0;
    files.forEach(f => {
      const name = te.encode(f.name), crc = crc32(f.data), n = f.data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, n, true); lh.setUint32(22, n, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, f.data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, n, true); ch.setUint32(24, n, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + n;
    });
    const cdSize = central.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/zip' });
  }

  const when = d => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
  const slug = s => String(s || 'person').normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'person';
  const day = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const json = v => te.encode(JSON.stringify(v, null, 2));

  function readme(name, byOwner, listing){
    const inc = listing.included.length, left = listing.left;
    return ['Your data from the portal (amrabdelgawad.site/app)', '',
      'Person: ' + name, 'Made: ' + when(new Date()) + (byOwner ? ' (by the portal owner, for this person)' : ' (by you)'), '',
      'WHAT IS IN THIS ZIP',
      '- data/*.json: one file per area (profile, shifts, numbers, pay, payslips, reviews, tasks, messages you sent, consents, course progress and more). Open them with any text editor.',
      '- files/: ' + inc + ' file(s) that belong to you (payslips, practice recordings, course uploads' + (byOwner ? ', person files' : '') + ').',
      '- files-list.json: every file the portal holds for this person, and whether it is in the zip.', '',
      'WHAT IS NOT IN THIS ZIP, ON PURPOSE',
      '- Deal CRM content (deals, buyers, deal files and proof-of-funds files). It is encrypted and kept in the CRM; it is not part of this export.',
      '- Other people\'s private data: messages other people wrote, notes the owner keeps for themselves, and details of prospects and sellers you called.',
      '- Secrets: passwords, sign-in keys, phone-alert keys and encryption keys are never exported.',
      '- What clients pay the business (bill rates, deal profit).',
      '- Real-call recordings (they hold the other party\'s voice). They are listed in files-list.json.', '',
      left.length ? 'FILES LISTED BUT NOT INCLUDED (' + left.length + '): see files-list.json for the reason on each one.' : 'Every file listed for you is in the zip.',
      '', 'Questions about your data: ask the portal owner.'].join('\r\n');
  }

  // ---------- one export ----------
  async function run(userId, name, say){
    say('Collecting the data…');
    const r = await safe(db().rpc('export_person_data', { p_user: userId }));
    if (r.error || !r.data) return { error: (r.error && r.error.message) || 'Couldn’t collect the data.' };
    const data = r.data, byOwner = !!data.exported_by_owner, owner = isOwner();
    const cand = [];   // files that belong to this person
    (data.payslips || []).forEach(x => x.file_path && cand.push({ group: 'payslips', bucket: 'payslips', path: x.file_path, label: 'Payslip ' + (x.period_start || '') }));
    (data.practice_recordings || []).forEach(x => x.path && cand.push({ group: 'recordings', bucket: 'hub-uploads', path: x.path, label: x.title || x.file_name || 'Recording', size: x.size_bytes, real: !!x.real_call }));
    (data.course_submissions || []).forEach(x => x.file_path && cand.push({ group: 'course-uploads', bucket: 'course', path: x.file_path, label: x.file_name || 'Course upload' }));
    (data.person_files || []).forEach(x => x.path && cand.push({ group: 'person-files', bucket: 'people-docs', path: x.path, label: x.title || 'Person file', size: x.size_bytes }));
    const included = [], left = [], zipFiles = []; let total = 0, i = 0;
    for (const c of cand) {
      i++; say('Adding file ' + i + ' of ' + cand.length + '…');
      const item = { group: c.group, name: c.label, stored_at: c.bucket + '/' + c.path };
      if (c.real) { left.push(Object.assign(item, { reason: 'Real-call recording (holds the other party\'s voice), not exported' })); continue; }
      if (c.group === 'person-files' && !owner) { left.push(Object.assign(item, { reason: 'Documents the owner keeps for you: ask the owner for a copy' })); continue; }
      if (c.size && c.size > MAX_FILE) { left.push(Object.assign(item, { reason: 'Over 25 MB, not included. Ask the owner for a copy.' })); continue; }
      if (total >= MAX_ALL) { left.push(Object.assign(item, { reason: 'The zip reached its size limit, not included.' })); continue; }
      const dl = await safe(db().storage.from(c.bucket).download(c.path));
      if (dl.error || !dl.data) { left.push(Object.assign(item, { reason: 'Could not be opened with your access' })); continue; }
      if (dl.data.size > MAX_FILE) { left.push(Object.assign(item, { reason: 'Over 25 MB, not included. Ask the owner for a copy.' })); continue; }
      const buf = new Uint8Array(await dl.data.arrayBuffer()); total += buf.length;
      const zname = 'files/' + c.group + '/' + String(i).padStart(3, '0') + '-' + c.path.split('/').pop().replace(/[^\w.\- ]+/g, '_').slice(-90);
      zipFiles.push({ name: zname, data: buf }); included.push(Object.assign(item, { in_zip: zname }));
    }
    const listing = { included, left };
    const sections = Object.keys(data).filter(k => Array.isArray(data[k]) || k === 'profile');
    sections.forEach(k => zipFiles.push({ name: 'data/' + k + '.json', data: json(data[k]) }));
    zipFiles.unshift({ name: 'files-list.json', data: json({ in_zip: included, not_in_zip: left }) });
    zipFiles.unshift({ name: 'README.txt', data: te.encode(readme(name, byOwner, listing)) });
    say('Building the zip…');
    const blob = zip(zipFiles);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-data-' + slug(name) + '-' + day() + '.zip';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    const rows = sections.reduce((n, k) => n + (Array.isArray(data[k]) ? data[k].length : 1), 0);
    return { ok: true, rows, files: included.length, left: left.length, bytes: blob.size };
  }

  const size = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const summary = r => r.error ? r.error : 'Downloaded: ' + r.rows + ' rows of data and ' + r.files + ' file' + (r.files === 1 ? '' : 's') + ' (' + size(r.bytes) + ').' + (r.left ? ' ' + r.left + ' file' + (r.left === 1 ? ' is' : 's are') + ' listed but not included; the README says why.' : '');

  // ---------- Settings tab ----------
  async function draw(B){
    B.innerHTML = '<div class="set-head"><h3>Download my data</h3><p class="note">One zip with everything the portal holds about you: your profile, shifts, numbers, pay lines, payslips, reviews, tasks, the messages you sent, the documents you accepted, your course progress and your files. Each download is logged.</p></div>' +
      '<div class="wk-row"><button type="button" class="p-btn" id="r68Go">Download my data</button></div><p class="p-hint" id="r68Msg" role="status"></p>' +
      '<p class="note">Not included: other people\'s private data, notes the owner keeps for themselves, Deal CRM content (it is encrypted and kept in the CRM) and anything secret such as passwords and keys.</p><div id="r68Log"></div>';
    const go = B.querySelector('#r68Go'), msg = B.querySelector('#r68Msg');
    const me = await safe(db().auth.getUser()); const uid = me.data && me.data.user && me.data.user.id;
    const ppl = uid ? await safe(db().from('members').select('name').eq('user_id', uid).maybeSingle()) : {};
    const nm = (ppl.data && ppl.data.name) || 'me';
    async function log(){
      if (!uid) return;
      const l = await safe(db().from('data_exports').select('created_at,via,requested_by').eq('subject', uid).order('created_at', { ascending: false }).limit(5));
      const el = B.querySelector('#r68Log'); if (!el) return;
      el.innerHTML = (l.data && l.data.length) ? '<h4 class="px-h3">Recent downloads</h4>' + l.data.map(x => '<p class="p-hint">' + esc(when(x.created_at)) + (x.requested_by !== uid ? ' · made by the portal owner' : '') + '</p>').join('') : '';
    }
    go.addEventListener('click', async () => {
      if (!uid) return; go.disabled = true;
      const r = await run(uid, nm, t => { msg.textContent = t; });
      msg.textContent = summary(r); go.disabled = false; log();
    });
    log();
  }

  // ---------- Amr: from a person's file ----------
  function person(host, userId, name){
    if (!host || !isOwner() || host.querySelector('#r68Person')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'p-btn is-ghost'; b.id = 'r68Person'; b.textContent = 'Download their data';
    const m = document.createElement('span'); m.className = 'p-hint'; m.setAttribute('role', 'status'); m.style.marginInlineStart = '8px';
    host.appendChild(b); host.appendChild(m);
    b.addEventListener('click', async () => { b.disabled = true; const r = await run(userId, name, t => { m.textContent = t; }); m.textContent = summary(r); b.disabled = false; });
  }

  window.R68 = { draw, person };
})();
