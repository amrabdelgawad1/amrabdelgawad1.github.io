// Lane 4 batch 10 (Dec 22 2026): extras for the public deal page (/deal/).
//   1. English, Arabic or Spanish page labels. A link can ask for one with &l=ar or &l=es.
//      What Amr wrote about the property (title, place, description, terms) is shown as written.
//   2. A "Watch the video walkthrough" button when the description or terms hold a YouTube or Vimeo link.
(function(){
  'use strict';
  const AR = {
    'Off-market deal':'صفقة خارج السوق', 'Loading the deal…':'جارٍ تحميل الصفقة…', 'This deal is no longer available':'هذه الصفقة لم تعد متاحة',
    'It may have sold or been taken down. If you are on our buyers list, the next one will come to your inbox.':'ربما بيعت أو أزيلت. إن كنت في قائمة المشترين فستصلك التالية على بريدك.',
    'Stop deal emails?':'إيقاف رسائل الصفقات؟', 'Press the button and we will stop sending you deal emails.':'اضغط الزر وسنتوقف عن إرسال رسائل الصفقات إليك.', 'Unsubscribe':'إلغاء الاشتراك',
    'Asking':'السعر المطلوب', 'Make an offer':'قدّم عرضًا', 'About the property':'عن العقار', 'Terms':'الشروط', 'Where it is':'الموقع', 'Want it?':'هل تريده؟', 'I’m interested':'أنا مهتم', "I'm interested":'أنا مهتم',
    'Your offer ($)':'عرضك ($)', 'Close by':'الإغلاق قبل', 'Do you have proof of funds ready?':'هل إثبات توفر الأموال جاهز لديك؟', 'Yes':'نعم', 'No':'لا', 'Not yet':'ليس بعد', 'Your name':'اسمك', 'Company':'الشركة', '(optional)':'(اختياري)',
    'Email':'البريد الإلكتروني', 'Phone':'الهاتف', '(US)':'(رقم أمريكي)', 'Anything to add?':'هل تريد إضافة شيء؟', 'Send my offer':'أرسل عرضي', 'Tell them I’m interested':'أبلغهم باهتمامي',
    'We use your details only to talk with you about this deal and the next ones that fit.':'نستخدم بياناتك فقط للتواصل معك بشأن هذه الصفقة والصفقات المناسبة القادمة.',
    'Thank you, we got it':'شكرًا، وصلنا طلبك', "We'll reach out soon.":'سنتواصل معك قريبًا.', 'We’ll reach out soon with the details.':'سنتواصل معك قريبًا بالتفاصيل.',
    'Acres':'المساحة بالفدان الإنجليزي', 'Per acre':'سعر الفدان', 'Value after repairs':'القيمة بعد الإصلاح', 'Repair estimate':'تقدير الإصلاحات', 'Beds / baths':'غرف النوم / الحمامات', 'Square feet':'المساحة بالقدم المربع', 'Year built':'سنة البناء', 'Rehab level':'مستوى الترميم',
    'The circle shows the general area. We share the exact address with serious buyers.':'الدائرة تبين المنطقة التقريبية. نشارك العنوان الدقيق مع المشترين الجادين.',
    'We have your offer. Send another if you want to change it.':'عرضك لدينا. أرسل عرضًا آخر إن أردت تغييره.', 'We know you are interested. Send an offer when you are ready.':'نعلم باهتمامك. أرسل عرضًا عندما تكون جاهزًا.',
    'Please add your offer amount.':'أضف مبلغ عرضك.', 'Please pick the date you can close by.':'اختر التاريخ الذي يمكنك الإغلاق قبله.', 'Please say whether you have proof of funds ready.':'حدد هل إثبات توفر الأموال جاهز.', 'Please add your name.':'أضف اسمك.', 'Please add an email or a phone number.':'أضف بريدًا إلكترونيًا أو رقم هاتف.', 'Please check your email.':'تحقق من بريدك الإلكتروني.', 'Please use a 10-digit US phone number.':'استخدم رقمًا أمريكيًا من 10 أرقام.',
    'Watch the video walkthrough':'شاهد فيديو الجولة'
  };
  const ES = {
    'Off-market deal':'Oferta fuera del mercado', 'Loading the deal…':'Cargando la propiedad…', 'This deal is no longer available':'Esta oferta ya no está disponible',
    'It may have sold or been taken down. If you are on our buyers list, the next one will come to your inbox.':'Puede que se haya vendido o retirado. Si está en nuestra lista de compradores, la próxima llegará a su correo.',
    'Stop deal emails?':'¿Dejar de recibir ofertas?', 'Press the button and we will stop sending you deal emails.':'Pulse el botón y dejaremos de enviarle ofertas por correo.', 'Unsubscribe':'Darse de baja',
    'Asking':'Precio pedido', 'Make an offer':'Hacer una oferta', 'About the property':'Sobre la propiedad', 'Terms':'Condiciones', 'Where it is':'Ubicación', 'Want it?':'¿La quiere?', 'I’m interested':'Me interesa', "I'm interested":'Me interesa',
    'Your offer ($)':'Su oferta ($)', 'Close by':'Cierre antes del', 'Do you have proof of funds ready?':'¿Tiene lista la prueba de fondos?', 'Yes':'Sí', 'No':'No', 'Not yet':'Todavía no', 'Your name':'Su nombre', 'Company':'Empresa', '(optional)':'(opcional)',
    'Email':'Correo', 'Phone':'Teléfono', '(US)':'(de EE. UU.)', 'Anything to add?':'¿Algo más?', 'Send my offer':'Enviar mi oferta', 'Tell them I’m interested':'Avisar que me interesa',
    'We use your details only to talk with you about this deal and the next ones that fit.':'Usamos sus datos solo para hablar con usted sobre esta oferta y las próximas que le sirvan.',
    'Thank you, we got it':'Gracias, lo recibimos', "We'll reach out soon.":'Le contactaremos pronto.', 'We’ll reach out soon with the details.':'Le contactaremos pronto con los detalles.',
    'Acres':'Acres', 'Per acre':'Por acre', 'Value after repairs':'Valor después de reparaciones', 'Repair estimate':'Costo estimado de reparaciones', 'Beds / baths':'Habitaciones / baños', 'Square feet':'Pies cuadrados', 'Year built':'Año de construcción', 'Rehab level':'Nivel de reforma',
    'The circle shows the general area. We share the exact address with serious buyers.':'El círculo muestra la zona general. Damos la dirección exacta a compradores serios.',
    'We have your offer. Send another if you want to change it.':'Tenemos su oferta. Envíe otra si quiere cambiarla.', 'We know you are interested. Send an offer when you are ready.':'Sabemos que le interesa. Envíe una oferta cuando esté listo.',
    'Please add your offer amount.':'Escriba el monto de su oferta.', 'Please pick the date you can close by.':'Elija la fecha en que puede cerrar.', 'Please say whether you have proof of funds ready.':'Indique si tiene lista la prueba de fondos.', 'Please add your name.':'Escriba su nombre.', 'Please add an email or a phone number.':'Escriba un correo o un teléfono.', 'Please check your email.':'Revise su correo.', 'Please use a 10-digit US phone number.':'Use un teléfono de EE. UU. de 10 dígitos.',
    'Watch the video walkthrough':'Ver el recorrido en video'
  };
  const DICT = { ar:AR, es:ES };
  const TAIL = { ar:'صفقة خارج السوق. على المشتري إجراء فحصه بنفسه.', es:'Oferta fuera del mercado. El comprador hace sus propias verificaciones.' };
  const PLACEHOLDER = { ar:'أسئلة عن المعاينة أو طريقة التمويل أو أي شيء مفيد', es:'Preguntas sobre la visita, cómo pagará o cualquier dato útil' };
  // Words Amr wrote about the property stay as written
  const KEEP = '#dTitle,#dPlace,#dAbout,#dTerms,#dBrand,#dMap,#l4Lang';
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DATE = new RegExp('^(' + MONTHS.join('|') + ') (\\d{1,2}), (\\d{4})$');
  let lang = 'en';
  try { lang = new URLSearchParams(location.hash.slice(1)).get('l') || localStorage.getItem('dealLang') || 'en'; } catch (e) {}
  if (!DICT[lang]) lang = 'en';
  function say(en){
    if (lang === 'en') return en;
    const d = DICT[lang];
    if (d[en]) return d[en];
    let m = en.match(DATE);
    if (m) return new Date(+m[3], MONTHS.indexOf(m[1]), +m[2]).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'es-US', { month:'long', day:'numeric', year:'numeric' });
    m = en.match(/^(.*) · Off-market deal\. Buyers do their own due diligence\.$/);
    if (m) return m[1] + ' · ' + TAIL[lang];
    m = en.match(/^Your offer of (\$[\d,]+) is in\. We’ll get back to you soon\.$/);
    if (m) return lang === 'ar' ? 'وصلنا عرضك بمبلغ ' + m[1] + '. سنرد عليك قريبًا.' : 'Recibimos su oferta de ' + m[1] + '. Le responderemos pronto.';
    return null;
  }
  // Each text keeps its English so the language can be switched back and forth
  function node(n){
    if (!n.parentElement || n.parentElement.closest(KEEP + ',script,style,textarea')) return;
    const now = n.nodeValue;
    if (n.l4Out !== now) n.l4En = now;
    const en = n.l4En, t = en.trim(); if (!t) return;
    const out = say(t), next = out == null ? en : en.replace(t, () => out);
    n.l4Out = next;
    if (now !== next) n.nodeValue = next;
  }
  function all(root){
    if (root.nodeType === 3) return node(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) node(n);
  }
  const VIDEO = /https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)[\w-]{6,20}|youtu\.be\/[\w-]{6,20}|vimeo\.com\/\d{5,12})(?![\w-])/;
  function video(){
    if (document.getElementById('l4Video')) return;
    const found = ['dAbout', 'dTerms'].map(id => ((document.getElementById(id) || {}).textContent || '').match(VIDEO)).find(Boolean);
    const head = document.querySelector('#dDeal .head'); if (!found || !head) return;
    const p = document.createElement('p'), a = document.createElement('a');
    p.id = 'l4Video'; a.className = 'btn'; a.href = found[0]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Watch the video walkthrough';
    a.style.cssText = 'display:inline-block;text-decoration:none';
    p.append(a); head.after(p);
  }
  function apply(){
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    // The hidden spam-trap field sits far off the left edge, which would let a right-to-left page scroll sideways
    const trap = document.querySelector('.hp');
    if (trap) { trap.style.left = lang === 'ar' ? 'auto' : ''; trap.style.right = lang === 'ar' ? '-9999px' : ''; }
    const note = document.getElementById('fNote');
    if (note) { if (note.l4En == null) note.l4En = note.placeholder; note.placeholder = PLACEHOLDER[lang] || note.l4En; }
    all(document.body);
    document.querySelectorAll('#l4Lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === lang)));
  }
  const bar = document.createElement('div'); bar.id = 'l4Lang'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Language');
  bar.style.cssText = 'display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;margin:0 0 8px';
  [['en', 'English'], ['ar', 'العربية'], ['es', 'Español']].forEach(([k, label]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.l = k; b.lang = k; b.textContent = label;
    b.style.cssText = 'font:inherit;font-size:13px;padding:6px 10px;border:1px solid currentColor;border-radius:999px;background:transparent;color:inherit;cursor:pointer';
    b.addEventListener('click', () => { lang = k; try { localStorage.setItem('dealLang', k); } catch (e) {} apply(); });
    bar.append(b);
  });
  const style = document.createElement('style'); style.textContent = '#l4Lang button[aria-pressed="true"]{font-weight:700;text-decoration:underline}';
  document.head.append(style);
  const wrap = document.querySelector('.wrap'); if (!wrap) return;
  wrap.prepend(bar);
  new MutationObserver(list => {
    list.forEach(m => { if (m.type === 'characterData') node(m.target); else m.addedNodes.forEach(all); });
    video();
  }).observe(wrap, { childList:true, characterData:true, subtree:true });
  apply(); video();
})();
