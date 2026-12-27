// Email deliverability report (Dec 27 2026, checklist item "Email deliverability report"). Owner only, at #emailreport.
// Resend calls the resend-webhook function for each email it sends; the function saves the event in email_events
// (only Amr can read it). This page counts the last 30 days and lists bounces and spam marks so a bad address can be dropped.
(function(){
  'use strict';
  const PX = window.PX; if (!PX) return;
  const { esc, isOwner, card, empty, table, tr, page, pill } = PX;
  const V = window.PortalViews = window.PortalViews || {};
  const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 + '%' : '–';
  const when = d => { try { return new Date(d).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }); } catch (e) { return ''; } };
  V.emailreport = { title:'Email deliverability', sec:'owner', async open(el, ok){
    const body = page(el, 'Site', 'Email deliverability', 'How the emails you send through Resend land: delivered, opened, bounced and marked as spam, over the last 30 days.');
    if (!isOwner()) { body.innerHTML = card('Email deliverability', '', empty('This page is Amr’s.')); return; }
    body.innerHTML = '<p class="p-loading">Loading…</p>';
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const r = await PX.safe(PX.T().db.from('email_events').select('resend_id,kind,to_email,subject,at,detail').gte('at', since).order('at', { ascending:false }).limit(5000));
    if (ok && !ok()) return;
    if (!r || r.error) { body.innerHTML = card('Email deliverability', '', empty('The report could not be read. Try again.')); return; }
    const rows = r.data || [];
    if (!rows.length) {
      body.innerHTML = card('Not connected yet', '', '<p>No email events have arrived yet. To connect Resend:</p><ol>' +
        '<li>In Resend, open Webhooks and add an endpoint: <code>https://vepqjjophogryvbkfgcu.supabase.co/functions/v1/resend-webhook</code></li>' +
        '<li>Tick the email events (sent, delivered, delayed, opened, clicked, bounced, complained, failed) and save.</li>' +
        '<li>Copy its signing secret (it starts with whsec_) and add it in Supabase under Edge Functions, Secrets, as RESEND_WEBHOOK_SECRET.</li>' +
        '<li>Send yourself one email from the portal. It shows here within a minute.</li></ol>');
      return;
    }
    const sent = new Set(), c = { delivered:new Set(), opened:new Set(), clicked:new Set(), bounced:new Set(), spam:new Set(), delayed:new Set(), failed:new Set() };
    rows.forEach(x => { const id = x.resend_id || (x.to_email + x.at); if (x.kind === 'sent') sent.add(id); if (c[x.kind]) c[x.kind].add(id); });
    const base = Math.max(sent.size, c.delivered.size + c.bounced.size + c.failed.size);
    const stat = (label, n, of, bad) => '<div class="p-stat"><b>' + n.toLocaleString('en-US') + '</b><span>' + esc(label) + (of != null ? ' · ' + pct(n, of) : '') + '</span>' + (bad ? ' ' + pill(bad[0], bad[1]) : '') + '</div>';
    const br = base ? c.bounced.size / base : 0, sr = base ? c.spam.size / base : 0;
    const head = '<div class="p-stats">' + stat('Sent', base) + stat('Delivered', c.delivered.size, base) + stat('Opened', c.opened.size, c.delivered.size) + stat('Clicked', c.clicked.size, c.delivered.size) +
      stat('Bounced', c.bounced.size, base, br > 0.04 ? ['High', 'bad'] : br > 0.02 ? ['Watch', 'warn'] : null) + stat('Marked as spam', c.spam.size, base, sr > 0.003 ? ['High', 'bad'] : sr > 0.001 ? ['Watch', 'warn'] : null) + '</div>' +
      '<p class="p-hint">Mail providers start to filter you when bounces pass about 4% or spam marks pass about 0.3%. Opens are a rough guide only, because some mail apps open every email by themselves.</p>';
    const badRows = rows.filter(x => x.kind === 'bounced' || x.kind === 'spam' || x.kind === 'failed').slice(0, 100);
    const bad = badRows.length ? table(['When', 'To', 'Subject', 'What happened', 'Bounce type'], badRows.map(x => tr([when(x.at), x.to_email || '', x.subject || '', x.kind === 'spam' ? 'Marked as spam' : x.kind === 'failed' ? 'Failed' : 'Bounced', (x.detail && x.detail.bounce && x.detail.bounce.type) || ''].map(v => esc(v)))))
      : '<p>' + pill('No bounces or spam marks', 'ok') + '</p>';
    body.innerHTML = card('Last 30 days', rows.length.toLocaleString('en-US') + ' events', head) + card('Bounces and spam marks', 'Drop these addresses from your lists', '<div style="overflow-wrap:anywhere">' + bad + '</div>');
  } };
})();
