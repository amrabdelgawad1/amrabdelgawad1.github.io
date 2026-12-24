// Lane "rest" (Dec 24 2026).
//   #guestpages     Amr only: one page for a client or partner, opened by a secret link with an end date (/guest/#t=...).
//   #nightlyexport  Amr only: the business tables as one spreadsheet, made every night (rest_export_get()).
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, esc, safe, isOwner, card, empty, failed, pill, fmtDay, fmtTime } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const ar = s => document.documentElement.lang === 'ar' && window.AppLang && window.AppLang.AR[s] || s;
  const owner = el => isOwner() || (el.innerHTML = '<div class="p-wrap px"><p class="p-card p-empty">This page is only for Amr.</p></div>', false);
  const day = d => d ? fmtDay(d, { month:'short', day:'numeric', year:'numeric' }) : '';
  const when = d => d ? day(d) + ', ' + fmtTime(d) : '';
  const f = (label, inner) => '<label><span>' + label + '</span>' + inner + '</label>';

  // ---------- #guestpages ----------
  V.guestpages = { title:'Guest pages', sec:'owner', async open(el, ok){
    if (!owner(el)) return;
    const body = PX.page(el, 'Clients', 'Guest pages', 'Give a client or partner one page and nothing else. They open it with a secret link, without an account.');
    let rows = [], edit = null, msg = '';
    const link = g => location.origin + '/guest/#t=' + g.token;
    const live = g => !g.revoked_at && new Date(g.expires_at) > new Date();
    async function load(){
      const r = await safe(db().from('rest_guest_pages').select('*').order('created_at', { ascending:false }).limit(100));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      rows = r.data || []; draw();
    }
    function draw(){
      const g = rows.find(x => x.id === edit) || {};
      body.innerHTML = card(edit ? 'Edit page' : 'New page', '', '<form class="px-form" data-page>' +
          f('Title', '<input name="title" maxlength="150" required dir="auto" value="' + esc(g.title || '') + '">') +
          f('Who it is for (only you see this)', '<input name="guest" maxlength="100" dir="auto" value="' + esc(g.guest || '') + '">') +
          f('What the page says', '<textarea name="body" rows="8" maxlength="20000" dir="auto">' + esc(g.body || '') + '</textarea>') +
          f('Page language', '<select name="lang"><option value="en">English</option><option value="ar"' + (g.lang === 'ar' ? ' selected' : '') + '>Arabic</option></select>') +
          f('Days the link works from today', '<input name="days" type="number" min="1" max="365" value="30">') +
          '<div class="wk-row"><button type="submit" class="p-btn">Save</button>' + (edit ? '<button type="button" class="p-btn is-ghost" data-cancel>Cancel</button>' : '') + '</div></form><p class="p-hint" role="status">' + esc(msg) + '</p>') +
        card('Pages', String(rows.length), rows.length ? rows.map(x => '<div class="p-row"><span><b data-no-ar dir="auto">' + esc(x.title) + '</b> ' + (live(x) ? pill('On', 'ok') : pill('Off', 'plain')) + '<br><small>' +
            (x.guest ? '<bdi data-no-ar>' + esc(x.guest) + '</bdi> · ' : '') + '<span>Until</span> ' + esc(day(x.expires_at)) + ' · <span>Opened</span> ' + x.views + (x.last_view ? ' · ' + esc(when(x.last_view)) : '') + '</small></span><span>' +
            (live(x) ? '<button type="button" class="p-btn is-ghost" data-copy="' + x.id + '">Copy link</button> <button type="button" class="p-btn is-ghost" data-off="' + x.id + '">Switch off</button> ' : '') +
            '<button type="button" class="p-btn is-ghost" data-edit="' + x.id + '">Edit</button> <button type="button" class="p-btn is-ghost" data-del="' + x.id + '">Delete</button></span></div>').join('') : empty('No guest pages yet.'));
    }
    body.addEventListener('submit', async e => {
      e.preventDefault();
      const x = e.target.elements, days = Math.min(365, Math.max(1, +x.days.value || 30));
      const row = { title:x.title.value.trim(), guest:x.guest.value.trim(), body:x.body.value, lang:x.lang.value, expires_at:new Date(Date.now() + days * 86400000).toISOString(), revoked_at:null };
      if (!row.title) return;
      const r = await safe(edit ? db().from('rest_guest_pages').update(row).eq('id', edit) : db().from('rest_guest_pages').insert(row));
      msg = r.error ? 'Couldn’t save it. Try again.' : 'Saved.'; if (!r.error) edit = null; load();
    });
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.hasAttribute('data-cancel')) { edit = null; return draw(); }
      if (b.dataset.edit) { edit = +b.dataset.edit; msg = 'Saving switches the link back on with the new end date.'; draw(); return body.scrollIntoView({ block:'start' }); }
      if (b.dataset.copy) { const g = rows.find(x => x.id === +b.dataset.copy); try { await navigator.clipboard.writeText(link(g)); msg = 'Copied.'; } catch(x) { msg = link(g); } return draw(); }
      if (b.dataset.off) { await safe(db().from('rest_guest_pages').update({ revoked_at:new Date().toISOString() }).eq('id', b.dataset.off)); return load(); }
      if (b.dataset.del && window.confirm(ar('Delete this page?'))) { await safe(db().from('rest_guest_pages').delete().eq('id', b.dataset.del)); edit = null; load(); }
    });
    await load();
  } };

  // ---------- a small .xlsx writer (stored zip, inline strings, so nothing is ever read as a formula) ----------
  const CRC = Array.from({ length:256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files){
    const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
    const head = (size, set) => { const u = new Uint8Array(size), v = new DataView(u.buffer); set((o, n) => v.setUint16(o, n, true), (o, n) => v.setUint32(o, n, true)); return u; };
    for (const [name, text] of files) {
      const n = enc.encode(name), d = enc.encode(text), c = crc(d);
      const local = head(30, (w, l) => { l(0, 0x04034b50); w(4, 20); w(6, 0x800); w(12, 33); l(14, c); l(18, d.length); l(22, d.length); w(26, n.length); });
      dir.push(head(46, (w, l) => { l(0, 0x02014b50); w(4, 20); w(6, 20); w(8, 0x800); w(14, 33); l(16, c); l(20, d.length); l(24, d.length); w(28, n.length); l(42, at); }), n);
      parts.push(local, n, d); at += local.length + n.length + d.length;
    }
    const dirSize = dir.reduce((s, x) => s + x.length, 0);
    const end = head(22, (w, l) => { l(0, 0x06054b50); w(8, files.length); w(10, files.length); l(12, dirSize); l(16, at); });
    return new Blob(parts.concat(dir, [end]), { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const xml = s => String(s).replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function xlsx(sheets){
    const names = Object.keys(sheets), X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const NS = 'http://schemas.openxmlformats.org/', R = NS + 'officeDocument/2006/relationships';
    const cell = v => typeof v === 'number' && isFinite(v) ? '<c><v>' + v + '</v></c>' : '<c t="inlineStr"><is><t xml:space="preserve">' + xml(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v).slice(0, 32000) + '</t></is></c>';
    const sheet = rows => { const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
      return X + '<worksheet xmlns="' + NS + 'spreadsheetml/2006/main"><sheetData>' + [cols].concat(rows.map(r => cols.map(c => r[c]))).map(r => '<row>' + r.map(cell).join('') + '</row>').join('') + '</sheetData></worksheet>'; };
    return zip([
      ['[Content_Types].xml', X + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        names.map((n, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', X + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', X + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + R + '"><sheets>' + names.map((n, i) => '<sheet name="' + xml(n.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', X + '<Relationships xmlns="' + NS + 'package/2006/relationships">' + names.map((n, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '</Relationships>']
    ].concat(names.map((n, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheet(sheets[n] || [])])));
  }
  window.RestXlsx = xlsx;

  // ---------- #nightlyexport ----------
  V.nightlyexport = { title:'Nightly spreadsheet', sec:'owner', async open(el, ok){
    if (!owner(el)) return;
    const body = PX.page(el, 'Numbers', 'Nightly spreadsheet', 'Every night the business tables are copied into one spreadsheet. The last three days are kept. Deal CRM content is never included.');
    let msg = '';
    async function load(){
      const r = await safe(db().rpc('rest_export_days'));
      if (!ok()) return;
      if (r.error) { body.innerHTML = failed(r.error); return; }
      const rows = r.data || [];
      body.innerHTML = card('Spreadsheets', '', (rows.length ? rows.map(x => '<div class="p-row"><span><b>' + esc(day(x.day + 'T12:00:00')) + '</b><br><small><span>Made</span> ' + esc(when(x.made_at)) + ' · ' + x.row_count + ' <span>rows</span></small></span><button type="button" class="p-btn" data-day="' + esc(x.day) + '">Download</button></div>').join('') : empty('The first one is made tonight.')) +
        '<p><button type="button" class="p-btn is-ghost" data-now>Make one now</button></p><p class="p-hint" role="status">' + esc(msg) + '</p><p class="p-hint">The file holds private details of people. Keep it somewhere only you can open.</p>');
    }
    body.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      b.disabled = true;
      if (b.hasAttribute('data-now')) { const r = await safe(db().rpc('rest_export_now')); msg = r.error ? 'Couldn’t make it. Try again.' : 'Made.'; return load(); }
      const r = await safe(db().rpc('rest_export_get', { p_day:b.dataset.day }));
      b.disabled = false;
      if (r.error || !r.data) { msg = 'Couldn’t open it. Try again.'; return load(); }
      const a = document.createElement('a'), url = URL.createObjectURL(xlsx(r.data));
      a.href = url; a.download = 'portal-' + b.dataset.day + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
    await load();
  } };
})();
