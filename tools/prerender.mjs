// Static export for hosting without Node.js or PHP (plain nginx/Apache serving files), e.g. www.trademarkglobalsearch.com.
// Runs deploy-node/app.js in memory and saves every page from its sitemap as <path>/index.html, with that page's
// title, description, canonical/hreflang tags, crawlable text and embedded content. The web server maps
// /about -> /about/ -> /about/index.html by itself, so every page (English and /zh/ Chinese) opens directly.
//   node tools/prerender.mjs        (run by `npm run build` after package.mjs)
// Output: deploy-static/  — upload its contents to the web root.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE_PKG = path.join(ROOT, 'deploy-node');
const OUT = path.join(ROOT, 'deploy-static');
const SITE = process.env.STATIC_SITE_URL || 'https://www.trademarkglobalsearch.com';

// Production settings for the export (read by app.js when it loads).
Object.assign(process.env, {
  SITE_URL: SITE,
  SEARCH_INDEXING: process.env.STATIC_INDEXING || '1', // production: allow search engines
  TRAILING_SLASH: '1',
  CANONICAL_HOST: '',
  FORCE_HTTPS: '0',
});
const server = createRequire(import.meta.url)(path.join(NODE_PKG, 'app.js'));

fs.mkdirSync(OUT, { recursive: true });
for (const e of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, e), { recursive: true, force: true });
fs.cpSync(path.join(NODE_PKG, 'public'), OUT, { recursive: true });
// Simple PHP enquiry handler (api/contact.php): used when the host runs PHP; otherwise the site falls back to Web3Forms.
fs.cpSync(path.join(ROOT, 'backend-static'), OUT, { recursive: true });

// Award images are served by api/award.php on Node/PHP. Here there is no backend, so they become plain files
// in /awards/ — only when named awards are published (settings.showNamedAwards), exactly like award.php.
const content = JSON.parse(fs.readFileSync(path.join(NODE_PKG, 'data/content.default.json'), 'utf8'));
const awardsOn = !!content.settings?.showNamedAwards;
if (awardsOn) fs.cpSync(path.join(NODE_PKG, 'data/awards'), path.join(OUT, 'awards'), { recursive: true });
const staticUrls = (s) => (awardsOn ? s.replace(/api\/award\.php\?f=([a-z0-9-]+\.(?:jpe?g|png|webp))/g, 'awards/$1') : s);
fs.writeFileSync(path.join(OUT, 'content.json'), staticUrls(fs.readFileSync(path.join(OUT, 'content.json'), 'utf8')));

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const get = async (u) => {
  const res = await fetch(base + u, { redirect: 'manual' });
  return { status: res.status, text: await res.text() };
};

const sitemap = await get('/sitemap.xml');
const pages = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, '').replace(/&amp;/g, '&'));
let n = 0;
const problems = [];
for (const url of pages) {
  const p = url.replace(/\/+$/, '') || '/';
  const r = await get(p);
  if (r.status !== 200) { problems.push(`${r.status} ${p}`); continue; }
  const file = path.join(OUT, ...p.split('/').filter(Boolean), 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, staticUrls(r.text));
  n++;
}
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), sitemap.text);
fs.writeFileSync(path.join(OUT, 'robots.txt'), (await get('/robots.txt')).text);
// Not-found page for servers that are told to use it (e.g. Apache "ErrorDocument 404 /404.html").
fs.writeFileSync(path.join(OUT, '404.html'), staticUrls((await get('/page-not-found')).text));
// 301 http:// and non-www to https://www. for Apache/LiteSpeed hosts (nginx ignores this file; there the host
// adds the same rule to the server config — see upload-packages/REDIRECTS-FOR-HOST.txt).
const host = new URL(SITE).host;
fs.writeFileSync(path.join(OUT, '.htaccess'), `# Permanent redirects: http:// and non-www -> ${SITE} (all pages, English and Chinese)
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteCond %{HTTPS} off [OR]
RewriteCond %{HTTP_HOST} !^${host.replace(/\./g, '\\.')}$ [NC]
RewriteRule ^ ${SITE}%{REQUEST_URI} [L,R=301]
</IfModule>
ErrorDocument 404 /404.html
Options -Indexes
`);
fs.rmSync(path.join(OUT, 'app.html'), { force: true }); // template only; every page is pre-rendered
server.close();

if (problems.length) { console.error('✗ pages that did not render:\n  ' + problems.join('\n  ')); process.exit(1); }
console.log(`✓ deploy-static/ ready: ${n} pages (English + Chinese) for ${SITE}, search indexing ${process.env.SEARCH_INDEXING === '1' ? 'ON' : 'OFF'}.`);
