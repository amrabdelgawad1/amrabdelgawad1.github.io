# amrabdelgawad.site

The public website and the signed-in portal.

Planning notes, handoffs and the roadmap live in the private `portal-backups` repo, folder `docs/`.
Database migrations and dev tools live in the private `talents-database` repo, folder `site-repo/`. This repo is public, so nothing secret goes here.

Before pushing a round, run the smoke tests: `node .github/smoke.mjs` (they also run on every push and pull request).

Static site on GitHub Pages. Plain HTML, CSS and JavaScript. No build step for the pages.

## Change something

1. Make a branch, edit the files, open a pull request.
2. The checks run on their own: `node .github/smoke.mjs` (broken links, script errors, duplicate ids, Arabic labels, menu and footer in sync) and the private files guard.
3. Merge when both are green. The deploy copies the site, rebuilds `sitemap.xml`, updates the cache numbers, and publishes.

## Where things live

- Menu and footer: edit the links in `.github/chrome-sync.mjs`, then run `node .github/chrome-sync.mjs`. It copies them into every page, English and Arabic. The smoke tests fail if a page drifts.
- Styles: `style.css` (all pages), `contact.css`, `booking.css`. Scripts: `main.js` (animation, menu, phone Book a Call bar), `booking.js`, `contact.js`, `w1-public.js` (calculators and status page).
- Cache numbers: the `?v=N` on a file only matters on the files in this repo. At deploy, `.github/cache-bust.mjs` swaps them for a hash of each file, so you never need to bump them by hand for the public pages (the portal in `/app` keeps its own numbers).
- Sitemap: built at deploy by `.github/sitemap.mjs`. A page is listed if it has a canonical link and no noindex tag.
- Private pages (portal, CRM, cash, tracker, calculators): carry a noindex tag and sign-in. They are not listed in `robots.txt`.

## Rules

- Never edit the real estate call sample recording, its transcript or the address in it.
- No links in anything made for Upwork.
- The security rules for each page are in its Content-Security-Policy tag. Add a service there before using it.

## Test it on your computer

`python3 -m http.server 8000` in this folder, then open http://localhost:8000. The animation libraries load from the internet.
