// The public pages listed in sitemap.xml, as paths ("/", "/courses/").
import { readFileSync, existsSync } from 'node:fs';
export const paths = () => [...readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => new URL(m[1]).pathname);
export const fileOf = p => { const f = '.' + (p.endsWith('/') ? p + 'index.html' : p); return existsSync(f) ? f : null; };
