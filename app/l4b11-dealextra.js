// Lane 4 batch 11 (Dec 23 2026): offer deadline countdown and buyer questions on the public deal page (/deal/).
// Reads only l4_deal_extra(slug): what Amr chose to publish for this page. Follows the page language (en, ar, es).
(function(){
  'use strict';
  const cfg = window.TRACKER_CONFIG || {};
  const slug = (new URLSearchParams(location.hash.slice(1)).get('s') || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const deal = document.getElementById('dDeal');
  if (!slug || !deal || !cfg.supabaseUrl) return;
  const TEXT = {
    en:{ due:'Offers are due', left:'Time left: {d} days, {h} hours, {m} minutes', past:'The offer deadline has passed. You can still ask about this property.', faq:'Buyer questions' },
    ar:{ due:'آخر موعد للعروض', left:'الوقت المتبقي: {d} يوم، {h} ساعة، {m} دقيقة', past:'انتهى موعد تقديم العروض. لا يزال بإمكانك السؤال عن هذا العقار.', faq:'أسئلة المشترين' },
    es:{ due:'Fecha límite para ofertas', left:'Tiempo restante: {d} días, {h} horas, {m} minutos', past:'La fecha límite para ofertas ya pasó. Aún puede preguntar por esta propiedad.', faq:'Preguntas de compradores' }
  };
  const lang = () => TEXT[document.documentElement.lang] ? document.documentElement.lang : 'en';
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let data = null;
  const due = make('section', 'card'), faq = make('section', 'card');
  due.id = 'l4Due'; faq.id = 'l4Faq'; due.hidden = faq.hidden = true;
  function draw(){
    if (!data) return;
    const l = lang(), t = TEXT[l], when = data.offers_due ? new Date(data.offers_due) : null;
    due.hidden = !when || isNaN(when); due.textContent = '';
    if (!due.hidden) {
      const ms = when - Date.now(), min = Math.max(0, Math.floor(ms / 60000));
      const shown = when.toLocaleString(l === 'ar' ? 'ar-EG-u-nu-latn' : l === 'es' ? 'es-US' : 'en-US', { weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', hour12:true, timeZoneName:'short' });
      due.append(make('h2', '', t.due), make('p', '', shown), make('p', 'muted', ms > 0 ? t.left.replace('{d}', Math.floor(min / 1440)).replace('{h}', Math.floor(min % 1440 / 60)).replace('{m}', min % 60) : t.past));
    }
    const qa = Array.isArray(data.qa) ? data.qa : [];
    faq.hidden = !qa.length; faq.textContent = '';
    if (!faq.hidden) {
      faq.append(make('h2', '', t.faq));
      qa.forEach(x => { const d = make('details'), s = make('summary', '', String(x.q || '')), p = make('p', 'pre', String(x.a || '')); s.dir = p.dir = 'auto'; d.append(s, p); faq.append(d); });
    }
  }
  fetch(cfg.supabaseUrl + '/rest/v1/rpc/l4_deal_extra', { method:'POST', headers:{ apikey:cfg.supabaseKey, 'Content-Type':'application/json' }, body:JSON.stringify({ p_slug:slug }) })
    .then(r => r.ok ? r.json() : null).then(j => {
      if (!j || (!j.offers_due && !(j.qa || []).length)) return;
      data = j;
      const act = document.getElementById('dAct'); if (!act) return;
      act.before(due, faq); draw();
      new MutationObserver(draw).observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });
      setInterval(draw, 60000);
    }).catch(() => {});
})();
