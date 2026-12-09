// Round 44 (D22): the partner page. Reads only the plain copy the deal's owner shared (deal_partner_get).
// #t=TOKEN. Nothing here can change the deal.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const cfg = window.TRACKER_CONFIG || {};
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  const token = (new URLSearchParams(location.hash.slice(1)).get('t') || '').replace(/[^A-Za-z0-9_-]/g, '');
  const money = n => n > 0 ? '$' + Math.round(n).toLocaleString('en-US') : '';
  const day = s => { try { return new Date(String(s).slice(0, 10) + 'T12:00').toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' }); } catch (e) { return ''; } };
  const when = s => { try { return new Date(s).toLocaleString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' }); } catch (e) { return ''; } };
  const gone = () => { $('pLoad').hidden = true; $('pGone').hidden = false; };
  const tile = (label, value) => { const d = document.createElement('div'); const s = document.createElement('span'); s.textContent = label; const b = document.createElement('b'); b.textContent = value; d.append(s, b); return d; };

  async function start(){
    if (!db || token.length < 16) return gone();
    const r = await db.rpc('deal_partner_get', { p_token:token });
    if (r.error || !r.data || !r.data.ok || !r.data.snap) return gone();
    const s = r.data.snap;
    document.title = (s.name || 'Deal') + ' · update';
    $('pTitle').textContent = s.name || 'Deal';
    $('pPlace').textContent = [s.place, s.kind === 'land' ? 'Land' : 'House'].filter(Boolean).join(' · ');
    $('pStage').textContent = s.stage || '';
    const nums = [['Contract price', money(s.contract)], ['Buyer’s price', money(s.buyerPrice)], ['Assignment fee', money(s.fee)], ['Your split', s.pct ? s.pct + '%' : ''], ['Your share', money(s.share)]].filter(x => x[1]);
    if (nums.length) nums.forEach(([l, v]) => $('pNumG').append(tile(l, v))); else $('pNums').hidden = true;
    const dates = [['Contract signed', s.signed], ['Inspection ends', s.inspection], ['Closing', s.closing]].filter(x => x[1]);
    if (dates.length) dates.forEach(([l, v]) => $('pDateG').append(tile(l, day(v)))); else $('pDates').hidden = true;
    (s.steps || []).forEach(st => { const li = document.createElement('li'); if (st.done) li.className = 'done'; const i = document.createElement('i'); const t = document.createElement('span'); t.textContent = st.t + (st.done ? ' (done)' : ''); li.append(i, t); $('pSteps').append(li); });
    $('pTitleCo').textContent = [s.title ? 'Title: ' + s.title : '', s.buyerSet ? 'Buyer assigned' : 'No buyer assigned yet'].filter(Boolean).join(' · ');
    if (s.note) { $('pNote').textContent = s.note; $('pNoteC').hidden = false; }
    $('pAt').textContent = 'Last updated ' + when(s.at || r.data.updated) + '. This page is read-only.';
    $('pLoad').hidden = true; $('pDeal').hidden = false;
  }
  start();
  window.addEventListener('hashchange', () => location.reload());
})();
