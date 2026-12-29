// Round 26 (S6, D1): the "we buy" page at /sell/. Anyone can fill it in. It can only call seller_page_info() (is the
// page open, and under which business name) and seller_lead_submit(), which checks the fields, stops spam
// (private.form_guard), checks the do-not-call list, records the consent and saves one row in the new seller leads
// inbox. Amr or a rep adds the lead to the Deal CRM board from the CRM Inbox; that encrypts it and deletes the plain row.
// Leads nobody adds are deleted after 30 days. SQL: portal-backups docs/sql/2026-11-19-round26-sellers.sql.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const startedAt = new Date().toISOString();
  const cfg = window.TRACKER_CONFIG || {};
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  // /sell/es/ is the same form in Spanish
  const ES = document.documentElement.lang === 'es';
  const tr = (en, es) => ES ? es : en;
  const say = t => { $('sMsg').textContent = t; $('sMsg').hidden = !t; };
  const fail = (id, text) => { say(text); $(id).focus(); };
  const prettyPhone = d => d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : d;

  async function start(){
    let info = { open:false };
    if (db) { const r = await db.rpc('seller_page_info'); if (!r.error && r.data) info = r.data; }
    if (!info.open) { $('sClosed').hidden = false; return; }
    $('sBrand').textContent = info.brand;
    const city = document.body.dataset.city;
    document.title = (city ? 'Sell your ' + city + ' house for cash · ' : tr('Sell your property for cash · ', 'Venda su propiedad al contado · ')) + info.brand;
    document.querySelectorAll('.sB').forEach(e => { e.textContent = info.brand; });
    if (info.phone) { const a = document.createElement('a'); a.href = 'tel:+1' + info.phone; a.textContent = prettyPhone(info.phone); $('sFoot').append(tr(' Rather talk now? Call ', ' ¿Prefiere hablar ahora? Llame al '), a, '.'); }
    $('sOpen').hidden = false;
    if ($('sFaq')) $('sFaq').hidden = false;
    // Checklist round 6 (Dec 22 2026): numbers carried over from the free investor offer tool fill the form (they still press Send)
    const qp = new URLSearchParams(location.search), cond = qp.get('cond'), arv = +qp.get('arv'), rep = +qp.get('rep');
    if (cond && [...$('sCond').options].some(o => o.value === cond)) $('sCond').value = cond;
    if (arv > 0 && !$('sWhy').value) $('sWhy').value = ('From the investor offer tool: value fully fixed up about $' + Math.round(arv).toLocaleString('en-US') + (rep >= 0 ? ', repairs about $' + Math.round(rep).toLocaleString('en-US') : '') + '.').slice(0, 300);
  }

  // a link like /sell/?c=postcards-jan records which campaign brought the seller
  const campaignNote = () => { const c = (new URLSearchParams(location.search).get('c') || '').toLowerCase().replace(/[^a-z0-9-]+/g, '').slice(0, 30); return c ? 'Campaign: ' + c + '. ' : ''; };

  $('sForm').addEventListener('submit', async e => {
    e.preventDefault();
    say('');
    const digits = $('sPhone').value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
    const email = $('sEmail').value.trim();
    const kind = (document.querySelector('input[name=kind]:checked') || {}).value || null;
    if ($('sName').value.trim().length < 2) return fail('sName', tr('Please add your name.', 'Escriba su nombre.'));
    if (digits.length !== 10) return fail('sPhone', tr('Please add a 10-digit US phone number.', 'Escriba un número de teléfono de EE. UU. de 10 dígitos.'));
    if (email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return fail('sEmail', tr('Please check your email.', 'Revise su correo electrónico.'));
    if ($('sAddr').value.trim().length < 4) return fail('sAddr', tr('Please add the property address or parcel number.', 'Escriba la dirección o el número de parcela.'));
    if (!$('sConsent').checked) return fail('sConsent', tr('Please tick the first box so we can contact you about the property.', 'Marque la primera casilla para que podamos contactarle sobre la propiedad.'));
    if (!db) return say(tr('The form couldn’t load. Please refresh the page and try again.', 'El formulario no cargó. Actualice la página e intente de nuevo.'));

    $('sGo').disabled = true; $('sGo').textContent = tr('Sending…', 'Enviando…');
    const { error } = await db.rpc('seller_lead_submit', {
      p_name: $('sName').value, p_phone: digits, p_email: email, p_address: $('sAddr').value, p_city_state: $('sCity').value,
      p_kind: kind, p_timeline: $('sWhen').value || null, p_condition: $('sCond').value || null, p_asking: $('sAsk').value,
      p_why: campaignNote() + (ES ? 'Spanish page. ' : '') + $('sWhy').value, p_consent: $('sConsent').checked, p_texts_ok: $('sTexts').checked, p_started_at: startedAt,
      p_website: $('sWebsite').value, p_ua: navigator.userAgent
    });
    $('sGo').disabled = false; $('sGo').textContent = tr('Send my details', 'Enviar mis datos');
    if (error) return say(error.code === '22023' && !ES ? error.message : tr('Something went wrong sending this. Please try again in a minute.', 'No se pudo enviar. Intente de nuevo en un minuto.'));
    if (window.pvSignup) window.pvSignup('seller');
    $('sForm').hidden = true; $('sDone').hidden = false; $('sDone').focus();
  });

  start();
})();
