// Round ES1 (Dec 13 2026): E-sign, Amr only. Contracts are signed inside the portal instead of on an e-sign site.
//   #esign          list: out for signing, signed, declined or cancelled, drafts
//   #esign/new      start one: from a filled text contract (Contracts › Fill a contract › Send for e-sign) or a PDF upload
//   #esign/<id>     a draft: people who sign (1 to 6, signing order as listed), boxes placed on the pages, Send;
//                   once sent: each person's private link (Copy link, Email link), what happened, Cancel, signed copy
// Sending only makes the links. Nobody is emailed until Amr presses Email link for that person. Signers open
// /sign/#t=<token>, need no account, and sign by typing or drawing (sign/sign.js, edge function "esign").
// The signed PDF (signatures stamped, ID line on each page, certificate page) is kept in R2 at esign/<id>/signed.pdf.
// Deal folder (Dec 25 2026): pick the deal when you prepare a contract (or on its page). The link is one row in
// l4_signed_files, so the signed copy shows under that deal in Signed contracts by deal as soon as everyone has signed.
// Arabic (Dec 25 2026): a draft can be set to Arabic (esign_envelopes.lang): right-to-left signing page and emails.
// PandaDoc-style extras: templates (save a placed contract, start new ones from it), text and checkbox boxes the signer
// fills in, signing order (the next person is emailed when the one before signs), reminders every few days (pg_cron, 3 at most).
// Database (migration es1_esign): esign_envelopes, esign_docs, esign_signers, esign_fields, esign_events, esign_templates; RPCs esign_*.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { T, $, esc, safe, card, empty, failed, plural, pill, f, opt, errText } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const db = () => T().db;
  const toast = t => { if (T().toast) T().toast(t); else if (window.PortalUI && window.PortalUI.toast) window.PortalUI.toast(t); };
  const cfg = window.TRACKER_CONFIG || {};
  const FN = (cfg.supabaseUrl || 'https://vepqjjophogryvbkfgcu.supabase.co') + '/functions/v1/esign';
  const SIGN_URL = 'https://amrabdelgawad.site/sign/#t=';
  const MAX = 5 * 1024 * 1024;
  const STATUS = { draft:['Draft', 'plain'], out:['Out for signing', ''], completed:['Signed', 'ok'], declined:['Declined', 'no'], voided:['Cancelled', 'plain'] };
  const SSTATUS = { waiting:['Not opened yet', 'plain'], viewed:['Opened', ''], signed:['Signed', 'ok'], declined:['Declined', 'no'] };
  const KINDS = [['signature', 'Signature'], ['initials', 'Initials'], ['date', 'Date signed'], ['name', 'Printed name'], ['text', 'Text to fill in'], ['checkbox', 'Checkbox']];
  const SIZE = { signature:[180, 36], initials:[60, 28], date:[96, 18], name:[160, 18], text:[160, 18], checkbox:[14, 14] };   // points on the page
  const FILL = k => k === 'text' || k === 'checkbox';
  const REMIND = [[0, 'No reminders'], [2, 'Every 2 days'], [3, 'Every 3 days'], [5, 'Every 5 days'], [7, 'Every 7 days']];
  const ROLES = ['Seller', 'Buyer', 'Assignor', 'Assignee', 'Owner', 'Company', 'Borrower', 'Lender', 'Witness'];
  const EVENT = { created:'Prepared', sent:'Sent for signing', emailed:'Link emailed', viewed:'Opened', consented:'Agreed to sign electronically', signed:'Signed',
    declined:'Declined', completed:'Signed copy made', voided:'Cancelled', copy_emailed:'Signed copies emailed', finish_failed:'Signed copy failed', downloaded:'Downloaded the signed copy', reminded:'Reminder emailed' };
  const when = at => window.PortalUI ? window.PortalUI.when(at, { zone:false }) : new Date(at).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true });
  const day = at => new Date(at).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  let filter = 'out';

  // ---------- helpers ----------
  const SELF = document.currentScript ? document.currentScript.src : location.href;
  const loaded = {};
  function script(src, global){
    if (window[global]) return Promise.resolve(window[global]);
    if (loaded[src]) return loaded[src];
    return (loaded[src] = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = new URL(src, SELF).href;
      s.onload = () => window[global] ? res(window[global]) : rej(new Error('Didn’t load'));
      s.onerror = () => { loaded[src] = null; rej(new Error('Couldn’t load a part of the page. Check your connection.')); };
      document.head.appendChild(s);
    }));
  }
  const pdfjs = () => script('vendor/pdfjs/pdf.min.js?v=1', 'pdfjsLib').then(L => { L.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.js?v=1', SELF).href; return L; });
  const pdflib = () => script('pdf-lib.min.js', 'PDFLib');
  function b64(bytes){ let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  function fromHex(h){ h = String(h || '').replace(/^\\x/, ''); const out = new Uint8Array(h.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16); return out; }
  function saveBlob(blob, name){
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  }
  const fileSafe = s => String(s || 'contract').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80);
  async function token(){ try { const { data } = await db().auth.getSession(); return (data && data.session && data.session.access_token) || ''; } catch (e) { return ''; } }

  // A filled text contract → a Letter-size PDF, with a signature box and a date box on each "Role: ____  Date: ____" line
  async function textToPdf(title, text){
    const L = await pdflib();
    const pdf = await L.PDFDocument.create();
    const font = await pdf.embedFont(L.StandardFonts.TimesRoman), bold = await pdf.embedFont(L.StandardFonts.TimesRomanBold);
    const W = 612, H = 792, M = 72, size = 11, lh = 15, width = W - 2 * M;
    const clean = s => String(s).replace(/\t/g, '    ').replace(/[^\x20-\x7E -ÿ‘’“”–—…•]/g, '?');
    const SIGLINE = /^(\s*)(Seller|Buyer|Assignor|Assignee|Owner|Company|Borrower|Lender|Witness|Co-Seller|Co-Buyer):\s*(_{20,})(?:(\s+)Date:\s*(_{3,}))?\s*$/i;   // the templates' signature lines (30 underscores)
    let page = pdf.addPage([W, H]), y = H - M;
    const fields = [], roles = [];
    const newPage = () => { page = pdf.addPage([W, H]); y = H - M; };
    pdf.setTitle(clean(title));
    for (const raw of String(text).replace(/\r/g, '').split('\n')) {
      const line = clean(raw), m = line.match(SIGLINE);
      if (m) {
        if (y - 44 < M) newPage();
        y -= 22;   // room above the line for the signature
        const role = m[2].trim(), label = m[1] + role + ': ';
        page.drawText(line, { x:M, y, size, font });
        const sx = M + font.widthOfTextAtSize(label, size), sw = font.widthOfTextAtSize(m[3], size);
        const box = (kind, x, w, h) => fields.push({ role, kind, page:pdf.getPageCount(), x:x / W, y:(H - (y + h - 3)) / H, w:w / W, h:h / H });
        box('signature', sx, sw, 32);
        if (m[5]) { const dx = M + font.widthOfTextAtSize(m[1] + role + ': ' + m[3] + m[4] + 'Date: ', size); box('date', dx, Math.max(70, font.widthOfTextAtSize(m[5], size)), 15); }
        if (!roles.includes(role)) roles.push(role);
        y -= lh;
        continue;
      }
      if (!line.trim()) { y -= lh * 0.6; if (y < M) newPage(); continue; }
      const isHead = /^[A-Z0-9 ,.&'()-]{6,}$/.test(line.trim()) && line.trim().length < 70;
      const fnt = isHead ? bold : font;
      let cur = '';
      const words = line.split(' ');
      const flush = () => { if (y < M) newPage(); page.drawText(cur, { x:M, y, size, font:fnt }); y -= lh; cur = ''; };
      for (const w of words) {
        const next = cur ? cur + ' ' + w : w;
        if (fnt.widthOfTextAtSize(next, size) <= width) cur = next; else { if (cur) flush(); cur = w; }
      }
      if (cur) flush();
    }
    const bytes = await pdf.save();
    return { bytes, pages:pdf.getPageCount(), fields, roles };
  }

  // ---------- the deal folder ----------
  // Deal names are encrypted: they are readable here only while the Deal CRM is unlocked in this browser, and they are
  // never copied into the contract's plain "deal" label. Only the deal's id is saved with the link.
  const dealRows = async () => { try { const d = window.L4Tools ? await window.L4Tools.deals() : null; return (d && d.rows) || []; } catch (e) { return []; } };
  const dealSelect = (id, deals, cur) => '<select id="' + id + '">' + opt('', 'No deal', !cur) + deals.map(d => opt(String(d.id), d.label, String(d.id) === String(cur || ''))).join('') + '</select>';
  const fileUnder = (envelope, deal) => safe(db().from('l4_signed_files').upsert({ envelope_id:envelope, deal_id:String(deal) }, { onConflict:'envelope_id' }));
  const norm = v => String(v || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const AR_NOTE = 'No Egyptian attorney has reviewed the legal effect of signing this way. The signing page says so to the signers too.';
  const hasArabic = v => /[\u0600-\u06FF]/.test(String(v || ''));

  // ---------- the list ----------
  async function list(el, ok){
    const body = PX.page(el, 'Deals', 'E-sign', 'Send a contract to sign inside the portal. Sellers open a private link, read it, and sign by typing or drawing, with no account. You get a signed PDF with a signing certificate.');
    const [e, s] = await Promise.all([safe(db().from('esign_envelopes').select('id,title,deal_label,status,sent_at,completed_at,created_at,expires_at,finish_error').order('created_at', { ascending:false }).limit(300)),
      safe(db().from('esign_signers').select('id,envelope_id,name,role,status,sort').order('sort'))]);
    if (!ok()) return;
    if (e.error) { body.innerHTML = failed(e.error); return; }
    const rows = e.data || [], signers = s.data || [];
    const by = id => signers.filter(x => x.envelope_id === id);
    const groups = { out:r => r.status === 'out', signed:r => r.status === 'completed', closed:r => r.status === 'declined' || r.status === 'voided', draft:r => r.status === 'draft', all:() => true };
    const n = {}; Object.keys(groups).forEach(k => n[k] = rows.filter(groups[k]).length);
    if (!n[filter] && filter !== 'all') filter = n.out ? 'out' : n.draft ? 'draft' : n.signed ? 'signed' : 'all';
    const tile = (v, k, sub, hot) => '<div class="p-tile' + (hot ? ' r19-hot' : '') + '"><b>' + esc(v) + '</b><span>' + esc(k) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
    const week = rows.filter(r => r.status === 'completed' && Date.now() - new Date(r.completed_at) < 7 * 864e5).length;
    const soon = rows.filter(r => r.status === 'out' && r.expires_at && new Date(r.expires_at) - Date.now() < 3 * 864e5).length;
    const shown = rows.filter(groups[filter]);
    body.innerHTML =
      '<div class="wk-row es1-top"><a class="p-btn" href="#esign/new">New contract to sign</a><a class="p-btn is-ghost" href="#contracts/fill">Fill a contract first</a></div>' +
      '<div class="p-tiles r20-tiles">' + tile(String(n.out), 'out for signing', soon ? plural(soon, 'link') + ' close within 3 days' : '', soon > 0) + tile(String(week), 'signed this week', n.signed + ' signed in all') +
        tile(String(n.closed), 'declined or cancelled', '') + tile(String(n.draft), plural(n.draft, 'draft').replace(/^\d+ /, ''), 'not sent yet') + '</div>' +
      '<div class="p-seg r35-seg" role="group" aria-label="Show">' + [['out', 'Out for signing'], ['signed', 'Signed'], ['closed', 'Declined or cancelled'], ['draft', 'Drafts'], ['all', 'All']].map(([k, l]) =>
        '<button type="button" class="p-seg-b" data-f="' + k + '" aria-pressed="' + (filter === k) + '">' + l + ' <b>' + n[k] + '</b></button>').join('') + '</div>' +
      (shown.length ? '<div class="r35-list">' + shown.map(r => {
        const ss = by(r.id), st = STATUS[r.status] || [r.status, 'plain'], done = ss.filter(x => x.status === 'signed').length;
        return '<a class="p-card r35-item es1-item" href="#esign/' + r.id + '"><div class="r35-top"><b>' + esc(r.title) + '</b>' + pill(st[0], st[1]) +
          (r.finish_error ? pill('Signed copy needs a retry', 'no') : '') + '<span class="r35-when">' + esc(when(r.sent_at || r.created_at)) + '</span></div>' +
          '<p class="r35-meta">' + (r.deal_label ? esc(r.deal_label) + ' · ' : '') + (ss.length ? done + ' of ' + ss.length + ' signed: ' + ss.map(x => esc(x.name) + (x.status === 'signed' ? ' ✓' : x.status === 'declined' ? ' ✗' : '')).join(', ') : 'Nobody added yet') + '</p></a>';
      }).join('') + '</div>' : card('Nothing here', '', empty(rows.length ? 'Nothing in this list.' : 'No contracts yet. Fill one on the Contracts page and press "Send for e-sign", or upload a PDF here.'))) +
      '<p class="p-hint">Signing by link is generally accepted for purchase and assignment agreements in the US (the federal ESIGN Act and state UETA laws), but not for papers that must be notarized or recorded, like deeds or a land contract memorandum. Have your attorney review the signing wording once before the first real send.</p>';
    body.addEventListener('click', ev => { const b = ev.target.closest('[data-f]'); if (b) { filter = b.dataset.f; list(el, ok); } });
  }

  // ---------- start one ----------
  async function start(el, ok){
    const body = PX.page(el, 'Deals › E-sign', 'New contract to sign', 'Use a contract you filled on the Contracts page, or upload a PDF. You add the people and place the boxes next, before anything is sent.');
    let draft = null; try { draft = JSON.parse(sessionStorage.getItem('es1Draft') || 'null'); } catch (e) {}
    const [info, tp, deals] = await Promise.all([safe(db().rpc('seller_page_info')), draft ? Promise.resolve({ data:[] }) : safe(db().from('esign_templates').select('id,name,roles,doc_pages,used_count,ordered,updated_at').order('updated_at', { ascending:false })), dealRows()]);
    if (!ok()) return;
    const brand = (info.data && info.data.brand) || '';
    const tpls = tp.data || [];
    body.innerHTML = (tpls.length ? card('Start from a template', plural(tpls.length, 'template'), '<div class="es1-tpls">' + tpls.map(t => '<div class="es1-tpl" data-t="' + t.id + '"><div><b>' + esc(t.name) + '</b>' +
        '<p class="r35-meta">' + esc((t.roles || []).join(', ')) + ' · ' + plural(t.doc_pages, 'page') + (t.ordered ? ' · signed in order' : '') + ' · used ' + plural(t.used_count || 0, 'time') + '</p></div>' +
        '<div class="wk-row"><button type="button" class="p-btn" data-use="' + t.id + '">Use</button><button type="button" class="p-btn is-ghost" data-tdel="' + t.id + '">Delete</button></div><div class="es1-tpl-form"></div></div>').join('') + '</div>') : '') +
      card(draft ? 'From Fill a contract' : 'The document', '', '<form class="px-form es1-new" id="esNew" novalidate>' +
      f('Title the signers see', '<input type="text" id="esTitle" maxlength="160" value="' + esc(draft ? draft.title : '') + '" placeholder="Purchase agreement, 12 Oak St">', 'px-wide') +
      f('Deal (only you see this, optional)', '<input type="text" id="esDeal" maxlength="160" value="' + esc(draft ? draft.deal || '' : '') + '" placeholder="Property address or deal name">', 'px-wide') +
      (deals.length ? f('Deal folder for the signed copy (optional)', dealSelect('esFolder', deals, (draft && draft.deal && (deals.filter(d => norm(d.label) === norm(draft.deal)).length === 1 ? deals.find(d => norm(d.label) === norm(draft.deal)).id : '')) || ''), 'px-wide') : '') +
      (draft ? '<p class="tp-note px-wide">The filled text of <b>' + esc(draft.template || 'your contract') + '</b> becomes a PDF. Signature and date boxes go on each signature line by themselves. <button type="button" class="link es1-link" id="esForget">Use a PDF instead</button></p>'
        : f('PDF file (up to 5 MB)', '<input type="file" id="esFile" accept="application/pdf,.pdf">', 'px-wide') + '<p class="tp-note px-wide">Have a Word file? In Word: File, Save As, PDF. Then pick it here.</p>') +
      f('Note to the signers (optional)', '<textarea id="esMsg" rows="2" maxlength="1000" placeholder="Shows above the document and in the email"></textarea>', 'px-wide') +
      '<label class="es1-check px-wide"><input type="checkbox" id="esCopy" checked> Email everyone a link to the signed copy when the last person signs</label>' +
      '<div class="wk-row px-wide"><button class="p-btn" type="submit" id="esGo">Next: who signs</button><a class="p-btn is-ghost" href="#esign">Back</a></div><p class="p-empty px-wide" id="esNewMsg" role="status"></p></form>');
    const forget = $('esForget'); if (forget) forget.addEventListener('click', () => { sessionStorage.removeItem('es1Draft'); start(el, ok); });
    body.addEventListener('click', async ev => {
      const del = ev.target.closest('[data-tdel]');
      if (del) { const t = tpls.find(x => x.id === del.dataset.tdel);
        if (!await window.ask({ title:'Delete the template “' + t.name + '”?', msg:'Contracts already made from it stay as they are.', ok:'Delete', cancel:'Keep it' })) return;
        const r = await safe(db().rpc('esign_template_delete', { p_id:t.id })); if (r.error) { toast(errText(r, 'Couldn’t delete it.')); return; } toast('Template deleted.'); start(el, ok); return; }
      const use = ev.target.closest('[data-use]');
      if (use) { const t = tpls.find(x => x.id === use.dataset.use), box = use.closest('.es1-tpl').querySelector('.es1-tpl-form');
        if (box.innerHTML) { box.innerHTML = ''; return; }
        box.innerHTML = '<form class="px-form" novalidate>' + f('Title the signers see', '<input type="text" data-tt maxlength="160" value="' + esc(t.name) + '">', 'px-wide') +
          f('Deal (only you see this, optional)', '<input type="text" data-td maxlength="160" placeholder="Property address or deal name">', 'px-wide') +
          (t.roles || []).map((r, i) => f(r + ': name', '<input type="text" data-tn="' + i + '" maxlength="120" value="' + esc(/^(buyer|assignor|company)$/i.test(r) && brand ? brand : '') + '">') +
            f(r + ': email (optional)', '<input type="email" data-te="' + i + '" maxlength="160">')).join('') +
          '<div class="wk-row px-wide"><button class="p-btn" type="submit">Make the contract</button></div><p class="p-empty px-wide" role="status"></p></form>';
        const form = box.querySelector('form'), say = m => { form.querySelector('[role=status]').textContent = m; };
        form.querySelector('[data-tn="0"]').focus();
        form.addEventListener('submit', async e2 => {
          e2.preventDefault();
          const people = (t.roles || []).map((r, i) => ({ name:form.querySelector('[data-tn="' + i + '"]').value.trim(), email:form.querySelector('[data-te="' + i + '"]').value.trim() }));
          const miss = people.findIndex(p => !p.name); if (miss >= 0) { say('Add a name for the ' + t.roles[miss] + '.'); return form.querySelector('[data-tn="' + miss + '"]').focus(); }
          const bad = people.find(p => p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)); if (bad) { say('Check the email for ' + bad.name + '.'); return; }
          form.querySelector('button').disabled = true; say('Making it…');
          const r = await safe(db().rpc('esign_from_template', { p_template:t.id, p_title:form.querySelector('[data-tt]').value.trim() || t.name, p_deal_label:form.querySelector('[data-td]').value.trim() || null, p_signers:people, p_message:null }));
          if (r.error) { say(errText(r, 'Couldn’t make it. Try again.')); form.querySelector('button').disabled = false; return; }
          location.hash = '#esign/' + r.data;
        });
      }
    });
    $('esNew').addEventListener('submit', async ev => {
      ev.preventDefault();
      const m = t => PX.say('esNewMsg', t), go = $('esGo');
      const title = $('esTitle').value.trim(); if (!title) { m('Add a title.'); return $('esTitle').focus(); }
      go.disabled = true;
      try {
        let bytes, pages, fields = [], roles = [], name;
        if (draft && hasArabic(draft.text)) throw new Error('This page can’t make a PDF from Arabic text. In Word: File, Save As, PDF. Then press “Use a PDF instead” and pick it.');
        if (draft) {
          m('Making the PDF…');
          const r = await textToPdf(title, String(draft.text).replace(/^STARTING TEMPLATE, NOT LEGAL ADVICE\.[^\n]*\n+/, ''));   // that note is for Amr, not the signer
          bytes = r.bytes; pages = r.pages; fields = r.fields; roles = r.roles; name = fileSafe(title) + '.pdf';
        } else {
          const file = $('esFile').files && $('esFile').files[0];
          if (!file) throw new Error('Pick a PDF file.');
          if (file.size > MAX) throw new Error('That PDF is over 5 MB. Save a smaller copy (fewer pictures) and try again.');
          bytes = new Uint8Array(await file.arrayBuffer());
          if (String.fromCharCode.apply(null, bytes.subarray(0, 5)) !== '%PDF-') throw new Error('That file isn’t a PDF. In Word: File, Save As, PDF.');
          m('Reading the PDF…');
          const L = await pdfjs(); const doc = await L.getDocument({ data:bytes.slice(), isEvalSupported:false }).promise; pages = doc.numPages; name = file.name;
        }
        if (bytes.length > MAX) throw new Error('The PDF came out over 5 MB.');
        m('Saving…');
        const c = await safe(db().rpc('esign_create', { p_title:title, p_deal_label:$('esDeal').value.trim() || null, p_doc_name:String(name).slice(0, 160), p_pdf_b64:b64(bytes), p_pages:pages, p_message:$('esMsg').value.trim() || null, p_email_copy:$('esCopy').checked }));
        if (c.error) throw new Error(errText(c, 'Couldn’t save it. Try again.'));
        const id = c.data;
        const folder = $('esFolder') && $('esFolder').value;
        if (folder) { const l = await fileUnder(id, folder); if (l.error) toast('Saved, but the deal folder wasn’t set. Pick it again on the contract’s page.'); }
        // People from the signature lines (the seller's name from the form), in the order they appear
        const people = (roles.length ? roles : ['Seller']).map(role => ({ role, name:/^seller$/i.test(role) && draft && draft.seller ? draft.seller : (/^(buyer|assignor|company)$/i.test(role) && brand ? brand : ''), email:/^seller$/i.test(role) && draft && draft.email ? draft.email : '' }));
        if (people.every(p => p.name)) {
          const ix = r => people.findIndex(p => p.role === r);
          const s = await safe(db().rpc('esign_setup', { p_id:id, p_signers:people, p_fields:fields.map(x => ({ signer:ix(x.role), kind:x.kind, page:x.page, x:x.x, y:x.y, w:x.w, h:x.h })) }));
          if (s.error) toast(errText(s, 'Saved, but the people couldn’t be added. Add them on the next page.'));
        } else sessionStorage.setItem('es1People:' + id, JSON.stringify({ people, fields }));
        sessionStorage.removeItem('es1Draft');
        location.hash = '#esign/' + id;
      } catch (er) { m(er.message || 'Something went wrong. Try again.'); go.disabled = false; }
    });
  }

  // ---------- one envelope ----------
  async function one(el, ok, id){
    const body = PX.page(el, 'Deals › E-sign', 'Contract', '');
    const [e, s, fl, ev] = await Promise.all([safe(db().from('esign_envelopes').select('*').eq('id', id).maybeSingle()),
      safe(db().from('esign_signers').select('id,sort,name,email,role,token,status,viewed_at,signed_at,declined_at,decline_reason,sig_kind,typed_name,ip,emailed_at,field_values,reminded_at,remind_count').eq('envelope_id', id).order('sort')),
      safe(db().from('esign_fields').select('id,signer_id,kind,page,x,y,w,h,label,required').eq('envelope_id', id)),
      safe(db().from('esign_events').select('at,kind,who,ip,signer_id').eq('envelope_id', id).order('at'))]);
    if (!ok()) return;
    if (e.error) { body.innerHTML = failed(e.error); return; }
    const env = e.data; if (!env) { body.innerHTML = card('Not found', '', empty('This contract was deleted or the link is wrong.') + '<a class="p-btn" href="#esign">Back to E-sign</a>'); return; }
    const hero = el.querySelector('.p-hero h1'); if (hero) hero.textContent = env.title;
    const sub = el.querySelector('.p-hero p'); if (sub) sub.textContent = [env.deal_label, STATUS[env.status][0], env.sent_at ? 'sent ' + day(env.sent_at) : 'created ' + day(env.created_at)].filter(Boolean).join(' · ');
    const [deals, link] = await Promise.all([dealRows(), safe(db().from('l4_signed_files').select('deal_id').eq('envelope_id', id).maybeSingle())]);
    if (!ok()) return;
    const folder = (link.data && link.data.deal_id) || '';
    const folderCard = !deals.length || link.error ? '' : card('Deal folder', '', '<div class="px-form">' + f('The signed copy is filed under', dealSelect('esFolder', deals, folder), 'px-wide') + '</div>' +
      '<p class="tp-note">' + (env.status === 'completed' ? 'The signed copy shows under this deal in ' : 'Once everyone signs, the signed copy shows under this deal in ') + '<a href="#signedfiles' + (folder ? '/' + esc(folder) : '') + '">Signed contracts by deal</a>.</p><p class="p-empty" id="esFolderMsg" role="status"></p>');
    const bindFolder = () => { const sel = $('esFolder'); if (sel) sel.addEventListener('change', async () => {
      const r = await fileUnder(id, sel.value); PX.say('esFolderMsg', r.error ? 'Couldn’t save the deal folder. Try again.' : 'Deal folder saved.');
      const a = sel.closest('.p-card'), l = a && a.querySelector('a[href^="#signedfiles"]'); if (l && !r.error) l.setAttribute('href', '#signedfiles' + (sel.value ? '/' + sel.value : '')); }); };
    if (env.status === 'draft') { editDraft(body, el, ok, env, s.data || [], fl.data || [], folderCard); bindFolder(); return; }
    const signers = s.data || [], events = ev.data || [], names = {}; signers.forEach(x => names[x.id] = x.name);
    const fills = (fl.data || []).filter(x => FILL(x.kind));
    const filled = x => { const v = x.field_values || {}, mine = fills.filter(b => b.signer_id === x.id && v[b.id]);
      return mine.length ? '<p class="r35-meta es1-filled">Filled in: ' + mine.map(b => esc(b.label || (b.kind === 'checkbox' ? 'Checkbox' : 'Text')) + ' “' + esc(b.kind === 'checkbox' ? 'ticked' : v[b.id]) + '”').join(' · ') + '</p>' : ''; };
    const st = STATUS[env.status];
    const actions = [];
    if (env.status === 'completed') actions.push('<button class="p-btn" type="button" id="esDl">Download the signed PDF</button>');
    if (env.status === 'out' && env.finish_error) actions.push('<button class="p-btn" type="button" id="esRetry">Make the signed copy again</button>');
    actions.push('<button class="p-btn is-ghost" type="button" id="esOrig">Download the original</button>');
    if (env.status === 'out' || env.status === 'declined') actions.push('<button class="p-btn is-ghost" type="button" id="esVoid">Cancel it</button>');
    if ((env.status === 'voided' || env.status === 'declined') && !signers.some(x => x.status === 'signed')) actions.push('<button class="p-btn is-ghost" type="button" id="esDel">Delete</button>');
    body.innerHTML =
      '<div class="es1-state">' + pill(st[0], st[1]) + (env.status === 'out' && env.expires_at ? '<span>Links work until ' + esc(day(env.expires_at)) + '</span>' : '') +
        (env.ordered ? '<span>Signed in order</span>' : '') + (env.lang === 'ar' ? '<span>Arabic signing page</span>' : '') + (env.status === 'out' ? '<span>' + esc((REMIND.find(r => r[0] === env.remind_days) || [0, 'Every ' + env.remind_days + ' days'])[1]) + '</span>' : '') +
        (env.status === 'completed' ? '<span>Everyone signed ' + esc(when(env.completed_at)) + '</span>' : '') + (env.status === 'voided' ? '<span>Cancelled ' + esc(when(env.voided_at)) + (env.void_reason ? ': ' + esc(env.void_reason) : '') + '</span>' : '') + '</div>' +
      (env.finish_error && env.status === 'out' ? '<div class="r5-warn" role="alert"><b>Everyone signed, but the signed copy wasn’t made.</b> Press “Make the signed copy again”. It also retries by itself when a signer opens their link.</div>' : '') +
      '<div class="wk-row">' + actions.join('') + '</div><div id="esVoidBox"></div><p class="p-empty" id="esMsg" role="status"></p>' +
      card('People who sign', plural(signers.filter(x => x.status === 'signed').length, 'signed') + ' of ' + signers.length, signers.map(x => {
        const ss = SSTATUS[x.status] || [x.status, 'plain'], open = env.status === 'out' && (x.status === 'waiting' || x.status === 'viewed');
        return '<div class="es1-signer"><div class="es1-who"><b>' + esc(x.name) + '</b> <span>' + esc(x.role) + '</span> ' + pill(ss[0], ss[1]) + '</div>' +
          '<p class="r35-meta">' + [x.email ? esc(x.email) : 'No email: send the link yourself', x.emailed_at ? 'link emailed ' + esc(when(x.emailed_at)) : '', x.remind_count ? plural(x.remind_count, 'reminder') + ' sent' : '', x.viewed_at ? 'opened ' + esc(when(x.viewed_at)) : '',
            x.signed_at ? 'signed ' + esc(when(x.signed_at)) + (x.sig_kind ? ' (' + (x.sig_kind === 'drawn' ? 'drawn' : 'typed') + ')' : '') + (x.ip ? ' from ' + esc(x.ip) : '') : '',
            x.declined_at ? 'declined ' + esc(when(x.declined_at)) + (x.decline_reason ? ': “' + esc(x.decline_reason) + '”' : '') : ''].filter(Boolean).join(' · ') + '</p>' + filled(x) +
          (open ? '<div class="wk-row"><button type="button" class="p-btn is-ghost" data-copy="' + esc(x.token) + '">Copy link</button>' + (x.email ? '<button type="button" class="p-btn is-ghost" data-mail="' + x.id + '">' + (x.emailed_at ? 'Email the link again' : 'Email link') + '</button>' : '') + '</div>' : '') + '</div>';
      }).join('')) +
      folderCard +
      card('What happened', plural(events.length, 'step'), '<ol class="es1-log">' + events.map(x => '<li><time>' + esc(when(x.at)) + '</time> ' + esc(EVENT[x.kind] || x.kind) + (x.signer_id ? ' · ' + esc(names[x.signer_id] || '') : '') + (x.ip ? ' · ' + esc(x.ip) : '') + '</li>').join('') + '</ol>') +
      '<p class="p-hint"><a href="#esign">Back to E-sign</a></p>';
    const msg = t => PX.say('esMsg', t);
    bindFolder();
    body.addEventListener('click', async ev2 => {
      const c = ev2.target.closest('[data-copy]');
      if (c) { try { await navigator.clipboard.writeText(SIGN_URL + c.dataset.copy); toast('Link copied. It’s private to this person.'); } catch (er) { window.prompt('Copy this private link:', SIGN_URL + c.dataset.copy); } return; }
      const mm = ev2.target.closest('[data-mail]');
      if (mm) { const x = signers.find(y => y.id === mm.dataset.mail);
        const yes = await window.ask({ title:'Email the signing link to ' + x.email + '?', msg:'It comes from your Talents email with the title “Please sign: ' + env.title + '” and a button to their private link.', ok:'Email it', cancel:'Not now' });
        if (!yes) return; mm.disabled = true;
        const r = await safe(db().rpc('esign_email', { p_signer:x.id })); if (r.error) { msg(errText(r, 'Couldn’t send it. Try again.')); mm.disabled = false; return; }
        toast('Emailed to ' + x.email + '.'); one(el, ok, id); return; }
      if (ev2.target.id === 'esDl') { const b = ev2.target; b.disabled = true; msg('Getting the signed copy…');
        try { const r = await fetch(window.AmrMedia(db()).base + env.signed_key, { headers:{ Authorization:'Bearer ' + await token() } }); if (!r.ok) throw new Error();
          saveBlob(await r.blob(), fileSafe(env.title) + ' (signed).pdf'); msg(''); } catch (er) { msg('Couldn’t get the signed copy. Sign in with your authenticator code and try again.'); }
        b.disabled = false; return; }
      if (ev2.target.id === 'esOrig') { const d = await safe(db().from('esign_docs').select('pdf').eq('envelope_id', id).maybeSingle());
        if (d.error || !d.data) { msg('Couldn’t get the original. Try again.'); return; } saveBlob(new Blob([fromHex(d.data.pdf)], { type:'application/pdf' }), fileSafe(env.doc_name.replace(/\.pdf$/i, '')) + '.pdf'); return; }
      if (ev2.target.id === 'esRetry') { const b = ev2.target; b.disabled = true; msg('Making the signed copy…');
        try { const r = await fetch(FN, { method:'POST', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + await token() }, body:JSON.stringify({ op:'finish', envelope:id }) }); const j = await r.json();
          if (!j.done) throw new Error(j.error || 'It didn’t work'); toast('Signed copy made.'); one(el, ok, id); } catch (er) { msg('Still couldn’t make it: ' + er.message); b.disabled = false; } return; }
      if (ev2.target.id === 'esVoid') { $('esVoidBox').innerHTML = '<form class="px-form" id="esVoidF" novalidate>' + f('Why (optional, signers see it)', '<input type="text" id="esWhy" maxlength="300">', 'px-wide') +
          '<div class="wk-row px-wide"><button class="p-btn" type="submit">Cancel the contract</button><button class="p-btn is-ghost" type="button" id="esKeep">Keep it</button></div></form>';
        $('esKeep').addEventListener('click', () => { $('esVoidBox').innerHTML = ''; });
        $('esVoidF').addEventListener('submit', async ev3 => { ev3.preventDefault(); const r = await safe(db().rpc('esign_void', { p_id:id, p_reason:$('esWhy').value.trim() || null }));
          if (r.error) { msg(errText(r, 'Couldn’t cancel it. Try again.')); return; } toast('Cancelled. The links no longer work.'); one(el, ok, id); });
        $('esWhy').focus(); return; }
      if (ev2.target.id === 'esDel') { if (!await window.ask({ title:'Delete this contract?', msg:'It and its history are removed. Nobody signed it.', ok:'Delete', cancel:'Keep it' })) return;
        const r = await safe(db().rpc('esign_delete', { p_id:id })); if (r.error) { msg(errText(r, 'Couldn’t delete it.')); return; } location.hash = '#esign'; }
    });
  }

  // ---------- a draft: people and boxes ----------
  async function editDraft(body, el, ok, env, signers, fields, folderCard){
    let people = signers.map(x => ({ id:x.id, name:x.name, email:x.email || '', role:x.role }));
    let boxes = fields.map(x => ({ signer:signers.findIndex(y => y.id === x.signer_id), kind:x.kind, page:x.page, x:x.x, y:x.y, w:x.w, h:x.h, label:x.label || '', required:x.required !== false })).filter(b => b.signer >= 0);
    try { const pre = JSON.parse(sessionStorage.getItem('es1People:' + env.id) || 'null');
      if (pre && !people.length) { people = pre.people; boxes = pre.fields.map(x => ({ signer:people.findIndex(p => p.role === x.role), kind:x.kind, page:x.page, x:x.x, y:x.y, w:x.w, h:x.h })); } } catch (e) {}
    if (!people.length) people = [{ name:'', email:'', role:'Seller' }];
    let who = 0, kind = 'signature', dirty = false, label = '', need = true, ordered = !!env.ordered, remind = env.remind_days == null ? 3 : env.remind_days, lang = env.lang || 'en', docBytes = null;
    body.innerHTML =
      card('1. Who signs', 'in signing order', '<div id="esPeople"></div><div class="wk-row"><button type="button" class="p-btn is-ghost" id="esAdd">Add a person</button></div>' +
        '<p class="tp-note">You sign too if you’re a party: add yourself, and sign from your own link after you send it. Email is optional: without it you copy the link and send it yourself.</p>') +
      card('2. Place the boxes', '', '<p class="tp-note">Pick the person and the kind of box, then tap the page where it goes. Tap a box to remove it. Anyone without a signature box signs on a page added at the end.</p>' +
        '<div class="es1-tools" id="esTools"></div><div id="esPages" class="es1-pages"><p class="p-loading">Loading the pages…</p></div>') +
      card('3. Order and reminders', '', '<label class="es1-check"><input type="checkbox" id="esOrd"' + (ordered ? ' checked' : '') + '> Sign in order: each person can sign only after the one before them, and gets their link by email then (once you email the first person)</label>' +
        '<div class="px-form">' + f('Reminders to people who haven’t signed', '<select id="esRem">' + REMIND.map(([v, l]) => opt(v, l, v === remind)).join('') + '</select>') + '</div>' +
        '<p class="tp-note">Reminders go only to people whose link was emailed, at 3 PM your time, 3 at most.</p>') +
      // env.lang is missing until the database change for Arabic has run; the choice stays hidden until then
      (env.lang === undefined ? '' : card('Signing language', '', '<div class="px-form">' + f('The signing page and emails are in', '<select id="esLang">' + opt('en', 'English', lang === 'en') + opt('ar', 'Arabic (right to left)', lang === 'ar') + '</select>') + '</div>' +
        '<p class="tp-note">This changes the page and the emails, not your document. For an Egyptian contract, upload the Arabic PDF.</p><div class="r5-warn" id="esArNote"' + (lang === 'ar' ? '' : ' hidden') + '>' + AR_NOTE + '</div>')) +
      (folderCard || '') +
      card('4. Send', '', '<p class="tp-note">Sending locks the document and makes a private link for each person. Nobody is emailed until you press Email link for them.</p>' +
        '<div class="wk-row"><button class="p-btn" type="button" id="esSend">Send for signing</button><button class="p-btn is-ghost" type="button" id="esSave">Save draft</button><button class="p-btn is-ghost" type="button" id="esTpl">Save as template</button><button class="p-btn is-ghost" type="button" id="esDelD">Delete draft</button></div>' +
        '<div id="esTplBox"></div><p class="p-empty" id="esMsg" role="status"></p>');
    const msg = t => PX.say('esMsg', t);
    const drawPeople = () => {
      $('esPeople').innerHTML = people.map((p, i) => '<div class="es1-person px-form" data-i="' + i + '">' +
        f('Name', '<input type="text" data-p="name" maxlength="120" value="' + esc(p.name) + '" autocomplete="off">') +
        f('Email (optional)', '<input type="email" data-p="email" maxlength="160" value="' + esc(p.email) + '" autocomplete="off">') +
        f('Signs as', '<select data-p="role">' + [...new Set(ROLES.concat([p.role]))].map(r => opt(r, r, r === p.role)).join('') + '</select>') +
        (people.length > 1 ? '<button type="button" class="p-btn is-ghost es1-rm" data-rm="' + i + '" aria-label="Remove ' + esc(p.name || 'this person') + '">Remove</button>' : '') + '</div>').join('');
      drawTools();
    };
    const drawTools = () => {
      if (who >= people.length) who = 0;
      $('esTools').innerHTML = f('Person', '<select id="esWho">' + people.map((p, i) => opt(i, (p.name || 'Person ' + (i + 1)) + ' (' + p.role + ')', i === who)).join('') + '</select>') +
        '<div class="p-seg" role="group" aria-label="Kind of box">' + KINDS.map(([k, l]) => '<button type="button" class="p-seg-b" data-k="' + k + '" aria-pressed="' + (k === kind) + '">' + l + '</button>').join('') + '</div>' +
        (FILL(kind) ? '<div class="es1-fillopt">' + f('What it asks for (the signer sees this)', '<input type="text" id="esLabel" maxlength="60" value="' + esc(label) + '" placeholder="' + (kind === 'text' ? 'Closing date' : 'I agree to the inspection period') + '">') +
          '<label class="es1-check"><input type="checkbox" id="esNeed"' + (need ? ' checked' : '') + '> They must fill it in</label></div>' : '');
      paintBoxes();
    };
    const paintBoxes = () => {
      document.querySelectorAll('.es1-pg').forEach(pg => {
        pg.querySelectorAll('.es1-box').forEach(b => b.remove());
        const n = +pg.dataset.page;
        boxes.forEach((b, i) => { if (b.page !== n) return;
          const d = document.createElement('button'); d.type = 'button'; d.className = 'es1-box es1-c' + (b.signer % 6); d.dataset.box = i;
          const p = people[b.signer] || {}; d.textContent = (p.name || p.role || '') + ' · ' + (FILL(b.kind) && b.label ? b.label : (KINDS.find(k => k[0] === b.kind) || [0, b.kind])[1]) + (FILL(b.kind) && !b.required ? ' (optional)' : '');
          d.setAttribute('aria-label', 'Remove ' + d.textContent);
          Object.assign(d.style, { left:b.x * 100 + '%', top:b.y * 100 + '%', width:b.w * 100 + '%', height:b.h * 100 + '%' });
          pg.appendChild(d); });
      });
    };
    drawPeople();
    body.addEventListener('input', ev => { if (ev.target.id === 'esLabel') { label = ev.target.value; return; } const k = ev.target.dataset.p; if (!k) return; const i = +ev.target.closest('[data-i]').dataset.i; people[i][k] = ev.target.value; dirty = true; if (k !== 'email') drawTools(); });
    body.addEventListener('change', ev => { if (ev.target.id === 'esNeed') { need = ev.target.checked; return; } if (ev.target.id === 'esOrd') { ordered = ev.target.checked; dirty = true; return; } if (ev.target.id === 'esRem') { remind = +ev.target.value; dirty = true; return; }
      if (ev.target.id === 'esLang') { lang = ev.target.value; dirty = true; $('esArNote').hidden = lang !== 'ar'; return; }
      if (ev.target.id === 'esWho') who = +ev.target.value; else if (ev.target.dataset.p === 'role') { drawTools(); } });
    body.addEventListener('click', async ev => {
      const k = ev.target.closest('[data-k]'); if (k) { kind = k.dataset.k; if (FILL(kind)) need = kind === 'text'; drawTools(); return; }
      const rm = ev.target.closest('[data-rm]'); if (rm) { const i = +rm.dataset.rm; people.splice(i, 1); boxes = boxes.filter(b => b.signer !== i).map(b => Object.assign(b, { signer:b.signer > i ? b.signer - 1 : b.signer })); dirty = true; drawPeople(); return; }
      if (ev.target.id === 'esAdd') { if (people.length >= 6) { msg('Up to 6 people can sign one contract.'); return; } people.push({ name:'', email:'', role:people.some(p => p.role === 'Buyer') ? 'Seller' : 'Buyer' }); who = people.length - 1; dirty = true; drawPeople(); return; }
      const bx = ev.target.closest('.es1-box'); if (bx) { boxes.splice(+bx.dataset.box, 1); dirty = true; paintBoxes(); return; }
      const pg = ev.target.closest('.es1-pg');
      if (pg) { const r = pg.getBoundingClientRect(), pw = +pg.dataset.w, ph = +pg.dataset.h, [bw, bh] = SIZE[kind];
        const w = bw / pw, h = bh / ph, x = Math.min(1 - w, Math.max(0, (ev.clientX - r.left) / r.width - w / 2)), y = Math.min(1 - h, Math.max(0, (ev.clientY - r.top) / r.height - h / 2));
        if (FILL(kind) && !label.trim()) { msg('Say what the box asks for first, above the pages.'); const l = $('esLabel'); if (l) l.focus(); return; }
        boxes.push(Object.assign({ signer:who, kind, page:+pg.dataset.page, x, y, w, h }, FILL(kind) ? { label:label.trim(), required:need } : {})); dirty = true; msg(''); paintBoxes(); return; }
      if (ev.target.id === 'esTpl') {
        $('esTplBox').innerHTML = '<form class="px-form" id="esTplF" novalidate>' + f('Template name', '<input type="text" id="esTplName" maxlength="160" value="' + esc(env.title) + '">', 'px-wide') +
          '<p class="tp-note px-wide">Saves this document with its roles (' + esc(people.map(p => p.role).join(', ')) + '), boxes, order and note. Names and emails aren’t kept: you add them each time you use it.</p>' +
          '<div class="wk-row px-wide"><button class="p-btn" type="submit">Save template</button><button class="p-btn is-ghost" type="button" id="esTplNo">Not now</button></div></form>';
        $('esTplName').focus();
        $('esTplNo').addEventListener('click', () => { $('esTplBox').innerHTML = ''; });
        $('esTplF').addEventListener('submit', async e2 => {
          e2.preventDefault(); const name = $('esTplName').value.trim(); if (!name) return $('esTplName').focus();
          if (!docBytes) { msg('The document is still loading. Try again in a moment.'); return; }
          const r = await safe(db().rpc('esign_template_save', { p_id:null, p_name:name, p_doc_name:env.doc_name, p_pdf_b64:b64(docBytes), p_pages:env.doc_pages, p_roles:people.map(p => p.role),
            p_fields:boxes.map(b => ({ role:b.signer, kind:b.kind, page:b.page, x:b.x, y:b.y, w:b.w, h:b.h, label:b.label || null, required:b.required !== false })), p_ordered:ordered, p_message:env.message || null }));
          if (r.error) { msg(errText(r, 'Couldn’t save the template. Try again.')); return; }
          $('esTplBox').innerHTML = ''; toast('Template saved. Find it under New contract to sign.');
        });
        return; }
      if (ev.target.id === 'esSave') { if (await save()) { msg('Saved.'); } return; }
      if (ev.target.id === 'esDelD') { if (!await window.ask({ title:'Delete this draft?', msg:'Nothing was sent.', ok:'Delete', cancel:'Keep it' })) return;
        const r = await safe(db().rpc('esign_delete', { p_id:env.id })); if (r.error) { msg(errText(r, 'Couldn’t delete it.')); return; } location.hash = '#esign'; return; }
      if (ev.target.id === 'esSend') {
        if (!await save()) return;
        const noSig = people.filter((p, i) => !boxes.some(b => b.signer === i && b.kind === 'signature')).map(p => p.name);
        const yes = await window.ask({ title:'Send for signing?', msg:'This locks the document and makes ' + plural(people.length, 'private link') + '. Nobody is emailed until you press Email link.' + (noSig.length ? ' ' + noSig.join(', ') + ' will sign on a page added at the end, since no signature box is placed for them.' : ''), ok:'Send', cancel:'Not yet' });
        if (!yes) return;
        const r = await safe(db().rpc('esign_send', { p_id:env.id, p_days:30 }));
        if (r.error) { msg(errText(r, 'Couldn’t send it. Try again.')); return; }
        toast('Sent. Copy or email each person’s link.'); one(el, ok, env.id);
      }
    });
    async function save(){
      const bad = people.findIndex(p => !p.name.trim()); if (bad >= 0) { msg('Add a name for person ' + (bad + 1) + '.'); return false; }
      const badMail = people.find(p => p.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email.trim())); if (badMail) { msg('Check the email for ' + badMail.name + '.'); return false; }
      const r = await safe(db().rpc('esign_setup', { p_id:env.id, p_signers:people.map(p => ({ id:p.id || null, name:p.name.trim(), email:p.email.trim(), role:p.role })), p_fields:boxes }));
      if (r.error) { msg(errText(r, 'Couldn’t save. Try again.')); return false; }
      if (ordered !== !!env.ordered || remind !== env.remind_days) {
        const u = await safe(db().rpc('esign_update', { p_id:env.id, p_title:env.title, p_deal_label:env.deal_label, p_message:env.message, p_email_copy:env.email_copy, p_ordered:ordered, p_remind_days:remind }));
        if (u.error) { msg(errText(u, 'Couldn’t save the order and reminders. Try again.')); return false; }
        env.ordered = ordered; env.remind_days = remind;
      }
      if (env.lang !== undefined && lang !== env.lang) {
        const u = await safe(db().rpc('esign_set_lang', { p_id:env.id, p_lang:lang }));
        if (u.error) { msg(errText(u, 'Couldn’t save the signing language. Try again.')); return false; }
        env.lang = lang;
      }
      (r.data || []).forEach((sid, i) => { if (people[i]) people[i].id = sid; });
      sessionStorage.removeItem('es1People:' + env.id); dirty = false; return true;
    }
    window.addEventListener('beforeunload', ev => { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } }, { once:true });
    // Pages
    try {
      const d = await safe(db().from('esign_docs').select('pdf').eq('envelope_id', env.id).maybeSingle());
      if (d.error || !d.data) throw new Error('Couldn’t load the document.');
      docBytes = fromHex(d.data.pdf);
      const L = await pdfjs(), doc = await L.getDocument({ data:docBytes.slice(), isEvalSupported:false }).promise;
      if (!ok()) return;
      const holder = $('esPages'); holder.innerHTML = '';
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n), base = page.getViewport({ scale:1 }), vp = page.getViewport({ scale:1.6 });
        const pg = document.createElement('div'); pg.className = 'es1-pg'; pg.dataset.page = n; pg.dataset.w = base.width; pg.dataset.h = base.height;
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.setAttribute('aria-label', 'Page ' + n);
        pg.appendChild(c); holder.appendChild(pg);
        await page.render({ canvasContext:c.getContext('2d'), viewport:vp }).promise;
        if (!ok()) return;
      }
      paintBoxes();
    } catch (er) { $('esPages').innerHTML = empty(er.message || 'Couldn’t show the pages.'); }
  }

  V.esign = { title:'E-sign', sec:'owner', async open(el, ok){
    const sub = location.hash.split('/')[1] || '';
    if (sub === 'new') return start(el, ok);
    if (/^[0-9a-f-]{36}$/.test(sub)) return one(el, ok, sub);
    return list(el, ok);
  }};

  // Contracts › Fill a contract hands its filled text here
  window.ES1 = { fromFill(d){ try { sessionStorage.setItem('es1Draft', JSON.stringify(d)); } catch (e) {} location.hash = '#esign/new'; } };
})();
