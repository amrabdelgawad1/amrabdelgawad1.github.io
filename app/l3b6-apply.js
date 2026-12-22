// Lane 3 batch 6, the public Join page only (/join/): openings per role and a page per role (?role=link-name), the job
// source from ?src=, and on the applicant's own page (#s=token) the typing and skill tests, group interview and offer.
// #r=token is the reference form for a past employer. No sign-in anywhere: each long link opens one thing.
(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const box = $('jStatus'); if (!box) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const cfg = window.TRACKER_CONFIG || {};
  const db = window.supabase && cfg.supabaseUrl ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth:{ persistSession:false } }) : null;
  if (!db) return;
  const qs = new URLSearchParams(location.search);
  const tokenOf = k => { const m = (location.hash || '').match(new RegExp('^#' + k + '=([0-9a-f-]{36})$', 'i')); return m ? m[1].toLowerCase() : null; };
  const why = e => e && e.code === 'P0001' ? e.message : 'Something went wrong. Check your connection and try again.';
  const when = at => new Intl.DateTimeFormat('en-US', { timeZone:'Africa/Cairo', weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }).format(new Date(at)) + ' Cairo time';

  // ---------- source ----------
  const src = (qs.get('src') || '').slice(0, 40);
  if (src) { try { sessionStorage.setItem('l3b6-src', src); } catch (e) {} }
  const next = $('jNext');
  if (next) new MutationObserver(async () => {
    let s = ''; try { s = sessionStorage.getItem('l3b6-src') || ''; } catch (e) {}
    const m = ($('jNextGo').getAttribute('href') || '').match(/^#s=([0-9a-f-]{36})$/i);
    if (!next.hidden && s && m) { try { sessionStorage.removeItem('l3b6-src'); } catch (e) {} await db.rpc('hire_source_set', { p_token:m[1], p_source:s }); }
  }).observe(next, { attributes:true, attributeFilter:['hidden'] });

  // ---------- openings and a page per role ----------
  const jobs = $('jJobs');
  (async () => {
    const r = await db.from('job_posts').select('slug,title,openings').eq('open', true);
    if (r.error || !jobs) return;
    const list = r.data || [], role = qs.get('role');
    const paint = () => {
      list.forEach(p => {
        const a = $('job-' + p.slug); if (!a || a.querySelector('.l3b6-open')) return;
        const meta = a.querySelector('.job-meta'); if (!meta) return;
        const s = document.createElement('p'); s.className = 'job-meta'; s.classList.add('l3b6-open');
        s.innerHTML = '<b>' + (+p.openings || 0) + (+p.openings === 1 ? ' opening' : ' openings') + '</b> · <a href="?role=' + encodeURIComponent(p.slug) + '">Page for this role</a>';
        meta.after(s);
      });
      if (role && list.some(p => p.slug === role)) {
        jobs.querySelectorAll('article.job').forEach(a => { a.hidden = a.id !== 'job-' + role; });
        const h = list.find(p => p.slug === role); document.title = h.title + ' · Join the Team';
        const sel = $('jPost'); const b = jobs.querySelector('#job-' + CSS.escape(role) + ' [data-apply]');
        if (sel && b && !sel.dataset.l3b6) { sel.dataset.l3b6 = '1'; sel.value = b.dataset.apply; sel.dispatchEvent(new Event('change')); }
        if (!jobs.querySelector('.l3b6-all')) { const p = document.createElement('p'); p.className = 'fine'; p.classList.add('l3b6-all'); p.innerHTML = '<a href="/join/">See all open roles</a>'; jobs.appendChild(p); }
      }
    };
    new MutationObserver(paint).observe(jobs, { childList:true }); paint();
  })();

  // ---------- the applicant's page ----------
  let data = null, token = null, running = null;
  const extra = document.createElement('div'); extra.id = 'l3b6';
  const card = (title, html) => '<section class="st-card"><h2 class="sub">' + esc(title) + '</h2>' + html + '</section>';
  function place(){ if (token && box.querySelector('h1') && data && extra.parentNode !== box) box.appendChild(extra); }
  new MutationObserver(place).observe(box, { childList:true });
  function draw(){
    const d = data; if (!d) return;
    const offer = d.offer, signed = d.signed;
    extra.innerHTML =
      (signed ? card('Your offer', '<p>Accepted by <b>' + esc(signed.name) + '</b> on ' + esc(when(signed.at)) + '.</p><p class="fine">Rate: ' + esc(signed.offer.rate) + '. Start date: ' + esc(signed.offer.start_date) + '.</p>')
        : offer ? card('Your offer', '<p>Rate: <b>' + esc(offer.rate) + '</b>' + (offer.pay_type ? ' (' + esc(offer.pay_type) + ')' : '') + '<br>Start date: <b>' + esc(offer.start_date) + '</b></p>' +
          '<form id="l3b6Sign" novalidate><label>Type your full name to accept<input type="text" id="l3b6Name" maxlength="120" autocomplete="name"></label><p><label class="check"><input type="checkbox" id="l3b6Ok"> <span>I have read the offer and I accept it.</span></label></p><p><button class="btn" type="submit">Accept the offer</button></p><p class="msg err" data-msg role="alert"></p></form>') : '') +
      (d.groups.length ? card('Group interview', d.groups.map(g => '<p><b>' + esc(g.title) + '</b><br>' + esc(when(g.starts_at)) + ' · ' + esc(g.minutes) + ' min' + (g.link ? '<br><a href="' + esc(g.link) + '" target="_blank" rel="noopener noreferrer">Join the call</a>' : '') + '</p>').join('')) : '') +
      (d.tests.length ? card('Tests', d.tests.map(t => '<p><b>' + esc(t.title) + '</b><br>' + (t.done ? 'Done. Score: ' + esc(t.score) + '%' + (t.wpm != null ? ', ' + esc(t.wpm) + ' words a minute' : '') : '<button type="button" class="btn2" data-test="' + t.id + '">Start (one go)</button>') + '</p>').join('') + '<div data-run></div><p class="msg err" data-tmsg role="alert"></p>') : '');
    place();
  }
  async function load(){
    const r = await db.rpc('hire_public', { p_token:token });
    if (r.error) return;
    data = r.data; draw();
  }
  extra.addEventListener('click', async e => {
    const b = e.target.closest('[data-test]'); if (!b) return;
    extra.querySelectorAll('[data-test]').forEach(x => { x.disabled = true; });
    const r = await db.rpc('hire_test_start', { p_token:token, p_test:+b.dataset.test });
    if (r.error) { extra.querySelector('[data-tmsg]').textContent = why(r.error); return; }
    const t = r.data; running = { id:+b.dataset.test, kind:t.kind };
    extra.querySelector('[data-run]').innerHTML = '<form id="l3b6Test" novalidate><h3>' + esc(t.title) + '</h3>' + (t.kind === 'typing'
      ? '<p class="fine">Type the text below as you see it, then press Send. The clock has started.</p><p class="script" style="user-select:none">' + esc(t.passage) + '</p><textarea id="l3b6Typed" rows="6" maxlength="3000" autocomplete="off" spellcheck="false" aria-label="Type here"></textarea>'
      : t.questions.map((q, i) => '<fieldset class="st-q"><legend>' + (i + 1) + '. ' + esc(q.q) + '</legend>' + q.opts.map((o, j) => '<label class="st-opt"><input type="radio" name="l3q' + i + '" value="' + j + '"> <span>' + esc(o) + '</span></label>').join('') + '</fieldset>').join('')) +
      '<p><button class="btn" type="submit">Send</button></p></form>';
    const ta = $('l3b6Typed'); if (ta) { ta.addEventListener('paste', ev => ev.preventDefault()); ta.addEventListener('drop', ev => ev.preventDefault()); ta.focus(); }
  });
  extra.addEventListener('submit', async e => {
    e.preventDefault();
    const go = e.target.querySelector('[type=submit]');
    if (e.target.id === 'l3b6Sign') {
      const m = e.target.querySelector('[data-msg]');
      if (!$('l3b6Ok').checked) { m.textContent = 'Tick the box to accept.'; return; }
      go.disabled = true;
      const r = await db.rpc('hire_offer_accept', { p_token:token, p_name:$('l3b6Name').value, p_seen:data.offer.made_at });
      if (r.error) { go.disabled = false; m.textContent = why(r.error); return; }
      await load(); return;
    }
    if (e.target.id !== 'l3b6Test' || !running) return;
    go.disabled = true;
    const answers = running.kind === 'skill' ? [...e.target.querySelectorAll('fieldset')].map((f, i) => { const c = f.querySelector('input:checked'); return c ? +c.value : -1; }) : null;
    const r = await db.rpc('hire_test_submit', { p_token:token, p_test:running.id, p_typed:answers ? null : $('l3b6Typed').value, p_answers:answers });
    if (r.error) { go.disabled = false; extra.querySelector('[data-tmsg]').textContent = why(r.error); return; }
    running = null; await load();
  });

  // ---------- the reference form ----------
  const ref = document.createElement('div'); ref.hidden = true; box.after(ref);
  const hide = on => document.querySelectorAll('.wrap > *').forEach(el => { if (el !== ref && !el.classList.contains('top') && !el.classList.contains('foot')) el.classList.toggle('st-off', on); });
  async function reference(tok){
    hide(true); ref.hidden = false; ref.innerHTML = '<p class="fine">Loading…</p>';
    const r = await db.rpc('ref_get', { p_token:tok });
    if (r.error) { ref.innerHTML = '<p class="eyebrow">Reference</p><h1>Link not found</h1><p class="lede">' + esc(why(r.error)) + '</p>'; return; }
    const d = r.data;
    ref.innerHTML = '<p class="eyebrow">Reference</p><h1>Hi ' + esc(d.referee) + '</h1>' + (d.done ? '<p class="lede">Thank you, your answers are in.</p>'
      : '<p class="lede">' + esc(d.who) + ' gave you as a past employer. Four short questions, about two minutes. Only I read your answers.</p><form id="l3b6Ref" novalidate>' +
        '<label>What was their job with you, and for how long?<textarea name="role" maxlength="800"></textarea></label>' +
        '<label>What did they do well?<textarea name="strengths" maxlength="800"></textarea></label>' +
        '<label>What should they work on?<textarea name="improve" maxlength="800"></textarea></label>' +
        '<label>Would you hire them again?<select name="again"><option value="">Choose</option><option>Yes</option><option>Maybe</option><option>No</option></select></label>' +
        '<p><button class="btn" type="submit">Send</button></p><p class="msg err" data-msg role="alert"></p></form>');
    const f = $('l3b6Ref');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f).entries()), m = f.querySelector('[data-msg]');
      if (!v.role.trim() || !v.again) { m.textContent = 'Please answer the first and last questions.'; return; }
      f.querySelector('[type=submit]').disabled = true;
      const x = await db.rpc('ref_submit', { p_token:tok, p_answers:v });
      if (x.error) { f.querySelector('[type=submit]').disabled = false; m.textContent = why(x.error); return; }
      f.outerHTML = '<p class="lede">Thank you, your answers are in.</p>';
    });
  }

  function route(){
    const s = tokenOf('s'), r = tokenOf('r');
    if (r) { token = null; reference(r); return; }
    if (!ref.hidden) { ref.hidden = true; if (s) box.classList.remove('st-off'); else hide(false); }   // on #s, status.js has already hidden the rest
    if (s !== token) { token = s; data = null; extra.remove(); extra.innerHTML = ''; if (s) load(); }
  }
  addEventListener('hashchange', route);
  route();
})();
