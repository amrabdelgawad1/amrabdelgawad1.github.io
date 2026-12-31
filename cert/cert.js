// Certificate check: looks up a code with certificate_check and shows the certificate.
(function(){
  'use strict';
  // The site's public Supabase settings (same as every other page). The key only reaches certificate_check,
  // which returns no name for revoked certificates.
  var cfg = window.TRACKER_CONFIG || {}, URL_ = cfg.supabaseUrl, KEY = cfg.supabaseKey;
  var $ = function(id){ return document.getElementById(id); };
  var CODE_RE;   // set below, once every course is listed
  // One entry per course. The code's first part says which course it is.
  var COURSES = {
    ACQ:{ title:'The Acquisitions Playbook', short:'Acquisitions Playbook',
      lead:'has completed the full course, passed every checkpoint and the final exam, and was scored on recorded calls against the course standard in',
      renew:'It is renewed with one new scored call and the Lesson 20.5 quiz.',
      fine:'A course certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential, and it never replaces a real estate license where a state requires one. Certificates are valid for one year and are renewed with a new scored call and the yearly law update.' },
    COLD:{ title:'The Cold Calling Playbook', short:'Cold Calling Playbook',
      lead:'has completed every module, passed every module checkpoint at 85% or more, and submitted every skill drill in',
      renew:'It is renewed by passing the Module 8 checkpoint again at 85% or more.',
      fine:'A course certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential. Certificates are valid for one year and are renewed by passing the last module\u2019s checkpoint again.' },
    LEAD:{ title:'The Lead Management Playbook', short:'Lead Management Playbook',
      lead:'has completed every module, passed every module checkpoint at 85% or more, and submitted every skill drill in',
      renew:'It is renewed by passing the Module 6 checkpoint again at 85% or more.',
      fine:'A course certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential. Certificates are valid for one year and are renewed by passing the last module\u2019s checkpoint again.' },
    DSP:{ title:'The Dispositions Playbook', short:'Dispositions Playbook',
      lead:'has completed every module, passed every module checkpoint at 85% or more, and submitted every skill drill in',
      renew:'It is renewed by passing the Module 10 checkpoint again at 85% or more.',
      fine:'A course certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential, and it never replaces a real estate license where a state requires one. Certificates are valid for one year and are renewed by passing the last module\u2019s checkpoint again.' },
    OWN:{ title:'Wholesaling Your Own Deals', short:'Wholesaling Your Own Deals',
      lead:'has completed every module, passed every module checkpoint at 85% or more, and submitted every skill drill in',
      renew:'It is renewed by passing the Module 15 checkpoint again at 85% or more.',
      fine:'A course certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential, and it never replaces a real estate license where a state requires one. Certificates are valid for one year and are renewed by passing the last module\u2019s checkpoint again.' }
  };
  // The Dec 2026 team courses (Phone Closing, Objection Handling and the rest) come from /app/course-list.js
  (window.ALL_EXTRA_COURSES || []).forEach(function(x){
    var extra = x.key === 'psyx' ? ' It isn\u2019t a license or qualification to practise therapy or counseling.' : (x.key === 'tcpa' || x.key === 'rent' || x.key === 'cfin' || x.key === 'pm') ? ' It isn\u2019t legal advice or a license, and it never replaces an attorney or a license where a state requires one.' : '';
    COURSES[x.code] = { title:x.title, short:x.title,
      lead:'has completed every module, passed every module checkpoint at 85% or more, and submitted every skill drill in',
      renew:'It is renewed by passing the Module ' + x.modules + ' checkpoint again at 85% or more.',
      fine:'A course certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential.' + extra + ' Certificates are valid for one year and are renewed by passing the last module\u2019s checkpoint again.' };
  });
  // Path certificates (a whole job path finished): codes start PATH- and the title comes from the check itself
  COURSES.PATH = { title:'Learning path', short:'Learning path',
    lead:'has completed every course in this job path:',
    renew:'', fine:'A path certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential.' };
  // Module certificates (one module's quiz passed): codes start MOD-, title from the check
  COURSES.MOD = { title:'Course module', short:'Module',
    lead:'has passed the quiz of this course module:',
    renew:'A short refresher in the portal renews it.', fine:'A module certificate from Amr Abdelgawad. It isn\u2019t a state license or an accredited credential.' };
  CODE_RE = new RegExp('^(' + Object.keys(COURSES).join('|') + ')-[0-9A-F]{5}-[0-9A-F]{5}$');
  var courseOf = function(code){ return COURSES[String(code || '').split('-')[0]] || COURSES.ACQ; };

  function fmt(d){
    if (!d) return '';
    var t = new Date(d + 'T12:00:00');
    return isNaN(t) ? d : t.toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
  }
  function status(kind, title, text){
    var s = $('status'); s.className = 'status ' + kind; s.hidden = false;
    $('stTitle').textContent = title; $('stText').textContent = text || '';
  }
  function clean(v){ return String(v || '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, ''); }

  function show(c){
    $('cert').hidden = false; $('actions').hidden = false;
    $('certName').textContent = c.name || '';
    $('fIssued').textContent = fmt(c.issued_on);
    $('fValid').textContent = c.valid_until ? fmt(c.valid_until) : 'No expiry';
    $('fRenewed').textContent = c.renewed_on ? fmt(c.renewed_on) : 'Not yet';
    $('fCode').textContent = c.code;
    var k = courseOf(c.code);
    if (c.code.indexOf('PATH-') === 0 || c.code.indexOf('MOD-') === 0) k = { title:c.course, short:c.course, lead:k.lead, fine:k.fine, renew:k.renew };
    $('brandCourse').textContent = k.short; $('certCourse').textContent = k.title;
    $('certLead').textContent = k.lead; $('certFine').textContent = k.fine;
    document.title = (c.name ? c.name + ' · ' : '') + k.short + ' certificate';
    linkedIn(c, k);
    nextCourse(c);
  }

  // Next-course offer: each course page can name the course that follows it (portal › Course pages › Next course).
  // Shown under a current certificate only, as a plain link to that course's page.
  function nextCourse(c){
    var el = $('nextCourse'); el.hidden = true;
    if (c.status === 'revoked' || c.status === 'renewal_due' || !URL_ || !KEY) return;
    var key = c.course === 'acq' ? 'course' : c.course;
    fetch(URL_ + '/rest/v1/rpc/course_catalog_public', { method:'POST', headers:{ 'apikey':KEY, 'Authorization':'Bearer ' + KEY, 'Content-Type':'application/json' }, body:'{}' })
      .then(function(r){ return r.ok ? r.json() : []; })
      .then(function(list){
        list = Array.isArray(list) ? list : [];
        var me = list.filter(function(x){ return x.key === key; })[0];
        var nx = me && me.next_key && list.filter(function(x){ return x.key === me.next_key && x.status !== 'hidden'; })[0];
        if (!nx) return;
        el.textContent = 'The next course after this one: ';
        var a = document.createElement('a'); a.href = '/courses/c/?id=' + encodeURIComponent(nx.slug || nx.key); a.textContent = nx.name;
        el.appendChild(a); el.appendChild(document.createTextNode(nx.status === 'waitlist' ? ' (join the waitlist).' : '.'));
        el.hidden = false;
      }).catch(function(){});
  }

  // LinkedIn: the holder's own "Add licence or certification" form, prefilled, and a plain share of this page.
  // Only for a current certificate; LinkedIn shows its own form and nothing is posted without the holder's press there.
  function linkedIn(c, k){
    var ok = c.status !== 'revoked' && c.status !== 'renewal_due';
    $('liAdd').hidden = $('liShare').hidden = $('liNote').hidden = !ok;
    if (!ok) return;
    var page = location.origin + '/cert/?c=' + encodeURIComponent(c.code);
    var d = function(s){ var t = new Date(String(s || '') + 'T12:00:00'); return isNaN(t) ? null : t; };
    var iss = d(c.issued_on), exp = d(c.valid_until);
    var q = { startTask:'CERTIFICATION_NAME', name:k.title, organizationName:'Amr Abdelgawad', certUrl:page, certId:c.code };
    if (iss) { q.issueYear = iss.getFullYear(); q.issueMonth = iss.getMonth() + 1; }
    if (exp) { q.expirationYear = exp.getFullYear(); q.expirationMonth = exp.getMonth() + 1; }
    $('liAdd').href = 'https://www.linkedin.com/profile/add?' + new URLSearchParams(q).toString();
    $('liShare').href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(page);
  }

  function check(code){
    $('cert').hidden = true; $('actions').hidden = true; $('liNote').hidden = true; $('nextCourse').hidden = true;
    if (!URL_ || !KEY) { status('err', 'Couldn’t check right now', 'The checker isn’t connected. Try again later.'); return; }
    if (!CODE_RE.test(code)) { status('err', 'That code doesn’t look right', 'Codes look like ACQ-3F9A2-7C1D0 or COLD-3F9A2-7C1D0: the course code (like ACQ, COLD or CLOSE), then two groups of five letters and numbers.'); return; }
    status('warn', 'Checking…', '');
    fetch(URL_ + '/rest/v1/rpc/' + (code.indexOf('PATH-') === 0 ? 'learn_path_check' : code.indexOf('MOD-') === 0 ? 'l7_module_cert_check' : 'certificate_check'), {
      method:'POST',
      headers:{ 'apikey':KEY, 'Authorization':'Bearer ' + KEY, 'Content-Type':'application/json' },
      body:JSON.stringify({ p_code:code })
    }).then(function(r){ if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function(rows){
        var c = rows && rows[0];
        $('checked').textContent = 'Checked ' + new Date().toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
        if (!c) { status('err', 'No certificate with that code', 'Check the code and try again. If it still doesn’t match, the certificate may not exist.'); return; }
        if (c.status === 'revoked') { status('err', 'This certificate was revoked', 'Code ' + c.code + ' is no longer valid.'); return; }
        show(c);
        if (c.status === 'renewal_due') {
          $('fValidLabel').textContent = 'Expired';
          status('warn', 'Renewal due', 'This certificate was valid until ' + fmt(c.valid_until) + '. ' + courseOf(c.code).renew);
        } else {
          $('fValidLabel').textContent = 'Valid until';
          status('ok', 'Valid certificate', 'Issued to ' + c.name + (c.valid_until ? ' and current until ' + fmt(c.valid_until) : '') + '.');
        }
      })
      .catch(function(){ status('err', 'Couldn’t check right now', 'Check your connection and try again.'); });
  }

  $('lookup').addEventListener('submit', function(e){
    e.preventDefault();
    var code = clean($('code').value);
    history.replaceState(null, '', '?c=' + encodeURIComponent(code));
    check(code);
  });
  $('printBtn').addEventListener('click', function(){ window.print(); });
  $('copyBtn').addEventListener('click', function(){
    var b = this, link = location.origin + location.pathname + location.search;
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function(){ b.textContent = 'Link copied'; setTimeout(function(){ b.textContent = 'Copy link'; }, 2000); })
      .catch(function(){ b.textContent = link; });
  });

  var start = clean(new URLSearchParams(location.search).get('c'));
  if (start) { $('code').value = start; check(start); }
})();
