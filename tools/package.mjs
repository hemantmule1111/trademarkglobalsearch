// Assembles two upload-ready folders from the React build + images:
//   deploy/      Linux/Apache/nginx with PHP
//   deploy-iis/  Windows/IIS with ASP.NET (no PHP needed)
// Run via `npm run build` inside /frontend.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'deploy');
const DIST = path.join(ROOT, 'frontend/dist');
const BACKEND = path.join(ROOT, 'backend');
const IMAGES = path.join(ROOT, 'upload');

const copy = (src, dst, filter = () => true) => fs.cpSync(src, dst, { recursive: true, filter });

// Empty the folder (rather than deleting it) so it works even if a shell or Explorer has it open.
fs.mkdirSync(OUT, { recursive: true });
for (const e of fs.readdirSync(OUT)) fs.rmSync(path.join(OUT, e), { recursive: true, force: true });

// 1. React build. index.html becomes app.html (a template that index.php fills with SEO tags + data).
copy(DIST, OUT);
fs.renameSync(path.join(OUT, 'index.html'), path.join(OUT, 'app.html'));

// 2. PHP backend. Never ship config.php or edited/private data — those live only on the server.
copy(BACKEND, OUT, (src) => {
  const rel = path.relative(BACKEND, src).split(path.sep).join('/');
  if (rel === 'config.php' || rel === 'uploads.htaccess') return false;
  if (rel.startsWith('data/') && !['data/.htaccess', 'data/content.default.json'].includes(rel) && !/^data\/awards(\/[a-z0-9-]+\.(jpe?g|png|webp))?$/.test(rel)) return false;
  return true;
});

// 3. Images from the original site + no-exec rule for the uploads folder.
copy(IMAGES, path.join(OUT, 'uploads'), (src) => fs.statSync(src).isDirectory() || /\.(jpe?g|png|gif|webp|svg)$/i.test(src));
fs.copyFileSync(path.join(BACKEND, 'uploads.htaccess'), path.join(OUT, 'uploads/.htaccess'));

// 4. Windows/IIS package: same frontend and images, ASP.NET backend (backend-iis/) instead of PHP.
const OUT_IIS = path.join(ROOT, 'deploy-iis');
fs.mkdirSync(OUT_IIS, { recursive: true });
for (const e of fs.readdirSync(OUT_IIS)) fs.rmSync(path.join(OUT_IIS, e), { recursive: true, force: true });
copy(DIST, OUT_IIS);
fs.renameSync(path.join(OUT_IIS, 'index.html'), path.join(OUT_IIS, 'app.html'));
copy(path.join(ROOT, 'backend-iis'), OUT_IIS, (src) => path.basename(src) !== 'app-config.config'); // never ship the real config
fs.mkdirSync(path.join(OUT_IIS, 'data'), { recursive: true });
fs.copyFileSync(path.join(BACKEND, 'data/content.default.json'), path.join(OUT_IIS, 'data/content.default.json'));
// Award images: served only through api/award.php once named awards are cleared for public use (data/ is never served directly).
copy(path.join(BACKEND, 'data/awards'), path.join(OUT_IIS, 'data/awards'), (src) => fs.statSync(src).isDirectory() || /\.(jpe?g|png|webp)$/i.test(src));
fs.copyFileSync(path.join(BACKEND, 'robots.txt'), path.join(OUT_IIS, 'robots.txt'));
copy(IMAGES, path.join(OUT_IIS, 'uploads'), (src) => fs.statSync(src).isDirectory() || /\.(jpe?g|png|gif|webp|svg)$/i.test(src));

const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log(`\n✓ deploy/ ready (${(size(OUT) / 1048576).toFixed(1)} MB). Upload its contents to your web root — see DEPLOY.md.`);
console.log(`✓ deploy-iis/ ready (${(size(OUT_IIS) / 1048576).toFixed(1)} MB) for Windows/IIS servers.`);
