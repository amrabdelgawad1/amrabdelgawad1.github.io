// Calculators inside the portal (Nov 2026): /land-calculator/ and /house-calculator/ get the portal's top bar
// (logo, Back, Apps, notifications, account) while the calculator itself stays exactly as it is.
// How: the page draws the bar, then shows itself again in a same-site frame below it. Inside that frame the page runs
// deal-gate.js as before, which downloads the private calculator file and writes it in, unchanged. The calculator's
// own guard still passes there (this site, its own path, window.DealGate), and the bar's styles can't reach into it.
//   CalcFrame({ file:'land-calculator-v2.html', page:'calc', name:'Land calculator' })
// No session, or no connection: it skips the bar and opens the calculator page on its own, as before.
window.CalcFrame = async function (o) {
  'use strict';
  // Round 23 (I1): the Deal CRM opens this way too (/app/deals/). Once the tool is written into the frame:
  // links to other pages leave the frame (so the portal never opens inside it), and errors go to Logs › Errors.
  function inside(){
    const here = location.pathname;
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target || a.hasAttribute('download')) return;
      let u; try { u = new URL(a.getAttribute('href'), location.href); } catch (er) { return; }
      if (u.origin === location.origin && u.pathname === here) return;   // same tool: stays in the frame
      if (/^(blob|data|javascript|mailto|tel|sms):/i.test(u.protocol)) return;
      a.target = '_top';
    }, true);
    const g = window.DealGate; if (!g || !g.db || !g.db.rpc) return;
    const seen = new Set();
    const send = (m, src, line, stack) => {
      m = String(m || '').slice(0, 500);
      if (!m || m === 'Script error.' || /ResizeObserver loop/.test(m) || seen.has(m) || seen.size >= 5) return;
      seen.add(m);
      g.db.rpc('log_app_error', { p_page: here, p_message: m, p_source: String(src || '').replace(location.origin, ''), p_line: Number(line) || null,
        p_stack: String(stack || '').slice(0, 2000), p_ua: navigator.userAgent.slice(0, 300) }).then(() => {}, () => {});
    };
    window.addEventListener('error', e => { if (e && e.message) send(e.message, e.filename, e.lineno, e.error && e.error.stack); });
    window.addEventListener('unhandledrejection', e => { const r = e && e.reason; send(r && r.message ? r.message : String(r), '', null, r && r.stack); });
    if (/calculator/.test(o.file)) explain();
    if (o.file === 'crm.html') crmAsk();
  }
  // Checklist 560 (Dec 24 2026): Atlas for the deal that is open in the Deal CRM. The CRM is unlocked only in this browser,
  // so the deal's details are read here from the open deal and nowhere else. "Ask Atlas about this deal" opens Atlas in a new
  // tab with the deal in the ask box (the CRM stays open and unlocked); nothing goes to Atlas until he presses Send. Owner only.
  function crmAsk(){
    const dr = document.getElementById('drawer'); if (!dr) return;
    let owner = false; try { const me = window.top.document.getElementById('me'); owner = !!(me && me.classList.contains('owner')); } catch (e) {}
    if (!owner) return;
    const txt = el => String(el && el.textContent || '').replace(/\s+/g, ' ').trim();
    const deal = () => {
      const out = [], name = txt(dr.querySelector('h2'));
      dr.querySelectorAll('input, select, textarea').forEach(f => {
        if (f.type === 'hidden' || f.type === 'password' || f.type === 'file' || f.type === 'button' || f.type === 'submit') return;
        let v = f.tagName === 'SELECT' ? txt(f.options[f.selectedIndex]) : f.type === 'checkbox' ? (f.checked ? 'yes' : '') : String(f.value || '').trim();
        if (!v) return;
        const lab = (f.id && dr.querySelector('label[for="' + f.id + '"]')) || f.closest('label');
        const k = txt(lab).replace(v, '').trim() || f.getAttribute('aria-label') || f.name || f.placeholder || '';
        out.push((k ? k.slice(0, 40) + ': ' : '') + v.replace(/\s+/g, ' ').slice(0, 300));
      });
      return { name, lines:out.slice(0, 30) };
    };
    const add = () => {
      if (dr.hidden || dr.querySelector('#cfAtlas') || !dr.querySelector('h2')) return;
      const b = document.createElement('button'); b.type = 'button'; b.id = 'cfAtlas'; b.className = 'btn ghost sm'; b.style.cssText = 'margin:10px 0 4px';
      b.textContent = 'Ask Atlas about this deal';
      b.addEventListener('click', () => {
        const d = deal();
        const text = ('About this deal from my Deal CRM' + (d.name ? ' (' + d.name + ')' : '') + ': what stands out, what is missing, and the next step I should take?\n' + d.lines.join('\n')).slice(0, 1800);
        try { window.top.sessionStorage.setItem('atlas-ask', text); } catch (e) {}
        const w = window.top.open('/app/#assistant', '_blank');
        if (!w) try { window.top.location.href = '/app/#assistant'; } catch (e) {}
      });
      dr.querySelector('h2').insertAdjacentElement('afterend', b);
    };
    new MutationObserver(add).observe(dr, { childList:true, attributes:true, attributeFilter:['hidden'] });
  }
  // Checklist 561 (Dec 23 2026): an Explain button beside the calculator's verdict. It says in plain words why the deal
  // passed or failed, from the numbers the calculator is showing right now (nothing is saved or sent). On the owner's
  // portal, "Ask Atlas about this deal" puts the same summary in Atlas's ask box; he presses Send himself.
  function explain(){
    const box = document.getElementById('verdictBox'); if (!box || document.getElementById('cfExplain')) return;
    const seen = el => !!(el && (el.offsetParent || el.getClientRects().length));
    const txt = el => String(el && el.textContent || '').replace(/\s+/g, ' ').trim();
    const wrap = document.createElement('div'); wrap.id = 'cfExplain'; wrap.style.cssText = 'margin:0 24px 16px;font-size:14px';
    wrap.innerHTML = '<button type="button" class="btn ghost sm" data-cfx="go">Explain this verdict</button> <span data-cfx="atlas" hidden><button type="button" class="btn ghost sm" data-cfx="ask">Ask Atlas about this deal</button></span><div data-cfx="out" hidden style="margin-top:10px;line-height:1.5"></div>';
    box.insertAdjacentElement('afterend', wrap);
    let owner = false; try { const me = window.top.document.getElementById('me'); owner = !!(me && me.classList.contains('owner')); } catch (e) {}
    if (owner) wrap.querySelector('[data-cfx="atlas"]').hidden = false;
    const summary = () => {
      const stamp = txt(document.getElementById('stamp')), why = txt(document.getElementById('verdict')).replace(/^[\u2713\u2715]\s*/, '');
      const ask = document.getElementById('ask'), askV = ask && ask.value ? Number(ask.value) : 0;
      const rows = [...document.querySelectorAll('.row')].filter(seen).map(r => { const k = txt(r.querySelector('span')), v = txt(r.querySelector('b')); return k && v && v !== '-' ? k + ': ' + v : ''; }).filter(Boolean).slice(0, 14);
      return { stamp, why, askV, rows };
    };
    const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
    wrap.addEventListener('click', e => {
      const b = e.target.closest('[data-cfx]'); if (!b) return;
      const s = summary();
      if (b.dataset.cfx === 'go') {
        const out = wrap.querySelector('[data-cfx="out"]'); out.hidden = false;
        if (!s.stamp) { out.textContent = 'Fill in the deal first, and the calculator will give a verdict to explain.'; return; }
        const st = s.stamp.toLowerCase();
        const lead = st === 'offer' ? 'This deal passes your targets, so the calculator says make the offer.' : st === 'negotiate' ? 'This deal only works if you get the price down.' : st === 'hold' ? 'The calculator needs more before it can judge this deal.' : 'This deal misses your targets, so the calculator says pass.';
        out.innerHTML = '<b>' + esc(lead) + '</b> ' + esc(s.why) + (s.askV ? ' The seller is asking $' + esc(s.askV.toLocaleString('en-US')) + '.' : '') +
          (s.rows.length ? '<br><span style="opacity:.8">The numbers behind it:</span><ul style="margin:6px 0 0 18px;padding:0">' + s.rows.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul>' : '');
      } else if (b.dataset.cfx === 'ask') {
        const text = 'Explain this ' + (/house/.test(o.file) ? 'house' : 'land') + ' deal from my calculator in plain words, and tell me what would change the verdict. Verdict: ' + (s.stamp || 'none yet') + '. ' + s.why + (s.askV ? ' Seller asking $' + s.askV + '.' : '') + (s.rows.length ? ' Numbers: ' + s.rows.join('; ') + '.' : '');
        try { window.top.sessionStorage.setItem('atlas-ask', text.slice(0, 1800)); window.top.location.href = '/app/#assistant'; } catch (er) {}
      }
    });
  }
  const inFrame = (() => { try { return window.self !== window.top && window.top.location.origin === location.origin; } catch (e) { return false; } })();
  if (inFrame) {
    // The portal's frame: "Open my app" and other way-out links leave the frame instead of nesting the portal inside it
    document.querySelectorAll('#dgActs a').forEach(a => { a.target = '_top'; });
    await window.DealGateStart({ file: o.file });
    inside();
    return;
  }
  const cfg = window.TRACKER_CONFIG || {};
  const alone = () => window.DealGateStart({ file: o.file });
  if (!window.supabase || !window.PortalShell || !/^https:\/\//.test(cfg.supabaseUrl || '')) return alone();
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
  let session = null;
  try { session = (await db.auth.getSession()).data.session; } catch (e) {}
  if (!session) return alone();   // the gate says to sign in first

  document.documentElement.classList.add('cf-on');
  const header = document.createElement('header'); header.className = 'p-top cf-top';
  const frame = document.createElement('iframe');
  frame.className = 'cf-frame'; frame.title = o.name; frame.src = location.pathname + location.search + location.hash;
  document.body.replaceChildren(header, frame);
  window.PortalShell.start({ db, header, page: o.page, name: o.name });
  // A tap inside the calculator never reaches this page, so close an open Apps menu or panel when the frame takes focus
  window.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement === frame) document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, 0); });
  // The page title follows the calculator once it has loaded
  frame.addEventListener('load', () => { try { if (frame.contentDocument && frame.contentDocument.title) document.title = frame.contentDocument.title; } catch (e) {} });
};
