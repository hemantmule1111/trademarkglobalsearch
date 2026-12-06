/*
 * TMSG website server for Linux (Node.js 14+). Port of the PHP backend (backend/index.php + api/*.php).
 *
 *  - serves the React build from ./public (assets, images, robots.txt)
 *  - per-page <title>, description, canonical, hreflang and Open Graph tags, plus crawlable text (SEO without SSR)
 *  - embeds the site content as window.__TMSG__ so pages render instantly
 *  - /zh/... is the Chinese version (content fields ending in _zh)
 *  - 301 redirects from the old .aspx / .html URLs and from old service/article slugs
 *  - GET  api/content.php   public content (JSON)
 *  - POST api/contact.php   enquiry form: stored in data/inquiries.json and e-mailed (SMTP or sendmail)
 *  - GET  api/award.php?f=  award images from data/awards (only while named awards are published)
 *  - GET  sitemap.xml, robots.txt (generated; robots blocks everything while indexing is off)
 *  - admin is switched off (404), as on the IIS staging site
 *
 * ./data is never served. Settings: config.json next to this file (see config.sample.json) or environment variables.
 * Start: `node app.js` (or cPanel "Setup Node.js App" with startup file app.js, or pm2). No npm install required;
 * nodemailer is bundled for SMTP.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');

/* ---------- configuration ---------- */

function loadConfig() {
  let file = {};
  const f = path.join(ROOT, 'config.json');
  if (fs.existsSync(f)) {
    try { file = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.error('config.json is not valid JSON:', e.message); }
  }
  const env = process.env;
  const bool = (v) => (v === undefined || v === '' ? undefined : /^(1|true|yes|on)$/i.test(String(v)));
  // First value that is set; the last argument is the default (returned even when it is empty).
  const pick = (...vals) => { const v = vals.find((x) => x !== undefined && x !== null && x !== ''); return v === undefined ? vals[vals.length - 1] : v; };
  const smtp = file.smtp || {};
  return {
    port: Number(pick(env.PORT, file.port, 3000)),
    host: pick(env.HOST, file.host, '0.0.0.0'),
    site_url: String(pick(env.SITE_URL, file.site_url, '')).replace(/\/+$/, ''),
    base_path: String(pick(env.BASE_PATH, file.base_path, '')).replace(/\/+$/, ''),
    // Static export only (tools/prerender.mjs): page URLs end in "/" because each page is a folder with index.html.
    trailing_slash: pick(bool(env.TRAILING_SLASH), file.trailing_slash, false),
    // true / false overrides settings.searchIndexing from the content, so production and staging can differ.
    search_indexing: pick(bool(env.SEARCH_INDEXING), file.search_indexing),
    canonical_host: pick(env.CANONICAL_HOST, file.canonical_host, ''),
    force_https: pick(bool(env.FORCE_HTTPS), file.force_https, false),
    trust_proxy: pick(bool(env.TRUST_PROXY), file.trust_proxy, true),
    notify_email: pick(env.NOTIFY_EMAIL, file.notify_email, ''),
    mail_from: pick(env.MAIL_FROM, file.mail_from, 'no-reply@trademarkglobalsearch.com'),
    smtp: {
      host: pick(env.SMTP_HOST, smtp.host, ''),
      port: Number(pick(env.SMTP_PORT, smtp.port, 587)),
      secure: pick(bool(env.SMTP_SECURE), smtp.secure, false),
      user: pick(env.SMTP_USER, smtp.user, ''),
      pass: pick(env.SMTP_PASS, smtp.pass, ''),
    },
    sendmail: pick(env.SENDMAIL_PATH, file.sendmail, '/usr/sbin/sendmail'),
  };
}
const CFG = loadConfig();

/* ---------- content ---------- */

let cache = { file: '', mtime: 0, data: null, etag: '' };
function contentFile() {
  const edited = path.join(DATA, 'content.json'); // server-side edits win over the shipped defaults, as in PHP/IIS
  return fs.existsSync(edited) ? edited : path.join(DATA, 'content.default.json');
}
function readContent() {
  const file = contentFile();
  const mtime = fs.statSync(file).mtimeMs;
  if (cache.file !== file || cache.mtime !== mtime) {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const pub = JSON.stringify(publicContent(data));
    cache = { file, mtime, data, pub, etag: '"' + crypto.createHash('md5').update(pub).digest('hex') + '"' };
  }
  return cache;
}
const indexingOn = (raw) => (typeof CFG.search_indexing === 'boolean' ? CFG.search_indexing : !!(raw.settings || {}).searchIndexing);

/** Content without unpublished (draft) profiles, and without named awards until they are cleared. */
function publicContent(c) {
  c = JSON.parse(JSON.stringify(c));
  c.team = (c.team || []).filter((p) => !p.draft);
  const aw = c.pages && c.pages.about && c.pages.about.awards;
  if (!(c.settings || {}).showNamedAwards && aw) { delete aw.intro; delete aw.intro_zh; delete aw.items; delete aw.groups; }
  return c;
}

/** Copy where every non-empty "x_zh" replaces "x" (recursively). Mirrors localize() in i18n.js. */
function localizeZh(v) {
  if (Array.isArray(v)) return v.map(localizeZh);
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const k of Object.keys(v)) {
    if (k.endsWith('_zh')) continue;
    const zh = v[k + '_zh'];
    out[k] = typeof zh === 'string' && zh.trim() !== '' ? zh : localizeZh(v[k]);
  }
  return out;
}

/* ---------- helpers ---------- */

const h = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#039': "'", mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', middot: '·' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
  return ENT[e.toLowerCase()] !== undefined ? ENT[e.toLowerCase()] : m;
});
function excerpt(html, len = 160) {
  const t = decode(String(html || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  const chars = Array.from(t); // by character, so Chinese text is never cut mid-character
  if (chars.length <= len) return t;
  let cut = chars.slice(0, len).join('');
  const sp = cut.lastIndexOf(' ');
  if (sp > cut.length * 0.6) cut = cut.slice(0, sp); // Latin text: end on a word boundary
  return cut + '…';
}
/** JSON safe to put inside <script> (same as PHP JSON_HEX_TAG | JSON_HEX_AMP). */
const scriptJson = (v) => JSON.stringify(v).replace(/</g, '\\u003C').replace(/>/g, '\\u003E').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

function pageExtrasHtml(page, L) {
  let o = '';
  for (const it of page.items || []) o += '<h2>' + h(it.title) + '</h2><p>' + h(it.text) + '</p>';
  if (page.regions && page.regions.length) o += '<ul>' + page.regions.map((r) => '<li>' + h(r.label) + '</li>').join('') + '</ul>';
  for (const a of page.articles || []) {
    o += '<h2><a href="' + L + 'insights/' + h(a.slug) + '">' + h(a.title) + '</a></h2><p>' + h(a.text) + '</p>';
    if (a.service) o += '<p><a href="' + L + 'services/' + h(a.service) + '">' + h(a.serviceLabel) + '</a></p>';
  }
  if (page.note) o += '<p>' + h(page.note) + '</p>';
  return o;
}

function clientIp(req) {
  if (CFG.trust_proxy) {
    const xf = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (xf) return xf;
  }
  return req.socket.remoteAddress || '0.0.0.0';
}
function isHttps(req) {
  if (req.socket.encrypted) return true;
  return CFG.trust_proxy && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}
function siteBase(req) {
  if (CFG.site_url) return CFG.site_url;
  return (isHttps(req) ? 'https' : 'http') + '://' + (req.headers.host || 'localhost') + CFG.base_path;
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

function send(req, res, status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
  const type = headers['Content-Type'] || '';
  const h2 = Object.assign({}, SECURITY_HEADERS, headers);
  if (buf.length > 1024 && /text|json|javascript|xml|svg/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    const gz = zlib.gzipSync(buf);
    h2['Content-Encoding'] = 'gzip';
    h2['Vary'] = 'Accept-Encoding';
    h2['Content-Length'] = gz.length;
    res.writeHead(status, h2);
    return res.end(req.method === 'HEAD' ? undefined : gz);
  }
  h2['Content-Length'] = buf.length;
  res.writeHead(status, h2);
  res.end(req.method === 'HEAD' ? undefined : buf);
}
const sendJson = (req, res, status, data, extra = {}) => send(req, res, status, JSON.stringify(data), Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra));
const notFound = (req, res) => send(req, res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
const redirect = (res, to, code = 301) => { res.writeHead(code, Object.assign({ Location: to, 'Cache-Control': code === 301 ? 'public, max-age=3600' : 'no-store' }, SECURITY_HEADERS)); res.end(); };

/* ---------- static files ---------- */

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.pdf': 'application/pdf', '.map': 'application/json; charset=utf-8',
};

/** Serves a file from ./public. Returns false when there is no such file (the caller then renders a page). */
function serveStatic(req, res, rel) {
  if (rel === '/app.html' || rel === '/index.html') return false; // the page template is only served through render()
  if (rel.split('/').some((seg) => seg.startsWith('.'))) return notFound(req, res), true; // no dotfiles
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep)) return notFound(req, res), true;
  let st;
  try { st = fs.statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const etag = '"' + st.size.toString(16) + '-' + Math.floor(st.mtimeMs).toString(16) + '"';
  const cacheCtl = rel.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : rel.startsWith('/uploads/') ? 'public, max-age=604800' : 'public, max-age=3600';
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': cacheCtl }); res.end(); return true; }
  const headers = { 'Content-Type': type, 'Cache-Control': cacheCtl, ETag: etag, 'Last-Modified': st.mtime.toUTCString() };
  if (/text|json|javascript|xml|svg/.test(type) && st.size < 5 * 1048576) { send(req, res, 200, fs.readFileSync(file), headers); return true; }
  res.writeHead(200, Object.assign({}, SECURITY_HEADERS, headers, { 'Content-Length': st.size }));
  if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  return true;
}

/* ---------- legacy redirects ---------- */

function legacyTarget(p, query, content) {
  const base = p.split('/').pop().toLowerCase();
  const q = {};
  for (const [k, v] of query) q[k.toLowerCase()] = v;
  if (p === '/m' || p.startsWith('/m/')) return '/';
  const m = /^(about|product|prodetail|piclist|picdetail|newsdetail|default|default-2|index)[0-9a-f]{0,4}\.(aspx|html?)$/.exec(base);
  if (!m) return null;
  switch (m[1]) {
    case 'about': return { 4: '/about', 13: '/why-choose-us', 18: '/contact' }[q.classid || ''] || '/about';
    case 'product': return '/services';
    case 'prodetail': {
      const id = parseInt(q.proid || '0', 10) || 0;
      const s = (content.services || []).find((x) => parseInt(x.id, 10) === id);
      return s ? '/services/' + s.slug : '/services';
    }
    case 'piclist': return '/team';
    case 'picdetail':
    case 'newsdetail': {
      const id = parseInt(q.id || '0', 10) || 0;
      let to = '/team';
      for (const t of content.team || []) if (parseInt(t.id, 10) === id || (t.legacyIds || []).map((x) => parseInt(x, 10)).includes(id)) to = '/team/' + t.slug;
      return to;
    }
    default: return '/';
  }
}

/* ---------- pages ---------- */

let tplCache = { mtime: 0, html: '' };
function template() {
  const f = path.join(PUBLIC, 'app.html');
  const mtime = fs.statSync(f).mtimeMs;
  if (tplCache.mtime !== mtime) tplCache = { mtime, html: fs.readFileSync(f, 'utf8') };
  return tplCache.html;
}

function render(req, res, rawPath, query) {
  const { data: raw } = readContent();
  const BP = CFG.base_path;
  let p = '/' + rawPath.replace(/^\/+|\/+$/g, '');
  let lang = 'en';
  if (/^\/zh(\/|$)/.test(p)) { lang = 'zh'; p = '/' + p.slice(3).replace(/^\/+|\/+$/g, ''); }
  const tr = (en, zh) => (lang === 'zh' ? zh : en);
  const L = lang === 'zh' ? 'zh/' : '';
  const content = publicContent(lang === 'zh' ? localizeZh(raw) : raw);
  const settings = content.settings || {};

  if (lang === 'en') {
    const to = legacyTarget(p, query, raw);
    if (to !== null && to !== p) return redirect(res, BP + to);
  }
  if (p.startsWith('/services/')) {
    const slug = p.slice(10);
    for (const s of raw.services || []) {
      if ((s.oldSlugs || []).includes(slug) && s.slug !== slug) return redirect(res, BP + (lang === 'zh' ? '/zh' : '') + '/services/' + s.slug);
    }
  }

  const site = settings.siteName || 'Trademark Global Search, LLC';
  const meta = { title: site + ' — ' + (settings.heroTitle || 'Global trademark services'), description: settings.description || '', image: (settings.banners || [])[0] || '', body: '', status: 200, noindex: false };
  const find = (list, slug) => (list || []).find((x) => x.slug === slug) || null;
  const seg = p.replace(/^\/+|\/+$/g, '').split('/');
  const PAGES = { about: 'about', 'why-choose-us': 'why', contact: 'contact', 'case-studies': 'cases', 'global-network': 'network', insights: 'insights' };

  switch (seg[0]) {
    case '':
      meta.body = '<h1>' + h(settings.heroTitle || site) + '</h1><p>' + h(settings.description) + '</p><ul>'
        + (content.services || []).map((s) => '<li><a href="' + L + 'services/' + h(s.slug) + '">' + h(s.title) + '</a></li>').join('') + '</ul>';
      break;
    case 'about': case 'why-choose-us': case 'contact': case 'case-studies': case 'global-network': case 'insights': {
      const page = (content.pages || {})[PAGES[seg[0]]];
      if (!page) { meta.status = 404; break; }
      if (page.draft) meta.noindex = true;
      if (seg[0] === 'insights' && seg[1]) {
        const arts = page.articles || [];
        const art = find(arts, seg[1]);
        if (!art) {
          const old = arts.find((x) => (x.oldSlugs || []).includes(seg[1]));
          if (old) return redirect(res, BP + '/' + L + 'insights/' + old.slug);
          meta.status = 404; break;
        }
        meta.title = art.title + ' | ' + site;
        meta.description = art.text || meta.description;
        meta.body = '<article><h1>' + h(art.title) + '</h1><p>' + h(art.author) + ' · <time datetime="' + h(art.date) + '">' + h(art.date) + '</time></p><p>' + h(art.text) + '</p>' + (art.body || '')
          + '<p>' + h(art.disclaimer) + '</p>'
          + (art.service ? '<p><a href="' + L + 'services/' + h(art.service) + '">' + h(art.serviceLabel) + '</a></p>' : '')
          + '<ul>' + (art.references || []).map((u) => '<li><a href="' + h(u) + '" rel="noopener">' + h(u) + '</a></li>').join('') + '</ul></article>';
        break;
      }
      meta.title = page.title + ' | ' + site;
      meta.description = page.summary || excerpt(page.body) || meta.description;
      meta.body = '<h1>' + h(page.title) + '</h1>' + (page.body || '') + pageExtrasHtml(page, L);
      break;
    }
    case 'services':
      if (seg[1]) {
        const s = find(content.services, seg[1]);
        if (!s) { meta.status = 404; break; }
        meta.title = s.title + ' | ' + site;
        meta.description = s.summary || excerpt(s.body);
        meta.image = s.image || meta.image;
        meta.body = '<h1>' + h(s.title) + '</h1>' + (s.body || '');
      } else {
        const n = (content.services || []).length;
        meta.title = tr('Trademark Services', '商标服务') + ' | ' + site;
        meta.description = tr(`Search, registration, prosecution and enforcement of trademarks worldwide — ${n} specialised services.`, `全球商标检索、注册、审查答辩与执法维权——${n}项专业服务。`);
        meta.body = '<h1>' + tr('Services', '服务项目') + '</h1><ul>' + (content.services || []).map((s) => '<li><a href="' + L + 'services/' + h(s.slug) + '">' + h(s.title) + '</a> — ' + h(s.summary) + '</li>').join('') + '</ul>';
      }
      break;
    case 'team':
      if (seg[1]) {
        const t = find(content.team, seg[1]);
        if (!t) { meta.status = 404; break; }
        meta.title = t.name + ' — ' + (t.role || tr('Professional', '专业人员')) + ' | ' + site;
        meta.description = excerpt(t.bio);
        meta.image = t.image || meta.image;
        meta.body = '<h1>' + h(t.name) + '</h1><p>' + h((t.role || '') + ' · ' + (t.region || '')) + '</p>' + (t.bio || '');
      } else {
        const n = (content.team || []).length;
        meta.title = tr('Team', '团队') + ' | ' + site;
        meta.description = tr(`Experienced trademark practitioners across ${n} jurisdictions.`, `覆盖${n}个法域的资深商标从业团队。`);
        meta.body = '<h1>' + tr('Team', '团队') + '</h1><ul>' + (content.team || []).map((t) => '<li><a href="' + L + 'team/' + h(t.slug) + '">' + h(t.name) + '</a> — ' + h(t.region) + '</li>').join('') + '</ul>';
      }
      break;
    default:
      meta.status = 404;
  }
  if (seg.length > 2 || (seg.length === 2 && !['services', 'team', 'insights'].includes(seg[0]))) meta.status = 404;
  if (meta.status === 404) { meta.title = tr('Page not found', '页面未找到') + ' | ' + site; meta.noindex = true; }
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' };
  if (!indexingOn(raw)) { meta.noindex = true; headers['X-Robots-Tag'] = 'noindex'; }

  const base = siteBase(req);
  const abs = (u) => (!u ? '' : /^https?:\/\//.test(u) ? u : base + '/' + String(u).replace(/^\/+/, ''));
  const urlIn = (l) => base + (l === 'zh' ? '/zh' : '') + (p === '/' ? '/' : p + (CFG.trailing_slash ? '/' : ''));
  const head = [
    '<title>' + h(meta.title) + '</title>',
    '<meta name="description" content="' + h(meta.description) + '">',
    meta.noindex ? '<meta name="robots" content="noindex">' : '<link rel="canonical" href="' + h(urlIn(lang)) + '">',
    meta.noindex ? '' : '<link rel="alternate" hreflang="en" href="' + h(urlIn('en')) + '">',
    meta.noindex ? '' : '<link rel="alternate" hreflang="zh-CN" href="' + h(urlIn('zh')) + '">',
    meta.noindex ? '' : '<link rel="alternate" hreflang="x-default" href="' + h(urlIn('en')) + '">',
    '<meta property="og:locale" content="' + tr('en_US', 'zh_CN') + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="' + h(site) + '">',
    '<meta property="og:title" content="' + h(meta.title) + '">',
    '<meta property="og:description" content="' + h(meta.description) + '">',
    meta.image ? '<meta property="og:image" content="' + h(abs(meta.image)) + '">' : '',
    '<meta name="twitter:card" content="summary_large_image">',
    '<script type="application/ld+json">' + JSON.stringify({
      '@context': 'https://schema.org', '@type': 'ProfessionalService', foundingDate: '2016-03-06', name: site, url: base + '/',
      telephone: settings.phone || '', email: settings.email || '', address: settings.address || '', logo: abs(settings.logo || ''),
    }).replace(/</g, '\\u003C').replace(/>/g, '\\u003E') + '</script>',
    '<script>window.__TMSG__=' + scriptJson(publicContent(raw)) + ';</script>',
  ].filter(Boolean).join('\n    ');

  let html = template().replace(/<title>[\s\S]*?<\/title>/, '');
  html = html.replace(/<html lang="[^"]*"/, '<html lang="' + tr('en', 'zh-CN') + '"');
  const baseTag = '<base href="' + h(BP + '/') + '"><script>window.__BASE__=' + scriptJson(BP + '/') + ';</script>';
  html = html.replace(/<base href="[^"]*"\s*\/?>/, () => baseTag);
  html = html.replace('</head>', () => '    ' + head + '\n  </head>');
  html = html.replace('<div id="root"></div>', () => '<div id="root"><div class="ssr">' + meta.body + '</div></div>');
  send(req, res, meta.status, html, headers);
}

/* ---------- API ---------- */

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Request too large.'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
const strField = (v, max = 500) => Array.from((typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : '').trim().replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')).slice(0, max).join('');
const validEmail = (e) => /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(e) && e.length <= 254 && !e.includes('..');

// Writes to data/*.json one at a time, atomically (temp file + rename).
let writeChain = Promise.resolve();
function updateJsonFile(name, fn, fallback) {
  const run = () => {
    const f = path.join(DATA, name);
    let cur = fallback;
    try { cur = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* new file */ }
    const next = fn(cur);
    const tmp = f + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(next));
    fs.renameSync(tmp, f);
    return next;
  };
  const p = writeChain.then(run);
  writeChain = p.catch(() => {});
  return p;
}

const hits = new Map(); // sliding-window rate limit, per bucket + IP
function rateLimit(bucket, ip, max, windowSec) {
  const now = Date.now() / 1000, key = bucket + ':' + crypto.createHash('sha256').update(ip).digest('hex');
  const list = (hits.get(key) || []).filter((t) => t > now - windowSec);
  if (list.length >= max) { hits.set(key, list); return false; }
  list.push(now); hits.set(key, list);
  if (hits.size > 10000) for (const [k, v] of hits) if (!v.some((t) => t > now - 86400)) hits.delete(k);
  return true;
}

let nodemailer = null;
try { nodemailer = require('nodemailer'); } catch { /* optional: falls back to sendmail */ }

async function sendMail({ to, from, replyTo, subject, text }) {
  if (CFG.smtp.host) {
    if (!nodemailer) return 'failed: SMTP is configured but nodemailer is missing (upload node_modules or run npm install)';
    const t = nodemailer.createTransport({ host: CFG.smtp.host, port: CFG.smtp.port, secure: !!CFG.smtp.secure, auth: CFG.smtp.user ? { user: CFG.smtp.user, pass: CFG.smtp.pass } : undefined });
    await t.sendMail({ to, from, replyTo, subject, text });
    return 'sent via SMTP ' + CFG.smtp.host;
  }
  if (!fs.existsSync(CFG.sendmail)) return 'failed: no SMTP settings and no sendmail at ' + CFG.sendmail;
  const enc = (s) => '=?UTF-8?B?' + Buffer.from(s.replace(/[\r\n]+/g, ' ')).toString('base64') + '?=';
  const msg = ['To: ' + to, 'From: ' + from, 'Reply-To: ' + replyTo.replace(/[\r\n]/g, ''), 'Subject: ' + enc(subject), 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(text).toString('base64').replace(/.{76}/g, '$&\n')].join('\n');
  return new Promise((resolve) => {
    const p = spawn(CFG.sendmail, ['-t', '-i'], { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => resolve('failed: ' + e.message));
    p.on('close', (code) => resolve(code === 0 ? 'accepted by server sendmail' : 'failed: sendmail exit ' + code + ' ' + err.trim().slice(0, 200)));
    p.stdin.end(msg);
  });
}

async function contact(req, res) {
  let input;
  try {
    const raw = await readBody(req);
    input = raw ? JSON.parse(raw) : {};
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error();
  } catch (e) {
    return sendJson(req, res, e.status || 400, { ok: false, error: e.status ? e.message : 'Invalid JSON body.' });
  }
  if (input.website) return sendJson(req, res, 200, { ok: true }); // honeypot: bots fill the hidden field
  const data = {
    name: strField(input.name, 120), email: strField(input.email, 160), phone: strField(input.phone, 60), company: strField(input.company, 160),
    country: strField(input.country, 80), service: strField(input.service, 160), mark: strField(input.mark, 160),
    jurisdictions: strField(input.jurisdictions, 300), message: strField(input.message, 5000), lang: input.lang === 'zh' ? 'zh' : 'en',
  };
  const zh = data.lang === 'zh', msg = (en, cn) => (zh ? cn : en);
  const fields = {};
  if (Array.from(data.name).length < 2) fields.name = msg('Please enter your name.', '请输入您的姓名。');
  if (!validEmail(data.email)) fields.email = msg('Please enter a valid email address.', '请输入有效的电子邮箱地址。');
  if (Array.from(data.message).length < 5 && data.mark === '') fields.message = msg('Tell us a little about what you need.', '请简要说明您的需求。');
  if (Object.keys(fields).length) return sendJson(req, res, 422, { ok: false, error: msg('Please check the highlighted fields.', '请检查标红的字段。'), fields });
  const ip = clientIp(req);
  if (!rateLimit('contact', ip, 5, 3600)) return sendJson(req, res, 429, { ok: false, error: msg('Too many messages from your network. Please try again later or call us.', '您的网络提交次数过多，请稍后再试或直接致电我们。') });

  const inquiry = Object.assign({}, data, { id: crypto.randomBytes(6).toString('hex'), created: new Date().toISOString().replace(/\.\d+Z$/, '+00:00'), ip, status: 'new', notes: '' });
  try {
    await updateJsonFile('inquiries.json', (list) => [inquiry].concat(Array.isArray(list) ? list : []).slice(0, 5000), []);
  } catch (e) {
    console.error('Could not store inquiry:', e.message);
    return sendJson(req, res, 500, { ok: false, error: msg('Sorry, your message could not be saved. Please e-mail or call us.', '抱歉，您的留言未能保存，请通过电子邮件或电话联系我们。') });
  }

  let mail = 'not configured (notify_email empty)';
  if (CFG.notify_email) {
    const lines = Object.keys(data).filter((k) => data[k] !== '').map((k) => k[0].toUpperCase() + k.slice(1) + ': ' + data[k]);
    lines.push('', 'Received: ' + inquiry.created + ' (UTC)');
    try {
      mail = await sendMail({ to: CFG.notify_email, from: CFG.mail_from, replyTo: data.email, subject: 'New website inquiry' + (data.mark ? ' — mark "' + data.mark + '"' : '') + ' from ' + data.name, text: lines.join('\n') });
    } catch (e) { mail = 'failed: ' + e.message; }
    if (mail.startsWith('failed')) console.error('Inquiry ' + inquiry.id + ' e-mail ' + mail);
  }
  updateJsonFile('inquiries.json', (list) => (Array.isArray(list) ? list : []).map((r) => (r.id === inquiry.id ? Object.assign(r, { mail }) : r)), []).catch(() => {});
  sendJson(req, res, 200, { ok: true, id: inquiry.id });
}

function award(req, res, query) {
  const f = query.get('f') || '';
  const { data } = readContent();
  const file = path.join(DATA, 'awards', f);
  if (!(data.settings || {}).showNamedAwards || !/^[a-z0-9-]+\.(jpe?g|png|webp)$/.test(f) || !fs.existsSync(file)) return notFound(req, res);
  const ext = path.extname(f).slice(1);
  send(req, res, 200, fs.readFileSync(file), { 'Content-Type': ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'public, max-age=3600' });
}

function sitemap(req, res) {
  const { data: c, mtime } = readContent();
  const base = siteBase(req);
  const urls = ['/', '/about', '/why-choose-us', '/services', '/team', '/contact'];
  const pages = c.pages || {};
  for (const [k, u] of [['cases', '/case-studies'], ['network', '/global-network'], ['insights', '/insights']]) if (pages[k] && !pages[k].draft) urls.push(u);
  if (pages.insights && !pages.insights.draft) for (const a of pages.insights.articles || []) urls.push('/insights/' + a.slug);
  for (const s of c.services || []) urls.push('/services/' + s.slug);
  for (const t of c.team || []) if (!t.draft) urls.push('/team/' + t.slug);
  const mod = new Date(mtime).toISOString().slice(0, 10);
  const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  let out = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  for (const u of urls) for (const pre of ['', '/zh']) out += '  <url><loc>' + x(base + pre + (pre && u === '/' ? '/' : u) + (CFG.trailing_slash && u !== '/' ? '/' : '')) + '</loc><lastmod>' + mod + '</lastmod></url>\n';
  send(req, res, 200, out + '</urlset>\n', { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
}

function robots(req, res) {
  const { data } = readContent();
  const BP = CFG.base_path;
  const body = indexingOn(data)
    ? `User-agent: *\nDisallow: ${BP}/admin\nDisallow: ${BP}/api/\nDisallow: ${BP}/demo/\n\nSitemap: ${siteBase(req)}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n'; // staging: keep everything out of search engines
  send(req, res, 200, body, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
}

/* ---------- router ---------- */

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  // Canonical host / https (optional, set canonical_host + force_https in config.json).
  const host = String(req.headers.host || '').toLowerCase();
  const isLocal = /^(localhost|127\.|\[::1\]|\d+\.\d+\.\d+\.\d+)/.test(host);
  if (!isLocal && ((CFG.canonical_host && host !== CFG.canonical_host.toLowerCase()) || (CFG.force_https && CFG.trust_proxy && req.headers['x-forwarded-proto'] === 'http'))) {
    return redirect(res, 'https://' + (CFG.canonical_host || host) + req.url);
  }

  let p;
  try { p = decodeURIComponent(url.pathname); } catch { return notFound(req, res); }
  if (p.includes('\0')) return notFound(req, res);
  if (CFG.base_path) {
    if (p === CFG.base_path) return redirect(res, CFG.base_path + '/' + url.search, 302);
    if (p.startsWith(CFG.base_path + '/')) p = p.slice(CFG.base_path.length);
  }
  const lower = p.toLowerCase();

  // Admin is switched off on the public site (same as the IIS staging rules).
  if (/^\/(zh\/)?admin(\/|$)|^\/api\/admin\.php$|^\/assets\/admin-[^/]*$/.test(lower)) return notFound(req, res);

  if (lower === '/api/content.php') {
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(req, res, 405, { ok: false, error: 'Method not allowed.' }, { Allow: 'GET' });
    const c = readContent();
    if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, { ETag: c.etag }); return res.end(); }
    return send(req, res, 200, c.pub, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', ETag: c.etag });
  }
  if (lower === '/api/contact.php') {
    if (req.method !== 'POST') return sendJson(req, res, 405, { ok: false, error: 'Method not allowed.' }, { Allow: 'POST' });
    return contact(req, res);
  }
  if (lower === '/api/award.php') return award(req, res, url.searchParams);
  if (lower === '/sitemap.xml') return sitemap(req, res);
  if (lower === '/robots.txt') return robots(req, res);
  if (lower.startsWith('/api/')) return notFound(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(req, res, 405, 'Method not allowed', { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });

  if (serveStatic(req, res, p)) return;
  // Requests for missing files (images, scripts) get a plain 404 instead of the app page,
  // except the old site's .aspx/.html pages, which render() redirects.
  if (/\.[a-z0-9]{1,5}$/i.test(p) && !/\.(aspx|html?)$/i.test(p)) return notFound(req, res);
  render(req, res, p, url.searchParams);
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error(new Date().toISOString(), req.method, req.url, e && e.stack || e);
    if (!res.headersSent) send(req, res, 500, 'Server error', { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    else res.end();
  });
});
server.headersTimeout = 20000;
server.requestTimeout = 30000;

if (require.main === module || process.env.PASSENGER_APP_ENV || typeof PhusionPassenger !== 'undefined') {
  // Under Passenger (cPanel/Plesk "Node.js app") the port argument is ignored and Passenger wires the socket.
  server.listen(CFG.port, CFG.host, () => {
    console.log(`TMSG site on http://${CFG.host === '0.0.0.0' ? 'localhost' : CFG.host}:${CFG.port}${CFG.base_path}/  (indexing ${indexingOn(readContent().data) ? 'ON' : 'OFF'}, mail ${CFG.smtp.host ? 'SMTP' : 'sendmail'})`);
  });
}
module.exports = server;
