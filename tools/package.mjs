// Assembles three upload-ready folders from the React build + images:
//   deploy/       Linux/Apache/nginx with PHP
//   deploy-iis/   Windows/IIS with ASP.NET (no PHP needed)
//   deploy-node/  Linux with Node.js (no PHP needed) — see backend-node/README-LINUX.md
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

// 5. Linux/Node.js package: app.js serves everything; only public/ is reachable from the web, data/ never is.
const OUT_NODE = path.join(ROOT, 'deploy-node');
const NODE_SRC = path.join(ROOT, 'backend-node');
fs.mkdirSync(OUT_NODE, { recursive: true });
for (const e of fs.readdirSync(OUT_NODE)) fs.rmSync(path.join(OUT_NODE, e), { recursive: true, force: true });
const PUB = path.join(OUT_NODE, 'public');
copy(DIST, PUB);
fs.renameSync(path.join(PUB, 'index.html'), path.join(PUB, 'app.html'));
fs.copyFileSync(path.join(BACKEND, 'robots.txt'), path.join(PUB, 'robots.txt')); // app.js generates robots.txt; this is a fallback
copy(IMAGES, path.join(PUB, 'uploads'), (src) => fs.statSync(src).isDirectory() || /\.(jpe?g|png|gif|webp|svg)$/i.test(src));
fs.mkdirSync(path.join(OUT_NODE, 'data'), { recursive: true });
fs.copyFileSync(path.join(BACKEND, 'data/content.default.json'), path.join(OUT_NODE, 'data/content.default.json'));
copy(path.join(BACKEND, 'data/awards'), path.join(OUT_NODE, 'data/awards'), (src) => fs.statSync(src).isDirectory() || /\.(jpe?g|png|webp)$/i.test(src));
for (const f of ['app.js', 'package.json', 'config.sample.json', 'nginx.conf.example', 'tmsg.service', 'README-LINUX.md']) fs.copyFileSync(path.join(NODE_SRC, f), path.join(OUT_NODE, f));
// nodemailer is bundled so no "npm install" is needed on the server (it is pure JavaScript, no native code).
if (fs.existsSync(path.join(NODE_SRC, 'node_modules/nodemailer'))) copy(path.join(NODE_SRC, 'node_modules'), path.join(OUT_NODE, 'node_modules'));
else console.warn('! backend-node/node_modules missing: run "npm install" in backend-node so nodemailer is bundled for SMTP');

// 6. Public content snapshot (drafts removed, named awards only if published) in every package. The app loads it
//    when no backend answers api/content.php, so the pages still render on plain static hosting.
const pub = JSON.parse(fs.readFileSync(path.join(BACKEND, 'data/content.default.json'), 'utf8'));
pub.team = (pub.team || []).filter((p) => !p.draft);
if (!pub.settings?.showNamedAwards && pub.pages?.about?.awards) for (const k of ['intro', 'intro_zh', 'items', 'groups']) delete pub.pages.about.awards[k];
for (const dir of [OUT, OUT_IIS, PUB]) fs.writeFileSync(path.join(dir, 'content.json'), JSON.stringify(pub));

const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log(`\n✓ deploy/ ready (${(size(OUT) / 1048576).toFixed(1)} MB). Upload its contents to your web root — see DEPLOY.md.`);
console.log(`✓ deploy-iis/ ready (${(size(OUT_IIS) / 1048576).toFixed(1)} MB) for Windows/IIS servers.`);
console.log(`✓ deploy-node/ ready (${(size(OUT_NODE) / 1048576).toFixed(1)} MB) for Linux servers with Node.js — see deploy-node/README-LINUX.md.`);
