// One source for the site menu and footer (Dec 21 2026).
// The menu links and the footer groups are written ONCE in this file. Run it to copy them into every page:
//   node .github/chrome-sync.mjs           rewrite the menu and footer in every page
//   node .github/chrome-sync.mjs --check   fail if any page differs (the smoke tests run this)
// Per page it keeps what is page specific: the Book a Call button, the CV link attributes, the link to the other
// language, the copyright line and which menu item is the current page. Pages in /app are not touched.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const CHECK = process.argv.includes('--check');

// ---- the one place to edit the menu and footer ---------------------------------------------------------------
const EN_MENU = [ // [label, href]; the CV and language links are filled in per page
  ['Services', '/#services'], ['About', '/about/'], ['Free Tools', '/resources/'],
  ['Hire a Team', '/team/'], ['Contact', '/contact/'], ['CV', '/cv/'],
];
const AR_MENU = [
  ['الخدمات', '/ar/#services'], ['قصتي', '/ar/#story'], ['وظّف فريقًا', '/team/ar/'],
  ['تواصل', '/ar/#talk'], ['السيرة الذاتية', '/cv/'],
];
const EN_FOOT = [
  ['Work with me', [['Hire a Team', '/team/'], ['Join the team', '/join/'], ['Cash buyers list', '/buyers/'], ['Contact', '/contact/'], ['My company', '/company/'], ['Careers', '/careers/'], ['Volunteer', '/volunteer/'], ['For agents', '/partners/agents/'], ['Submit a deal', '/partners/submit-deal/'], ['Reviews', '/reviews/'], ['Sign-in help', '/help/login/'], ['Links', '/links/']]],
  ['Learn', [['About', '/about/'], ['Watch and listen', '/watch/'], ['Start here', '/start/'], ['Free tools', '/resources/'], ['Deal of the week', '/deal-of-the-week/'], ['Events', '/events/'], ['Newsletter', '/newsletter/'], ['Past deals', '/past-deals/'], ['The Acquisitions Playbook', '/courses/acquisitions/'], ['Course access', '/signup/'], ['Scholarship', '/scholarship/']]],
  ['Site', [['Search', '/search/'], ['Site status', '/status/'], ['@LANG', ''], ['Privacy', '/privacy/'], ['Terms', '/terms/'], ['Refunds', '/refunds/'], ['Accessibility', '/accessibility/']]],
];
const AR_FOOT = [
  ['تعاون معي', [['وظّف فريقًا', '/team/ar/'], ['انضم إلى الفريق', '/join/'], ['قائمة المشترين النقديين', '/buyers/'], ['تواصل', '/ar/#talk'], ['شركتي', '/company/ar/'], ['الوظائف', '/careers/ar/'], ['التطوع', '/volunteer/ar/']]],
  ['تعلّم', [['قصتي', '/ar/#story'], ['السيرة الذاتية', '/cv/'], ['الأدوات المجانية', '/free-calculators/'], ['الوصول إلى الدورات', '/signup/ar/'], ['المنحة', '/scholarship/ar/']]],
  ['الموقع', [['حالة الموقع', '/status/'], ['@LANG', ''], ['الخصوصية', '/privacy/'], ['الشروط', '/terms/'], ['سياسة الاسترداد', '/refunds/']]],
];
// ---------------------------------------------------------------------------------------------------------------

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (['.git', '.github', 'node_modules', 'app', 'tools', 'supabase'].includes(n)) continue;
    const p = join(dir, n), s = statSync(p);
    if (s.isDirectory()) walk(p, out); else if (n === 'index.html') out.push(p);
  }
  return out;
}
const attr = (tag, name) => (tag.match(new RegExp('\\s' + name + '="([^"]*)"')) || [])[1];

function fixNav(html, pagePath) {
  const m = html.match(/<nav class="main-nav"([^>]*)>([\s\S]*?)<\/nav>/);
  if (!m) return html;
  const isAr = /<html[^>]*lang="ar"/.test(html), isHome = pagePath === '/';
  const anchors = [...m[2].matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map(x => x[0]);
  const cta = anchors.find(a => a.includes('main-nav-cta'));
  const cv = anchors.find(a => /href="\/?cv\/"/.test(a));
  const lang = anchors.find(a => /hreflang=/.test(a));
  if (!cta || !cv || !lang) return html;                       // not a standard menu: leave the page alone
  const extra = tag => tag.replace(/^<a\b/, '').replace(/>[\s\S]*$/, '').replace(/\s(href|aria-current)="[^"]*"/g, '').trim();
  const cur = href => (href === pagePath ? ' aria-current="page"' : '');
  const lines = [];
  if (!isAr) {
    for (const [label, href0] of EN_MENU) {
      let href = href0;
      if (label === 'Services' && isHome) href = '#services';
      if (label === 'CV') { const e = extra(cv); lines.push(`<a href="${isHome ? 'cv/' : '/cv/'}"${cur(href)}${e ? ' ' + e : ''}>CV</a>`); continue; }
      lines.push(`<a href="${href}"${cur(href)}>${label}</a>`);
    }
    lines.push(`<a href="${attr(lang, 'href')}" hreflang="ar" lang="ar">العربية</a>`);
  } else {
    for (const [label, href] of AR_MENU) {
      if (label === 'السيرة الذاتية') { const e = extra(cv); lines.push(`<a href="/cv/"${e ? ' ' + e : ''}>${label}</a>`); continue; }
      lines.push(`<a href="${href}"${cur(href)}>${label}</a>`);
    }
    lines.push(`<a href="${attr(lang, 'href')}" class="lang-link" hreflang="en" lang="en">English</a>`);
  }
  lines.push(cta.trim());
  const nav = `<nav class="main-nav"${m[1]}>\n    ${lines.join('\n    ')}\n  </nav>`;
  return html.replace(m[0], nav);
}

function fixFooter(html) {
  const m = html.match(/<footer class="site-footer">([\s\S]*?)<\/footer>/);
  if (!m || !/foot-groups|foot-links/.test(m[1])) return html;
  const isAr = /<html[^>]*lang="ar"/.test(html);
  const copy = (m[1].match(/<p>[\s\S]*?<\/p>/) || [])[0];
  const other = (m[1].match(/<a [^>]*(?:hreflang|lang)="(?:ar|en)"[^>]*href="[^"]*"[^>]*>|<a [^>]*href="[^"]*"[^>]*(?:hreflang|lang)="(?:ar|en)"[^>]*>/) || [])[0];
  const otherHref = other ? attr(other, 'href') : (isAr ? '/' : '/ar/');
  const groups = (isAr ? AR_FOOT : EN_FOOT).map(([title, links]) => {
    const as = links.map(([label, href]) => label === '@LANG'
      ? (isAr ? `<a href="${otherHref}" lang="en" hreflang="en">English</a>` : `<a href="${otherHref}" lang="ar" hreflang="ar">العربية</a>`)
      : `<a href="${href}">${label}</a>`).join('');
    return `    <div><b>${title}</b>${as}</div>`;
  }).join('\n');
  const back = isAr ? '&uarr; العودة للأعلى' : '&uarr; Back to top';
  const label = isAr ? 'روابط التذييل' : 'Footer';
  return html.replace(m[0], `<footer class="site-footer">\n  ${copy}\n  <nav class="foot-groups" aria-label="${label}">\n${groups}\n  </nav>\n  <a href="#top" class="back-top">${back}</a>\n</footer>`);
}

let changed = 0;
for (const f of walk(ROOT)) {
  const rel = relative(ROOT, f).split('\\').join('/');
  const pagePath = '/' + rel.replace(/index\.html$/, '');
  const before = readFileSync(f, 'utf8');
  const after = fixFooter(fixNav(before, pagePath));
  if (after !== before) { changed++; if (CHECK) console.log('Out of sync: ' + rel); else writeFileSync(f, after); }
}
if (CHECK) {
  if (changed) { console.error(changed + ' page(s) differ from .github/chrome-sync.mjs. Run: node .github/chrome-sync.mjs'); process.exit(1); }
  console.log('Menu and footer match the one source in every page');
} else console.log('Rewrote the menu or footer in ' + changed + ' page(s)');
